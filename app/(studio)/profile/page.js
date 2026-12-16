import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import ProfileClient from './ProfileClient';

export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const user = await getCurrentUser();

  const [schools, departments] = await Promise.all([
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
    <ProfileClient
      user={JSON.parse(JSON.stringify(user))}
      schools={JSON.parse(JSON.stringify(schools))}
      departments={JSON.parse(JSON.stringify(departments))}
    />
  );
}
