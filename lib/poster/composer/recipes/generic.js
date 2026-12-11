import { T, pillLabel, stackedTitle, scriptLine, infoCard, photoHero, brushRibbon } from '../components.js';
import { fitSize, wrapLines } from '../text-fit.js';
import { backdrop, headerLockup, footer, pickAsset, assetUrl, initialsOf, confetti } from './common.js';

const humanize = (k) => k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).trim();
const NAME_KEYS = ['studentName', 'staffName', 'facultyName', 'teamName', 'winnerName', 'name', 'recipientName'];
const SKIP = new Set(['additionalDetails', 'summary', 'registerNumber']);

export function genericRecipe(ctx) {
  const { W, H, u, theme, branding, school, department, details, assets, purpose, m } = ctx;
  const innerW = W - m * 2;
  const cx = W / 2;
  const nameKey = NAME_KEYS.find((k) => typeof details?.[k] === 'string' && details[k].trim());
  const name = nameKey ? details[nameKey].trim() : Object.values(details || {}).find((v) => typeof v === 'string' && v.trim()) || purpose?.name || 'Achievement';
  const extras = Object.entries(details || {})
    .filter(([k, v]) => k !== nameKey && !SKIP.has(k) && typeof v === 'string' && v.trim())
    .map(([k, v]) => ({ label: humanize(k).toUpperCase(), value: v.trim() }));
  const note = typeof details?.additionalDetails === 'string' ? details.additionalDetails.trim() : '';
  const photo = pickAsset(assets, ['STUDENT_PHOTO', 'STAFF_PHOTO', 'GROUP_PHOTO']);

  const f = footer({ W, H, u, theme, branding });
  const hdr = headerLockup({ W, y: 22 * u, u, theme, branding, school, department, m });
  const top = hdr.bottom + 16 * u;
  const label = (purpose?.name || 'Congratulations').toUpperCase();
  const ribH = 48 * u;
  const ttl = stackedTitle({ text: name.toUpperCase(), cx, y: 0, maxW: innerW, theme, u, max: 68, min: 28, maxLines: 2 });
  const cardCols = extras.slice(0, 3);
  const cardH = cardCols.length ? 70 * u : 0;
  const rest = extras.slice(3).map((e) => `${e.label}: ${e.value}`).concat(note ? [note] : []).join('\n');
  const restLines = rest ? wrapLines(rest, 13 * u, innerW, theme.bodyFont, 600).slice(0, 5) : [];
  const restH = restLines.length * 13 * u * 1.4;
  const tag = theme.tagline ? scriptLine({ text: theme.tagline, cx, y: 0, maxW: innerW * 0.9, theme, max: 44 * u }) : { h: 0 };
  const fixed = ribH + ttl.h + cardH + restH + tag.h;
  const count = [ribH, ttl.h, cardH, restH, tag.h].filter((b) => b > 0).length + 1;
  const avail = f.top - top - 10 * u;
  let gap = 10 * u;
  let photoH = avail - fixed - gap * count;
  const cap = Math.min(W * 0.66, 440 * u);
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
  if (tag.h) { body.push(...scriptLine({ text: theme.tagline, cx, y, maxW: innerW * 0.9, theme, max: 44 * u }).objects); y += tag.h + gap; }
  if (cardCols.length) { body.push(...infoCard({ x: m, y, w: innerW, cols: cardCols, theme, u, h: cardH }).objects); y += cardH + gap; }
  if (restLines.length) body.push(T({ text: restLines.join('\n'), x: m, y, w: innerW, size: 13 * u, weight: 600, color: theme.muted, font: theme.bodyFont, align: 'center', lh: 1.4, role: 'additional_details' }));

  const objs = [
    ...backdrop({ W, H, theme, u, skylineTop: { base: f.top - 2, height: Math.max(90 * u, (f.top - photoY) * 0.5) }, seed: ctx.seed }),
    ...confetti(theme, m, photoY - ttl.h * 0.3, innerW, photoH + ttl.h * 0.3, 26, ctx.seed + 1),
    ...hdr.objects,
    ...body,
    ...f.objects,
  ];
  void fitSize; void pillLabel;
  return { objects: objs, headline: name };
}
