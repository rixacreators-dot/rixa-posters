import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { checkRateLimit } from '@/lib/rate-limit';
import { generatePosterDesign, composeRichPoster } from '@/lib/ai/poster-generator';
import { resolveDimensions } from '@/lib/poster/dimensions';
import { resolveBrandingWithDefaults } from '@/lib/poster/branding-defaults';
import { buildAssetUrlMap, designSpecToFabricJson } from '@/lib/poster/fabric-converter';

export const maxDuration = 60;

export async function POST(request, { params }) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const rl = checkRateLimit({ key: `ai-regen:${user.id}`, limit: 20, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const { id } = await params;
  const poster = await prisma.poster.findUnique({
    where: { id },
    include: {
      school: true,
      department: true,
      audienceCategory: true,
      purpose: true,
    },
  });

  if (!poster) {
    return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
  }
  if (poster.ownerId !== user.id && user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const seed = Number(body.seed) || Math.floor(Date.now() % 10000);
    const nextPrefs = {
      ...(poster.designPreferences || {}),
      ...(body.designPreferences || {}),
    };

    const [branding, assets] = await Promise.all([
      prisma.brandingConfiguration.findFirst(),
      prisma.uploadedAsset.findMany({
        where: {
          OR: [{ posterId: poster.id }, { id: { in: (poster.assetReferences || []).map((a) => a.id).filter(Boolean) } }],
        },
      }),
    ]);

    const dimensions = resolveDimensions(poster.dimensions || {});
    const resolvedBranding = resolveBrandingWithDefaults(branding);
    let canvasJson;
    let aiProviderMeta;
    let layoutVariant;

    if (process.env.POSTER_COMPOSER === 'deterministic') {
      const rich = await composeRichPoster({
        school: poster.school,
        department: poster.department,
        audience: poster.audienceCategory,
        purpose: poster.purpose,
        details: poster.detailsData || {},
        assets,
        branding: resolvedBranding,
        dimensions,
        preferences: nextPrefs,
        regenerateSeed: seed,
      });
      canvasJson = rich.canvasJson;
      aiProviderMeta = { provider: rich.provider, model: rich.model };
      layoutVariant = rich.canvasJson?.meta?.layoutVariant;
    } else {
      const aiGen = await generatePosterDesign({
        school: poster.school,
        department: poster.department,
        audience: poster.audienceCategory,
        purpose: poster.purpose,
        details: poster.detailsData || {},
        assets,
        branding: resolvedBranding,
        dimensions,
        preferences: { ...nextPrefs, colorDirection: 'auto' },
        regenerateSeed: seed,
      });
      const assetUrlMap = buildAssetUrlMap({
        assets,
        branding: resolvedBranding,
        department: poster.department,
      });
      canvasJson = designSpecToFabricJson({ design: aiGen.design, dimensions, assetUrlMap });
      aiProviderMeta = { provider: aiGen.provider, model: aiGen.model };
      layoutVariant = aiGen.design?.layoutArchetype;
    }

    const latestVersion = await prisma.posterVersion.findFirst({
      where: { posterId: id },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });
    const nextNum = (latestVersion?.versionNumber || 0) + 1;

    const updated = await prisma.poster.update({
      where: { id },
      data: {
        canvasJson,
        designPreferences: nextPrefs,
        aiProvider: `${aiProviderMeta.provider} (${aiProviderMeta.model})`,
        versions: {
          create: {
            versionNumber: nextNum,
            label: `Variation v${nextNum}`,
            canvasJson,
            designPreferences: nextPrefs,
            changeSummary: `Regenerated creative variation via ${aiProviderMeta.provider} (${aiProviderMeta.model})`,
            createdById: user.id,
          },
        },
      },
    });

    return NextResponse.json({
      canvasJson: updated.canvasJson,
      provider: aiProviderMeta.provider,
      model: aiProviderMeta.model,
      layoutVariant,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err.message || 'Unable to generate variation.' },
      { status: 500 }
    );
  }
}
