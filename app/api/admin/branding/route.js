import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth, requireApiAdmin } from '@/lib/auth-guards';
import { resolveBrandingWithDefaults } from '@/lib/poster/branding-defaults';

const brandingSchema = z.object({
  institutionName: z.string().trim().min(2).max(160).optional(),
  collegeHeader: z.string().trim().min(2).max(200).optional(),
  collegeFooter: z.string().trim().max(300).optional(),
  officialLogoUrl: z.string().optional().nullable(),
  secondaryLogoUrl: z.string().optional().nullable(),
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  contactEmail: z.string().max(160).optional().nullable(),
  contactPhone: z.string().max(60).optional().nullable(),
  website: z.string().max(200).optional().nullable(),
  address: z.string().max(300).optional().nullable(),
  defaultFontHeading: z.string().max(80).optional(),
  defaultFontBody: z.string().max(80).optional(),
  reusableAssets: z.array(z.any()).optional(),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const branding = await prisma.brandingConfiguration.findFirst();
  return NextResponse.json({ branding: resolveBrandingWithDefaults(branding) });
}

export async function PATCH(request) {
  const { errorResponse } = await requireApiAdmin();
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = brandingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid branding configuration.' },
        { status: 400 }
      );
    }

    const existing = await prisma.brandingConfiguration.findFirst();
    const branding = existing
      ? await prisma.brandingConfiguration.update({
          where: { id: existing.id },
          data: parsed.data,
        })
      : await prisma.brandingConfiguration.create({
          data: parsed.data,
        });

    return NextResponse.json({ branding });
  } catch (err) {
    return NextResponse.json({ error: err.message || 'Failed to save branding.' }, { status: 500 });
  }
}
