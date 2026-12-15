// Theme derivation: brand colours + style direction + optional AI theme -> a fully resolved palette & layout recipe.

export function hexToRgb(hex) {
  const h = String(hex || '#000000').replace('#', '');
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0');
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) || 0);
}

export function mix(a, b, t) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const out = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export const tint = (c, t) => mix(c, '#FFFFFF', t);
export const shade = (c, t) => mix(c, '#000000', t);

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const pick = (v, fb) => (typeof v === 'string' && HEX.test(v) ? v : fb);

export const MOTIFS = ['corporate', 'heritage', 'campus', 'celebration'];

const STYLE_DEFAULTS = {
  cinematic: {
    layoutVariant: 'cinematic_hero',
    isDark: true,
    motif: 'corporate',
    decorativeDensity: 'balanced',
    headingFont: 'Montserrat',
    bodyFont: 'Plus Jakarta Sans',
  },
  minimal: {
    layoutVariant: 'swiss_minimal',
    isDark: false,
    motif: 'corporate',
    decorativeDensity: 'minimal',
    headingFont: 'Plus Jakarta Sans',
    bodyFont: 'Inter',
  },
  creative: {
    layoutVariant: 'bold_diagonal',
    isDark: false,
    motif: 'celebration',
    decorativeDensity: 'rich',
    headingFont: 'Poppins',
    bodyFont: 'Montserrat',
  },
  festive: {
    layoutVariant: 'festive_ribbon',
    isDark: false,
    motif: 'celebration',
    decorativeDensity: 'rich',
    headingFont: 'Poppins',
    bodyFont: 'Montserrat',
  },
  corporate: {
    layoutVariant: 'editorial_split',
    isDark: false,
    motif: 'corporate',
    decorativeDensity: 'balanced',
    headingFont: 'Plus Jakarta Sans',
    bodyFont: 'Inter',
  },
  academic: {
    layoutVariant: 'arch_spotlight',
    isDark: false,
    motif: 'heritage',
    decorativeDensity: 'balanced',
    headingFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
  },
  professional: {
    layoutVariant: 'editorial_split',
    isDark: false,
    motif: 'campus',
    decorativeDensity: 'balanced',
    headingFont: 'Plus Jakarta Sans',
    bodyFont: 'Inter',
  },
  modern: {
    layoutVariant: 'arch_spotlight',
    isDark: false,
    motif: 'campus',
    decorativeDensity: 'balanced',
    headingFont: 'Poppins',
    bodyFont: 'Montserrat',
  },
};

const COLOR_DIRECTION_OVERRIDES = {
  blue: { primary: '#159BD0', secondary: '#0E4D7B', accent: '#8DBB2B' },
  orange: { primary: '#F36C21', secondary: '#159BD0', accent: '#8DBB2B' },
  emerald: { primary: '#8DBB2B', secondary: '#159BD0', accent: '#F36C21' },
  midnight: { primary: '#159BD0', secondary: '#F36C21', accent: '#8DBB2B', forceDark: true },
};

export function buildTheme({ branding, aiTheme = null, preferences = null, seed = 0 } = {}) {
  const ai = aiTheme || {};
  const styleKey = String(preferences?.style || 'Modern').trim().toLowerCase();
  const styleCfg = STYLE_DEFAULTS[styleKey] || STYLE_DEFAULTS.modern;

  const dirKey = String(preferences?.colorDirection || 'auto').trim().toLowerCase();
  const dirOverride = Object.entries(COLOR_DIRECTION_OVERRIDES).find(([k]) => dirKey.includes(k))?.[1] || null;

  const primary = pick(ai.primary, dirOverride?.primary || pick(branding?.primaryColor, '#159BD0'));
  const secondary = pick(ai.secondary, dirOverride?.secondary || pick(branding?.secondaryColor, '#F36C21'));
  const accent = pick(ai.accent, dirOverride?.accent || pick(branding?.accentColor, '#8DBB2B'));

  const isDark = Boolean(styleCfg.isDark || dirOverride?.forceDark || ai.layoutVariant === 'cinematic_hero');
  const rawInk = pick(ai.ink, isDark ? '#F8FAFC' : '#0B2239');
  // Ensure ink always contrasts against light or dark background
  const ink = isDark
    ? luminance(rawInk) < 0.55
      ? '#F8FAFC'
      : rawInk
    : luminance(rawInk) > 0.45
    ? '#0B2239'
    : rawInk;

  const highlight = pick(ai.highlight, secondary);
  const motif = MOTIFS.includes(ai.motif) ? ai.motif : styleCfg.motif || MOTIFS[Math.abs(seed) % MOTIFS.length];
  const layoutVariant = ai.layoutVariant || styleCfg.layoutVariant;
  const decorativeDensity = ai.decorativeDensity || styleCfg.decorativeDensity;

  return {
    primary,
    secondary,
    accent,
    ink,
    highlight,
    isDark,
    layoutVariant,
    decorativeDensity,
    muted: isDark ? '#CBD5E1' : mix(ink, '#FFFFFF', 0.35),
    bgFrom: isDark ? '#071426' : layoutVariant === 'swiss_minimal' ? '#FFFFFF' : tint(primary, 0.92),
    bgMid: isDark ? '#0D223D' : '#FFFFFF',
    bgTo: isDark ? '#122E52' : layoutVariant === 'swiss_minimal' ? '#F6F9FC' : tint(secondary, 0.91),
    cardFill: isDark ? '#112542' : '#FFFFFF',
    cardStroke: isDark ? tint(primary, 0.2) : primary,
    deep: isDark ? tint(primary, 0.25) : shade(primary, 0.45),
    motif,
    headingFont: styleCfg.headingFont || 'Poppins',
    bodyFont: styleCfg.bodyFont || 'Montserrat',
    scriptFont: 'Dancing Script',
    badgeText: typeof ai.badgeText === 'string' ? ai.badgeText.trim().slice(0, 48) : '',
    tagline: typeof ai.tagline === 'string' ? ai.tagline.slice(0, 90) : '',
    support: typeof ai.support === 'string' ? ai.support.slice(0, 140) : '',
  };
}
