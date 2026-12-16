import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth-guards';
import {
  isStorageConfigured,
  sanitizeFileName,
  storePrivateFile,
  validateFileBuffer,
} from '@/lib/storage';
import { sendPortalNotification } from '@/lib/notifications';

export async function POST(request, { params }) {
  const { user, errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;

  if (!isStorageConfigured()) {
    return NextResponse.json(
      {
        error:
          'File storage provider is not configured. Configure Cloudinary credentials before uploading deliverables.',
      },
      { status: 503 }
    );
  }

  try {
    const existing = await prisma.posterRequest.findUnique({
      where: { id },
      include: {
        requester: { select: { id: true, name: true, email: true } },
        revisions: { where: { status: 'OPEN' }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Poster request not found.' }, { status: 404 });
    }

    const formData = await request.formData();
    const rawFiles = formData.getAll('files');
    const singleFile = formData.get('file');
    const files = rawFiles.length > 0 ? rawFiles : singleFile ? [singleFile] : [];

    if (files.length === 0) {
      return NextResponse.json(
        { error: 'Please select at least one final poster file (PNG, JPG, or PDF).' },
        { status: 400 }
      );
    }

    const deliveryMessage = String(formData.get('deliveryMessage') || '').trim().slice(0, 2000);
    const versionLabel = String(formData.get('versionLabel') || '').trim().slice(0, 120);
    const markCompleted = formData.get('markCompleted') === 'true';

    const uploadedFilesMeta = [];
    for (const file of files) {
      if (!file || typeof file.arrayBuffer !== 'function') continue;
      const cleanName = sanitizeFileName(file.name || 'poster');
      const rawBuffer = Buffer.from(await file.arrayBuffer());

      const validated = await validateFileBuffer({
        buffer: rawBuffer,
        mimeType: file.type || '',
        fileName: cleanName,
        mode: 'deliverable',
      });

      const stored = await storePrivateFile({
        buffer: validated.processedBuffer,
        folder: `rixa-posters/deliverables/${existing.requestNumber}`,
        format: validated.format,
        mimeType: validated.mimeType,
        resourceType: validated.resourceType,
      });

      uploadedFilesMeta.push({
        fileName: cleanName,
        fileFormat: validated.fileFormat,
        mimeType: validated.mimeType,
        fileSize: validated.processedBuffer.length,
        width: validated.width || stored.width || null,
        height: validated.height || stored.height || null,
        storageProvider: stored.storageProvider,
        storageKey: stored.storageKey,
        resourceType: stored.resourceType,
        deliveryType: stored.deliveryType,
      });
    }

    if (uploadedFilesMeta.length === 0) {
      return NextResponse.json({ error: 'No valid deliverable files were provided.' }, { status: 400 });
    }

    const isRevisionUpload = existing.currentDeliverableVersion > 0;
    const openRevision = existing.revisions?.[0] || null;

    const result = await prisma.$transaction(async (tx) => {
      const nextVersion = existing.currentDeliverableVersion + 1;
      const computedLabel =
        versionLabel ||
        (nextVersion === 1 ? 'v1 — Final Poster Design' : `v${nextVersion} — Revised Design`);

      await tx.posterDeliverable.updateMany({
        where: { requestId: existing.id, isLatest: true },
        data: { isLatest: false },
      });

      const deliverable = await tx.posterDeliverable.create({
        data: {
          requestId: existing.id,
          versionNumber: nextVersion,
          versionLabel: computedLabel,
          uploadedById: user.id,
          deliveryMessage: deliveryMessage || null,
          isLatest: true,
          revisionRequestId: openRevision ? openRevision.id : null,
          files: {
            create: uploadedFilesMeta,
          },
        },
        include: {
          files: true,
          uploadedBy: { select: { id: true, name: true } },
        },
      });

      if (openRevision) {
        await tx.revisionRequest.updateMany({
          where: { requestId: existing.id, status: 'OPEN' },
          data: { status: 'RESOLVED', resolvedAt: new Date() },
        });
      }

      const nextStatus = markCompleted
        ? 'COMPLETED'
        : existing.status === 'REVISION_REQUESTED' ||
            existing.status === 'SUBMITTED' ||
            existing.status === 'UNDER_REVIEW'
          ? 'IN_DESIGN'
          : existing.status;

      await tx.posterRequest.update({
        where: { id: existing.id },
        data: {
          currentDeliverableVersion: nextVersion,
          status: nextStatus,
          completedAt: markCompleted ? new Date() : existing.completedAt,
        },
      });

      if (deliveryMessage) {
        await tx.requestMessage.create({
          data: {
            requestId: existing.id,
            authorId: user.id,
            messageType: 'DELIVERY_NOTE',
            isInternal: false,
            body: deliveryMessage,
          },
        });
      }

      await tx.requestStatusHistory.create({
        data: {
          requestId: existing.id,
          actorId: user.id,
          eventType: isRevisionUpload ? 'REVISED_POSTER_UPLOADED' : 'POSTER_UPLOADED',
          fromStatus: existing.status,
          toStatus: nextStatus,
          title: isRevisionUpload
            ? `Revised poster uploaded (${computedLabel})`
            : `Final poster uploaded (${computedLabel})`,
          description:
            deliveryMessage ||
            `${uploadedFilesMeta.length} deliverable file(s) uploaded by ${user.name}.`,
        },
      });

      if (markCompleted) {
        await tx.requestStatusHistory.create({
          data: {
            requestId: existing.id,
            actorId: user.id,
            eventType: 'REQUEST_COMPLETED',
            fromStatus: nextStatus,
            toStatus: 'COMPLETED',
            title: 'Request marked as Completed',
            description: 'Final poster deliverable is ready for requester download.',
          },
        });
      }

      return { deliverable, nextStatus };
    });

    if (markCompleted || isRevisionUpload) {
      await sendPortalNotification({
        to: existing.requester.email,
        subject: markCompleted
          ? `[RIXA Posters] Completed: ${existing.requestNumber}`
          : `[RIXA Posters] Updated Design Uploaded: ${existing.requestNumber}`,
        heading: markCompleted
          ? 'Your completed poster is ready to download!'
          : 'A revised poster version has been uploaded',
        requestNumber: existing.requestNumber,
        requestId: existing.id,
        bodyLines: [
          `Poster Title: ${existing.posterTitle}`,
          `Version: ${result.deliverable.versionLabel}`,
          deliveryMessage ? `Delivery Message: ${deliveryMessage}` : '',
        ].filter(Boolean),
      });
    }

    return NextResponse.json(
      { deliverable: result.deliverable, status: result.nextStatus },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to upload poster deliverable.' },
      { status: 400 }
    );
  }
}
