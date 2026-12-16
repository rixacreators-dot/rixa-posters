import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { checkRateLimit } from '@/lib/rate-limit';
import {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  validateAndProcessUpload,
} from '@/lib/cloudinary';
import { enhanceImageBuffer } from '@/lib/image/enhance';

const VALID_ASSET_TYPES = new Set([
  'STUDENT_PHOTO',
  'STAFF_PHOTO',
  'GROUP_PHOTO',
  'COLLEGE_LOGO',
  'DEPARTMENT_LOGO',
  'COMPANY_LOGO',
  'SIGNATURE',
  'BACKGROUND',
  'GRAPHIC',
  'TEMPLATE_PREVIEW',
  'OTHER',
]);

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const rl = checkRateLimit({ key: `upload:${user.id}`, limit: 30, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Upload rate limit reached. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      {
        error:
          'Cloudinary storage is not configured. Please configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in environment variables.',
        code: 'CLOUDINARY_NOT_CONFIGURED',
      },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const rawAssetType = String(formData.get('assetType') || 'OTHER').toUpperCase();
    const posterId = formData.get('posterId') ? String(formData.get('posterId')) : null;
    const isReusableBranding =
      formData.get('isReusableBranding') === 'true' && user.role === 'ADMIN';
    const autoEnhance = formData.get('autoEnhance') === 'true';

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'No valid file provided.' }, { status: 400 });
    }

    const assetType = VALID_ASSET_TYPES.has(rawAssetType) ? rawAssetType : 'OTHER';
    const rawBuffer = Buffer.from(await file.arrayBuffer());

    let processed = await validateAndProcessUpload({
      buffer: rawBuffer,
      mimeType: file.type || 'application/octet-stream',
      fileName: file.name || 'upload',
    });

    let enhancementMeta = null;
    if (autoEnhance && processed.format !== 'svg') {
      const enhanced = await enhanceImageBuffer({
        buffer: processed.processedBuffer,
        mimeType: processed.mimeType,
        preset: /PHOTO/.test(assetType) ? 'portrait' : 'general',
      });
      processed = {
        ...processed,
        processedBuffer: enhanced.buffer,
        mimeType: enhanced.mimeType,
        width: enhanced.width,
        height: enhanced.height,
        format: enhanced.format,
      };
      enhancementMeta = enhanced.statsSummary;
    }

    const folder = isReusableBranding
      ? 'rixa-poster-studio/branding'
      : `rixa-poster-studio/users/${user.id}`;

    const cloudResult = await uploadBufferToCloudinary({
      buffer: processed.processedBuffer,
      folder,
      format: processed.format,
      mimeType: processed.mimeType,
    });

    const asset = await prisma.uploadedAsset.create({
      data: {
        ownerId: user.id,
        posterId,
        assetType,
        fileName: String(file.name || 'asset').slice(0, 180),
        mimeType: processed.mimeType,
        fileSize: processed.processedBuffer.length,
        width: processed.width || cloudResult.width || null,
        height: processed.height || cloudResult.height || null,
        cloudinaryPublicId: cloudResult.public_id,
        url: cloudResult.url,
        secureUrl: cloudResult.secure_url,
        isReusableBranding,
      },
    });

    return NextResponse.json(
      {
        asset,
        enhanced: Boolean(enhancementMeta),
        enhancementMeta,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Asset upload failed.' },
      { status: 400 }
    );
  }
}
