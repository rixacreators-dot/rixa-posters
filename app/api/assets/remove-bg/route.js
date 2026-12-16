import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { checkRateLimit } from '@/lib/rate-limit';
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '@/lib/cloudinary';
import { enhanceImageBuffer } from '@/lib/image/enhance';
import { isServerBgRemovalConfigured, removeBackgroundServer } from '@/lib/image/bg-removal';

export const maxDuration = 45;

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  if (!isServerBgRemovalConfigured()) {
    return NextResponse.json({
      ok: false,
      serverConfigured: false,
      mode: 'client_neural',
      message:
        'REMOVE_BG_API_KEY is not configured; using built-in browser neural segmentation.',
    });
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { error: 'Cloudinary is not configured.', code: 'CLOUDINARY_NOT_CONFIGURED' },
      { status: 503 }
    );
  }

  const rl = checkRateLimit({ key: `bg-rm:${user.id}`, limit: 20, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const contentType = request.headers.get('content-type') || '';
    let buffer;
    let mimeType = 'image/jpeg';
    let fileName = 'person.png';
    let posterId = null;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file');
      if (!file || typeof file.arrayBuffer !== 'function') {
        return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
      }
      buffer = Buffer.from(await file.arrayBuffer());
      mimeType = file.type || 'image/jpeg';
      fileName = file.name || 'person.jpg';
    } else {
      const body = await request.json();
      const url = String(body?.imageUrl || '');
      if (!url.startsWith('https://res.cloudinary.com/')) {
        return NextResponse.json({ error: 'Invalid source image URL.' }, { status: 400 });
      }
      posterId = body?.posterId ? String(body.posterId) : null;
      const fetched = await fetch(url);
      if (!fetched.ok) {
        return NextResponse.json({ error: 'Unable to fetch source image.' }, { status: 502 });
      }
      buffer = Buffer.from(await fetched.arrayBuffer());
      mimeType = fetched.headers.get('content-type') || 'image/jpeg';
    }

    const cutout = await removeBackgroundServer({ buffer, mimeType, fileName });
    const enhancedCutout = await enhanceImageBuffer({
      buffer: cutout.buffer,
      mimeType: 'image/png',
      preset: 'portrait',
    });

    const cloudResult = await uploadBufferToCloudinary({
      buffer: enhancedCutout.buffer,
      folder: `rixa-poster-studio/users/${user.id}/cutouts`,
      format: 'png',
      mimeType: 'image/png',
    });

    const asset = await prisma.uploadedAsset.create({
      data: {
        ownerId: user.id,
        posterId,
        assetType: 'STUDENT_PHOTO',
        fileName: `cutout-${String(fileName).replace(/\.[^.]+$/, '')}.png`.slice(0, 180),
        mimeType: 'image/png',
        fileSize: enhancedCutout.buffer.length,
        width: enhancedCutout.width || cloudResult.width || null,
        height: enhancedCutout.height || cloudResult.height || null,
        cloudinaryPublicId: cloudResult.public_id,
        url: cloudResult.url,
        secureUrl: cloudResult.secure_url,
        isReusableBranding: false,
      },
    });

    return NextResponse.json({
      ok: true,
      serverConfigured: true,
      provider: cutout.provider,
      asset,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Background removal failed.' },
      { status: 500 }
    );
  }
}
