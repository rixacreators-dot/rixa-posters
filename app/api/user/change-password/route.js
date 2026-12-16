import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { hashPassword, validatePasswordPolicy, verifyPassword } from '@/lib/password';

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(8).max(100),
});

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth({ allowMustChangePassword: true });
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid password payload.' },
        { status: 400 }
      );
    }

    const policy = validatePasswordPolicy(parsed.data.newPassword);
    if (!policy.valid) {
      return NextResponse.json({ error: policy.message }, { status: 400 });
    }

    if (parsed.data.currentPassword === parsed.data.newPassword) {
      return NextResponse.json(
        { error: 'New password must be different from your current temporary password.' },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, passwordHash: true, isActive: true },
    });

    if (!dbUser || !dbUser.isActive || !dbUser.passwordHash) {
      return NextResponse.json(
        { error: 'Password change is not available for this account.' },
        { status: 400 }
      );
    }

    const validCurrent = await verifyPassword(parsed.data.currentPassword, dbUser.passwordHash);
    if (!validCurrent) {
      return NextResponse.json(
        { error: 'Current password is incorrect.' },
        { status: 400 }
      );
    }

    const nextHash = await hashPassword(parsed.data.newPassword);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: nextHash,
        mustChangePassword: false,
        passwordUpdatedAt: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    return NextResponse.json({ updated: true, mustChangePassword: false });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to update password.' },
      { status: 500 }
    );
  }
}
