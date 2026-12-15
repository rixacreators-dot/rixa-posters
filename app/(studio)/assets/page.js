import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import AssetsClient from './AssetsClient';

export const dynamic = 'force-dynamic';

export default async function AssetsPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const assets = await prisma.uploadedAsset.findMany({
    where: { OR: [{ ownerId: user.id }, { isReusableBranding: true }] },
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return <AssetsClient initialAssets={JSON.parse(JSON.stringify(assets))} />;
}
