import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth, requireApiAdmin } from '@/lib/auth-guards';

const updateSchoolSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  code: z.string().trim().max(24).optional().nullable(),
  description: z.string().trim().max(400).optional().nullable(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function GET(request, { params }) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const school = await prisma.school.findUnique({
    where: { id },
    include: { departments: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] } },
  });
  if (!school) {
    return NextResponse.json({ error: 'School not found.' }, { status: 404 });
  }
  return NextResponse.json({ school });
}

export async function PATCH(request, { params }) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = updateSchoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update data.' },
        { status: 400 }
      );
    }

    const school = await prisma.school.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ school });
  } catch (err) {
    if (err?.code === 'P2002') {
      return NextResponse.json({ error: 'School name or code already exists.' }, { status: 409 });
    }
    if (err?.code === 'P2025') {
      return NextResponse.json({ error: 'School not found.' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message || 'Failed to update school.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const counts = await prisma.school.findUnique({
      where: { id },
      select: { _count: { select: { departments: true, requests: true } } },
    });

    if (!counts) {
      return NextResponse.json({ error: 'School not found.' }, { status: 404 });
    }

    if (counts._count.requests > 0 || counts._count.departments > 0) {
      return NextResponse.json(
        {
          error:
            'Cannot delete a school that has associated departments or historical requests. Disable the school instead to preserve records.',
        },
        { status: 409 }
      );
    }

    await prisma.school.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to delete school.' }, { status: 500 });
  }
}
