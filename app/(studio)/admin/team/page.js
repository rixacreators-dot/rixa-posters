import prisma from '@/lib/prisma';
import TeamManagementClient from './TeamManagementClient';

export const dynamic = 'force-dynamic';

export default async function AdminTeamPage() {
  const users = await prisma.user.findMany({
    where: {
      OR: [{ role: 'ADMIN' }, { isRixaDesigner: true }],
    },
    select: {
      id: true,
      name: true,
      username: true,
      email: true,
      role: true,
      isActive: true,
      isRixaDesigner: true,
      designation: true,
      phone: true,
      _count: { select: { assignedRequests: true } },
    },
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  });

  return <TeamManagementClient initialMembers={JSON.parse(JSON.stringify(users))} />;
}
