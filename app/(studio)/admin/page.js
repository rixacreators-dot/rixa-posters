import prisma from '@/lib/prisma';
import AdminDashboardClient from './AdminDashboardClient';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const [groupedCounts, recentRequests] = await Promise.all([
    prisma.posterRequest.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.posterRequest.findMany({
      select: {
        id: true,
        requestNumber: true,
        posterTitle: true,
        category: true,
        status: true,
        submittedAt: true,
        eventDate: true,
        school: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        requester: { select: { id: true, name: true, email: true, role: true } },
        assignedDesigner: { select: { id: true, name: true } },
      },
      orderBy: { submittedAt: 'desc' },
      take: 10,
    }),
  ]);

  const counts = {
    totalRequests: 0,
    newRequests: 0,
    underReview: 0,
    inDesign: 0,
    revisionRequests: 0,
    completedRequests: 0,
  };

  for (const row of groupedCounts) {
    const c = row._count._all;
    counts.totalRequests += c;
    if (row.status === 'SUBMITTED') counts.newRequests += c;
    else if (row.status === 'UNDER_REVIEW' || row.status === 'NEED_MORE_INFO') counts.underReview += c;
    else if (row.status === 'IN_DESIGN') counts.inDesign += c;
    else if (row.status === 'REVISION_REQUESTED') counts.revisionRequests += c;
    else if (row.status === 'COMPLETED') counts.completedRequests += c;
  }

  return (
    <AdminDashboardClient
      counts={counts}
      recentRequests={JSON.parse(JSON.stringify(recentRequests))}
    />
  );
}
