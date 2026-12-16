import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../lib/password.js';

if (!process.env.DATABASE_URL && fs.existsSync('.env.local') && process.loadEnvFile) {
  process.loadEnvFile('.env.local');
}

const prisma = new PrismaClient();

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }
  update(res) {
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      const eqIdx = pair.indexOf('=');
      if (eqIdx > 0) {
        const k = pair.slice(0, eqIdx).trim();
        const v = pair.slice(eqIdx + 1).trim();
        if (v === '') this.cookies.delete(k);
        else this.cookies.set(k, v);
      }
    }
  }
  header() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
  }
}

async function fetchWithJar(jar, url, options = {}) {
  const headers = new Headers(options.headers || {});
  const cookieHeader = jar.header();
  if (cookieHeader) headers.set('cookie', cookieHeader);
  const res = await fetch(url, { ...options, headers, redirect: 'manual' });
  jar.update(res);
  return res;
}

async function signInWithCredentials(baseUrl, username, password) {
  const jar = new CookieJar();
  const csrfRes = await fetchWithJar(jar, `${baseUrl}/api/auth/csrf`);
  assert.equal(csrfRes.status, 200);
  const { csrfToken } = await csrfRes.json();

  const body = new URLSearchParams({
    csrfToken,
    username,
    password,
    callbackUrl: `${baseUrl}/dashboard`,
  });

  const loginRes = await fetchWithJar(jar, `${baseUrl}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'X-Auth-Return-Redirect': '1',
    },
    body: body.toString(),
  });

  return { jar, loginRes };
}

async function waitForServer(baseUrl) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`${baseUrl}/api/health`);
      if (r.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

test('Full HTTP Auth & RBAC E2E: Login, User Creation, Duplicate Prevention, Forced Password Change, Reset, Deactivation', async (t) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    t.skip(`PostgreSQL not running: ${err.message}`);
    return;
  }

  if (!fs.existsSync('.next/BUILD_ID')) {
    t.skip('Next.js production build (.next/BUILD_ID) not present.');
    return;
  }

  const port = 3198;
  const baseUrl = `http://localhost:${port}`;
  const suffix = `${Date.now()}`;
  const testAdminUsername = `e2e.admin.${suffix}`;
  const testAdminPassword = `AdminPass#${suffix.slice(-4)}`;

  let schoolId = null;
  let deptId = null;
  let adminUserId = null;
  const createdUserIds = [];
  const createdRequestIds = [];
  let serverProc = null;

  try {
    const school = await prisma.school.create({
      data: { name: `Auth E2E School ${suffix}`, code: `AE2E${suffix.slice(-4)}` },
    });
    schoolId = school.id;

    const dept = await prisma.department.create({
      data: { name: `Auth E2E Dept ${suffix}`, schoolId: school.id },
    });
    deptId = dept.id;

    const adminUser = await prisma.user.create({
      data: {
        name: 'E2E Test Admin',
        username: testAdminUsername,
        passwordHash: await hashPassword(testAdminPassword),
        mustChangePassword: false,
        role: 'ADMIN',
        isActive: true,
        isRixaDesigner: true,
      },
    });
    adminUserId = adminUser.id;
    createdUserIds.push(adminUserId);

    serverProc = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(port)], {
      env: {
        ...process.env,
        AUTH_URL: baseUrl,
        NEXTAUTH_URL: baseUrl,
        ENABLE_MICROSOFT_AUTH: 'false',
      },
      stdio: 'ignore',
    });

    const ready = await waitForServer(baseUrl);
    assert.equal(ready, true, 'Next.js server failed to become ready');

    // 1. Verify /login shows Username/Password and NO Microsoft button
    const loginPageRes = await fetch(`${baseUrl}/login`);
    const loginHtml = await loginPageRes.text();
    assert.equal(loginPageRes.status, 200);
    assert.equal(loginHtml.includes('Continue with Microsoft'), false);
    assert.equal(loginHtml.includes('name="username"'), true);
    assert.equal(loginHtml.includes('name="password"'), true);

    // 2. Reject invalid credentials
    const badLogin = await signInWithCredentials(baseUrl, testAdminUsername, 'WrongPassword99');
    const badPayload = await badLogin.loginRes.json().catch(() => ({}));
    assert.ok(badLogin.loginRes.status >= 400 || String(badPayload?.url || '').includes('error'));

    // 3. Admin can log in
    const { jar: adminJar, loginRes: adminLoginRes } = await signInWithCredentials(
      baseUrl,
      testAdminUsername,
      testAdminPassword
    );
    const adminLoginPayload = await adminLoginRes.json();
    assert.equal(String(adminLoginPayload?.url || '').includes('error'), false);

    // 4. Admin creates STAFF account -> unique username + temp password generated, hash never returned
    const createRes = await fetchWithJar(adminJar, `${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: `Subi Test${suffix.slice(-3)}`,
        role: 'STAFF',
        schoolId: school.id,
        departmentId: dept.id,
        designation: 'Assistant Professor',
        phone: '9876543210',
      }),
    });
    assert.equal(createRes.status, 201);
    const createJson = await createRes.json();
    createdUserIds.push(createJson.user.id);
    assert.equal(createJson.user.passwordHash, undefined);
    assert.equal(createJson.user.mustChangePassword, true);
    assert.ok(createJson.generatedCredentials.username.startsWith('subi.staff'));
    assert.ok(createJson.generatedCredentials.temporaryPassword.length >= 8);

    const staffUsername = createJson.generatedCredentials.username;
    const staffTempPass = createJson.generatedCredentials.temporaryPassword;

    // 5. Duplicate username prevention: auto-generated second user gets incremented username, explicit duplicate rejected 409
    const createRes2 = await fetchWithJar(adminJar, `${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: `Subi Test${suffix.slice(-3)}`,
        role: 'STAFF',
        schoolId: school.id,
        departmentId: dept.id,
      }),
    });
    assert.equal(createRes2.status, 201);
    const createJson2 = await createRes2.json();
    createdUserIds.push(createJson2.user.id);
    assert.notEqual(createJson2.generatedCredentials.username, staffUsername);

    const dupRes = await fetchWithJar(adminJar, `${baseUrl}/api/admin/users`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Duplicate Test',
        role: 'STAFF',
        schoolId: school.id,
        departmentId: dept.id,
        username: staffUsername,
      }),
    });
    assert.equal(dupRes.status, 409);

    // 6. New staff logs in -> first login forces password change
    const { jar: staffJar } = await signInWithCredentials(baseUrl, staffUsername, staffTempPass);

    const dashBeforeChange = await fetchWithJar(staffJar, `${baseUrl}/dashboard`);
    assert.equal(dashBeforeChange.status, 307);
    assert.ok((dashBeforeChange.headers.get('location') || '').includes('/change-password'));

    const apiBeforeChange = await fetchWithJar(staffJar, `${baseUrl}/api/requests`);
    assert.equal(apiBeforeChange.status, 403);

    // 7. Staff changes temporary password
    const newStaffPass = `NewStaffPass#${suffix.slice(-4)}`;
    const changeRes = await fetchWithJar(staffJar, `${baseUrl}/api/user/change-password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        currentPassword: staffTempPass,
        newPassword: newStaffPass,
      }),
    });
    assert.equal(changeRes.status, 200);

    // 8. Staff can now access /dashboard & submit request, and CANNOT access /admin
    const dashAfterChange = await fetchWithJar(staffJar, `${baseUrl}/dashboard`);
    assert.equal(dashAfterChange.status, 200);

    const adminPageAsStaff = await fetchWithJar(staffJar, `${baseUrl}/admin`);
    assert.equal(adminPageAsStaff.status, 307);
    assert.ok((adminPageAsStaff.headers.get('location') || '').includes('/dashboard'));

    const adminApiAsStaff = await fetchWithJar(staffJar, `${baseUrl}/api/admin/users`);
    assert.equal(adminApiAsStaff.status, 403);

    const submitReqRes = await fetchWithJar(staffJar, `${baseUrl}/api/requests`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        schoolId: school.id,
        departmentId: dept.id,
        requestingFor: 'DEPARTMENT',
        categorySlug: 'achievement-poster',
        purpose: 'Student Achievement',
        posterTitle: `Auth E2E Poster ${suffix}`,
      }),
    });
    assert.equal(submitReqRes.status, 201);
    const submitReqJson = await submitReqRes.json();
    createdRequestIds.push(submitReqJson.request.id);

    // 9. Second staff user cannot access first staff user's request
    const { jar: staff2Jar } = await signInWithCredentials(
      baseUrl,
      createJson2.generatedCredentials.username,
      createJson2.generatedCredentials.temporaryPassword
    );
    await fetchWithJar(staff2Jar, `${baseUrl}/api/user/change-password`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        currentPassword: createJson2.generatedCredentials.temporaryPassword,
        newPassword: `Staff2Pass#${suffix.slice(-4)}`,
      }),
    });
    const forbiddenReq = await fetchWithJar(
      staff2Jar,
      `${baseUrl}/api/requests/${submitReqJson.request.id}`
    );
    assert.equal(forbiddenReq.status, 403);

    // 10. Admin resets staff password -> old password fails, new temp password works & sets mustChangePassword
    const resetRes = await fetchWithJar(
      adminJar,
      `${baseUrl}/api/admin/users/${createJson.user.id}`,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'reset_password' }),
      }
    );
    assert.equal(resetRes.status, 200);
    const resetJson = await resetRes.json();
    const resetTempPass = resetJson.generatedCredentials.temporaryPassword;
    assert.equal(resetJson.user.mustChangePassword, true);

    const oldPassAttempt = await signInWithCredentials(baseUrl, staffUsername, newStaffPass);
    const oldPassJson = await oldPassAttempt.loginRes.json().catch(() => ({}));
    assert.ok(oldPassAttempt.loginRes.status >= 400 || String(oldPassJson?.url || '').includes('error'));

    const { jar: resetJar, loginRes: resetLoginRes } = await signInWithCredentials(
      baseUrl,
      staffUsername,
      resetTempPass
    );
    const resetLoginJson = await resetLoginRes.json();
    assert.equal(String(resetLoginJson?.url || '').includes('error'), false);

    // 11. Admin deactivates user -> deactivated user cannot log in
    const deactivateRes = await fetchWithJar(
      adminJar,
      `${baseUrl}/api/admin/users/${createJson.user.id}`,
      {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'update', isActive: false }),
      }
    );
    assert.equal(deactivateRes.status, 200);

    const inactiveAttempt = await signInWithCredentials(baseUrl, staffUsername, resetTempPass);
    const inactiveJson = await inactiveAttempt.loginRes.json().catch(() => ({}));
    assert.ok(inactiveAttempt.loginRes.status >= 400 || String(inactiveJson?.url || '').includes('error'));

    const revokedApiCall = await fetchWithJar(resetJar, `${baseUrl}/api/user/profile`);
    assert.equal(revokedApiCall.status, 401);
  } finally {
    if (serverProc && !serverProc.killed) {
      serverProc.kill();
    }
    for (const reqId of createdRequestIds) {
      await prisma.posterRequest.delete({ where: { id: reqId } }).catch(() => {});
    }
    for (const uid of createdUserIds) {
      await prisma.user.delete({ where: { id: uid } }).catch(() => {});
    }
    if (deptId) await prisma.department.delete({ where: { id: deptId } }).catch(() => {});
    if (schoolId) await prisma.school.delete({ where: { id: schoolId } }).catch(() => {});
    await prisma.$disconnect();
  }
});
