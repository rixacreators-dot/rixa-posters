import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth-guards';

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(100),
  role: z.enum(['STAFF', 'HOD', 'DEAN', 'ADMIN']).default('STAFF'),
  schoolId: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const users = await prisma.user.findMany({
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
        school: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        _count: { select: { posters: true } },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    });
    return NextResponse.json({ users });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to load users.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid user data.' },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const passwordHash = await bcrypt.hash(parsed.data.password, 12);

    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash,
        role: parsed.data.role,
        schoolId: parsed.data.schoolId || null,
        departmentId: parsed.data.departmentId || null,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        schoolId: true,
        departmentId: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    if (err?.code === 'P2002') {
      return NextResponse.json({ error: 'A user with this email already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: err.message || 'Failed to create user.' }, { status: 500 });
  }
}
