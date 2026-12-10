import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import DashboardClient from './DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await getCurrentUser();

  const posterInclude = {
    school: { select: { id: true, name: true } },
    department: { select: { id: true, name: true } },
    audienceCategory: { select: { id: true, name: true, slug: true } },
    purpose: { select: { id: true, name: true, slug: true } },
  };

  const [statusCounts, allRecentPosters, audiences, templates] = await Promise.all([
    prisma.poster.groupBy({
      by: ['status'],
      where: { ownerId: user.id },
      _count: { _all: true },
    }),
    prisma.poster.findMany({
      where: { ownerId: user.id },
      include: posterInclude,
      orderBy: { updatedAt: 'desc' },
      take: 24,
    }),
    prisma.audienceCategory.findMany({
      where: { isActive: true },
      include: { _count: { select: { purposes: { where: { isActive: true } } } } },
      orderBy: { sortOrder: 'asc' },
    }),
    prisma.posterTemplate.findMany({
      where: { isActive: true },
      orderBy: [{ usageCount: 'desc' }, { updatedAt: 'desc' }],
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

  const recentEdited = allRecentPosters.slice(0, 4);
  const recentCreated = [...allRecentPosters]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 4);
  const savedDrafts = allRecentPosters.filter((p) => p.status === 'DRAFT').slice(0, 4);

  return (
    <DashboardClient
      user={user}
      stats={{
        totalPosters,
        savedPosters,
        draftPosters,
        activeTemplates: templates.length,
      }}
      recentCreated={JSON.parse(JSON.stringify(recentCreated))}
      recentEdited={JSON.parse(JSON.stringify(recentEdited))}
      savedDrafts={JSON.parse(JSON.stringify(savedDrafts))}
      audiences={JSON.parse(JSON.stringify(audiences))}
      templates={JSON.parse(JSON.stringify(templates.slice(0, 4)))}
    />
  );
}
