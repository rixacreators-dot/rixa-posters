import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth-guards';
import {
  generateSecureTempPassword,
  generateUniqueUsername,
  hashPassword,
  normalizeUsername,
} from '@/lib/password';

const updateUserSchema = z.object({
  action: z.enum(['update', 'reset_password']).optional().default('update'),
  name: z.string().trim().min(2).max(120).optional(),
  username: z.string().trim().min(3).max(60).optional(),
  email: z
    .string()
    .trim()
    .email()
    .max(180)
    .optional()
    .nullable()
    .or(z.literal('')),
  role: z.enum(['STAFF', 'HOD', 'DEAN', 'ADMIN']).optional(),
  isActive: z.boolean().optional(),
  isRixaDesigner: z.boolean().optional(),
  designation: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  schoolId: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
});

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
  isActive: true,
  mustChangePassword: true,
  isRixaDesigner: true,
  designation: true,
  phone: true,
  schoolId: true,
  departmentId: true,
  lastLoginAt: true,
  passwordUpdatedAt: true,
  createdAt: true,
  school: { select: { id: true, name: true } },
  department: { select: { id: true, name: true } },
  _count: { select: { submittedRequests: true, assignedRequests: true } },
};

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

    const existing = await prisma.user.findUnique({
      where: { id },
      include: {
        school: { select: { name: true } },
        department: { select: { name: true } },
      },
    });

    if (!existing) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }

    if (parsed.data.action === 'reset_password') {
      const assignedUsername =
        existing.username ||
        (await generateUniqueUsername(prisma, {
          fullName: existing.name,
          role: existing.role,
        }));

      const temporaryPassword = generateSecureTempPassword(12);
      const passwordHash = await hashPassword(temporaryPassword);

      const updated = await prisma.user.update({
        where: { id },
        data: {
          username: assignedUsername,
          passwordHash,
          mustChangePassword: true,
          passwordUpdatedAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
        select: SAFE_USER_SELECT,
      });

      return NextResponse.json({
        user: updated,
        generatedCredentials: {
          name: updated.name,
          username: updated.username,
          temporaryPassword,
          role: updated.role,
          schoolName: updated.school?.name || null,
          departmentName: updated.department?.name || null,
        },
      });
    }

    if (id === currentUser.id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: 'You cannot deactivate your own active Admin account.' },
        { status: 400 }
      );
    }
    if (id === currentUser.id && parsed.data.role && parsed.data.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'You cannot remove your own ADMIN role while signed in.' },
        { status: 400 }
      );
    }

    const updateData = {};
    if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
    if (parsed.data.role !== undefined) updateData.role = parsed.data.role;
    if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;
    if (parsed.data.isRixaDesigner !== undefined) {
      updateData.isRixaDesigner = parsed.data.isRixaDesigner;
    }
    if (parsed.data.designation !== undefined) {
      updateData.designation = parsed.data.designation || null;
    }
    if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone || null;
    if (parsed.data.email !== undefined) {
      updateData.email = parsed.data.email ? parsed.data.email.toLowerCase() : null;
    }
    if (parsed.data.username !== undefined) {
      updateData.username = normalizeUsername(parsed.data.username);
    }
    if (parsed.data.schoolId !== undefined) {
      updateData.schoolId = parsed.data.schoolId || null;
      if (!updateData.schoolId) updateData.departmentId = null;
    }
    if (parsed.data.departmentId !== undefined && updateData.schoolId !== null) {
      updateData.departmentId = parsed.data.departmentId || null;
    }

    const user = await prisma.user.update({
      where: { id },
      data: updateData,
      select: SAFE_USER_SELECT,
    });

    return NextResponse.json({ user });
  } catch (err) {
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { error: 'That username or email is already in use by another account.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message || 'Failed to update user.' }, { status: 500 });
  }
}
