import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAdmin } from '@/lib/auth-guards';

const updateAudienceSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().min(2).max(300).optional(),
  icon: z.string().trim().max(40).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function PATCH(request, { params }) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await params;
  try {
    const body = await request.json();
    const parsed = updateAudienceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid audience update.' },
        { status: 400 }
      );
    }

    const audience = await prisma.audienceCategory.update({
      where: { id },
      data: parsed.data,
    });
    return NextResponse.json({ audience });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to update audience.' }, { status: 500 });
  }
}
