import { notFound, redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import PosterEditor from './PosterEditor';

export const dynamic = 'force-dynamic';

export default async function EditorPage({ params }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const { id } = await params;

  const poster = await prisma.poster.findUnique({
    where: { id },
    include: {
      school: { select: { id: true, name: true } },
      department: { select: { id: true, name: true, logoUrl: true } },
      audienceCategory: { select: { id: true, name: true, slug: true } },
      purpose: { select: { id: true, name: true, slug: true } },
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 20,
        select: {
          id: true,
          versionNumber: true,
          label: true,
          changeSummary: true,
          createdAt: true,
        },
      },
    },
  });

  if (!poster) {
    notFound();
  }
  if (poster.ownerId !== user.id && user.role !== 'ADMIN') {
    redirect('/posters');
  }

  const [templates, assets, branding] = await Promise.all([
    prisma.posterTemplate.findMany({
      where: { isActive: true },
      orderBy: [{ usageCount: 'desc' }],
      take: 24,
    }),
    prisma.uploadedAsset.findMany({
      where: { OR: [{ ownerId: user.id }, { isReusableBranding: true }] },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.brandingConfiguration.findFirst(),
  ]);

  return (
    <PosterEditor
      initialPoster={JSON.parse(JSON.stringify(poster))}
      templates={JSON.parse(JSON.stringify(templates))}
      initialAssets={JSON.parse(JSON.stringify(assets))}
      branding={JSON.parse(JSON.stringify(branding))}
    />
  );
}
