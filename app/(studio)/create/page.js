import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import { getEnvConfigurationStatus } from '@/lib/env';
import CreatePosterWizard from './CreatePosterWizard';

export const dynamic = 'force-dynamic';

export default async function CreatePosterPage({ searchParams }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const params = await searchParams;

  const [schoolsWithDepts, audiencesWithPurposes, templates, assets] = await Promise.all([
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
    prisma.audienceCategory.findMany({
      where: { isActive: true },
      include: {
        purposes: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    }),
    prisma.posterTemplate.findMany({
      where: { isActive: true },
      orderBy: [{ usageCount: 'desc' }, { updatedAt: 'desc' }],
    }),
    prisma.uploadedAsset.findMany({
      where: { OR: [{ ownerId: user.id }, { isReusableBranding: true }] },
      orderBy: { createdAt: 'desc' },
      take: 40,
    }),
  ]);

  const schools = schoolsWithDepts.map(({ departments: _d, ...s }) => s);
  const departments = schoolsWithDepts.flatMap((s) => s.departments);
  const audiences = audiencesWithPurposes.map(({ purposes: _p, ...a }) => a);
  const purposes = audiencesWithPurposes.flatMap((a) => a.purposes);
  const envStatus = getEnvConfigurationStatus();

  return (
    <CreatePosterWizard
      initialAudienceSlug={params?.audience || ''}
      initialTemplateId={params?.templateId || ''}
      initialData={JSON.parse(
        JSON.stringify({
          schools,
          departments,
          audiences,
          purposes,
          templates,
          assets,
          aiStatus: { envStatus },
        })
      )}
    />
  );
}
