import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import TemplatesClient from './TemplatesClient';

export const dynamic = 'force-dynamic';

export default async function TemplatesPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const [rawTemplates, audiences] = await Promise.all([
    prisma.posterTemplate.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        description: true,
        category: true,
        audienceCategoryId: true,
        designStyle: true,
        usageCount: true,
        previewUrl: true,
        dimensions: true,
        canvasJson: true,
      },
      orderBy: [{ usageCount: 'desc' }, { updatedAt: 'desc' }],
    }),
    prisma.audienceCategory.findMany({
      where: { isActive: true },
      select: { id: true, name: true, slug: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
  ]);

  const templates = rawTemplates.map((t) => ({
    ...t,
    canvasJson: t.previewUrl ? null : t.canvasJson,
  }));

  return (
    <TemplatesClient
      initialTemplates={JSON.parse(JSON.stringify(templates))}
      audiences={JSON.parse(JSON.stringify(audiences))}
    />
  );
}
