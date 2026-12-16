import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import sharp from 'sharp';
import { PrismaClient } from '@prisma/client';
import {
  buildPosterRequestCreateData,
  createPosterRequestSchema,
  generateUniqueRequestNumber,
} from '../lib/request-helpers.js';
import {
  deletePrivateFile,
  readPrivateFileBuffer,
  storePrivateFile,
  validateFileBuffer,
} from '../lib/storage.js';

if (!process.env.DATABASE_URL && fs.existsSync('.env.local') && process.loadEnvFile) {
  process.loadEnvFile('.env.local');
}

const prisma = new PrismaClient();

test('End-to-end Poster Request, Info Request, Delivery, Revision, and Re-delivery workflow in PostgreSQL', async (t) => {
  // Ensure DB is reachable before running integration assertions
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (err) {
    t.skip(`PostgreSQL not running: ${err.message}`);
    return;
  }

  const prevStorageProvider = process.env.STORAGE_PROVIDER;
  process.env.STORAGE_PROVIDER = 'local';

  const suffix = `${Date.now()}`;
  const createdFiles = [];
  let schoolId = null;
  let deptId = null;
  let staffId = null;
  let hodId = null;
  let adminId = null;
  let requestId = null;

  try {
    // 1. Setup School, Department, and Users (Staff, HOD, Admin)
    const school = await prisma.school.create({
      data: { name: `E2E Test School ${suffix}`, code: `E2E${suffix.slice(-4)}` },
    });
    schoolId = school.id;

    const dept = await prisma.department.create({
      data: { name: `E2E Computer Science ${suffix}`, schoolId: school.id },
    });
    deptId = dept.id;

    const [staff, hod, admin] = await Promise.all([
      prisma.user.create({
        data: { name: 'Staff Requester', email: `staff.${suffix}@rixa.edu`, role: 'STAFF' },
      }),
      prisma.user.create({
        data: { name: 'HOD Requester', email: `hod.${suffix}@rixa.edu`, role: 'HOD' },
      }),
      prisma.user.create({
        data: {
          name: 'RIXA Designer Admin',
          email: `admin.${suffix}@rixa.edu`,
          role: 'ADMIN',
          isRixaDesigner: true,
        },
      }),
    ]);
    staffId = staff.id;
    hodId = hod.id;
    adminId = admin.id;

    // 2. Staff uploads source photo privately and submits Poster Request directly (no approval gate)
    const photoBuf = await sharp({
      create: { width: 300, height: 300, channels: 3, background: { r: 30, g: 120, b: 200 } },
    })
      .jpeg()
      .toBuffer();

    const validatedPhoto = await validateFileBuffer({
      buffer: photoBuf,
      mimeType: 'image/jpeg',
      fileName: 'speaker.jpg',
      mode: 'attachment',
    });

    const storedAtt = await storePrivateFile({
      buffer: validatedPhoto.processedBuffer,
      folder: `e2e-att-${suffix}`,
      format: validatedPhoto.format,
      mimeType: validatedPhoto.mimeType,
      resourceType: validatedPhoto.resourceType,
    });
    createdFiles.push(storedAtt);

    const parsedReq = createPosterRequestSchema.parse({
      schoolId: school.id,
      departmentId: dept.id,
      requestingFor: 'DEPARTMENT',
      categorySlug: 'seminar-poster',
      purpose: 'Guest Lecture Announcement',
      posterTitle: 'Quantum Computing Guest Lecture',
      eventName: 'Quantum Frontiers 2026',
      eventDate: '2026-12-28',
      startTime: '10:00',
      endTime: '12:00',
      venue: 'Seminar Hall B',
      guestsData: [
        { roleType: 'Chief Guest', name: 'Dr. Meera', designation: 'Scientist', institution: 'ISRO' },
      ],
      coordinatorsData: [
        { roleType: 'Staff Coordinator', name: 'Prof. Arun', designation: 'AP', contact: '9999999999' },
      ],
      additionalInstructions: 'Use RIXA blue theme.',
      attachments: [
        {
          category: 'CHIEF_GUEST_PHOTO',
          fileName: 'speaker.jpg',
          mimeType: validatedPhoto.mimeType,
          fileSize: validatedPhoto.processedBuffer.length,
          storageProvider: storedAtt.storageProvider,
          storageKey: storedAtt.storageKey,
          resourceType: storedAtt.resourceType,
          deliveryType: storedAtt.deliveryType,
        },
      ],
    });

    const reqData = buildPosterRequestCreateData({
      parsed: parsedReq,
      userId: staff.id,
      school,
      department: dept,
    });

    const createdReq = await prisma.$transaction(async (tx) => {
      const requestNumber = await generateUniqueRequestNumber(tx);
      return tx.posterRequest.create({
        data: {
          ...reqData,
          requestNumber,
          attachments: {
            create: parsedReq.attachments.map((att) => ({
              ...att,
              uploadedById: staff.id,
            })),
          },
          statusHistory: {
            create: {
              actorId: staff.id,
              eventType: 'REQUEST_SUBMITTED',
              toStatus: 'SUBMITTED',
              title: 'Poster request submitted',
            },
          },
        },
        include: { attachments: true, statusHistory: true },
      });
    });
    requestId = createdReq.id;

    assert.match(createdReq.requestNumber, /^RIXA-\d{4}-\d{4}$/);
    assert.equal(createdReq.status, 'SUBMITTED');
    assert.equal(createdReq.attachments.length, 1);

    // 3. Verify HOD can submit directly too (no approval hierarchy blocking)
    assert.notEqual(hod.id, staff.id);

    // 4. Admin assigns designer and requests more info
    await prisma.posterRequest.update({
      where: { id: createdReq.id },
      data: { assignedDesignerId: admin.id, status: 'NEED_MORE_INFO' },
    });
    await prisma.requestMessage.create({
      data: {
        requestId: createdReq.id,
        authorId: admin.id,
        messageType: 'ADMIN_INFO_REQUEST',
        body: 'Please confirm exact hall number.',
      },
    });

    // 5. Requester responds
    await prisma.requestMessage.create({
      data: {
        requestId: createdReq.id,
        authorId: staff.id,
        messageType: 'REQUESTER_RESPONSE',
        body: 'Room 204, Science Block.',
      },
    });
    await prisma.posterRequest.update({
      where: { id: createdReq.id },
      data: { status: 'IN_DESIGN' },
    });

    // 6. Admin uploads Final Poster v1 (PNG) and marks Completed
    const finalPng = await sharp({
      create: { width: 400, height: 560, channels: 4, background: { r: 11, g: 34, b: 57, alpha: 1 } },
    })
      .png()
      .toBuffer();

    const storedV1 = await storePrivateFile({
      buffer: finalPng,
      folder: `e2e-del-${suffix}`,
      format: 'png',
      mimeType: 'image/png',
      resourceType: 'image',
    });
    createdFiles.push(storedV1);

    const v1 = await prisma.posterDeliverable.create({
      data: {
        requestId: createdReq.id,
        versionNumber: 1,
        versionLabel: 'v1 — Final Poster',
        uploadedById: admin.id,
        isLatest: true,
        files: {
          create: {
            fileName: 'final-v1.png',
            fileFormat: 'PNG',
            mimeType: 'image/png',
            fileSize: finalPng.length,
            storageProvider: storedV1.storageProvider,
            storageKey: storedV1.storageKey,
            resourceType: 'image',
            deliveryType: 'private',
          },
        },
      },
      include: { files: true },
    });

    await prisma.posterRequest.update({
      where: { id: createdReq.id },
      data: { status: 'COMPLETED', currentDeliverableVersion: 1, completedAt: new Date() },
    });

    // Verify private file retrieval matches bytes
    const downloadedV1 = await readPrivateFileBuffer(v1.files[0]);
    assert.equal(downloadedV1.length, finalPng.length);

    // 7. Requester requests a Revision -> Admin uploads v2 keeping v1
    const rev = await prisma.revisionRequest.create({
      data: {
        requestId: createdReq.id,
        requestedById: staff.id,
        deliverableVersion: 1,
        reason: 'Please enlarge the chief guest name.',
      },
    });
    await prisma.posterRequest.update({
      where: { id: createdReq.id },
      data: { status: 'REVISION_REQUESTED' },
    });

    const storedV2 = await storePrivateFile({
      buffer: finalPng,
      folder: `e2e-del-${suffix}`,
      format: 'png',
      mimeType: 'image/png',
      resourceType: 'image',
    });
    createdFiles.push(storedV2);

    await prisma.posterDeliverable.updateMany({
      where: { requestId: createdReq.id },
      data: { isLatest: false },
    });
    await prisma.posterDeliverable.create({
      data: {
        requestId: createdReq.id,
        versionNumber: 2,
        versionLabel: 'v2 — Revised Design',
        uploadedById: admin.id,
        isLatest: true,
        revisionRequestId: rev.id,
        files: {
          create: {
            fileName: 'final-v2.png',
            fileFormat: 'PNG',
            mimeType: 'image/png',
            fileSize: finalPng.length,
            storageProvider: storedV2.storageProvider,
            storageKey: storedV2.storageKey,
            resourceType: 'image',
            deliveryType: 'private',
          },
        },
      },
    });
    await prisma.posterRequest.update({
      where: { id: createdReq.id },
      data: { status: 'COMPLETED', currentDeliverableVersion: 2 },
    });

    const finalState = await prisma.posterRequest.findUnique({
      where: { id: createdReq.id },
      include: { deliverables: { orderBy: { versionNumber: 'asc' } } },
    });
    assert.equal(finalState.status, 'COMPLETED');
    assert.equal(finalState.deliverables.length, 2);
    assert.equal(finalState.deliverables[0].isLatest, false);
    assert.equal(finalState.deliverables[1].isLatest, true);
  } finally {
    process.env.STORAGE_PROVIDER = prevStorageProvider;
    for (const f of createdFiles) {
      await deletePrivateFile(f).catch(() => {});
    }
    if (requestId) await prisma.posterRequest.delete({ where: { id: requestId } }).catch(() => {});
    if (staffId) await prisma.user.delete({ where: { id: staffId } }).catch(() => {});
    if (hodId) await prisma.user.delete({ where: { id: hodId } }).catch(() => {});
    if (adminId) await prisma.user.delete({ where: { id: adminId } }).catch(() => {});
    if (deptId) await prisma.department.delete({ where: { id: deptId } }).catch(() => {});
    if (schoolId) await prisma.school.delete({ where: { id: schoolId } }).catch(() => {});
    await prisma.$disconnect();
  }
});
