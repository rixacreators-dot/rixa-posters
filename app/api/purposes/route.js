import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth, requireApiAdmin } from '@/lib/auth-guards';
import { enrichPurposeFields } from '@/lib/poster/purpose-fields';

const fieldItemSchema = z.object({
  key: z.string().trim().min(1).max(60),
  label: z.string().trim().min(1).max(120),
  type: z.enum(['text', 'textarea']).default('text'),
  required: z.boolean().default(false),
  placeholder: z.string().optional(),
});

const createPurposeSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(400).optional().nullable(),
  audienceCategoryId: z.string().min(1),
  fieldsConfig: z.array(fieldItemSchema).optional().default([]),
  sortOrder: z.number().int().optional().default(0),
});

export async function GET(request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const audienceCategoryId = searchParams.get('audienceCategoryId');
  const audienceSlug = searchParams.get('audienceSlug');
  const includeInactive = searchParams.get('includeInactive') === 'true';

  const where = {};
  if (audienceCategoryId) where.audienceCategoryId = audienceCategoryId;
  if (audienceSlug) where.audienceCategory = { slug: audienceSlug };
  if (!includeInactive) where.isActive = true;

  try {
    const purposes = await prisma.posterPurpose.findMany({
      where,
      include: {
        audienceCategory: { select: { id: true, slug: true, name: true } },
        _count: { select: { posters: true } },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    const enriched = purposes.map((p) => ({
      ...p,
      fieldsConfig: enrichPurposeFields(p, p.audienceCategory?.slug),
    }));
    return NextResponse.json({ purposes: enriched });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to load purposes.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createPurposeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid purpose data.' },
        { status: 400 }
      );
    }

    const slug = (
      parsed.data.slug ||
      parsed.data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    ).slice(0, 120);

    const purpose = await prisma.posterPurpose.create({
      data: {
        name: parsed.data.name,
        slug,
        description: parsed.data.description || null,
        audienceCategoryId: parsed.data.audienceCategoryId,
        fieldsConfig: parsed.data.fieldsConfig,
        sortOrder: parsed.data.sortOrder,
        isActive: true,
      },
      include: {
        audienceCategory: { select: { id: true, slug: true, name: true } },
      },
    });
    return NextResponse.json({ purpose }, { status: 201 });
  } catch (err) {
    if (err?.code === 'P2002') {
      return NextResponse.json(
        { error: 'A purpose with that slug already exists for this audience.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: err.message || 'Failed to create purpose.' }, { status: 500 });
  }
}
