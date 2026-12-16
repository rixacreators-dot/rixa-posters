import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { checkRateLimit } from '@/lib/rate-limit';
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '@/lib/cloudinary';
import { enhanceImageBuffer } from '@/lib/image/enhance';

export const maxDuration = 45;

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const rl = checkRateLimit({ key: `enhance:${user.id}`, limit: 25, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Enhancement rate limit exceeded. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      {
        error:
          'Cloudinary storage is not configured. Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.',
        code: 'CLOUDINARY_NOT_CONFIGURED',
      },
      { status: 503 }
    );
  }

  try {
    const contentType = request.headers.get('content-type') || '';
    let sourceBuffer;
    let sourceMime = 'image/jpeg';
    let fileName = 'enhanced-image.png';
    let assetType = 'STUDENT_PHOTO';
    let preset = 'portrait';
    let originalUrl = null;
    let posterId = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!file || typeof file.arrayBuffer !== 'function') {
        return NextResponse.json({ error: 'No image file supplied.' }, { status: 400 });
      }
      sourceBuffer = Buffer.from(await file.arrayBuffer());
      sourceMime = file.type || 'image/jpeg';
      fileName = file.name || 'photo.jpg';
      assetType = String(formData.get('assetType') || 'STUDENT_PHOTO').toUpperCase();
      preset = String(formData.get('preset') || 'portrait');
      posterId = formData.get('posterId') ? String(formData.get('posterId')) : null;
    } else {
      const body = await request.json();
      preset = body?.preset || 'portrait';
      const assetId = body?.assetId ? String(body.assetId) : '';
      const imageUrl = body?.imageUrl ? String(body.imageUrl) : '';

      let targetUrl = '';
      if (assetId) {
        const existing = await prisma.uploadedAsset.findUnique({ where: { id: assetId } });
        if (!existing) {
          return NextResponse.json({ error: 'Asset not found.' }, { status: 404 });
        }
        if (
          existing.ownerId !== user.id &&
          !existing.isReusableBranding &&
          user.role !== 'ADMIN'
        ) {
          return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
        }
        targetUrl = existing.secureUrl;
        fileName = existing.fileName;
        assetType = existing.assetType;
        sourceMime = existing.mimeType;
        posterId = existing.posterId;
      } else if (imageUrl && imageUrl.startsWith('https://res.cloudinary.com/')) {
        targetUrl = imageUrl;
      } else {
        return NextResponse.json(
          { error: 'Provide a valid Cloudinary assetId or file to enhance.' },
          { status: 400 }
        );
      }

      originalUrl = targetUrl;
      const fetched = await fetch(targetUrl);
      if (!fetched.ok) {
        return NextResponse.json(
          { error: 'Could not download source image from Cloudinary.' },
          { status: 502 }
        );
      }
      sourceBuffer = Buffer.from(await fetched.arrayBuffer());
      sourceMime = fetched.headers.get('content-type') || sourceMime;
    }

    const enhanced = await enhanceImageBuffer({
      buffer: sourceBuffer,
      mimeType: sourceMime,
      preset,
    });

    const folder = `rixa-poster-studio/users/${user.id}/enhanced`;
    const cloudResult = await uploadBufferToCloudinary({
      buffer: enhanced.buffer,
      folder,
      format: enhanced.format,
      mimeType: enhanced.mimeType,
    });

    const cleanName = `enhanced-${String(fileName).replace(/\.[^.]+$/, '').slice(0, 140)}.${
      enhanced.format === 'jpeg' ? 'jpg' : enhanced.format || 'png'
    }`;

    const asset = await prisma.uploadedAsset.create({
      data: {
        ownerId: user.id,
        posterId,
        assetType: [
          'STUDENT_PHOTO',
          'STAFF_PHOTO',
          'GROUP_PHOTO',
          'COLLEGE_LOGO',
          'DEPARTMENT_LOGO',
          'COMPANY_LOGO',
          'SIGNATURE',
          'BACKGROUND',
          'GRAPHIC',
        ].includes(assetType)
          ? assetType
          : 'OTHER',
        fileName: cleanName,
        mimeType: enhanced.mimeType,
        fileSize: enhanced.buffer.length,
        width: enhanced.width || cloudResult.width || null,
        height: enhanced.height || cloudResult.height || null,
        cloudinaryPublicId: cloudResult.public_id,
        url: cloudResult.url,
        secureUrl: cloudResult.secure_url,
        isReusableBranding: false,
      },
    });

    return NextResponse.json({
      asset,
      originalUrl,
      enhancementMeta: enhanced.statsSummary,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Image enhancement failed.' },
      { status: 500 }
    );
  }
}
