import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import DashboardClient from './DashboardClient';

export const dynamic = 'force-dynamic';

function slimPoster(p) {
  return {
    id: p.id,
    title: p.title,
    status: p.status,
    thumbnailUrl: p.thumbnailUrl,
    dimensions: p.dimensions,
    // Omit heavy canvasJson when raster thumbnailUrl already exists
    canvasJson: p.thumbnailUrl ? null : p.canvasJson,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    school: p.school,
    department: p.department,
    audienceCategory: p.audienceCategory,
    purpose: p.purpose,
  };
}

export default async function DashboardPage() {
  const user = await getCurrentUser();

  const posterSelect = {
    id: true,
    title: true,
    status: true,
    thumbnailUrl: true,
    dimensions: true,
    canvasJson: true,
    createdAt: true,
    updatedAt: true,
    school: { select: { id: true, name: true } },
    department: { select: { id: true, name: true } },
    audienceCategory: { select: { id: true, name: true, slug: true } },
    purpose: { select: { id: true, name: true, slug: true } },
  };

  const [statusCounts, recentEditedRaw, recentCreatedRaw, savedDraftsRaw, audiences, templatesRaw] =
    await Promise.all([
      prisma.poster.groupBy({
        by: ['status'],
        where: { ownerId: user.id },
        _count: { _all: true },
      }),
      prisma.poster.findMany({
        where: { ownerId: user.id },
        select: posterSelect,
        orderBy: { updatedAt: 'desc' },
        take: 4,
      }),
      prisma.poster.findMany({
        where: { ownerId: user.id },
        select: posterSelect,
        orderBy: { createdAt: 'desc' },
        take: 4,
      }),
      prisma.poster.findMany({
        where: { ownerId: user.id, status: 'DRAFT' },
        select: posterSelect,
        orderBy: { updatedAt: 'desc' },
        take: 4,
      }),
      prisma.audienceCategory.findMany({
        where: { isActive: true },
        include: { _count: { select: { purposes: { where: { isActive: true } } } } },
        orderBy: { sortOrder: 'asc' },
      }),
      prisma.posterTemplate.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          category: true,
          designStyle: true,
          previewUrl: true,
          dimensions: true,
          canvasJson: true,
        },
        orderBy: [{ usageCount: 'desc' }, { updatedAt: 'desc' }],
        take: 4,
      }),
    ]);

  let savedPosters = 0;
  let draftPosters = 0;
  let totalPosters = 0;
  for (const row of statusCounts) {
    totalPosters += row._count._all;
    if (row.status === 'SAVED') savedPosters = row._count._all;
    if (row.status === 'DRAFT') draftPosters = row._count._all;
  }

  const activeTemplates = await prisma.posterTemplate.count({ where: { isActive: true } });

  const templates = templatesRaw.map((t) => ({
    ...t,
    canvasJson: t.previewUrl ? null : t.canvasJson,
  }));

  return (
    <DashboardClient
      user={user}
      stats={{
        totalPosters,
        savedPosters,
        draftPosters,
        activeTemplates,
      }}
      recentCreated={JSON.parse(JSON.stringify(recentCreatedRaw.map(slimPoster)))}
      recentEdited={JSON.parse(JSON.stringify(recentEditedRaw.map(slimPoster)))}
      savedDrafts={JSON.parse(JSON.stringify(savedDraftsRaw.map(slimPoster)))}
      audiences={JSON.parse(JSON.stringify(audiences))}
      templates={JSON.parse(JSON.stringify(templates))}
    />
  );
}
