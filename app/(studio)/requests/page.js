import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import RequestsListClient from './RequestsListClient';

export const dynamic = 'force-dynamic';

export default async function MyRequestsPage() {
  const user = await getCurrentUser();

  const [requests, schools] = await Promise.all([
    prisma.posterRequest.findMany({
      where: { requesterId: user.id },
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
      orderBy: { submittedAt: 'desc' },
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
      title="My Poster Requests"
      subtitle="Track the status of your submitted requests, reply to RIXA team questions, and download completed posters."
    />
  );
}
