import { notFound, redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getCurrentUser } from '@/lib/auth-guards';
import RequestDetailClient from './RequestDetailClient';

export const dynamic = 'force-dynamic';

export default async function RequestDetailPage({ params }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const { id } = await params;

  const posterRequest = await prisma.posterRequest.findUnique({
    where: { id },
    include: {
      school: { select: { id: true, name: true, code: true } },
      department: { select: { id: true, name: true, code: true } },
      requester: { select: { id: true, name: true, email: true, role: true } },
      assignedDesigner: { select: { id: true, name: true, email: true } },
      attachments: { orderBy: { createdAt: 'asc' } },
      statusHistory: {
        include: { actor: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: 'asc' },
      },
      messages: {
        where: user.role === 'ADMIN' ? {} : { isInternal: false },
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
  });

  if (!posterRequest) {
    notFound();
  }

  if (posterRequest.requesterId !== user.id && user.role !== 'ADMIN') {
    redirect('/requests');
  }

  return <RequestDetailClient initialRequest={JSON.parse(JSON.stringify(posterRequest))} />;
}
