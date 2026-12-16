import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth, requireApiAdmin } from '@/lib/auth-guards';

const createSchoolSchema = z.object({
  name: z.string().trim().min(2).max(150),
  code: z.string().trim().max(24).optional().nullable(),
  description: z.string().trim().max(400).optional().nullable(),
  sortOrder: z.number().int().optional().default(0),
});

export async function GET(request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const includeInactive = searchParams.get('includeInactive') === 'true';

  try {
    const schools = await prisma.school.findMany({
      where: includeInactive ? {} : { isActive: true },
      include: {
        _count: { select: { departments: true, requests: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return NextResponse.json({ schools });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to load schools.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createSchoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid school data.' },
        { status: 400 }
      );
    }

    const school = await prisma.school.create({
      data: {
        name: parsed.data.name,
        code: parsed.data.code || null,
        description: parsed.data.description || null,
        sortOrder: parsed.data.sortOrder,
        isActive: true,
      },
    });
    return NextResponse.json({ school }, { status: 201 });
  } catch (err) {
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A school with that name or code already exists.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message || 'Failed to create school.' }, { status: 500 });
  }
}
