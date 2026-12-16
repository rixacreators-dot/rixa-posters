import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import DashboardClient from './DashboardClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await getCurrentUser();

  const [groupedCounts, recentRequests] = await Promise.all([
    prisma.posterRequest.groupBy({
      by: ['status'],
      where: { requesterId: user.id },
      _count: { _all: true },
    }),
    prisma.posterRequest.findMany({
      where: { requesterId: user.id },
      select: {
        id: true,
        requestNumber: true,
        posterTitle: true,
        eventName: true,
        category: true,
        status: true,
        submittedAt: true,
        eventDate: true,
        department: { select: { id: true, name: true } },
        school: { select: { id: true, name: true } },
      },
      orderBy: { submittedAt: 'desc' },
      take: 8,
    }),
  ]);

  let totalRequests = 0;
  let pendingRequests = 0;
  let inProgressRequests = 0;
  let completedRequests = 0;

  for (const row of groupedCounts) {
    const count = row._count._all;
    totalRequests += count;
    if (['SUBMITTED', 'UNDER_REVIEW', 'NEED_MORE_INFO'].includes(row.status)) {
      pendingRequests += count;
    } else if (['IN_DESIGN', 'REVISION_REQUESTED'].includes(row.status)) {
      inProgressRequests += count;
    } else if (row.status === 'COMPLETED') {
      completedRequests += count;
    }
  }

  return (
    <DashboardClient
      user={JSON.parse(JSON.stringify(user))}
      stats={{
        totalRequests,
        pendingRequests,
        inProgressRequests,
        completedRequests,
      }}
      recentRequests={JSON.parse(JSON.stringify(recentRequests))}
    />
  );
}
