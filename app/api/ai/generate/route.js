import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { checkRateLimit } from '@/lib/rate-limit';
import { resolveDimensions } from '@/lib/poster/dimensions';
import { resolveBrandingWithDefaults } from '@/lib/poster/branding-defaults';
import { generatePosterDesign, composeRichPoster } from '@/lib/ai/poster-generator';
import { buildAssetUrlMap, designSpecToFabricJson } from '@/lib/poster/fabric-converter';

export const maxDuration = 60;

const generateRequestSchema = z.object({
  title: z.string().trim().max(200).optional(),
  schoolId: z.string().min(1),
  departmentId: z.string().min(1),
  audienceCategoryId: z.string().min(1),
  purposeId: z.string().min(1),
  detailsData: z.record(z.any()).optional().default({}),
  assetIds: z.array(z.string()).optional().default([]),
  designPreferences: z
    .object({
      style: z.string().optional().default('Modern'),
      colorDirection: z.string().optional().default('auto'),
      notes: z.string().max(800).optional().default(''),
    })
    .optional()
    .default({}),
  dimensions: z
    .object({
      preset: z.string().optional().default('a4_portrait'),
      width: z.number().optional(),
      height: z.number().optional(),
    })
    .optional()
    .default({}),
  previousInstructions: z.string().max(1000).optional().nullable(),
  regenerateSeed: z.number().int().optional().default(0),
  preferredProvider: z.enum(['gemini', 'openai']).optional().nullable(),
  referenceImageUrl: z.string().max(1000).optional().nullable(),
  generateAiBackground: z.boolean().optional().default(true),
  previewOnly: z.boolean().optional().default(false),
  conceptCount: z.number().int().min(1).max(3).optional().default(1),
});

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const rl = checkRateLimit({ key: `ai-gen:${user.id}`, limit: 15, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Please retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = generateRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid poster generation parameters.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const [school, department, audience, purpose, branding, assets] = await Promise.all([
      prisma.school.findUnique({ where: { id: input.schoolId } }),
      prisma.department.findUnique({ where: { id: input.departmentId } }),
      prisma.audienceCategory.findUnique({ where: { id: input.audienceCategoryId } }),
      prisma.posterPurpose.findUnique({ where: { id: input.purposeId } }),
      prisma.brandingConfiguration.findFirst(),
      input.assetIds.length > 0
        ? prisma.uploadedAsset.findMany({
            where: {
              id: { in: input.assetIds },
              OR: [{ ownerId: user.id }, { isReusableBranding: true }],
            },
          })
        : Promise.resolve([]),
    ]);

    if (!school || !department || department.schoolId !== school.id) {
      return NextResponse.json(
        { error: 'Selected school and department combination is invalid.' },
        { status: 400 }
      );
    }
    if (!audience || !purpose || purpose.audienceCategoryId !== audience.id) {
      return NextResponse.json(
        { error: 'Selected audience and purpose combination is invalid.' },
        { status: 400 }
      );
    }

    const dimensions = resolveDimensions(input.dimensions);
    const resolvedBranding = resolveBrandingWithDefaults(branding);
    const common = {
      school,
      department,
      audience,
      purpose,
      details: input.detailsData,
      assets,
      branding: resolvedBranding,
      dimensions,
      preferences: { ...(input.designPreferences || {}), colorDirection: 'auto' },
      regenerateSeed: input.regenerateSeed,
      preferredProvider: input.preferredProvider || null,
    };

    let generationResult;
    let canvasJson;
    if (process.env.POSTER_COMPOSER === 'deterministic') {
      const rich = await composeRichPoster(common);
      canvasJson = rich.canvasJson;
      generationResult = { ...rich, summary: 'Deterministic composer layout' };
    } else if (input.previewOnly && input.conceptCount > 1) {
      // Generate multi-concept variations in parallel for visual review before saving
      const first = await generatePosterDesign({
        ...common,
        previousInstructions: input.previousInstructions,
        referenceImageUrl: input.referenceImageUrl || null,
        generateAiBackground: input.generateAiBackground,
        userId: user.id,
      });

      const sharedBackdrop = first.backgroundResult || null;
      const altPromises = Array.from({ length: input.conceptCount - 1 }, (_, i) =>
        generatePosterDesign({
          ...common,
          regenerateSeed: (input.regenerateSeed || 0) + (i + 1) * 3,
          previousInstructions: input.previousInstructions,
          referenceImageUrl: input.referenceImageUrl || null,
          generateAiBackground: false,
          existingBackdrop: sharedBackdrop,
          userId: user.id,
        }).catch(() => null)
      );
      const alts = (await Promise.all(altPromises)).filter(Boolean);
      const allRuns = [first, ...alts];

      const concepts = allRuns.map((run, idx) => {
        const assetUrlMap = buildAssetUrlMap({
          assets,
          branding: resolvedBranding,
          department,
          backdropUrl: run.backgroundResult?.secureUrl || null,
        });
        const cJson = designSpecToFabricJson({ design: run.design, dimensions, assetUrlMap });
        return {
          conceptId: `concept_${idx + 1}`,
          label: idx === 0 ? 'Concept A • Recommended' : `Concept ${String.fromCharCode(65 + idx)} • Alternate Layout`,
          archetype: run.design.layoutArchetype,
          headline: run.design.metadata?.headline || purpose.name,
          summary: run.design.metadata?.summary || '',
          canvasJson: cJson,
          aiMeta: {
            provider: run.provider,
            model: run.model,
            fallbackUsed: run.fallbackUsed,
            variationScore: run.variationScore,
            backgroundAssetId: run.backgroundResult?.asset?.id || null,
            backgroundWarning: run.backgroundResult?.warning || null,
          },
        };
      });

      return NextResponse.json({
        concepts,
        backgroundWarning: first.backgroundResult?.warning || null,
      });
    } else {
      const aiGen = await generatePosterDesign({
        ...common,
        previousInstructions: input.previousInstructions,
        referenceImageUrl: input.referenceImageUrl || null,
        generateAiBackground: input.generateAiBackground,
        userId: user.id,
      });
      const assetUrlMap = buildAssetUrlMap({
        assets,
        branding: resolvedBranding,
        department,
        backdropUrl: aiGen.backgroundResult?.secureUrl || null,
      });
      canvasJson = designSpecToFabricJson({ design: aiGen.design, dimensions, assetUrlMap });
      generationResult = {
        ...aiGen,
        headline: aiGen.design.metadata?.headline,
        summary: aiGen.design.metadata?.summary,
        backgroundWarning: aiGen.backgroundResult?.warning || null,
      };
    }

    const resolvedTitle =
      input.title && input.title.trim().length > 0
        ? input.title.trim()
        : generationResult.headline || `${purpose.name} - ${department.name}`;

    const poster = await prisma.poster.create({
      data: {
        title: resolvedTitle.slice(0, 190),
        status: 'DRAFT',
        ownerId: user.id,
        schoolId: school.id,
        departmentId: department.id,
        audienceCategoryId: audience.id,
        purposeId: purpose.id,
        detailsData: input.detailsData,
        designPreferences: input.designPreferences,
        dimensions,
        canvasJson,
        aiProvider: `${generationResult.provider} (${generationResult.model})`,
        assetReferences: assets.map((a) => ({
          id: a.id,
          assetType: a.assetType,
          fileName: a.fileName,
          secureUrl: a.secureUrl,
        })),
        versions: {
          create: {
            versionNumber: 1,
            label: `AI Generated (${generationResult.provider})`,
            canvasJson,
            designPreferences: input.designPreferences,
            changeSummary: `Generated via ${generationResult.provider} (${generationResult.model})`,
            createdById: user.id,
          },
        },
      },
      include: {
        school: true,
        department: true,
        audienceCategory: true,
        purpose: true,
      },
    });

    // Attach uploaded assets to this poster
    if (assets.length > 0) {
      await prisma.uploadedAsset.updateMany({
        where: { id: { in: assets.map((a) => a.id) }, ownerId: user.id },
        data: { posterId: poster.id },
      });
    }

    return NextResponse.json(
      {
        poster,
        aiMeta: {
          provider: generationResult.provider,
          model: generationResult.model,
          fallbackUsed: generationResult.fallbackUsed,
          variationScore: generationResult.variationScore,
          headline: generationResult.headline,
          summary: generationResult.summary,
          backgroundWarning: generationResult.backgroundWarning || null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const status = err?.code === 'NO_AI_PROVIDERS_CONFIGURED' ? 503 : 500;
    return NextResponse.json(
      {
        error: err.message || 'AI poster generation failed.',
        code: err?.code || 'AI_GENERATION_FAILED',
        details: err?.details || null,
      },
      { status }
    );
  }
}
