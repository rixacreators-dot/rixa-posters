import { T, IMG, stackedTitle, scriptLine, infoCard, photoHero, brushRibbon } from '../components.js';
import { fitSize, wrapLines } from '../text-fit.js';
import { backdrop, headerLockup, footer, pickAsset, assetUrl, initialsOf, confetti, signatureObjects } from './common.js';

const humanize = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).trim();
const NAME_KEYS = ['studentName', 'staffName', 'facultyName', 'teamName', 'winnerName', 'mainHeading', 'name', 'recipientName'];
const SKIP = new Set(['additionalDetails', 'supportingDetails', 'supportingContent', 'summary', 'registerNumber', 'customNote']);

export function genericRecipe(ctx) {
  const { W, H, u, theme, branding, school, department, details, assets, purpose, m } = ctx;
  const innerW = W - m * 2;
  const cx = W / 2;
  const nameKey = NAME_KEYS.find((k) => typeof details?.[k] === 'string' && details[k].trim());
  const name = nameKey ? details[nameKey].trim() : Object.values(details || {}).find((v) => typeof v === 'string' && v.trim()) || purpose?.name || 'Achievement';
  const extras = Object.entries(details || {})
    .filter(([k, v]) => k !== nameKey && !SKIP.has(k) && typeof v === 'string' && v.trim())
    .map(([k, v]) => ({ label: humanize(k).toUpperCase(), value: v.trim() }));
  const note = [details?.additionalDetails, details?.supportingDetails, details?.supportingContent, details?.customNote]
    .find((v) => typeof v === 'string' && v.trim())?.trim() || '';
  const photo = pickAsset(assets, ['STUDENT_PHOTO', 'STAFF_PHOTO', 'GROUP_PHOTO', 'GRAPHIC']);
  const companyLogo = pickAsset(assets, ['COMPANY_LOGO']);

  const f = footer({ W, H, u, theme, branding });
  const hdr = headerLockup({ W, y: 20 * u, u, theme, branding, school, department, m });
  const top = hdr.bottom + 14 * u;
  const sigObjs = signatureObjects({ W, fTop: f.top, u, theme, assets, m });
  const label = (theme.badgeText || purpose?.name || 'Congratulations').toUpperCase();

  const cardCols = extras.slice(0, 3);

  // Landscape or Editorial Split layout
  const isSplit = W > H * 1.15 || theme.layoutVariant === 'editorial_split';
  if (isSplit) {
    const leftW = innerW * 0.54;
    const rightW = innerW * 0.42;
    const leftX = m;
    const rightX = W - m - rightW;
    const availH = f.top - top - 16 * u;

    const rw = Math.min(leftW, Math.max(280 * u, label.length * 20 * u));
    const ribH = 44 * u;
    const ribbon = brushRibbon({ x: leftX, y: top, w: rw, h: ribH, theme, u, parts: [{ text: label, color: '#FFFFFF' }] });
    let ly = top + ribH + 14 * u;
    const ttl = stackedTitle({ text: name.toUpperCase(), cx: leftX + leftW / 2, y: ly, maxW: leftW, theme, u, max: 54, min: 24, maxLines: 2 });
    ly += ttl.h + 12 * u;

    const logoObjs = [];
    if (companyLogo) {
      const lw = Math.min(leftW * 0.55, 200 * u);
      const lh = 52 * u;
      logoObjs.push(IMG({ src: assetUrl(companyLogo), x: leftX + (leftW - lw) / 2, y: ly, w: lw, h: lh, fit: 'contain', role: 'company_logo' }));
      ly += lh + 10 * u;
    }

    const cardH = cardCols.length ? 68 * u : 0;
    const cardObjs = cardCols.length ? infoCard({ x: leftX, y: ly, w: leftW, cols: cardCols, theme, u, h: cardH }).objects : [];
    if (cardCols.length) ly += cardH + 12 * u;

    const tagObjs = theme.tagline ? scriptLine({ text: theme.tagline, cx: leftX + leftW / 2, y: ly, maxW: leftW, theme, max: 34 * u }).objects : [];
    const restText = extras.slice(3).map((e) => `${e.label}: ${e.value}`).concat(note ? [note] : []).join('\n');
    const restLines = restText ? wrapLines(restText, 12.5 * u, leftW, theme.bodyFont, 600).slice(0, 4) : [];
    const restObjs = restLines.length
      ? [T({ text: restLines.join('\n'), x: leftX, y: Math.min(f.top - 42 * u, ly + (tagObjs.length ? 38 * u : 0)), w: leftW, size: 12.5 * u, weight: 600, color: theme.muted, font: theme.bodyFont, align: 'center', lh: 1.35, role: 'additional_details' })]
      : [];

    const photoH = Math.min(availH * 0.85, rightW * 1.15);
    const photoW = Math.min(rightW * 0.88, photoH * 0.82);
    const photoY = top + (availH - photoH) / 2;
    const hero = photoHero({ cx: rightX + rightW / 2, y: photoY, w: photoW, h: photoH, theme, src: assetUrl(photo), initials: initialsOf(name), u });

    const objs = [
      ...backdrop({ W, H, theme, u, skylineTop: { base: f.top - 2, height: Math.max(85 * u, availH * 0.25) }, seed: ctx.seed, assets }),
      ...confetti(theme, rightX - 20 * u, photoY - 20 * u, rightW + 40 * u, photoH + 40 * u, 20, ctx.seed + 1),
      ...hdr.objects,
      ...ribbon.objects,
      ...ttl.objects,
      ...logoObjs,
      ...cardObjs,
      ...tagObjs,
      ...restObjs,
      ...hero.objects,
      ...sigObjs,
      ...f.objects,
    ];
    return { objects: objs, headline: name };
  }

  // Portrait & Square Composition
  const ribH = 48 * u;
  const ttl = stackedTitle({ text: name.toUpperCase(), cx, y: 0, maxW: innerW, theme, u, max: 68, min: 28, maxLines: 2 });
  const logoH = companyLogo ? 60 * u : 0;
  const cardH = cardCols.length ? 70 * u : 0;
  const rest = extras.slice(3).map((e) => `${e.label}: ${e.value}`).concat(note ? [note] : []).join('\n');
  const restLines = rest ? wrapLines(rest, 13 * u, innerW, theme.bodyFont, 600).slice(0, 5) : [];
  const restH = restLines.length * 13 * u * 1.4;
  const tag = theme.tagline ? scriptLine({ text: theme.tagline, cx, y: 0, maxW: innerW * 0.9, theme, max: 42 * u }) : { h: 0 };
  const fixed = ribH + ttl.h + logoH + cardH + restH + tag.h;
  const count = [ribH, ttl.h, logoH, cardH, restH, tag.h].filter((b) => b > 0).length + 1;
  const avail = f.top - top - 10 * u;
  let gap = 10 * u;
  let photoH = avail - fixed - gap * count;
  const cap = Math.min(W * 0.64, 420 * u);
  if (photoH > cap) { gap += (photoH - cap) / count; photoH = cap; }
  photoH = Math.max(photoH, 130 * u);
  const photoW = Math.min(photoH * 0.8, W * 0.52);

  let y = top;
  const body = [];
  const rw = Math.min(innerW, Math.max(300 * u, label.length * 22 * u));
  body.push(...brushRibbon({ x: cx - rw / 2, y, w: rw, h: ribH, theme, u, parts: [{ text: label, color: '#FFFFFF' }] }).objects);
  y += ribH + gap;
  body.push(...stackedTitle({ text: name.toUpperCase(), cx, y, maxW: innerW, theme, u, max: 68, min: 28, maxLines: 2 }).objects);
  y += ttl.h + gap;
  const photoY = y;
  body.push(...photoHero({ cx, y, w: photoW, h: photoH, theme, src: assetUrl(photo), initials: initialsOf(name), u }).objects);
  y += photoH + gap;
  if (companyLogo) {
    const lw = Math.min(innerW * 0.5, 220 * u);
    body.push(IMG({ src: assetUrl(companyLogo), x: cx - lw / 2, y, w: lw, h: logoH, fit: 'contain', role: 'company_logo' }));
    y += logoH + gap;
  }
  if (tag.h) { body.push(...scriptLine({ text: theme.tagline, cx, y, maxW: innerW * 0.9, theme, max: 42 * u }).objects); y += tag.h + gap; }
  if (cardCols.length) { body.push(...infoCard({ x: m, y, w: innerW, cols: cardCols, theme, u, h: cardH }).objects); y += cardH + gap; }
  if (restLines.length) body.push(T({ text: restLines.join('\n'), x: m, y, w: innerW, size: 13 * u, weight: 600, color: theme.muted, font: theme.bodyFont, align: 'center', lh: 1.4, role: 'additional_details' }));

  const objs = [
    ...backdrop({ W, H, theme, u, skylineTop: { base: f.top - 2, height: Math.max(90 * u, (f.top - photoY) * 0.5) }, seed: ctx.seed, assets }),
    ...(theme.decorativeDensity !== 'minimal' ? confetti(theme, m, photoY - ttl.h * 0.3, innerW, photoH + ttl.h * 0.3, 26, ctx.seed + 1) : []),
    ...hdr.objects,
    ...body,
    ...sigObjs,
    ...f.objects,
  ];
  void fitSize;
  return { objects: objs, headline: name };
}
