import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  extractMicrosoftIdentity,
  isMicrosoftEmailAllowed,
} from '../lib/auth-policy.js';
import {
  buildUsernameBase,
  generateSecureTempPassword,
  hashPassword,
  normalizeUsername,
  validatePasswordPolicy,
  verifyPassword,
} from '../lib/password.js';
import {
  POSTER_CATEGORIES,
  getCategoryConfig,
} from '../lib/request-config.js';
import { createPosterRequestSchema } from '../lib/request-helpers.js';
import {
  sanitizeSvgContent,
  validateFileBuffer,
} from '../lib/storage.js';

test('password hashing, verification, policy validation, and temp password generation', async () => {
  const temp = generateSecureTempPassword(12);
  assert.equal(temp.length, 12);
  assert.equal(validatePasswordPolicy(temp).valid, true);

  assert.equal(validatePasswordPolicy('short').valid, false);
  assert.equal(validatePasswordPolicy('alllowercase123').valid, false);
  assert.equal(validatePasswordPolicy('ALLUPPERCASE123').valid, false);
  assert.equal(validatePasswordPolicy('NoDigitsHere').valid, false);
  assert.equal(validatePasswordPolicy('ValidPass123').valid, true);

  const hash = await hashPassword(temp);
  assert.notEqual(hash, temp);
  assert.equal(await verifyPassword(temp, hash), true);
  assert.equal(await verifyPassword('WrongPass123', hash), false);
});

test('username normalization and readable base generation', () => {
  assert.equal(normalizeUsername('  Subi.Staff01 '), 'subi.staff01');
  assert.equal(buildUsernameBase('Dr. Subhaharini S', 'STAFF'), 'subhaharini.staff');
  assert.equal(buildUsernameBase('Prof. Arun Kumar', 'HOD'), 'arun.hod');
  assert.equal(buildUsernameBase('Subi', 'STAFF'), 'subi.staff');
});

test('extractMicrosoftIdentity and domain policy remain intact behind feature flag', () => {
  const id1 = extractMicrosoftIdentity({
    profile: {
      preferred_username: '  Faculty.User@Rixa.EDU ',
      name: 'Dr. Kavitha R',
      oid: 'oid-12345',
    },
  });
  assert.equal(id1.email, 'faculty.user@rixa.edu');
  assert.equal(id1.name, 'Dr. Kavitha R');

  const denied = isMicrosoftEmailAllowed({
    email: 'outsider@gmail.com',
    envDomains: ['rixa.edu'],
  });
  assert.equal(denied.allowed, false);
});

test('POSTER_CATEGORIES covers all 12 categories and dynamic purposes', () => {
  assert.equal(POSTER_CATEGORIES.length, 12);
  const ach = getCategoryConfig('achievement-poster');
  assert.equal(ach.name, 'Achievement Poster');
  assert.equal(ach.sections.eventScheduleRequired, false);

  const ev = getCategoryConfig('event-poster');
  assert.equal(ev.name, 'Event Poster');
  assert.equal(ev.sections.eventScheduleRequired, true);
  assert.equal(ev.sections.venueRequired, true);
});

test('createPosterRequestSchema applies conditional validation by poster category', () => {
  const invalidEvent = createPosterRequestSchema.safeParse({
    schoolId: 's1',
    departmentId: 'd1',
    requestingFor: 'DEPARTMENT',
    categorySlug: 'event-poster',
    purpose: 'Event Announcement',
    posterTitle: 'Annual Tech Fest',
  });
  assert.equal(invalidEvent.success, false);

  const validAchievement = createPosterRequestSchema.safeParse({
    schoolId: 's1',
    departmentId: 'd1',
    requestingFor: 'STUDENT',
    targetName: 'Aarav Sharma',
    categorySlug: 'achievement-poster',
    purpose: 'Student Achievement',
    posterTitle: 'National Hackathon Winner',
  });
  assert.equal(validAchievement.success, true);
});

test('sanitizeSvgContent and validateFileBuffer safely handle SVG, PNG, and PDF files', async () => {
  const dirtySvg =
    '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>evil()</script><rect width="10" height="10"/></svg>';
  const cleanSvg = sanitizeSvgContent(dirtySvg);
  assert.equal(cleanSvg.includes('<script'), false);
  assert.equal(cleanSvg.includes('onload='), false);

  const pngBuf = await sharp({
    create: { width: 120, height: 120, channels: 4, background: { r: 21, g: 155, b: 208, alpha: 1 } },
  })
    .png()
    .toBuffer();

  const validImg = await validateFileBuffer({
    buffer: pngBuf,
    mimeType: 'image/png',
    fileName: 'poster.png',
    mode: 'deliverable',
  });
  assert.equal(validImg.fileFormat, 'PNG');

  const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n', 'ascii');
  const validPdf = await validateFileBuffer({
    buffer: pdfBuf,
    mimeType: 'application/pdf',
    fileName: 'final-poster.pdf',
    mode: 'deliverable',
  });
  assert.equal(validPdf.fileFormat, 'PDF');
});
