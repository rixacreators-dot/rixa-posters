import { T, pillLabel, stackedTitle, scriptLine, infoCard, numberedList, peopleRow, brushRibbon, photoHero } from '../components.js';
import { backdrop, headerLockup, footer, pickAsset, pickField, assetUrl, initialsOf, signatureObjects } from './common.js';

export function eventRecipe(ctx) {
  const { W, H, u, theme, branding, school, department, details, assets, m, purpose } = ctx;
  const innerW = W - m * 2;
  const cx = W / 2;
  const title = pickField(details, ['eventName', 'competitionName', 'eventTitle', 'mainHeading', 'title']) || purpose?.name || 'Event';
  const sub = pickField(details, ['eventType', 'competitionType', 'subtitle', 'positionWon', 'mainHeading']);
  const cleanSub = sub && sub !== title ? sub : '';
  const themeLine = pickField(details, ['theme', 'eventTheme', 'tagline']) || theme.tagline;
  const date = pickField(details, ['date', 'eventDate']);
  const time = pickField(details, ['time', 'eventTime']);
  const venue = pickField(details, ['venue', 'venueOrDate']);
  const organizer = pickField(details, ['organizer']);
  const speaker = pickField(details, ['resourcePerson']);
  const instr = pickField(details, ['instructions', 'supportingContent', 'additionalDetails'])
    .split(/\n+/)
    .map((s) => s.replace(/^\s*\d+[.)]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 4);
  const people = [];
  const co = pickField(details, ['coordinator']);
  const cv = pickField(details, ['convenor']);
  if (speaker) people.push({ role: 'Keynote Speaker', name: speaker, title: '' });
  if (co) people.push({ role: 'Coordinator', name: co, title: pickField(details, ['coordinatorDesignation']) });
  if (cv) people.push({ role: 'Convenor', name: cv, title: pickField(details, ['convenorDesignation']) });

  const photo = pickAsset(assets, ['STAFF_PHOTO', 'STUDENT_PHOTO', 'GROUP_PHOTO', 'GRAPHIC']);

  const f = footer({ W, H, u, theme, branding });
  const hdr = headerLockup({ W, y: 20 * u, u, theme, branding, school, department, m });
  const top = hdr.bottom + 14 * u;
  const sigObjs = signatureObjects({ W, fTop: f.top, u, theme, assets, m });

  const orgPillText = organizer
    ? `ORGANIZED BY ${organizer.toUpperCase()}`.slice(0, 60)
    : theme.badgeText || (purpose?.name || 'CAMPUS EVENT').toUpperCase();
  const orgPill = pillLabel({ text: orgPillText, cx, y: 0, theme, u, size: 13 });
  const ttl = stackedTitle({ text: title.toUpperCase(), cx, y: 0, maxW: innerW, theme, u, max: 62, min: 26, maxLines: 3 });
  const ribbonH = cleanSub ? 64 * u : 0;
  const photoH = photo ? Math.min(200 * u, H * 0.2) : 0;
  const themeDry = themeLine ? scriptLine({ text: themeLine, cx, y: 0, maxW: innerW * 0.9, theme, max: 46 * u }) : { h: 0 };
  const cols = [];
  if (date) cols.push({ icon: 'calendar', label: 'DATE', value: date });
  if (time) cols.push({ icon: 'clock', label: 'TIME', value: time });
  if (venue) cols.push({ icon: 'pin', label: 'VENUE', value: venue });
  const cardH = cols.length ? 74 * u : 0;
  const listDry = instr.length ? numberedList({ x: m, y: 0, w: innerW, title: 'Highlights & Instructions', items: instr, theme, u }) : { h: 0 };
  const ppl = people.length ? peopleRow({ x: m, y: 0, w: innerW, people, theme, u }) : { h: 0 };
  const bands = [orgPill.h, ttl.h, ribbonH, photoH, themeDry.h, cardH, listDry.h, ppl.h];
  const n = bands.filter((b) => b > 0).length;
  const avail = f.top - top - 8 * u;
  const gap = Math.max(8 * u, (avail - bands.reduce((a, b) => a + b, 0)) / (n + 1));

  const out = [];
  let y = top + gap * 0.5;
  const place = (fn, h) => { if (h > 0) { out.push(...fn(y)); y += h + gap; } };
  place((yy) => pillLabel({ text: orgPillText, cx, y: yy, theme, u, size: 13 }).objects, orgPill.h);
  place((yy) => stackedTitle({ text: title.toUpperCase(), cx, y: yy, maxW: innerW, theme, u, max: 62, min: 26, maxLines: 3 }).objects, ttl.h);
  if (ribbonH) place((yy) => brushRibbon({ x: m, y: yy, w: innerW, h: ribbonH, theme, u, parts: [{ text: cleanSub.toUpperCase(), color: '#FFFFFF' }] }).objects, ribbonH);
  if (photoH && photo) {
    place((yy) => photoHero({ cx, y: yy, w: photoH * 0.9, h: photoH, theme, src: assetUrl(photo), initials: initialsOf(speaker || title), u }).objects, photoH);
  }
  if (themeLine) place((yy) => scriptLine({ text: themeLine, cx, y: yy, maxW: innerW * 0.9, theme, max: 46 * u }).objects, themeDry.h);
  if (cols.length) place((yy) => infoCard({ x: m, y: yy, w: innerW, cols, theme, u, h: cardH }).objects, cardH);
  if (instr.length) place((yy) => numberedList({ x: m, y: yy, w: innerW, title: 'Highlights & Instructions', items: instr, theme, u }).objects, listDry.h);
  if (people.length) place((yy) => peopleRow({ x: m, y: yy, w: innerW, people, theme, u }).objects, ppl.h);

  const objs = [
    ...backdrop({ W, H, theme, u, skylineTop: { base: f.top - 2, height: Math.max(110 * u, (f.top - top) * 0.22) }, seed: ctx.seed, assets }),
    ...hdr.objects,
    ...out,
    ...sigObjs,
    ...f.objects,
  ];
  void T;
  return { objects: objs, headline: title };
}
