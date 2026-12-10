import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';

export async function GET(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const assetType = searchParams.get('assetType') || '';
  const includeBranding = searchParams.get('includeBranding') !== 'false';

  const where = {
    OR: includeBranding
      ? [{ ownerId: user.id }, { isReusableBranding: true }]
      : [{ ownerId: user.id }],
  };
  if (assetType) {
    where.assetType = assetType;
  }

  try {
    const assets = await prisma.uploadedAsset.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return NextResponse.json({ assets });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to load assets.' }, { status: 500 });
  }
}
