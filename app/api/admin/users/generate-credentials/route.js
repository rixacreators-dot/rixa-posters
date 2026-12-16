import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth-guards';
import { generateSecureTempPassword, generateUniqueUsername } from '@/lib/password';

const previewSchema = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.enum(['STAFF', 'HOD', 'DEAN', 'ADMIN']).default('STAFF'),
});

export async function POST(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = previewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Full name and role are required.' }, { status: 400 });
    }

    const [username, temporaryPassword] = await Promise.all([
      generateUniqueUsername(prisma, {
        fullName: parsed.data.name,
        role: parsed.data.role,
      }),
      Promise.resolve(generateSecureTempPassword(12)),
    ]);

    return NextResponse.json({ username, temporaryPassword });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Failed to generate credentials.' },
      { status: 500 }
    );
  }
}
