import { cache } from 'react';
import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';

/**
 * Memoized per-request user lookup so Server Component layouts and pages
 * share a single session + database query per request.
 */
export const getCurrentUser = cache(async () => {
  const session = await auth();
  if (!session?.user?.id) return null;

  try {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        schoolId: true,
        departmentId: true,
        school: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
      },
    });
    if (!dbUser || !dbUser.isActive) return null;
    return dbUser;
  } catch {
    return null;
  }
});

export async function requireApiAuth() {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Authentication required. Please sign in.' },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requireApiAdmin() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return { user: null, errorResponse };

  if (user.role !== 'ADMIN') {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: 'Admin (RIXA) access required for this operation.' },
        { status: 403 }
      ),
    };
  }
  return { user, errorResponse: null };
}
