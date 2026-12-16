import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import RequestsListClient from '../RequestsListClient';

export const dynamic = 'force-dynamic';

export default async function CompletedPostersPage() {
  const user = await getCurrentUser();

  const [requests, schools] = await Promise.all([
    prisma.posterRequest.findMany({
      where: { requesterId: user.id, status: 'COMPLETED' },
      select: {
        id: true,
        requestNumber: true,
        posterTitle: true,
        category: true,
        purpose: true,
        status: true,
        submittedAt: true,
        eventDate: true,
        currentDeliverableVersion: true,
        school: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        assignedDesigner: { select: { id: true, name: true } },
      },
      orderBy: { completedAt: 'desc' },
    }),
    prisma.school.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
  ]);

  return (
    <RequestsListClient
      initialRequests={JSON.parse(JSON.stringify(requests))}
      schools={JSON.parse(JSON.stringify(schools))}
      title="Completed Posters"
      subtitle="Preview and download your final poster designs delivered by the RIXA team."
      fixedStatus="COMPLETED"
    />
  );
}
