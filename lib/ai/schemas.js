import { z } from 'zod';

const hexOrColor = z.string().min(1).max(64);

export const shadowSchema = z
  .object({
    color: z.string().nullish().transform((v) => v || 'rgba(15, 23, 42, 0.12)'),
    blur: z.coerce.number().min(0).max(60).nullish().transform((v) => v ?? 16),
    offsetX: z.coerce.number().min(-40).max(40).nullish().transform((v) => v ?? 0),
    offsetY: z.coerce.number().min(-40).max(40).nullish().transform((v) => v ?? 6),
  })
  .nullable()
  .optional();

export const canvasElementSpecSchema = z.object({
  id: z.string().min(1).max(80).nullish().transform((v) => v || `el_${Math.random().toString(36).slice(2, 8)}`),
  type: z.enum(['rect', 'circle', 'triangle', 'line', 'textbox', 'image']),
  role: z.string().min(1).max(80).nullish().transform((v) => v || 'element'),
  left: z.coerce.number(),
  top: z.coerce.number(),
  width: z.coerce.number().min(2).max(4000).nullish().transform((v) => v ?? 100),
  height: z.coerce.number().min(2).max(4000).nullish().transform((v) => v ?? 100),
  angle: z.coerce.number().min(-360).max(360).nullish().transform((v) => v ?? 0),
  opacity: z.coerce.number().min(0).max(1).nullish().transform((v) => v ?? 1),
  fill: hexOrColor.nullish().transform((v) => v || '#159BD0'),
  stroke: z.string().nullish().transform((v) => v ?? ''),
  strokeWidth: z.coerce.number().min(0).max(40).nullish().transform((v) => v ?? 0),
  rx: z.coerce.number().min(0).max(400).nullish().transform((v) => v ?? 0),
  ry: z.coerce.number().min(0).max(400).nullish().transform((v) => v ?? 0),
  text: z.string().nullish().transform((v) => v ?? undefined),
  fontFamily: z.string().nullish().transform((v) => v || 'Plus Jakarta Sans'),
  fontSize: z.coerce.number().min(6).max(240).nullish().transform((v) => v ?? 24),
  fontWeight: z.union([z.string(), z.number()]).nullish().transform((v) => v ?? '600'),
  fontStyle: z.enum(['normal', 'italic']).nullish().transform((v) => v || 'normal'),
  textAlign: z.enum(['left', 'center', 'right']).nullish().transform((v) => v || 'left'),
  lineHeight: z.coerce.number().min(0.7).max(3).nullish().transform((v) => v ?? 1.2),
  charSpacing: z.coerce.number().min(-200).max(800).nullish().transform((v) => v ?? 0),
  assetKey: z.string().nullish().transform((v) => v ?? undefined),
  imageFit: z.enum(['cover', 'contain']).nullish().transform((v) => v || 'cover'),
  clipShape: z.enum(['none', 'rounded', 'circle']).nullish().transform((v) => v || 'none'),
  shadow: shadowSchema,
});

export const posterDesignSchema = z.object({
  layoutArchetype: z.string().min(1).max(80),
  imagePlacement: z.string().min(1).max(80),
  backgroundStyle: z.string().min(1).max(80),
  decorativeStyle: z.string().min(1).max(80),
  colorPalette: z.object({
    background: hexOrColor,
    surface: hexOrColor,
    primary: hexOrColor,
    secondary: hexOrColor,
    accent: hexOrColor,
    textPrimary: hexOrColor,
    textSecondary: hexOrColor,
  }),
  typography: z.object({
    headingFont: z.string().min(1).max(80),
    bodyFont: z.string().min(1).max(80),
  }),
  metadata: z.object({
    headline: z.string().min(1).max(300),
    subheadline: z.string().max(400).nullish().transform((v) => v || ''),
    summary: z.string().max(500).nullish().transform((v) => v || ''),
  }),
  elements: z.array(canvasElementSpecSchema).min(3).max(60),
});

export const elementUpdatePatchSchema = z.object({
  id: z.string().min(1),
  changes: z
    .object({
      left: z.coerce.number().nullish(),
      top: z.coerce.number().nullish(),
      width: z.coerce.number().min(2).max(4000).nullish(),
      height: z.coerce.number().min(2).max(4000).nullish(),
      radius: z.coerce.number().min(2).max(2000).nullish(),
      scaleX: z.coerce.number().min(0.05).max(20).nullish(),
      scaleY: z.coerce.number().min(0.05).max(20).nullish(),
      angle: z.coerce.number().min(-360).max(360).nullish(),
      opacity: z.coerce.number().min(0).max(1).nullish(),
      fill: z.string().nullish(),
      stroke: z.string().nullish(),
      strokeWidth: z.coerce.number().min(0).max(40).nullish(),
      text: z.string().nullish(),
      fontFamily: z.string().nullish(),
      fontSize: z.coerce.number().min(6).max(240).nullish(),
      fontWeight: z.union([z.string(), z.number()]).nullish(),
      fontStyle: z.enum(['normal', 'italic']).nullish(),
      textAlign: z.enum(['left', 'center', 'right']).nullish(),
      lineHeight: z.coerce.number().min(0.7).max(3).nullish(),
      charSpacing: z.coerce.number().min(-200).max(800).nullish(),
      rx: z.coerce.number().min(0).max(400).nullish(),
      ry: z.coerce.number().min(0).max(400).nullish(),
      shadow: shadowSchema,
      zIndexAction: z
        .enum(['bringToFront', 'sendToBack', 'bringForward', 'sendBackward'])
        .nullish(),
    })
    .passthrough(),
});

export const posterEditSchema = z.object({
  summary: z.string().min(1).max(400).nullish().transform((v) => v || 'Applied AI layout updates'),
  backgroundColor: z.string().nullish(),
  updates: z.array(elementUpdatePatchSchema).nullish().transform((v) => v || []),
  additions: z.array(canvasElementSpecSchema).nullish().transform((v) => v || []),
  deletions: z.array(z.string()).nullish().transform((v) => v || []),
});

const hex6 = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** Small "theme + copy" contract: the model never supplies coordinates or factual content. */
export const posterThemeSchema = z.object({
  primary: hex6.nullish().transform((v) => v || undefined),
  secondary: hex6.nullish().transform((v) => v || undefined),
  accent: hex6.nullish().transform((v) => v || undefined),
  highlight: hex6.nullish().transform((v) => v || undefined),
  ink: hex6.nullish().transform((v) => v || undefined),
  motif: z.enum(['corporate', 'heritage', 'campus', 'celebration']).nullish().transform((v) => v || undefined),
  layoutVariant: z
    .enum([
      'arch_spotlight',
      'editorial_split',
      'cinematic_hero',
      'bold_diagonal',
      'swiss_minimal',
      'festive_ribbon',
    ])
    .nullish()
    .transform((v) => v || undefined),
  badgeText: z.string().max(48).nullish().transform((v) => v || ''),
  decorativeDensity: z.enum(['minimal', 'balanced', 'rich']).nullish().transform((v) => v || undefined),
  tagline: z.string().max(90).nullish().transform((v) => v || ''),
  support: z.string().max(140).nullish().transform((v) => v || ''),
});
