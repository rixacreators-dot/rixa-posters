// Theme derivation: brand colours + optional AI theme -> a fully resolved palette.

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

const HEX = /^#[0-9a-fA-F]{6}$/;
const pick = (v, fb) => (typeof v === 'string' && HEX.test(v) ? v : fb);

export const MOTIFS = ['corporate', 'heritage', 'campus', 'celebration'];

export function buildTheme({ branding, aiTheme = null, seed = 0 } = {}) {
  const ai = aiTheme || {};
  const primary = pick(ai.primary, pick(branding?.primaryColor, '#159BD0'));
  const secondary = pick(ai.secondary, pick(branding?.secondaryColor, '#F36C21'));
  const accent = pick(ai.accent, pick(branding?.accentColor, '#8DBB2B'));
  const ink = pick(ai.ink, '#0B2239');
  const highlight = pick(ai.highlight, secondary);
  const motif = MOTIFS.includes(ai.motif) ? ai.motif : MOTIFS[Math.abs(seed) % MOTIFS.length];
  return {
    primary,
    secondary,
    accent,
    ink,
    highlight,
    muted: mix(ink, '#FFFFFF', 0.35),
    bgFrom: tint(primary, 0.93),
    bgTo: tint(secondary, 0.92),
    deep: shade(primary, 0.45),
    motif,
    headingFont: 'Poppins',
    bodyFont: 'Montserrat',
    scriptFont: 'Dancing Script',
    tagline: typeof ai.tagline === 'string' ? ai.tagline.slice(0, 90) : '',
    support: typeof ai.support === 'string' ? ai.support.slice(0, 140) : '',
  };
}
