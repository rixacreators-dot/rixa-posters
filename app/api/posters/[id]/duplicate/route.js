import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';

export async function POST(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const source = await prisma.poster.findUnique({ where: { id } });
    if (!source) {
      return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    }
    if (source.ownerId !== user.id && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const copy = await prisma.poster.create({
      data: {
        title: `${source.title} (Copy)`,
        status: 'DRAFT',
        ownerId: user.id,
        schoolId: source.schoolId,
        departmentId: source.departmentId,
        audienceCategoryId: source.audienceCategoryId,
        purposeId: source.purposeId,
        templateId: source.templateId,
        detailsData: source.detailsData,
        designPreferences: source.designPreferences,
        dimensions: source.dimensions,
        canvasJson: source.canvasJson,
        thumbnailUrl: source.thumbnailUrl,
        aiProvider: source.aiProvider,
        assetReferences: source.assetReferences,
        versions: {
          create: {
            versionNumber: 1,
            label: 'Duplicated Copy',
            canvasJson: source.canvasJson,
            designPreferences: source.designPreferences,
            thumbnailUrl: source.thumbnailUrl,
            changeSummary: `Duplicated from poster "${source.title}"`,
            createdById: user.id,
          },
        },
      },
    });

    return NextResponse.json({ poster: copy }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to duplicate poster.' }, { status: 500 });
  }
}
