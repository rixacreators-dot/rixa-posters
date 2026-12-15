import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { resolveDimensions } from '@/lib/poster/dimensions';

const createPosterSchema = z.object({
  title: z.string().trim().min(1).max(200),
  schoolId: z.string().min(1),
  departmentId: z.string().min(1),
  audienceCategoryId: z.string().min(1),
  purposeId: z.string().min(1),
  templateId: z.string().optional().nullable(),
  detailsData: z.record(z.any()).optional().default({}),
  designPreferences: z.record(z.any()).optional().default({}),
  dimensions: z.record(z.any()).optional().default({}),
  canvasJson: z.record(z.any()).optional(),
  status: z.enum(['DRAFT', 'SAVED', 'ARCHIVED']).optional().default('DRAFT'),
  aiProvider: z.string().optional().nullable(),
  assetReferences: z.array(z.any()).optional().default([]),
});

export async function GET(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const limit = Math.min(50, Math.max(1, Number(searchParams.get('limit')) || 12));
  const search = (searchParams.get('search') || '').trim();
  const schoolId = searchParams.get('schoolId') || '';
  const departmentId = searchParams.get('departmentId') || '';
  const status = searchParams.get('status') || '';
  const scope = searchParams.get('scope') || 'mine';

  const where = {};
  if (scope !== 'all' || user.role !== 'ADMIN') {
    where.ownerId = user.id;
  }
  if (schoolId) where.schoolId = schoolId;
  if (departmentId) where.departmentId = departmentId;
  if (status && ['DRAFT', 'SAVED', 'ARCHIVED'].includes(status)) {
    where.status = status;
  }
  if (search) {
    where.title = { contains: search, mode: 'insensitive' };
  }

  try {
    const [total, posters] = await Promise.all([
      prisma.poster.count({ where }),
      prisma.poster.findMany({
        where,
        select: {
          id: true,
          title: true,
          status: true,
          thumbnailUrl: true,
          dimensions: true,
          canvasJson: true,
          createdAt: true,
          updatedAt: true,
          school: { select: { id: true, name: true, code: true } },
          department: { select: { id: true, name: true, code: true } },
          audienceCategory: { select: { id: true, name: true, slug: true } },
          purpose: { select: { id: true, name: true, slug: true } },
          template: { select: { id: true, name: true } },
          owner: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: { updatedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    const slimmed = posters.map((p) => ({
      ...p,
      canvasJson: p.thumbnailUrl ? null : p.canvasJson,
    }));

    return NextResponse.json({
      posters: slimmed,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to fetch posters.' }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createPosterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid poster payload.' },
        { status: 400 }
      );
    }

    const dims = resolveDimensions(parsed.data.dimensions);
    let initialCanvas = parsed.data.canvasJson;

    if (!initialCanvas && parsed.data.templateId) {
      const tpl = await prisma.posterTemplate.findUnique({
        where: { id: parsed.data.templateId },
      });
      if (tpl) {
        initialCanvas = tpl.canvasJson;
        await prisma.posterTemplate.update({
          where: { id: tpl.id },
          data: { usageCount: { increment: 1 } },
        });
      }
    }

    if (!initialCanvas) {
      initialCanvas = {
        version: '7.0.0',
        width: dims.width,
        height: dims.height,
        background: '#FFFFFF',
        objects: [],
      };
    }

    const poster = await prisma.poster.create({
      data: {
        title: parsed.data.title,
        status: parsed.data.status,
        ownerId: user.id,
        schoolId: parsed.data.schoolId,
        departmentId: parsed.data.departmentId,
        audienceCategoryId: parsed.data.audienceCategoryId,
        purposeId: parsed.data.purposeId,
        templateId: parsed.data.templateId || null,
        detailsData: parsed.data.detailsData,
        designPreferences: parsed.data.designPreferences,
        dimensions: dims,
        canvasJson: initialCanvas,
        aiProvider: parsed.data.aiProvider || null,
        assetReferences: parsed.data.assetReferences,
        versions: {
          create: {
            versionNumber: 1,
            label: 'Initial Creation',
            canvasJson: initialCanvas,
            designPreferences: parsed.data.designPreferences,
            changeSummary: 'Initial poster created',
            createdById: user.id,
          },
        },
      },
      include: {
        school: true,
        department: true,
        audienceCategory: true,
        purpose: true,
      },
    });

    return NextResponse.json({ poster }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to create poster.' }, { status: 500 });
  }
}
