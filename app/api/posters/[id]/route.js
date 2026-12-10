import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';

const updatePosterSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  status: z.enum(['DRAFT', 'SAVED', 'ARCHIVED']).optional(),
  canvasJson: z.record(z.any()).optional(),
  designPreferences: z.record(z.any()).optional(),
  dimensions: z.record(z.any()).optional(),
  thumbnailUrl: z.string().max(500000).optional().nullable(),
  createVersion: z.boolean().optional().default(false),
  versionLabel: z.string().trim().max(120).optional(),
  changeSummary: z.string().trim().max(300).optional(),
});

async function findAuthorizedPoster(id, user) {
  const poster = await prisma.poster.findUnique({
    where: { id },
    include: {
      school: { select: { id: true, name: true, code: true } },
      department: { select: { id: true, name: true, code: true, logoUrl: true } },
      audienceCategory: { select: { id: true, name: true, slug: true } },
      purpose: { select: { id: true, name: true, slug: true } },
      template: { select: { id: true, name: true } },
      owner: { select: { id: true, name: true, email: true, role: true } },
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 25,
        select: {
          id: true,
          versionNumber: true,
          label: true,
          changeSummary: true,
          createdAt: true,
          createdBy: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!poster) return { poster: null, forbidden: false };
  if (poster.ownerId !== user.id && user.role !== 'ADMIN') {
    return { poster: null, forbidden: true };
  }
  return { poster, forbidden: false };
}

export async function GET(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const { poster, forbidden } = await findAuthorizedPoster(id, user);
  if (forbidden) {
    return NextResponse.json({ error: 'You do not have permission to access this poster.' }, { status: 403 });
  }
  if (!poster) {
    return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
  }
  return NextResponse.json({ poster });
}

export async function PATCH(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const { poster: existing, forbidden } = await findAuthorizedPoster(id, user);
  if (forbidden) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }
  if (!existing) {
    return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
  }

  try {
    const body = await request.json();
    const parsed = updatePosterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid poster update payload.' },
        { status: 400 }
      );
    }

    const updateData = {};
    if (parsed.data.title !== undefined) updateData.title = parsed.data.title;
    if (parsed.data.status !== undefined) updateData.status = parsed.data.status;
    if (parsed.data.canvasJson !== undefined) updateData.canvasJson = parsed.data.canvasJson;
    if (parsed.data.designPreferences !== undefined) {
      updateData.designPreferences = parsed.data.designPreferences;
    }
    if (parsed.data.dimensions !== undefined) updateData.dimensions = parsed.data.dimensions;
    if (parsed.data.thumbnailUrl !== undefined) updateData.thumbnailUrl = parsed.data.thumbnailUrl;

    const updated = await prisma.$transaction(async (tx) => {
      const savedPoster = await tx.poster.update({
        where: { id },
        data: updateData,
      });

      if (parsed.data.createVersion) {
        const latestVersion = await tx.posterVersion.findFirst({
          where: { posterId: id },
          orderBy: { versionNumber: 'desc' },
          select: { versionNumber: true },
        });
        const nextNum = (latestVersion?.versionNumber || 0) + 1;
        await tx.posterVersion.create({
          data: {
            posterId: id,
            versionNumber: nextNum,
            label: parsed.data.versionLabel || `Saved v${nextNum}`,
            canvasJson: parsed.data.canvasJson || existing.canvasJson,
            designPreferences: parsed.data.designPreferences || existing.designPreferences,
            thumbnailUrl: parsed.data.thumbnailUrl ?? existing.thumbnailUrl,
            changeSummary: parsed.data.changeSummary || 'Manual studio save',
            createdById: user.id,
          },
        });
      }

      return savedPoster;
    });

    return NextResponse.json({ poster: updated });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to update poster.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const { poster, forbidden } = await findAuthorizedPoster(id, user);
  if (forbidden) {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }
  if (!poster) {
    return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
  }

  try {
    await prisma.poster.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to delete poster.' }, { status: 500 });
  }
}
