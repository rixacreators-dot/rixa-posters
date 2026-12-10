import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth, requireApiAdmin } from '@/lib/auth-guards';

const updateTemplateSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(400).optional().nullable(),
  category: z.string().trim().min(2).max(80).optional(),
  audienceCategoryId: z.string().optional().nullable(),
  purposeId: z.string().optional().nullable(),
  designStyle: z.string().trim().max(60).optional(),
  previewUrl: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  canvasJson: z.record(z.any()).optional(),
});

export async function GET(request, { params }) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const template = await prisma.posterTemplate.findUnique({
    where: { id },
    include: { audienceCategory: true, purpose: true },
  });
  if (!template) {
    return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
  }
  return NextResponse.json({ template });
}

export async function PATCH(request, { params }) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = updateTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid template update.' },
        { status: 400 }
      );
    }

    const template = await prisma.posterTemplate.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ template });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to update template.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const tpl = await prisma.posterTemplate.findUnique({
      where: { id },
      select: { _count: { select: { posters: true } } },
    });
    if (!tpl) {
      return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
    }
    if (tpl._count.posters > 0) {
      return NextResponse.json(
        { error: 'Template is referenced by existing posters. Deactivate it instead.' },
        { status: 409 }
      );
    }
    await prisma.posterTemplate.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to delete template.' }, { status: 500 });
  }
}
