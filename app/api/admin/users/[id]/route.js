import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth-guards';

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['STAFF', 'HOD', 'DEAN', 'ADMIN']).optional(),
  isActive: z.boolean().optional(),
  schoolId: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  newPassword: z.string().min(8).max(100).optional(),
});

export async function PATCH(request, { params }) {
  const { user: currentUser, errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid user update.' },
        { status: 400 }
      );
    }

    if (id === currentUser.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: 'You cannot deactivate your own active Admin account.' },
        { status: 400 }
      );
    }

    const updateData = {};
    if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
    if (parsed.data.role !== undefined) updateData.role = parsed.data.role;
    if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;
    if (parsed.data.schoolId !== undefined) updateData.schoolId = parsed.data.schoolId || null;
    if (parsed.data.departmentId !== undefined) updateData.departmentId = parsed.data.departmentId || null;
    if (parsed.data.newPassword) {
      updateData.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        schoolId: true,
        departmentId: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to update user.' }, { status: 500 });
  }
}
