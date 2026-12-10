import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';

const versionActionSchema = z.object({
  action: z.enum(['snapshot', 'restore']),
  versionId: z.string().optional(),
  label: z.string().trim().max(120).optional(),
  changeSummary: z.string().trim().max(300).optional(),
});

export async function GET(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const poster = await prisma.poster.findUnique({
    where: { id },
    select: { id: true, ownerId: true },
  });
  if (!poster) {
    return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
  }
  if (poster.ownerId !== user.id && user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  const versions = await prisma.posterVersion.findMany({
    where: { posterId: id },
    include: { createdBy: { select: { id: true, name: true, role: true } } },
    orderBy: { versionNumber: 'desc' },
  });
  return NextResponse.json({ versions });
}

export async function POST(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const poster = await prisma.poster.findUnique({ where: { id } });
  if (!poster) {
    return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
  }
  if (poster.ownerId !== user.id && user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = versionActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid version request.' },
        { status: 400 }
      );
    }

    const latest = await prisma.posterVersion.findFirst({
      where: { posterId: id },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });
    const nextNumber = (latest?.versionNumber || 0) + 1;

    if (parsed.data.action === 'restore') {
      if (!parsed.data.versionId) {
        return NextResponse.json({ error: 'versionId is required to restore.' }, { status: 400 });
      }
      const targetVersion = await prisma.posterVersion.findFirst({
        where: { id: parsed.data.versionId, posterId: id },
      });
      if (!targetVersion) {
        return NextResponse.json({ error: 'Target version not found.' }, { status: 404 });
      }

      const [updatedPoster, restoredVersion] = await prisma.$transaction([
        prisma.poster.update({
          where: { id },
          data: {
            canvasJson: targetVersion.canvasJson,
            designPreferences: targetVersion.designPreferences,
            thumbnailUrl: targetVersion.thumbnailUrl,
          },
        }),
        prisma.posterVersion.create({
          data: {
            posterId: id,
            versionNumber: nextNumber,
            label: `Restored from v${targetVersion.versionNumber}`,
            canvasJson: targetVersion.canvasJson,
            designPreferences: targetVersion.designPreferences,
            thumbnailUrl: targetVersion.thumbnailUrl,
            changeSummary: `Restored snapshot v${targetVersion.versionNumber}`,
            createdById: user.id,
          },
        }),
      ]);

      return NextResponse.json({ poster: updatedPoster, version: restoredVersion });
    }

    const snapshot = await prisma.posterVersion.create({
      data: {
        posterId: id,
        versionNumber: nextNumber,
        label: parsed.data.label || `Snapshot v${nextNumber}`,
        canvasJson: poster.canvasJson,
        designPreferences: poster.designPreferences,
        thumbnailUrl: poster.thumbnailUrl,
        changeSummary: parsed.data.changeSummary || 'Manual version snapshot',
        createdById: user.id,
      },
    });

    return NextResponse.json({ version: snapshot }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to process version.' }, { status: 500 });
  }
}
