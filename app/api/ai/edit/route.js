import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { requireApiAuth } from '@/lib/auth-guards';
import { checkRateLimit } from '@/lib/rate-limit';
import { editPosterWithAi } from '@/lib/ai/poster-generator';
import { generateAndStorePosterBackground } from '@/lib/ai/background-generator';
import { applyAiPatchToFabricJson } from '@/lib/poster/fabric-converter';

export const maxDuration = 60;

const editRequestSchema = z.object({
  posterId: z.string().min(1),
  instruction: z.string().trim().min(3).max(800),
  canvasJson: z.record(z.any()),
  preferredProvider: z.enum(['gemini', 'openai']).optional().nullable(),
});

export async function POST(request) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const rl = checkRateLimit({ key: `ai-edit:${user.id}`, limit: 25, windowMs: 60_000 });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = editRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid AI edit instruction.' },
        { status: 400 }
      );
    }

    const poster = await prisma.poster.findUnique({
      where: { id: parsed.data.posterId },
      include: {
        purpose: { select: { name: true, slug: true } },
        audienceCategory: { select: { name: true, slug: true } },
      },
    });
    if (!poster) {
      return NextResponse.json({ error: 'Poster not found.' }, { status: 404 });
    }
    if (poster.ownerId !== user.id && user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }

    const branding = await prisma.brandingConfiguration.findFirst();
    const currentCanvas = parsed.data.canvasJson;
    const objects = Array.isArray(currentCanvas.objects) ? currentCanvas.objects : [];

    const summarizeFill = (fill) => {
      if (!fill) return null;
      if (typeof fill === 'string') return fill;
      if (typeof fill === 'object' && Array.isArray(fill.colorStops)) {
        return {
          gradient: fill.colorStops.slice(0, 3).map((stop) => stop.color).filter(Boolean),
        };
      }
      return null;
    };

    const isNoisyDecorativeElement = (obj) => {
      const id = String(obj.rixaId || '');
      const role = String(obj.rixaRole || '');
      return (
        /^decorative_(confetti|splash|skyline)/i.test(id) ||
        /^icon_/i.test(id) ||
        role === 'decorative_particle'
      );
    };

    // Summarize key editable elements cleanly without sending large image/path payloads
    const canvasSummary = {
      backgroundColor: currentCanvas.background || '#FFFFFF',
      elements: objects
        .map((obj, idx) => ({ obj, idx }))
        .filter(({ obj }) => !isNoisyDecorativeElement(obj))
        .slice(0, 28)
        .map(({ obj, idx }) => ({
          id: obj.rixaId || `obj_${idx}`,
          role: obj.rixaRole || 'element',
          type: obj.type,
          left: Math.round(obj.left || 0),
          top: Math.round(obj.top || 0),
          width: Math.round((obj.width || 0) * (obj.scaleX || 1)),
          height: Math.round((obj.height || 0) * (obj.scaleY || 1)),
          angle: Math.round(obj.angle || 0),
          opacity: obj.opacity ?? 1,
          fill: summarizeFill(obj.fill),
          stroke: typeof obj.stroke === 'string' ? obj.stroke : null,
          text: obj.text ? String(obj.text).slice(0, 220) : undefined,
          fontFamily: obj.fontFamily || undefined,
          fontSize: obj.fontSize || undefined,
          fontWeight: obj.fontWeight || undefined,
          textAlign: obj.textAlign || undefined,
        })),
    };

    // Ensure every canvas object has rixaId before patching
    const normalizedCanvas = {
      ...currentCanvas,
      objects: objects.map((obj, idx) => ({
        ...obj,
        rixaId: obj.rixaId || `obj_${idx}`,
      })),
    };

    const dims = {
      width: currentCanvas.width || poster.dimensions?.width || 794,
      height: currentCanvas.height || poster.dimensions?.height || 1123,
      orientation:
        (currentCanvas.width || poster.dimensions?.width || 794) >
        (currentCanvas.height || poster.dimensions?.height || 1123)
          ? 'landscape'
          : (currentCanvas.width || poster.dimensions?.width || 794) ===
            (currentCanvas.height || poster.dimensions?.height || 1123)
          ? 'square'
          : 'portrait',
    };

    const wantsNewBackdrop =
      /\b(background|backdrop|university design|scenic|theme|lighting)\b/i.test(
        parsed.data.instruction
      ) && !/\bremove\b.*\bbackground\b/i.test(parsed.data.instruction);

    const [result, bgResult] = await Promise.all([
      editPosterWithAi({
        instruction: parsed.data.instruction,
        canvasSummary,
        dimensions: dims,
        branding,
        preferredProvider: parsed.data.preferredProvider || null,
      }),
      wantsNewBackdrop
        ? generateAndStorePosterBackground({
            purpose: poster.purpose,
            audience: poster.audienceCategory,
            details: poster.detailsData || {},
            style: poster.designPreferences?.style || 'Modern',
            dimensions: dims,
            instruction: parsed.data.instruction,
            preferredProvider: parsed.data.preferredProvider || null,
            userId: user.id,
          })
        : Promise.resolve(null),
    ]);

    const updatedCanvasJson = applyAiPatchToFabricJson(normalizedCanvas, result.patch);

    if (bgResult?.secureUrl) {
      updatedCanvasJson.objects = updatedCanvasJson.objects.filter(
        (o) => o.rixaId !== 'canvas_ai_backdrop'
      );
      const insertAt = updatedCanvasJson.objects[0]?.rixaId === 'canvas_gradient_bg' ? 1 : 0;
      updatedCanvasJson.objects.splice(insertAt, 0, {
        type: 'Image',
        rixaId: 'canvas_ai_backdrop',
        rixaRole: 'background_image',
        src: bgResult.secureUrl,
        crossOrigin: 'anonymous',
        left: 0,
        top: 0,
        width: dims.width,
        height: dims.height,
        scaleX: 1,
        scaleY: 1,
        opacity: 0.94,
        rixaBox: { x: 0, y: 0, w: dims.width, h: dims.height, fit: 'cover', clip: 'none' },
        rixaTargetWidth: dims.width,
        rixaTargetHeight: dims.height,
        originX: 'left',
        originY: 'top',
        selectable: true,
        evented: true,
      });
    }

    return NextResponse.json({
      canvasJson: updatedCanvasJson,
      summary: bgResult?.secureUrl
        ? `${result.patch.summary} (Includes new AI background artwork via ${bgResult.provider})`
        : result.patch.summary,
      provider: result.provider,
      model: result.model,
      fallbackUsed: result.fallbackUsed,
      backgroundWarning: bgResult?.warning || null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err.message || 'AI edit request failed. Your poster remains unchanged.',
        details: err?.details || null,
      },
      { status: err?.code === 'NO_AI_PROVIDERS_CONFIGURED' ? 503 : 500 }
    );
  }
}
