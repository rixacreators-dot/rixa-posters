import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  isStorageConfigured,
  sanitizeFileName,
  storePrivateFile,
  validateFileBuffer,
} from '@/lib/storage';

const VALID_CATEGORIES = new Set([
  'STUDENT_PHOTO',
  'STAFF_PHOTO',
  'CHIEF_GUEST_PHOTO',
  'LOGO',
  'DEPARTMENT_LOGO',
  'COLLEGE_LOGO',
  'SIGNATURE',
  'SUPPORTING_DOCUMENT',
  'REFERENCE_IMAGE',
  'OTHER',
]);

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const rl = checkRateLimit({ key: `upload:${user.id}`, limit: 40, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Upload rate limit reached. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  if (!isStorageConfigured()) {
    return NextResponse.json(
      {
        error:
          'File storage provider is not configured. Please contact the RIXA administrator to configure Cloudinary credentials.',
        code: 'STORAGE_NOT_CONFIGURED',
      },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const rawCategory = String(formData.get('category') || 'OTHER').toUpperCase();
    const requestId = formData.get('requestId') ? String(formData.get('requestId')).trim() : null;

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'No valid file provided.' }, { status: 400 });
    }

    if (requestId) {
      const existingReq = await prisma.posterRequest.findUnique({
        where: { id: requestId },
        select: { id: true, requesterId: true },
      });
      if (!existingReq) {
        return NextResponse.json({ error: 'Poster request not found.' }, { status: 404 });
      }
      if (existingReq.requesterId !== user.id && user.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
      }
    }

    const category = VALID_CATEGORIES.has(rawCategory) ? rawCategory : 'OTHER';
    const cleanName = sanitizeFileName(file.name || 'attachment');
    const rawBuffer = Buffer.from(await file.arrayBuffer());

    const validated = await validateFileBuffer({
      buffer: rawBuffer,
      mimeType: file.type || '',
      fileName: cleanName,
      mode: 'attachment',
    });

    const stored = await storePrivateFile({
      buffer: validated.processedBuffer,
      folder: `rixa-posters/attachments/${user.id}`,
      format: validated.format,
      mimeType: validated.mimeType,
      resourceType: validated.resourceType,
    });

    const attachmentMeta = {
      category,
      fileName: cleanName,
      mimeType: validated.mimeType,
      fileSize: validated.processedBuffer.length,
      width: validated.width || stored.width || null,
      height: validated.height || stored.height || null,
      storageProvider: stored.storageProvider,
      storageKey: stored.storageKey,
      resourceType: stored.resourceType,
      deliveryType: stored.deliveryType,
    };

    if (requestId) {
      const created = await prisma.requestAttachment.create({
        data: {
          ...attachmentMeta,
          requestId,
          uploadedById: user.id,
        },
      });
      return NextResponse.json({ attachment: created }, { status: 201 });
    }

    return NextResponse.json({ attachment: attachmentMeta }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'File upload failed.' }, { status: 400 });
  }
}
