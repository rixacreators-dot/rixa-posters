import { T, pillLabel, stackedTitle, scriptLine, infoCard, numberedList, peopleRow, brushRibbon, photoHero } from '../components.js';
import { backdrop, headerLockup, footer, pickField } from './common.js';

export function eventRecipe(ctx) {
  const { W, H, u, theme, branding, school, department, details, m, purpose } = ctx;
  const innerW = W - m * 2;
  const cx = W / 2;
  const title = pickField(details, ['eventName', 'competitionName', 'eventTitle', 'title']) || purpose?.name || 'Event';
  const sub = pickField(details, ['eventType', 'competitionType', 'subtitle', 'positionWon']);
  const themeLine = pickField(details, ['theme', 'eventTheme', 'tagline']) || theme.tagline;
  const date = pickField(details, ['date', 'eventDate']);
  const time = pickField(details, ['time', 'eventTime']);
  const venue = pickField(details, ['venue', 'venueOrDate']);
  const organizer = pickField(details, ['organizer']);
  const instr = pickField(details, ['instructions', 'additionalDetails']).split(/\n+/).map((s) => s.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean).slice(0, 4);
  const people = [];
  const co = pickField(details, ['coordinator']);
  const cv = pickField(details, ['convenor']);
  if (co) people.push({ role: 'Coordinator', name: co, title: pickField(details, ['coordinatorDesignation']) });
  if (cv) people.push({ role: 'Convenor', name: cv, title: pickField(details, ['convenorDesignation']) });

  const f = footer({ W, H, u, theme, branding });
  const hdr = headerLockup({ W, y: 22 * u, u, theme, branding, school, department, m });
  const top = hdr.bottom + 16 * u;

  // measure bands with a dry run at y=0
  const orgPill = organizer ? pillLabel({ text: `ORGANIZED BY ${organizer.toUpperCase()}`.slice(0, 60), cx, y: 0, theme, u, size: 13 }) : pillLabel({ text: 'ORGANIZES', cx, y: 0, theme, u, size: 13 });
  const ttl = stackedTitle({ text: title.toUpperCase(), cx, y: 0, maxW: innerW, theme, u, max: 64, min: 26, maxLines: 3 });
  const ribbonH = sub ? 70 * u : 0;
  const themeDry = themeLine ? scriptLine({ text: themeLine, cx, y: 0, maxW: innerW * 0.9, theme, max: 50 * u }) : { h: 0 };
  const cols = [];
  if (date) cols.push({ icon: 'calendar', label: 'DATE', value: date });
  if (time) cols.push({ icon: 'clock', label: 'TIME', value: time });
  if (venue) cols.push({ icon: 'pin', label: 'VENUE', value: venue });
  const cardH = cols.length ? 76 * u : 0;
  const listDry = instr.length ? numberedList({ x: m, y: 0, w: innerW, title: 'Instructions for Participants', items: instr, theme, u }) : { h: 0 };
  const ppl = people.length ? peopleRow({ x: m, y: 0, w: innerW, people, theme, u }) : { h: 0 };
  const bands = [orgPill.h, ttl.h, ribbonH, themeDry.h, cardH, listDry.h, ppl.h];
  const n = bands.filter((b) => b > 0).length;
  const avail = f.top - top - 8 * u;
  const gap = Math.max(8 * u, (avail - bands.reduce((a, b) => a + b, 0)) / (n + 1));

  const out = [];
  let y = top + gap * 0.6;
  const place = (fn, h) => { if (h > 0) { out.push(...fn(y)); y += h + gap; } };
  place((yy) => pillLabel({ text: orgPill.objects[1].text, cx, y: yy, theme, u, size: 13 }).objects, orgPill.h);
  place((yy) => stackedTitle({ text: title.toUpperCase(), cx, y: yy, maxW: innerW, theme, u, max: 64, min: 26, maxLines: 3 }).objects, ttl.h);
  if (ribbonH) place((yy) => brushRibbon({ x: m, y: yy, w: innerW, h: ribbonH, theme, u, parts: [{ text: sub.toUpperCase(), color: '#FFFFFF' }] }).objects, ribbonH);
  if (themeLine) place((yy) => scriptLine({ text: themeLine, cx, y: yy, maxW: innerW * 0.9, theme, max: 50 * u }).objects, themeDry.h);
  if (cols.length) place((yy) => infoCard({ x: m, y: yy, w: innerW, cols, theme, u, h: cardH }).objects, cardH);
  if (instr.length) place((yy) => numberedList({ x: m, y: yy, w: innerW, title: 'Instructions for Participants', items: instr, theme, u }).objects, listDry.h);
  if (people.length) place((yy) => peopleRow({ x: m, y: yy, w: innerW, people, theme, u }).objects, ppl.h);

  const objs = [
    ...backdrop({ W, H, theme, u, skylineTop: { base: f.top - 2, height: Math.max(110 * u, (f.top - top) * 0.22) }, seed: ctx.seed }),
    ...hdr.objects,
    ...out,
    ...f.objects,
  ];
  void photoHero; void T;
  return { objects: objs, headline: title };
}
