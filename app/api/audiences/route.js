import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth, requireApiAdmin } from '@/lib/auth-guards';

const createAudienceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(2).max(300),
  icon: z.string().trim().max(40).optional().default('Users'),
});

export async function GET(request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const includeInactive = searchParams.get('includeInactive') === 'true';

  const audiences = await prisma.audienceCategory.findMany({
    where: includeInactive ? {} : { isActive: true },
    include: {
      _count: { select: { purposes: true } },
    },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });
  return NextResponse.json({ audiences });
}

export async function POST(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createAudienceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid audience category.' },
        { status: 400 }
      );
    }

    const slug = (
      parsed.data.slug ||
      parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    ).slice(0, 80);

    const audience = await prisma.audienceCategory.create({
      data: {
        name: parsed.data.name,
        slug,
        description: parsed.data.description,
        icon: parsed.data.icon,
        isActive: true,
      },
    });
    return NextResponse.json({ audience }, { status: 201 });
  } catch (err) {
    if (err?.code === 'P2002') {
      return NextResponse.json({ error: 'Audience category already exists.' }, { status: 409 });
    }
    return NextResponse.json({ error: err.message || 'Failed to create audience.' }, { status: 500 });
  }
}
