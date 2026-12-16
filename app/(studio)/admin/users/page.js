import prisma from '@/lib/prisma';
import UserManagementClient from './UserManagementClient';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const [users, schools, departments] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        isRixaDesigner: true,
        designation: true,
        phone: true,
        schoolId: true,
        departmentId: true,
        lastLoginAt: true,
        passwordUpdatedAt: true,
        createdAt: true,
        school: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        _count: { select: { submittedRequests: true, assignedRequests: true } },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    }),
    prisma.school.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.department.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
  ]);

  return (
    <UserManagementClient
      initialUsers={JSON.parse(JSON.stringify(users))}
      schools={JSON.parse(JSON.stringify(schools))}
      departments={JSON.parse(JSON.stringify(departments))}
    />
  );
}
