import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { REQUEST_STATUS_MAP } from '@/lib/request-config';
import { attachmentMetaSchema } from '@/lib/request-helpers';
import { sendPortalNotification } from '@/lib/notifications';

const adminPatchSchema = z.object({
  action: z
    .enum(['update_status', 'assign_designer', 'request_info', 'add_note'])
    .default('update_status'),
  status: z
    .enum([
      'SUBMITTED',
      'UNDER_REVIEW',
      'NEED_MORE_INFO',
      'IN_DESIGN',
      'REVISION_REQUESTED',
      'COMPLETED',
    ])
    .optional(),
  assignedDesignerId: z.string().nullable().optional(),
  message: z.string().trim().max(3000).optional(),
  isInternal: z.boolean().optional().default(false),
});

const requesterReplySchema = z.object({
  action: z.literal('requester_reply'),
  message: z.string().trim().min(1, 'Please enter your response.').max(3000),
  attachments: z.array(attachmentMetaSchema).max(15).optional().default([]),
});

async function loadFullRequest(id, isAdmin) {
  return prisma.posterRequest.findUnique({
    where: { id },
    include: {
      school: { select: { id: true, name: true, code: true } },
      department: { select: { id: true, name: true, code: true } },
      requester: { select: { id: true, name: true, username: true, email: true, role: true, designation: true, phone: true } },
      assignedDesigner: { select: { id: true, name: true, email: true, role: true } },
      attachments: {
        orderBy: { createdAt: 'asc' },
      },
      statusHistory: {
        include: {
          actor: { select: { id: true, name: true, role: true } },
        },
        orderBy: { createdAt: 'asc' },
      },
      messages: {
        where: isAdmin ? {} : { isInternal: false },
        include: {
          author: { select: { id: true, name: true, role: true } },
        },
        orderBy: { createdAt: 'asc' },
      },
      deliverables: {
        include: {
          uploadedBy: { select: { id: true, name: true } },
          files: { orderBy: { createdAt: 'asc' } },
          revisionRequest: { select: { id: true, reason: true, createdAt: true } },
        },
        orderBy: { versionNumber: 'desc' },
      },
      revisions: {
        include: {
          requestedBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
      },
    },
  });
}

export async function GET(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const posterRequest = await loadFullRequest(id, user.role === 'ADMIN');

  if (!posterRequest) {
    return NextResponse.json({ error: 'Poster request not found.' }, { status: 404 });
  }

  if (posterRequest.requesterId !== user.id && user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'You do not have permission to view this request.' }, { status: 403 });
  }

  return NextResponse.json({ request: posterRequest });
}

export async function PATCH(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;

  try {
    const existing = await prisma.posterRequest.findUnique({
      where: { id },
      include: {
        requester: { select: { id: true, name: true, email: true } },
        _count: { select: { deliverables: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Poster request not found.' }, { status: 404 });
    }

    const body = await request.json();

    // Requester response to "Need More Information"
    if (body?.action === 'requester_reply') {
      if (existing.requesterId !== user.id && user.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
      }
      const parsed = requesterReplySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Invalid reply.' },
          { status: 400 }
        );
      }

      const nextStatus = existing.status === 'NEED_MORE_INFO' ? 'UNDER_REVIEW' : existing.status;

      await prisma.$transaction(async (tx) => {
        if (parsed.data.attachments.length > 0) {
          await tx.requestAttachment.createMany({
            data: parsed.data.attachments.map((att) => ({
              requestId: existing.id,
              uploadedById: user.id,
              category: att.category,
              fileName: att.fileName,
              mimeType: att.mimeType,
              fileSize: att.fileSize,
              width: att.width || null,
              height: att.height || null,
              storageProvider: att.storageProvider,
              storageKey: att.storageKey,
              resourceType: att.resourceType,
              deliveryType: att.deliveryType,
            })),
          });
        }

        await tx.requestMessage.create({
          data: {
            requestId: existing.id,
            authorId: user.id,
            messageType: 'REQUESTER_RESPONSE',
            isInternal: false,
            body: parsed.data.message,
          },
        });

        if (nextStatus !== existing.status) {
          await tx.posterRequest.update({
            where: { id: existing.id },
            data: { status: nextStatus },
          });
        }

        await tx.requestStatusHistory.create({
          data: {
            requestId: existing.id,
            actorId: user.id,
            eventType: 'REQUESTER_REPLIED',
            fromStatus: existing.status,
            toStatus: nextStatus,
            title: 'Requester provided additional details',
            description: parsed.data.message,
          },
        });
      });

      const updated = await loadFullRequest(id, user.role === 'ADMIN');
      return NextResponse.json({ request: updated });
    }

    // All other updates require RIXA Admin role
    if (user.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only RIXA Admins can update request status or assignments.' },
        { status: 403 }
      );
    }

    const parsed = adminPatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update payload.' },
        { status: 400 }
      );
    }

    const { action, status, assignedDesignerId, message, isInternal } = parsed.data;

    if (action === 'assign_designer') {
      let designer = null;
      if (assignedDesignerId) {
        designer = await prisma.user.findFirst({
          where: {
            id: assignedDesignerId,
            isActive: true,
            OR: [{ role: 'ADMIN' }, { isRixaDesigner: true }],
          },
          select: { id: true, name: true },
        });
        if (!designer) {
          return NextResponse.json(
            { error: 'Selected RIXA designer was not found or is inactive.' },
            { status: 400 }
          );
        }
      }

      const nextStatus =
        existing.status === 'SUBMITTED' && designer ? 'UNDER_REVIEW' : existing.status;

      await prisma.$transaction(async (tx) => {
        await tx.posterRequest.update({
          where: { id: existing.id },
          data: {
            assignedDesignerId: designer ? designer.id : null,
            status: nextStatus,
          },
        });
        await tx.requestStatusHistory.create({
          data: {
            requestId: existing.id,
            actorId: user.id,
            eventType: 'DESIGNER_ASSIGNED',
            fromStatus: existing.status,
            toStatus: nextStatus,
            title: designer ? `Assigned to ${designer.name}` : 'Designer unassigned',
            description: designer
              ? `RIXA Admin ${user.name} assigned this request to ${designer.name}.`
              : `RIXA Admin ${user.name} cleared the designer assignment.`,
          },
        });
      });

      const updated = await loadFullRequest(id, true);
      return NextResponse.json({ request: updated });
    }

    if (action === 'request_info') {
      if (!message) {
        return NextResponse.json(
          { error: 'Please specify what additional information is needed from the requester.' },
          { status: 400 }
        );
      }

      await prisma.$transaction(async (tx) => {
        await tx.posterRequest.update({
          where: { id: existing.id },
          data: { status: 'NEED_MORE_INFO' },
        });
        await tx.requestMessage.create({
          data: {
            requestId: existing.id,
            authorId: user.id,
            messageType: 'ADMIN_INFO_REQUEST',
            isInternal: false,
            body: message,
          },
        });
        await tx.requestStatusHistory.create({
          data: {
            requestId: existing.id,
            actorId: user.id,
            eventType: 'INFO_REQUESTED',
            fromStatus: existing.status,
            toStatus: 'NEED_MORE_INFO',
            title: 'Additional information requested',
            description: message,
          },
        });
      });

      await sendPortalNotification({
        to: existing.requester.email,
        subject: `[RIXA Posters] Information Needed: ${existing.requestNumber}`,
        heading: 'RIXA Design Team requested additional information',
        requestNumber: existing.requestNumber,
        requestId: existing.id,
        bodyLines: [
          `Poster Title: ${existing.posterTitle}`,
          `Message from RIXA Team: ${message}`,
          'Please sign in to RIXA Posters to reply and attach any missing files.',
        ],
      });

      const updated = await loadFullRequest(id, true);
      return NextResponse.json({ request: updated });
    }

    if (action === 'add_note') {
      if (!message) {
        return NextResponse.json({ error: 'Note message cannot be empty.' }, { status: 400 });
      }
      await prisma.$transaction(async (tx) => {
        await tx.requestMessage.create({
          data: {
            requestId: existing.id,
            authorId: user.id,
            messageType: isInternal ? 'INTERNAL_NOTE' : 'NOTE',
            isInternal: Boolean(isInternal),
            body: message,
          },
        });
        if (!isInternal) {
          await tx.requestStatusHistory.create({
            data: {
              requestId: existing.id,
              actorId: user.id,
              eventType: 'NOTE_ADDED',
              title: 'Update note from RIXA design team',
              description: message,
            },
          });
        }
      });

      const updated = await loadFullRequest(id, true);
      return NextResponse.json({ request: updated });
    }

    // update_status
    if (!status) {
      return NextResponse.json({ error: 'Target status is required.' }, { status: 400 });
    }

    if (status === 'COMPLETED' && existing._count.deliverables === 0) {
      return NextResponse.json(
        {
          error:
            'Please upload at least one final poster deliverable (PNG, JPG, or PDF) before marking the request as Completed.',
        },
        { status: 400 }
      );
    }

    const statusLabel = REQUEST_STATUS_MAP[status]?.label || status;
    const fromLabel = REQUEST_STATUS_MAP[existing.status]?.label || existing.status;

    await prisma.$transaction(async (tx) => {
      await tx.posterRequest.update({
        where: { id: existing.id },
        data: {
          status,
          completedAt: status === 'COMPLETED' ? new Date() : existing.completedAt,
        },
      });
      await tx.requestStatusHistory.create({
        data: {
          requestId: existing.id,
          actorId: user.id,
          eventType: status === 'COMPLETED' ? 'REQUEST_COMPLETED' : 'STATUS_CHANGED',
          fromStatus: existing.status,
          toStatus: status,
          title:
            status === 'COMPLETED'
              ? 'Request marked as Completed'
              : `Status updated to ${statusLabel}`,
          description:
            message || `Status changed from ${fromLabel} to ${statusLabel} by ${user.name}.`,
        },
      });
    });

    if (status !== existing.status) {
      await sendPortalNotification({
        to: existing.requester.email,
        subject: `[RIXA Posters] ${existing.requestNumber} — ${statusLabel}`,
        heading:
          status === 'COMPLETED'
            ? 'Your completed poster is ready to download!'
            : `Poster request status updated: ${statusLabel}`,
        requestNumber: existing.requestNumber,
        requestId: existing.id,
        bodyLines: [
          `Poster Title: ${existing.posterTitle}`,
          `Current Status: ${statusLabel}`,
          message ? `Note: ${message}` : '',
        ].filter(Boolean),
      });
    }

    const updated = await loadFullRequest(id, true);
    return NextResponse.json({ request: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to update poster request.' },
      { status: 500 }
    );
  }
}
