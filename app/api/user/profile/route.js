import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';

const updateProfileSchema = z.object({
  schoolId: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  designation: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
});

export async function GET() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;
  return NextResponse.json({ user });
}

export async function PATCH(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid profile update.' },
        { status: 400 }
      );
    }

    const schoolId = parsed.data.schoolId || null;
    const departmentId = parsed.data.departmentId || null;

    if (departmentId && schoolId) {
      const dept = await prisma.department.findFirst({
        where: { id: departmentId, schoolId },
        select: { id: true },
      });
      if (!dept) {
        return NextResponse.json(
          { error: 'Selected department does not belong to the selected school.' },
          { status: 400 }
        );
      }
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        schoolId,
        departmentId: schoolId ? departmentId : null,
        designation: parsed.data.designation || null,
        phone: parsed.data.phone || null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        designation: true,
        phone: true,
        schoolId: true,
        departmentId: true,
        school: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to update profile.' }, { status: 500 });
  }
}
