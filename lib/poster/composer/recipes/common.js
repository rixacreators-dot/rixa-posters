import { T, R, IMG, gradient, nid, footerBand } from '../components.js';
import { cornerSplashes, skylineStrip, confetti } from '../assets.js';
import { fitSize, textWidth, wrapLines } from '../text-fit.js';
import { tint } from '../theme.js';

export const assetUrl = (a) => a?.secureUrl || a?.url || null;

export function pickAsset(assets = [], types) {
  return assets.find((a) => types.includes(a.assetType) && assetUrl(a)) || null;
}

export function pickField(details = {}, keys) {
  for (const k of keys) {
    const v = details?.[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
    if (typeof v === 'number') return String(v);
  }
  return '';
}

export function initialsOf(name = '') {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

/** Gradient background + corner splashes + skyline (drawn first). */
export function backdrop({ W, H, theme, u, skylineTop, seed }) {
  const bg = gradient(0, 0, W * 0.3, H, [[0, theme.bgFrom], [0.55, '#FFFFFF'], [1, theme.bgTo]]);
  const objs = [R({ x: 0, y: 0, w: W, h: H, fill: bg, role: 'background' })];
  objs.push(...cornerSplashes(theme, W, H, seed));
  const base = skylineTop.base;
  objs.push(...skylineStrip(theme, W, base, skylineTop.height, seed));
  return objs;
}

export function headerLockup({ W, y, u, theme, branding, school, department, m }) {
  const logos = [branding?.officialLogoUrl, branding?.secondaryLogoUrl, department?.logoUrl].filter(Boolean);
  const objects = [];
  const rowH = 58 * u;
  if (logos.length) {
    const slot = (W - m * 2) / logos.length;
    logos.forEach((src, i) => {
      const bw = Math.min(slot - 30 * u, 150 * u);
      objects.push(IMG({ src, x: m + slot * i + (slot - bw) / 2, y, w: bw, h: rowH, fit: 'contain', role: 'logo' }));
      if (i > 0) objects.push(R({ x: m + slot * i - 1, y: y + 6 * u, w: 2, h: rowH - 12 * u, fill: tint(theme.primary, 0.55), role: 'logo_divider' }));
    });
  } else {
    const name = branding?.institutionName || 'Institution';
    const s = fitSize(name.toUpperCase(), { maxW: W - m * 2, max: 26 * u, min: 12, font: theme.headingFont, weight: 800 });
    objects.push(T({ text: name.toUpperCase(), x: m, y: y + (rowH - s) / 2, w: W - m * 2, size: s, weight: 800, color: theme.primary, font: theme.headingFont, align: 'center', spacing: 80, role: 'institution_name' }));
  }
  let cy = y + rowH + 8 * u;
  objects.push(R({ x: m, y: cy, w: W - m * 2, h: 2, fill: tint(theme.primary, 0.6), role: 'header_rule' }));
  cy += 12 * u;
  const sName = school?.name || '';
  const dName = department?.name ? `Department of ${department.name.replace(/^Department of /i, '')}` : '';
  if (sName) {
    const s = fitSize(sName, { maxW: W - m * 2, max: 30 * u, min: 14, font: theme.headingFont, weight: 800 });
    objects.push(T({ text: sName, x: m, y: cy, w: W - m * 2, size: s, weight: 800, color: theme.ink, font: theme.headingFont, align: 'center', role: 'school_name' }));
    cy += s * 1.3;
  }
  if (dName) {
    const s = fitSize(dName, { maxW: W - m * 2, max: 20 * u, min: 11, font: theme.bodyFont, weight: 700 });
    objects.push(T({ text: dName, x: m, y: cy, w: W - m * 2, size: s, weight: 700, color: theme.deep, font: theme.bodyFont, align: 'center', role: 'department_name' }));
    cy += s * 1.4;
  }
  return { objects, bottom: cy };
}

export function footer({ W, H, u, theme, branding }) {
  const h = 50 * u;
  const address = branding?.address || '';
  let website = branding?.website || '';
  let fallback = '';
  if (!address && !website) fallback = branding?.collegeFooter || '';
  const f = footerBand({ W, y: H - h, h, theme, u, address: address || fallback, website });
  return { objects: f.objects, top: H - h, h };
}

export { confetti, textWidth, wrapLines, fitSize, nid };
