import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth-guards';

const fieldItemSchema = z.object({
  key: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(120),
  type: z.enum(['text', 'textarea']).default('text'),
  required: z.boolean().default(false),
  placeholder: z.string().optional(),
});

const updatePurposeSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).optional().nullable(),
  audienceCategoryId: z.string().min(1).optional(),
  fieldsConfig: z.array(fieldItemSchema).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function PATCH(request, { params }) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = updatePurposeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid purpose update.' },
        { status: 400 }
      );
    }

    const purpose = await prisma.posterPurpose.update({
      where: { id },
      data: parsed.data,
      include: {
        audienceCategory: { select: { id: true, slug: true, name: true } },
      },
    });
    return NextResponse.json({ purpose });
  } catch (err) {
    if (err?.code === 'P2025') {
      return NextResponse.json({ error: 'Purpose not found.' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message || 'Failed to update purpose.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const purpose = await prisma.posterPurpose.findUnique({
      where: { id },
      select: { _count: { select: { posters: true } } },
    });
    if (!purpose) {
      return NextResponse.json({ error: 'Purpose not found.' }, { status: 404 });
    }
    if (purpose._count.posters > 0) {
      return NextResponse.json(
        {
          error:
            'Cannot delete purpose used by existing posters. Disable it instead to preserve historical records.',
        },
        { status: 409 }
      );
    }

    await prisma.posterPurpose.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to delete purpose.' }, { status: 500 });
  }
}
