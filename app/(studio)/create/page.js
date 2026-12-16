import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import { getEnvConfigurationStatus } from '@/lib/env';
import { enrichPurposeFields } from '@/lib/poster/purpose-fields';
import { resolveBrandingWithDefaults } from '@/lib/poster/branding-defaults';
import CreatePosterWizard from './CreatePosterWizard';

export const dynamic = 'force-dynamic';

export default async function CreatePosterPage({ searchParams }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const params = await searchParams;

  const [schoolsWithDepts, audiencesWithPurposes, templates, assets, brandingRow] = await Promise.all([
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
    prisma.brandingConfiguration.findFirst(),
  ]);

  const schools = schoolsWithDepts.map(({ departments: _d, ...s }) => s);
  const departments = schoolsWithDepts.flatMap((s) => s.departments);
  const audiences = audiencesWithPurposes.map(({ purposes: _p, ...a }) => a);
  const purposes = audiencesWithPurposes.flatMap((a) =>
    a.purposes.map((p) => ({
      ...p,
      fieldsConfig: enrichPurposeFields(p, a.slug),
    }))
  );
  const branding = resolveBrandingWithDefaults(brandingRow);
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
          branding,
          aiStatus: { envStatus },
        })
      )}
    />
  );
}
