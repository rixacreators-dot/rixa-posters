import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import PostersClient from './PostersClient';

export const dynamic = 'force-dynamic';

export default async function PostersPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const limit = 12;
  const where = { ownerId: user.id };

  const [total, rawPosters, schoolsWithDepts] = await Promise.all([
    prisma.poster.count({ where }),
    prisma.poster.findMany({
      where,
      select: {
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
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
    }),
    prisma.school.findMany({
      where: { isActive: true },
      include: {
        departments: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
  ]);

  const posters = rawPosters.map((p) => ({
    ...p,
    canvasJson: p.thumbnailUrl ? null : p.canvasJson,
  }));

  const schools = schoolsWithDepts.map(({ departments: _d, ...s }) => s);
  const allDepartments = schoolsWithDepts.flatMap((s) => s.departments);

  return (
    <PostersClient
      initialPosters={JSON.parse(JSON.stringify(posters))}
      initialPagination={{
        page: 1,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      }}
      schools={JSON.parse(JSON.stringify(schools))}
      allDepartments={JSON.parse(JSON.stringify(allDepartments))}
    />
  );
}
