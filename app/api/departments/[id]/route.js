import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth-guards';

const updateDeptSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  code: z.string().trim().max(24).optional().nullable(),
  description: z.string().trim().max(400).optional().nullable(),
  logoUrl: z.string().url().optional().nullable().or(z.literal('')),
  schoolId: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function PATCH(request, { params }) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = updateDeptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid department update.' },
        { status: 400 }
      );
    }

    const data = { ...parsed.data };
    if (data.logoUrl === '') data.logoUrl = null;

    const department = await prisma.department.update({
      where: { id },
      data,
      include: { school: { select: { id: true, name: true } } },
    });
    return NextResponse.json({ department });
  } catch (err) {
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A department with this name already exists in the selected school.' },
        { status: 409 }
      );
    }
    if (err?.code === 'P2025') {
      return NextResponse.json({ error: 'Department not found.' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message || 'Failed to update department.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const dept = await prisma.department.findUnique({
      where: { id },
      select: { _count: { select: { posters: true } } },
    });
    if (!dept) {
      return NextResponse.json({ error: 'Department not found.' }, { status: 404 });
    }
    if (dept._count.posters > 0) {
      return NextResponse.json(
        {
          error:
            'Cannot delete department with historical posters. Disable it instead to keep poster history intact.',
        },
        { status: 409 }
      );
    }

    await prisma.department.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to delete department.' }, { status: 500 });
  }
}
