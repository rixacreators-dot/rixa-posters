import { T, R, pillLabel, stackedTitle, scriptLine, infoCard, photoHero, IMG, brushRibbon } from '../components.js';
import { fitSize, wrapLines } from '../text-fit.js';
import { backdrop, headerLockup, footer, pickAsset, pickField, assetUrl, initialsOf, confetti } from './common.js';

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
  const hdr = headerLockup({ W, y: 22 * u, u, theme, branding, school, department, m });

  // fixed-height bands (top to bottom)
  const ribbonH = 48 * u;
  const title = stackedTitle({ text: name.toUpperCase(), cx, y: 0, maxW: innerW, theme, u, max: 72, min: 30, maxLines: 2 });
  const placedPill = pillLabel({ text: 'SUCCESSFULLY PLACED AT', cx, y: 0, theme, u, fill: theme.secondary, size: 13 });
  const compSize = fitSize((company || '').toUpperCase(), { maxW: innerW, max: 60 * u, min: 22, font: theme.headingFont, weight: 800, maxLines: 2 });
  const compLines = company ? wrapLines(company.toUpperCase(), compSize, innerW, theme.headingFont, 800).length : 0;
  const logoH = logo ? 70 * u : 0;
  const compH = company ? compLines * compSize * 1.12 : 0;
  const roleSize = fitSize(role || '', { maxW: innerW, max: 24 * u, min: 12, font: theme.bodyFont, weight: 700 });
  const roleH = role ? roleSize * 1.4 : 0;
  const cols = [];
  if (role) cols.push({ icon: 'briefcase', label: 'ROLE', value: role });
  if (pkg) cols.push({ icon: 'award', label: 'PACKAGE OFFERED', value: pkg, highlight: true });
  if (reg) cols.push({ icon: 'user', label: 'REGISTER NO.', value: reg });
  const cardH = cols.length ? 64 * u : 0;
  const noteLines = note ? wrapLines(note, 13 * u, innerW, theme.bodyFont, 600).slice(0, 3) : [];
  const noteH = noteLines.length ? noteLines.length * 13 * u * 1.4 : 0;

  const bands = [ribbonH, title.h, placedPill.h, logoH, compH, cardH, noteH];
  const count = bands.filter((b) => b > 0).length + 1; // +photo
  const fixed = bands.reduce((a, b) => a + b, 0);
  const top = hdr.bottom + 16 * u;
  const avail = f.top - top - 10 * u;
  let gap = 10 * u;
  let photoH = avail - fixed - gap * count;
  const maxPhoto = Math.min(W * 0.62, 420 * u);
  if (photoH > maxPhoto) { gap += (photoH - maxPhoto) / count; photoH = maxPhoto; }
  photoH = Math.max(photoH, 130 * u);
  const photoW = Math.min(photoH * 0.8, W * 0.5);

  const objs = [];
  let y = top;
  const rib = { y, h: ribbonH };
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
    body.push(T({ text: company.toUpperCase(), x: m, y, w: innerW, size: compSize, weight: 800, color: theme.deep, font: theme.headingFont, align: 'center', role: 'company_name', lh: 1.12 }));
    y += compH + gap;
  }
  const cardObjs = [];
  if (cols.length) {
    cardObjs.push(...infoCard({ x: m, y, w: innerW, cols, theme, u, h: cardH }).objects);
    y += cardH + gap;
  }
  const noteObjs = noteLines.length
    ? [T({ text: noteLines.join(' '), x: m, y, w: innerW, size: 13 * u, weight: 600, color: theme.muted, font: theme.bodyFont, align: 'center', italic: true, lh: 1.4, role: 'additional_details' })]
    : [];

  const skylineBase = Math.min(f.top, photoY + photoH + gap + (pill.h + gap) * 0.5);
  objs.push(...backdrop({ W, H, theme, u, skylineTop: { base: f.top - 2, height: Math.max(90 * u, (f.top - photoY) * 0.55) }, seed: ctx.seed }));
  objs.push(...confetti(theme, m, photoY - t.h * 0.3, innerW, photoH + t.h * 0.3, 30, ctx.seed + 1));
  objs.push(...hdr.objects, ...ribbon.objects, ...t.objects, ...hero.objects, ...pill.objects, ...body, ...cardObjs, ...noteObjs, ...f.objects);
  void rib; void skylineBase; void placedPill;
  return { objects: objs, headline: `${name} placed at ${company}`.trim() };
}
