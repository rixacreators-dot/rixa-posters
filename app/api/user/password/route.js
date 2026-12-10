import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(100),
});

export async function PATCH(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = passwordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'New password must be at least 8 characters.' },
        { status: 400 }
      );
    }

    const record = await prisma.user.findUnique({ where: { id: user.id } });
    const match = await bcrypt.compare(parsed.data.currentPassword, record.passwordHash);
    if (!match) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return NextResponse.json({ updated: true });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to update password.' }, { status: 500 });
  }
}
