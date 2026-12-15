import { T, pillLabel, stackedTitle, scriptLine, infoCard, photoHero, IMG, brushRibbon } from '../components.js';
import { fitSize, wrapLines } from '../text-fit.js';
import { backdrop, headerLockup, footer, pickAsset, pickField, assetUrl, initialsOf, confetti, signatureObjects } from './common.js';

export function placementRecipe(ctx) {
  const { W, H, u, theme, branding, school, department, details, assets, m } = ctx;
  const name = pickField(details, ['studentName']) || 'Student Name';
  const company = pickField(details, ['companyName']);
  const role = pickField(details, ['designation']);
  const pkg = pickField(details, ['package']);
  const reg = pickField(details, ['registerNumber']);
  const note = pickField(details, ['additionalDetails']);
  const photo = pickAsset(assets, ['STUDENT_PHOTO', 'STAFF_PHOTO', 'GROUP_PHOTO']);
  const logo = pickAsset(assets, ['COMPANY_LOGO']);
  const cx = W / 2;
  const innerW = W - m * 2;

  const f = footer({ W, H, u, theme, branding });
  const hdr = headerLockup({ W, y: 20 * u, u, theme, branding, school, department, m });
  const top = hdr.bottom + 14 * u;
  const sigObjs = signatureObjects({ W, fTop: f.top, u, theme, assets, m });

  const cols = [];
  if (role) cols.push({ icon: 'briefcase', label: 'ROLE', value: role });
  if (pkg) cols.push({ icon: 'award', label: 'PACKAGE OFFERED', value: pkg, highlight: true });
  if (reg) cols.push({ icon: 'user', label: 'REGISTER NO.', value: reg });

  // Landscape or Editorial Split layout: 2-column magazine composition
  const isSplit = W > H * 1.15 || theme.layoutVariant === 'editorial_split';
  if (isSplit) {
    const leftW = innerW * 0.54;
    const rightW = innerW * 0.42;
    const leftX = m;
    const rightX = W - m - rightW;
    const rightCx = rightX + rightW / 2;
    const availH = f.top - top - 16 * u;

    const ribW = Math.min(leftW, 380 * u);
    const ribH = 44 * u;
    const ribbon = brushRibbon({
      x: leftX,
      y: top,
      w: ribW,
      h: ribH,
      theme,
      u,
      parts: [{ text: 'CONGRATULATIONS', color: '#FFFFFF' }],
    });

    let ly = top + ribH + 14 * u;
    const title = stackedTitle({
      text: name.toUpperCase(),
      cx: leftX + leftW / 2,
      y: ly,
      maxW: leftW,
      theme,
      u,
      max: 58,
      min: 24,
      maxLines: 2,
    });
    ly += title.h + 12 * u;

    const pill = pillLabel({
      text: 'SUCCESSFULLY PLACED AT',
      cx: leftX + leftW / 2,
      y: ly,
      theme,
      u,
      fill: theme.secondary,
      size: 12,
    });
    ly += pill.h + 10 * u;

    const body = [];
    if (logo) {
      const lw = Math.min(leftW * 0.65, 220 * u);
      const lh = 56 * u;
      body.push(IMG({ src: assetUrl(logo), x: leftX + (leftW - lw) / 2, y: ly, w: lw, h: lh, fit: 'contain', role: 'company_logo' }));
      ly += lh + 8 * u;
    }
    if (company) {
      const compSize = fitSize(company.toUpperCase(), { maxW: leftW, max: 44 * u, min: 20, font: theme.headingFont, weight: 800, maxLines: 2 });
      const compLines = wrapLines(company.toUpperCase(), compSize, leftW, theme.headingFont, 800).length;
      body.push(T({ text: company.toUpperCase(), x: leftX, y: ly, w: leftW, size: compSize, weight: 800, color: theme.isDark ? '#FFFFFF' : theme.deep, font: theme.headingFont, align: 'center', role: 'company_name', lh: 1.12 }));
      ly += compLines * compSize * 1.12 + 12 * u;
    }

    const cardH = cols.length ? 64 * u : 0;
    const cardObjs = cols.length ? infoCard({ x: leftX, y: ly, w: leftW, cols, theme, u, h: cardH }).objects : [];
    if (cols.length) ly += cardH + 10 * u;

    const tagObjs = theme.tagline
      ? scriptLine({ text: theme.tagline, cx: leftX + leftW / 2, y: ly, maxW: leftW, theme, max: 32 * u }).objects
      : [];

    const noteObjs = note
      ? [T({ text: note, x: leftX, y: Math.min(f.top - 36 * u, ly + (tagObjs.length ? 38 * u : 0)), w: leftW, size: 12 * u, weight: 600, color: theme.muted, font: theme.bodyFont, align: 'center', italic: true, lh: 1.35, role: 'additional_details' })]
      : [];

    const photoH = Math.min(availH * 0.84, rightW * 1.15);
    const photoW = Math.min(rightW * 0.88, photoH * 0.82);
    const photoY = top + (availH - photoH) / 2;
    const hero = photoHero({ cx: rightCx, y: photoY, w: photoW, h: photoH, theme, src: assetUrl(photo), initials: initialsOf(name), u });

    const objs = [
      ...backdrop({ W, H, theme, u, skylineTop: { base: f.top - 2, height: Math.max(80 * u, availH * 0.25) }, seed: ctx.seed, assets }),
      ...confetti(theme, rightX - 20 * u, photoY - 20 * u, rightW + 40 * u, photoH + 40 * u, 22, ctx.seed + 1),
      ...hdr.objects,
      ...ribbon.objects,
      ...title.objects,
      ...hero.objects,
      ...pill.objects,
      ...body,
      ...cardObjs,
      ...tagObjs,
      ...noteObjs,
      ...sigObjs,
      ...f.objects,
    ];
    return { objects: objs, headline: `${name} placed at ${company}`.trim() };
  }

  // Portrait & Square Spotlight Composition
  const ribbonH = 48 * u;
  const title = stackedTitle({ text: name.toUpperCase(), cx, y: 0, maxW: innerW, theme, u, max: 72, min: 30, maxLines: 2 });
  const placedPill = pillLabel({ text: 'SUCCESSFULLY PLACED AT', cx, y: 0, theme, u, fill: theme.secondary, size: 13 });
  const compSize = fitSize((company || '').toUpperCase(), { maxW: innerW, max: 60 * u, min: 22, font: theme.headingFont, weight: 800, maxLines: 2 });
  const compLines = company ? wrapLines(company.toUpperCase(), compSize, innerW, theme.headingFont, 800).length : 0;
  const logoH = logo ? 68 * u : 0;
  const compH = company ? compLines * compSize * 1.12 : 0;
  const cardH = cols.length ? 64 * u : 0;
  const tagDry = theme.tagline ? scriptLine({ text: theme.tagline, cx, y: 0, maxW: innerW * 0.9, theme, max: 38 * u }) : { h: 0 };
  const noteLines = note ? wrapLines(note, 13 * u, innerW, theme.bodyFont, 600).slice(0, 3) : [];
  const noteH = noteLines.length ? noteLines.length * 13 * u * 1.4 : 0;

  const bands = [ribbonH, title.h, placedPill.h, logoH, compH, cardH, tagDry.h, noteH];
  const count = bands.filter((b) => b > 0).length + 1;
  const fixed = bands.reduce((a, b) => a + b, 0);
  const avail = f.top - top - 10 * u;
  let gap = 9 * u;
  let photoH = avail - fixed - gap * count;
  const maxPhoto = Math.min(W * 0.6, 400 * u);
  if (photoH > maxPhoto) { gap += (photoH - maxPhoto) / count; photoH = maxPhoto; }
  photoH = Math.max(photoH, 130 * u);
  const photoW = Math.min(photoH * 0.8, W * 0.5);

  const objs = [];
  let y = top;
  const ribW = Math.min(innerW, 420 * u);
  const ribbon = brushRibbon({ x: cx - ribW / 2, y, w: ribW, h: ribbonH, theme, u, parts: [{ text: 'CONGRATULATIONS', color: '#FFFFFF' }] });
  y += ribbonH + gap;
  const t = stackedTitle({ text: name.toUpperCase(), cx, y, maxW: innerW, theme, u, max: 72, min: 30, maxLines: 2 });
  y += t.h + gap;
  const photoY = y;
  const hero = photoHero({ cx, y, w: photoW, h: photoH, theme, src: assetUrl(photo), initials: initialsOf(name), u });
  y += photoH + gap;
  const pill = pillLabel({ text: 'SUCCESSFULLY PLACED AT', cx, y, theme, u, fill: theme.secondary, size: 13 });
  y += pill.h + gap;
  const body = [];
  if (logo) {
    const lw = Math.min(innerW * 0.6, 260 * u);
    body.push(IMG({ src: assetUrl(logo), x: cx - lw / 2, y, w: lw, h: logoH, fit: 'contain', role: 'company_logo' }));
    y += logoH + gap;
  }
  if (company) {
    body.push(T({ text: company.toUpperCase(), x: m, y, w: innerW, size: compSize, weight: 800, color: theme.isDark ? '#FFFFFF' : theme.deep, font: theme.headingFont, align: 'center', role: 'company_name', lh: 1.12 }));
    y += compH + gap;
  }
  const cardObjs = [];
  if (cols.length) {
    cardObjs.push(...infoCard({ x: m, y, w: innerW, cols, theme, u, h: cardH }).objects);
    y += cardH + gap;
  }
  const tagObjs = [];
  if (tagDry.h) {
    tagObjs.push(...scriptLine({ text: theme.tagline, cx, y, maxW: innerW * 0.9, theme, max: 38 * u }).objects);
    y += tagDry.h + gap;
  }
  const noteObjs = noteLines.length
    ? [T({ text: noteLines.join(' '), x: m, y, w: innerW, size: 13 * u, weight: 600, color: theme.muted, font: theme.bodyFont, align: 'center', italic: true, lh: 1.4, role: 'additional_details' })]
    : [];

  objs.push(...backdrop({ W, H, theme, u, skylineTop: { base: f.top - 2, height: Math.max(90 * u, (f.top - photoY) * 0.55) }, seed: ctx.seed, assets }));
  if (theme.decorativeDensity !== 'minimal') {
    objs.push(...confetti(theme, m, photoY - t.h * 0.3, innerW, photoH + t.h * 0.3, 30, ctx.seed + 1));
  }
  objs.push(...hdr.objects, ...ribbon.objects, ...t.objects, ...hero.objects, ...pill.objects, ...body, ...cardObjs, ...tagObjs, ...noteObjs, ...sigObjs, ...f.objects);
  return { objects: objs, headline: `${name} placed at ${company}`.trim() };
}
