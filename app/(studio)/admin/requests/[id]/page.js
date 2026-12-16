import { notFound, redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import { isStorageConfigured } from '@/lib/storage';
import AdminRequestDetailClient from './AdminRequestDetailClient';

export const dynamic = 'force-dynamic';

export default async function AdminRequestDetailPage({ params }) {
  const user = await getCurrentUser();
  if (!user || user.role !== 'ADMIN') {
    redirect('/dashboard');
  }

  const { id } = await params;

  const [posterRequest, designers] = await Promise.all([
    prisma.posterRequest.findUnique({
      where: { id },
      include: {
        school: { select: { id: true, name: true, code: true } },
        department: { select: { id: true, name: true, code: true } },
        requester: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            role: true,
            designation: true,
            phone: true,
          },
        },
        assignedDesigner: { select: { id: true, name: true, email: true } },
        attachments: { orderBy: { createdAt: 'asc' } },
        statusHistory: {
          include: { actor: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
        messages: {
          include: { author: { select: { id: true, name: true, role: true } } },
          orderBy: { createdAt: 'asc' },
        },
        deliverables: {
          include: {
            uploadedBy: { select: { id: true, name: true } },
            files: { orderBy: { createdAt: 'asc' } },
            revisionRequest: { select: { id: true, reason: true, createdAt: true } },
          },
          orderBy: { versionNumber: 'desc' },
        },
        revisions: {
          include: { requestedBy: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
    prisma.user.findMany({
      where: { isActive: true, OR: [{ role: 'ADMIN' }, { isRixaDesigner: true }] },
      select: { id: true, name: true, username: true, email: true, role: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  if (!posterRequest) {
    notFound();
  }

  return (
    <AdminRequestDetailClient
      initialRequest={JSON.parse(JSON.stringify(posterRequest))}
      designers={JSON.parse(JSON.stringify(designers))}
      storageConfigured={isStorageConfigured()}
    />
  );
}
