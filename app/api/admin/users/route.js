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

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Full Name must be at least 2 characters.').max(120),
  role: z.enum(['STAFF', 'HOD', 'DEAN', 'ADMIN']).default('STAFF'),
  schoolId: z.string().trim().optional().nullable(),
  departmentId: z.string().trim().optional().nullable(),
  designation: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z
    .string()
    .trim()
    .email('Invalid email format.')
    .max(180)
    .optional()
    .nullable()
    .or(z.literal('')),
  isRixaDesigner: z.boolean().optional().default(false),
  username: z.string().trim().min(3).max(60).optional(),
  temporaryPassword: z.string().min(8).max(100).optional(),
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

export async function GET(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const designersOnly = searchParams.get('designersOnly') === 'true';
  const search = (searchParams.get('search') || '').trim();
  const role = searchParams.get('role') || '';
  const schoolId = searchParams.get('schoolId') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const status = searchParams.get('status') || '';

  const where = {};
  if (designersOnly) {
    where.isActive = true;
    where.OR = [{ role: 'ADMIN' }, { isRixaDesigner: true }];
  }
  if (role && ['STAFF', 'HOD', 'DEAN', 'ADMIN'].includes(role)) {
    where.role = role;
  }
  if (schoolId) where.schoolId = schoolId;
  if (departmentId) where.departmentId = departmentId;
  if (status === 'active') where.isActive = true;
  if (status === 'inactive') where.isActive = false;

  if (search) {
    const searchFilter = [
      { name: { contains: search, mode: 'insensitive' } },
      { username: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
      { department: { name: { contains: search, mode: 'insensitive' } } },
    ];
    if (where.OR) {
      where.AND = [{ OR: where.OR }, { OR: searchFilter }];
      delete where.OR;
    } else {
      where.OR = searchFilter;
    }
  }

  try {
    const users = await prisma.user.findMany({
      where,
      select: SAFE_USER_SELECT,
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

    const { name, role, designation, phone, isRixaDesigner } = parsed.data;
    const email = parsed.data.email ? parsed.data.email.toLowerCase() : null;
    const schoolId = parsed.data.schoolId || null;
    const departmentId = schoolId ? parsed.data.departmentId || null : null;

    if (role !== 'ADMIN' && (!schoolId || !departmentId)) {
      return NextResponse.json(
        { error: 'School and Department are required for Staff, HOD, and Dean accounts.' },
        { status: 400 }
      );
    }

    if (schoolId && departmentId) {
      const dept = await prisma.department.findFirst({
        where: { id: departmentId, schoolId },
        select: { id: true },
      });
      if (!dept) {
        return NextResponse.json(
          { error: 'Selected department does not belong to the chosen school.' },
          { status: 400 }
        );
      }
    }

    let username = parsed.data.username ? normalizeUsername(parsed.data.username) : '';
    if (username) {
      const existingUsername = await prisma.user.findUnique({
        where: { username },
        select: { id: true },
      });
      if (existingUsername) {
        return NextResponse.json(
          { error: `Username "${username}" is already taken. Please regenerate credentials.` },
          { status: 409 }
        );
      }
    } else {
      username = await generateUniqueUsername(prisma, { fullName: name, role });
    }

    const temporaryPassword = parsed.data.temporaryPassword || generateSecureTempPassword(12);
    const passwordHash = await hashPassword(temporaryPassword);

    const user = await prisma.user.create({
      data: {
        name,
        username,
        email,
        passwordHash,
        mustChangePassword: true,
        passwordUpdatedAt: new Date(),
        authProvider: 'credentials',
        role,
        isRixaDesigner: role === 'ADMIN' ? true : Boolean(isRixaDesigner),
        designation: designation || null,
        phone: phone || null,
        schoolId,
        departmentId,
        isActive: true,
      },
      select: SAFE_USER_SELECT,
    });

    return NextResponse.json(
      {
        user,
        generatedCredentials: {
          name: user.name,
          username: user.username,
          temporaryPassword,
          role: user.role,
          schoolName: user.school?.name || null,
          departmentName: user.department?.name || null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err?.code === 'P2002') {
      const target = err?.meta?.target?.join(', ') || 'username or email';
      return NextResponse.json(
        { error: `A user with that ${target} already exists.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message || 'Failed to create user.' }, { status: 500 });
  }
}
