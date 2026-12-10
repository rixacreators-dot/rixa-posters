import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { deleteFromCloudinary } from '@/lib/cloudinary';

export async function DELETE(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  const asset = await prisma.uploadedAsset.findUnique({ where: { id } });
  if (!asset) {
    return NextResponse.json({ error: 'Asset not found.' }, { status: 404 });
  }
  if (asset.ownerId !== user.id && user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  await deleteFromCloudinary(asset.cloudinaryPublicId);
  await prisma.uploadedAsset.delete({ where: { id } });

  return NextResponse.json({ deleted: true });
}
