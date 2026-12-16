import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { readPrivateFileBuffer, sanitizeFileName } from '@/lib/storage';

export async function GET(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { kind, id } = await params;
  const { searchParams } = new URL(request.url);
  const isDownload = searchParams.get('download') === '1' || searchParams.get('download') === 'true';

  try {
    let record = null;
    let ownerId = null;

    if (kind === 'attachment') {
      const att = await prisma.requestAttachment.findUnique({
        where: { id },
        include: { request: { select: { requesterId: true } } },
      });
      if (att) {
        record = att;
        ownerId = att.request?.requesterId || att.uploadedById;
      }
    } else if (kind === 'deliverable') {
      const file = await prisma.deliverableFile.findUnique({
        where: { id },
        include: {
          deliverable: {
            include: { request: { select: { requesterId: true } } },
          },
        },
      });
      if (file) {
        record = file;
        ownerId = file.deliverable?.request?.requesterId;
      }
    } else {
      return NextResponse.json({ error: 'Invalid file resource type.' }, { status: 400 });
    }

    if (!record) {
      return NextResponse.json({ error: 'File not found.' }, { status: 404 });
    }

    if (ownerId !== user.id && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'You do not have access to this file.' }, { status: 403 });
    }

    const buffer = await readPrivateFileBuffer({
      storageProvider: record.storageProvider,
      storageKey: record.storageKey,
      resourceType: record.resourceType,
      deliveryType: record.deliveryType,
    });

    const safeName = sanitizeFileName(record.fileName || 'file');
    const disposition = isDownload ? 'attachment' : 'inline';

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': record.mimeType || 'application/octet-stream',
        'Content-Length': String(buffer.length),
        'Content-Disposition': `${disposition}; filename="${safeName}"`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Unable to retrieve file.' },
      { status: 500 }
    );
  }
}
