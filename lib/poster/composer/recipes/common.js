import { T, R, IMG, gradient, nid, footerBand } from '../components.js';
import { cornerSplashes, skylineStrip, confetti, geometricAccents } from '../assets.js';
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

/** Style-aware gradient background + optional uploaded backdrop + creative geometric/splash layers. */
export function backdrop({ W, H, theme, u, skylineTop, seed, assets = [] }) {
  const bg = gradient(0, 0, W * 0.45, H, [
    [0, theme.bgFrom],
    [0.52, theme.bgMid || '#FFFFFF'],
    [1, theme.bgTo],
  ]);
  const objs = [R({ x: 0, y: 0, w: W, h: H, fill: bg, role: 'background' })];

  const uploadedBg = pickAsset(assets, ['BACKGROUND']);
  if (uploadedBg) {
    objs.push({
      ...IMG({ src: assetUrl(uploadedBg), x: 0, y: 0, w: W, h: H, fit: 'cover', role: 'background_image' }),
      opacity: theme.isDark ? 0.22 : 0.14,
    });
  }

  // Add geometric accents for Swiss Minimal, Bold Diagonal, or Cinematic Hero
  objs.push(...geometricAccents(theme, W, H, seed));

  // Add organic splashes & skyline for balanced/rich non-minimal styles
  if (theme.layoutVariant !== 'swiss_minimal') {
    if (theme.layoutVariant !== 'cinematic_hero') {
      objs.push(...cornerSplashes(theme, W, H, seed));
    }
    if (theme.decorativeDensity !== 'minimal') {
      const base = skylineTop.base;
      objs.push(...skylineStrip(theme, W, base, skylineTop.height, seed));
    }
  }
  return objs;
}

export function signatureObjects({ W, fTop, u, theme, assets = [], m }) {
  const sig = pickAsset(assets, ['SIGNATURE']);
  if (!sig) return [];
  const sw = 120 * u;
  const sh = 42 * u;
  const x = W - m - sw;
  const y = fTop - sh - 10 * u;
  return [
    IMG({ src: assetUrl(sig), x, y, w: sw, h: sh, fit: 'contain', role: 'signature' }),
    T({
      text: 'Authorized Signatory',
      x,
      y: y + sh + 1,
      w: sw,
      size: 9 * u,
      weight: 600,
      color: theme.muted,
      font: theme.bodyFont,
      align: 'center',
      role: 'signature_label',
    }),
  ];
}

export function headerLockup({ W, y, u, theme, branding, school, department, m }) {
  const logos = [branding?.officialLogoUrl, branding?.secondaryLogoUrl, department?.logoUrl].filter(Boolean);
  const objects = [];
  const rowH = 54 * u;
  if (logos.length) {
    const slot = (W - m * 2) / logos.length;
    logos.forEach((src, i) => {
      const bw = Math.min(slot - 30 * u, 145 * u);
      objects.push(IMG({ src, x: m + slot * i + (slot - bw) / 2, y, w: bw, h: rowH, fit: 'contain', role: 'logo' }));
      if (i > 0) objects.push(R({ x: m + slot * i - 1, y: y + 6 * u, w: 2, h: rowH - 12 * u, fill: tint(theme.primary, 0.55), role: 'logo_divider' }));
    });
  } else {
    const name = branding?.institutionName || 'Rixa Group of Institutions';
    const s = fitSize(name.toUpperCase(), { maxW: W - m * 2, max: 24 * u, min: 12, font: theme.headingFont, weight: 800 });
    objects.push(
      T({
        text: name.toUpperCase(),
        x: m,
        y: y + (rowH - s) / 2,
        w: W - m * 2,
        size: s,
        weight: 800,
        color: theme.isDark ? '#7DD3FC' : theme.primary,
        font: theme.headingFont,
        align: 'center',
        spacing: 80,
        role: 'institution_name',
      })
    );
  }
  let cy = y + rowH + 6 * u;
  objects.push(R({ x: m, y: cy, w: W - m * 2, h: 2, fill: tint(theme.primary, theme.isDark ? 0.25 : 0.6), role: 'header_rule' }));
  cy += 10 * u;
  const sName = school?.name || '';
  const dName = department?.name ? `Department of ${department.name.replace(/^Department of /i, '')}` : '';
  if (sName) {
    const s = fitSize(sName, { maxW: W - m * 2, max: 28 * u, min: 14, font: theme.headingFont, weight: 800 });
    objects.push(T({ text: sName, x: m, y: cy, w: W - m * 2, size: s, weight: 800, color: theme.ink, font: theme.headingFont, align: 'center', role: 'school_name' }));
    cy += s * 1.25;
  }
  if (dName) {
    const s = fitSize(dName, { maxW: W - m * 2, max: 19 * u, min: 11, font: theme.bodyFont, weight: 700 });
    objects.push(T({ text: dName, x: m, y: cy, w: W - m * 2, size: s, weight: 700, color: theme.isDark ? theme.secondary : theme.deep, font: theme.bodyFont, align: 'center', role: 'department_name' }));
    cy += s * 1.35;
  }
  return { objects, bottom: cy };
}

export function footer({ W, H, u, theme, branding }) {
  const h = 48 * u;
  const address = branding?.address || '';
  let website = branding?.website || '';
  let fallback = '';
  if (!address && !website) fallback = branding?.collegeFooter || '';
  const f = footerBand({ W, y: H - h, h, theme, u, address: address || fallback, website });
  return { objects: f.objects, top: H - h, h };
}

export { confetti, textWidth, wrapLines, fitSize, nid };
