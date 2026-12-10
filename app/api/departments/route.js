import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth, requireApiAdmin } from '@/lib/auth-guards';

const createDeptSchema = z.object({
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().max(24).optional().nullable(),
  description: z.string().trim().max(400).optional().nullable(),
  logoUrl: z.string().url().optional().nullable().or(z.literal('')),
  schoolId: z.string().min(1),
  sortOrder: z.number().int().optional().default(0),
});

export async function GET(request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const schoolId = searchParams.get('schoolId');
  const includeInactive = searchParams.get('includeInactive') === 'true';

  const where = {};
  if (schoolId) where.schoolId = schoolId;
  if (!includeInactive) where.isActive = true;

  try {
    const departments = await prisma.department.findMany({
      where,
      include: {
        school: { select: { id: true, name: true, isActive: true } },
        _count: { select: { posters: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return NextResponse.json({ departments });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to load departments.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createDeptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid department data.' },
        { status: 400 }
      );
    }

    const department = await prisma.department.create({
      data: {
        name: parsed.data.name,
        code: parsed.data.code || null,
        description: parsed.data.description || null,
        logoUrl: parsed.data.logoUrl || null,
        schoolId: parsed.data.schoolId,
        sortOrder: parsed.data.sortOrder,
        isActive: true,
      },
      include: {
        school: { select: { id: true, name: true } },
      },
    });
    return NextResponse.json({ department }, { status: 201 });
  } catch (err) {
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { error: 'Department already exists under this school.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message || 'Failed to create department.' }, { status: 500 });
  }
}
