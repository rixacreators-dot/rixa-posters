import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { resolveDimensions } from '@/lib/poster/dimensions';

const createTemplateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(400).optional().nullable(),
  category: z.string().trim().min(2).max(80),
  audienceCategoryId: z.string().optional().nullable(),
  purposeId: z.string().optional().nullable(),
  dimensions: z.record(z.any()).optional().default({}),
  designStyle: z.string().trim().max(60).optional().default('Modern'),
  colorPalette: z.record(z.any()).optional().default({ primary: '#159BD0', secondary: '#F36C21' }),
  layoutStructure: z.record(z.any()).optional().default({}),
  canvasJson: z.record(z.any()),
  previewUrl: z.string().optional().nullable(),
});

export async function GET(request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const audienceCategoryId = searchParams.get('audienceCategoryId') || '';
  const purposeId = searchParams.get('purposeId') || '';
  const category = searchParams.get('category') || '';
  const includeInactive = searchParams.get('includeInactive') === 'true';

  const where = {};
  if (!includeInactive) where.isActive = true;
  if (audienceCategoryId) where.audienceCategoryId = audienceCategoryId;
  if (purposeId) where.purposeId = purposeId;
  if (category) where.category = category;

  try {
    const templates = await prisma.posterTemplate.findMany({
      where,
      include: {
        audienceCategory: { select: { id: true, name: true, slug: true } },
        purpose: { select: { id: true, name: true, slug: true } },
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: [{ usageCount: 'desc' }, { updatedAt: 'desc' }],
    });
    return NextResponse.json({ templates });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to load templates.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createTemplateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid template data.' },
        { status: 400 }
      );
    }

    const dims = resolveDimensions(parsed.data.dimensions);

    const template = await prisma.posterTemplate.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description || null,
        category: parsed.data.category,
        audienceCategoryId: parsed.data.audienceCategoryId || null,
        purposeId: parsed.data.purposeId || null,
        dimensions: dims,
        designStyle: parsed.data.designStyle,
        colorPalette: parsed.data.colorPalette,
        layoutStructure: parsed.data.layoutStructure,
        canvasJson: parsed.data.canvasJson,
        previewUrl: parsed.data.previewUrl || null,
        isActive: true,
        createdById: user.id,
      },
    });

    return NextResponse.json({ template }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to save template.' }, { status: 500 });
  }
}
