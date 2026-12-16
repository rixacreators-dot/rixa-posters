import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { sendPortalNotification } from '@/lib/notifications';

const revisionSchema = z.object({
  reason: z.string().trim().min(5, 'Please describe what needs to be revised.').max(2000),
});

export async function POST(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;

  try {
    const existing = await prisma.posterRequest.findUnique({
      where: { id },
      include: {
        assignedDesigner: { select: { email: true, name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Poster request not found.' }, { status: 404 });
    }

    if (existing.requesterId !== user.id && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    if (existing.currentDeliverableVersion === 0) {
      return NextResponse.json(
        { error: 'A revision can only be requested after a poster deliverable has been uploaded.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const parsed = revisionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid revision request.' },
        { status: 400 }
      );
    }

    const revision = await prisma.$transaction(async (tx) => {
      const rev = await tx.revisionRequest.create({
        data: {
          requestId: existing.id,
          requestedById: user.id,
          deliverableVersion: existing.currentDeliverableVersion,
          reason: parsed.data.reason,
          status: 'OPEN',
        },
        include: {
          requestedBy: { select: { id: true, name: true } },
        },
      });

      await tx.posterRequest.update({
        where: { id: existing.id },
        data: { status: 'REVISION_REQUESTED' },
      });

      await tx.requestMessage.create({
        data: {
          requestId: existing.id,
          authorId: user.id,
          messageType: 'REVISION_NOTE',
          isInternal: false,
          body: parsed.data.reason,
        },
      });

      await tx.requestStatusHistory.create({
        data: {
          requestId: existing.id,
          actorId: user.id,
          eventType: 'REVISION_REQUESTED',
          fromStatus: existing.status,
          toStatus: 'REVISION_REQUESTED',
          title: `Revision requested on v${existing.currentDeliverableVersion}`,
          description: parsed.data.reason,
        },
      });

      return rev;
    });

    if (existing.assignedDesigner?.email) {
      await sendPortalNotification({
        to: existing.assignedDesigner.email,
        subject: `[RIXA Posters] Revision Requested: ${existing.requestNumber}`,
        heading: 'A requester has asked for a poster revision',
        requestNumber: existing.requestNumber,
        requestId: existing.id,
        bodyLines: [
          `Poster Title: ${existing.posterTitle}`,
          `Requested By: ${user.name}`,
          `Revision Feedback: ${parsed.data.reason}`,
        ],
      });
    }

    return NextResponse.json({ revision, status: 'REVISION_REQUESTED' }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to submit revision request.' },
      { status: 500 }
    );
  }
}
