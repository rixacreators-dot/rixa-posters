import { z } from 'zod';

const hexOrColor = z.string().min(1).max(240);

const safeNumber = (fallback = 0, min = -Infinity, max = Infinity) =>
  z.unknown().optional().transform((v) => {
    if (v === undefined || v === null || v === '') return fallback;
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  });

export const linearGradientSchema = z.object({
  type: z.string().nullish().transform(() => 'linear'),
  direction: z
    .string()
    .nullish()
    .transform((v) => {
      const d = String(v || '').toLowerCase();
      if (d === 'horizontal' || d === 'vertical' || d === 'diagonal_reverse') return d;
      return 'diagonal';
    }),
  colors: z.array(hexOrColor).min(2).max(8).transform((arr) => arr.slice(0, 4)),
});

export const fillSpecSchema = z.union([hexOrColor, linearGradientSchema]);

export const shadowSchema = z
  .union([
    z.object({
      color: z.string().nullish().transform((v) => v || 'rgba(15, 23, 42, 0.14)'),
      blur: z.coerce.number().min(0).max(80).nullish().transform((v) => v ?? 16),
      offsetX: z.coerce.number().min(-60).max(60).nullish().transform((v) => v ?? 0),
      offsetY: z.coerce.number().min(-60).max(60).nullish().transform((v) => v ?? 6),
    }),
    z.string().transform((s) => {
      if (!s || s === 'none') return null;
      const rgbaMatch = s.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/);
      return {
        color: rgbaMatch ? rgbaMatch[0] : 'rgba(15, 23, 42, 0.2)',
        blur: 18,
        offsetX: 0,
        offsetY: 6,
      };
    }),
  ])
  .nullable()
  .optional();

export const canvasElementSpecSchema = z.object({
  id: z
    .string()
    .min(1)
    .max(80)
    .nullish()
    .transform((v) => v || `el_${Math.random().toString(36).slice(2, 8)}`),
  type: z
    .string()
    .nullish()
    .transform((v) => {
      const t = String(v || 'rect').toLowerCase().trim();
      if (['rect', 'circle', 'triangle', 'line', 'path', 'textbox', 'image'].includes(t)) return t;
      if (['text', 'i-text', 'heading', 'label'].includes(t)) return 'textbox';
      if (['ellipse', 'dot', 'ring'].includes(t)) return 'circle';
      if (['svg', 'wave', 'curve', 'polygon', 'swoosh'].includes(t)) return 'path';
      return 'rect';
    }),
  role: z.string().min(1).max(80).nullish().transform((v) => v || 'element'),
  left: safeNumber(0, -1000, 5000),
  top: safeNumber(0, -1000, 5000),
  width: safeNumber(100, 2, 4000),
  height: safeNumber(100, 2, 4000),
  angle: safeNumber(0, -360, 360),
  opacity: safeNumber(1, 0, 1),
  fill: fillSpecSchema.nullish().transform((v) => v || '#159BD0'),
  stroke: z.string().nullish().transform((v) => v ?? ''),
  strokeWidth: safeNumber(0, 0, 40),
  rx: safeNumber(0, 0, 400),
  ry: safeNumber(0, 0, 400),
  path: z.string().max(4000).nullish().transform((v) => v ?? undefined),
  text: z.string().nullish().transform((v) => v ?? undefined),
  fontFamily: z.string().nullish().transform((v) => v || 'Plus Jakarta Sans'),
  fontSize: safeNumber(24, 6, 240),
  fontWeight: z.union([z.string(), z.number()]).nullish().transform((v) => v ?? '600'),
  fontStyle: z.string().nullish().transform((v) => (String(v || '').toLowerCase() === 'italic' ? 'italic' : 'normal')),
  textAlign: z.string().nullish().transform((v) => {
    const a = String(v || '').toLowerCase();
    return a === 'center' || a === 'right' ? a : 'left';
  }),
  lineHeight: safeNumber(1.2, 0.7, 3),
  charSpacing: safeNumber(0, -200, 800),
  assetKey: z.string().nullish().transform((v) => v ?? undefined),
  imageFit: z.string().nullish().transform((v) => (String(v || '').toLowerCase() === 'contain' ? 'contain' : 'cover')),
  clipShape: z.string().nullish().transform((v) => {
    const c = String(v || '').toLowerCase();
    return c === 'rounded' || c === 'circle' || c === 'arch' ? c : 'none';
  }),
  shadow: shadowSchema,
});

export const posterDesignSchema = z.object({
  layoutArchetype: z.string().min(1).max(80),
  imagePlacement: z.string().min(1).max(80),
  backgroundStyle: z.string().min(1).max(80),
  decorativeStyle: z.string().min(1).max(80),
  backgroundFill: fillSpecSchema.nullish().transform((v) => v || undefined),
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
  elements: z.array(canvasElementSpecSchema).min(3).max(75),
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

/** Legacy theme + copy contract kept for compatibility tests if needed. */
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
