import prisma from '@/lib/prisma';
import AdminRequestsClient from './AdminRequestsClient';

export const dynamic = 'force-dynamic';

export default async function AdminRequestsPage({ searchParams }) {
  const params = await searchParams;
  const initialStatus = typeof params?.status === 'string' ? params.status : '';

  const [schools, departments, designers] = await Promise.all([
    prisma.school.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.department.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.user.findMany({
      where: { isActive: true, OR: [{ role: 'ADMIN' }, { isRixaDesigner: true }] },
      select: { id: true, name: true, email: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return (
    <AdminRequestsClient
      key={initialStatus}
      initialStatus={initialStatus}
      schools={JSON.parse(JSON.stringify(schools))}
      allDepartments={JSON.parse(JSON.stringify(departments))}
      designers={JSON.parse(JSON.stringify(designers))}
    />
  );
}
