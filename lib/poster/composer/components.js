// Reusable poster components. Each returns { objects, h } in canvas px.
import { fitSize, textWidth, wrapLines } from './text-fit.js';
import { path, icon, brushPath } from './assets.js';
import { tint } from './theme.js';

let uid = 0;
export const nid = (p) => `${p}_${(uid += 1)}`;
export const resetIds = () => { uid = 0; };

export function T({ text, x, y, w, size, weight = 600, color, font, align = 'left', italic = false, spacing = 0, lh = 1.15, role = 'text', id, opacity = 1, shadow = null }) {
  return {
    type: 'Textbox',
    rixaId: id || nid(role),
    rixaRole: role,
    left: Math.round(x),
    top: Math.round(y),
    width: Math.max(20, Math.round(w)),
    text: String(text ?? ''),
    fontFamily: font,
    fontSize: Math.round(size),
    fontWeight: String(weight),
    fontStyle: italic ? 'italic' : 'normal',
    fill: color,
    textAlign: align,
    lineHeight: lh,
    charSpacing: spacing,
    originX: 'left',
    originY: 'top',
    opacity,
    shadow,
    splitByGrapheme: false,
  };
}

export function R({ x, y, w, h, fill, stroke = null, sw = 0, rx = 0, opacity = 1, role = 'shape', id, shadow = null }) {
  return {
    type: 'Rect',
    rixaId: id || nid(role),
    rixaRole: role,
    left: Math.round(x),
    top: Math.round(y),
    width: Math.max(1, Math.round(w)),
    height: Math.max(1, Math.round(h)),
    fill,
    stroke,
    strokeWidth: sw,
    rx,
    ry: rx,
    opacity,
    originX: 'left',
    originY: 'top',
    shadow,
  };
}

export function C({ cx, cy, r, fill, stroke = null, sw = 0, opacity = 1, role = 'shape', id, shadow = null }) {
  return {
    type: 'Circle',
    rixaId: id || nid(role),
    rixaRole: role,
    left: Math.round(cx - r),
    top: Math.round(cy - r),
    radius: r,
    fill,
    stroke,
    strokeWidth: sw,
    opacity,
    originX: 'left',
    originY: 'top',
    shadow,
  };
}

const SOFT_SHADOW = { color: 'rgba(11,34,57,0.18)', blur: 18, offsetX: 0, offsetY: 6 };

export function gradient(x1, y1, x2, y2, stops) {
  return {
    type: 'linear',
    gradientUnits: 'pixels',
    coords: { x1, y1, x2, y2 },
    colorStops: stops.map(([offset, color]) => ({ offset, color })),
  };
}

/** Image with box-fit handled by the editor (rixaBox). clip: none|circle|rounded|arch */
export function IMG({ src, x, y, w, h, fit = 'cover', clip = 'none', role = 'image', id }) {
  return {
    type: 'Image',
    rixaId: id || nid(role),
    rixaRole: role,
    src,
    crossOrigin: 'anonymous',
    left: Math.round(x),
    top: Math.round(y),
    width: Math.round(w),
    height: Math.round(h),
    originX: 'left',
    originY: 'top',
    rixaBox: { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h), fit, clip },
  };
}

export function pillLabel({ text, cx, y, theme, u, fill, color = '#FFFFFF', size = 15 }) {
  const fs = Math.round(size * u);
  const w = textWidth(text, fs, theme.bodyFont, 700) + fs * 2.4;
  const h = fs * 2.1;
  const x = cx - w / 2;
  return {
    h,
    w,
    objects: [
      R({ x, y, w, h, fill: fill || theme.primary, rx: h / 2, role: 'pill' }),
      T({ text, x, y: y + (h - fs * 1.2) / 2, w, size: fs, weight: 700, color, font: theme.bodyFont, align: 'center', spacing: 60, role: 'pill_text' }),
    ],
  };
}

/** Per-word coloured title, centred, auto-fit into maxW across up to maxLines. */
export function stackedTitle({ text, cx, y, maxW, theme, u, max = 84, min = 28, maxLines = 2, colors, weight = 800 }) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const pal = colors || [theme.ink, theme.secondary, theme.primary, theme.accent];
  let size = max * u;
  let lines = [words];
  for (; size >= min * u; size -= 1) {
    // greedy wrap by estimated width
    const ls = [];
    let cur = [];
    for (const w of words) {
      const cand = [...cur, w].join(' ');
      if (cur.length && textWidth(cand, size, theme.headingFont, weight) > maxW) { ls.push(cur); cur = [w]; } else cur.push(w);
    }
    ls.push(cur);
    lines = ls;
    const widest = Math.max(...ls.map((l) => textWidth(l.join(' '), size, theme.headingFont, weight)));
    if (ls.length <= maxLines && widest <= maxW) break;
  }
  const objects = [];
  const lineH = size * 1.08;
  let wi = 0;
  lines.forEach((ln, li) => {
    const total = ln.reduce((a, w) => a + textWidth(w, size, theme.headingFont, weight), 0) + size * 0.26 * (ln.length - 1);
    let x = cx - total / 2;
    ln.forEach((word) => {
      const ww = textWidth(word, size, theme.headingFont, weight);
      objects.push(T({ text: word, x, y: y + li * lineH, w: ww + size * 0.5, size, weight, color: pal[wi % pal.length], font: theme.headingFont, role: li === 0 && wi === 0 ? 'headline' : 'headline_word', lh: 1 }));
      x += ww + size * 0.26;
      wi += 1;
    });
  });
  return { objects, h: lines.length * lineH, size };
}

export function brushRibbon({ x, y, w, h, theme, parts, u }) {
  const d = brushPath(x, y, w, h, 7);
  const size = fitSize(parts.map((p) => p.text).join(' '), { maxW: w * 0.86, max: Math.round(h * 0.55), min: 14, font: theme.headingFont, weight: 800 });
  const total = parts.reduce((s, p, i) => s + textWidth(p.text, size, theme.headingFont, 800) + (i ? size * 0.3 : 0), 0);
  let tx = x + (w - total) / 2;
  const ty = y + (h - size * 1.15) / 2;
  const objects = [
    path(d, { fill: gradient(x, y, x + w, y, [[0, theme.deep], [1, theme.primary]]), left: x - h * 0.2, top: y - h * 0.05, id: nid('ribbon'), role: 'ribbon', opacity: 1 }),
  ];
  parts.forEach((p, i) => {
    const pw = textWidth(p.text, size, theme.headingFont, 800);
    objects.push(T({ text: p.text, x: tx, y: ty, w: pw + size * 0.5, size, weight: 800, color: p.color, font: theme.headingFont, role: 'ribbon_text', lh: 1.1 }));
    tx += pw + size * 0.3;
  });
  return { objects, h };
}

export function scriptLine({ text, cx, y, maxW, theme, color, max = 54, lines = 2 }) {
  const size = fitSize(text, { maxW, max, min: 22, font: theme.scriptFont, weight: 700, maxLines: lines });
  const wrapped = wrapLines(text, size, maxW, theme.scriptFont, 700);
  return {
    h: wrapped.length * size * 1.1,
    objects: [T({ text: wrapped.join('\n'), x: cx - maxW / 2, y, w: maxW, size, weight: 700, color: color || (theme.isDark ? theme.highlight : theme.deep), font: theme.scriptFont, align: 'center', lh: 1.1, role: 'script_line' })],
  };
}

/** Outline card with N columns (icon + label + value) split by dividers. */
export function infoCard({ x, y, w, cols, theme, u, h }) {
  const n = cols.length;
  const colW = w / n;
  const pad = 14 * u;
  const objects = [
    R({
      x,
      y,
      w,
      h,
      fill: theme.cardFill || '#FFFFFF',
      stroke: theme.cardStroke || theme.primary,
      sw: 2,
      rx: Math.min(h / 2, 40 * u),
      opacity: 0.97,
      role: 'info_card',
      shadow: SOFT_SHADOW,
    }),
  ];
  const ls = Math.round(12 * u);
  cols.forEach((c, i) => {
    const cx0 = x + i * colW;
    const hasIcon = !!c.icon;
    const iconS = Math.min(h * 0.4, 34 * u);
    const textX = cx0 + pad + (hasIcon ? iconS + 10 * u : 0) + (i === 0 ? 8 * u : 0);
    const textW = colW - (textX - cx0) - pad;
    if (hasIcon) objects.push(icon(c.icon, cx0 + pad + (i === 0 ? 8 * u : 0), y + (h - iconS) / 2, iconS, theme.primary, nid('ico')));
    const vs = fitSize(c.value, { maxW: textW, max: Math.round(24 * u), min: 10, font: theme.bodyFont, weight: 800, maxLines: 2 });
    const vl = wrapLines(c.value, vs, textW, theme.bodyFont, 800).length;
    const blockH = ls * 1.3 + vl * vs * 1.15;
    const top = y + (h - blockH) / 2;
    objects.push(T({ text: c.label, x: textX, y: top, w: textW, size: ls, weight: 700, color: theme.muted, font: theme.bodyFont, role: 'info_label', spacing: 40 }));
    objects.push(T({ text: c.value, x: textX, y: top + ls * 1.35, w: textW, size: vs, weight: 800, color: c.highlight ? theme.highlight : theme.ink, font: theme.bodyFont, role: 'info_value', lh: 1.1 }));
    if (i > 0) objects.push(R({ x: cx0 - 1, y: y + h * 0.2, w: 2, h: h * 0.6, fill: tint(theme.primary, 0.6), role: 'info_divider' }));
  });
  return { objects, h };
}

export function numberedList({ x, y, w, title, items, theme, u }) {
  const titleH = 34 * u;
  const fs = Math.round(13 * u);
  const rows = items.map((t) => ({ t, lines: wrapLines(t, fs, w - 90 * u, theme.bodyFont, 600).length }));
  const bodyH = rows.reduce((s, r) => s + Math.max(30 * u, r.lines * fs * 1.35) + 8 * u, 0) + 24 * u;
  const h = titleH / 2 + bodyH;
  const objects = [R({ x, y: y + titleH / 2, w, h: bodyH, fill: theme.cardFill || '#FFFFFF', stroke: tint(theme.secondary, 0.4), sw: 2, rx: 24 * u, role: 'list_card', shadow: SOFT_SHADOW })];
  const tabW = Math.min(w * 0.7, textWidth(title, 14 * u, theme.bodyFont, 700) + 60 * u);
  objects.push(R({ x: x + (w - tabW) / 2, y, w: tabW, h: titleH, fill: theme.deep, rx: titleH / 2, role: 'list_tab' }));
  objects.push(T({ text: title, x: x + (w - tabW) / 2, y: y + (titleH - 14 * u * 1.2) / 2, w: tabW, size: 14 * u, weight: 700, color: '#FFFFFF', font: theme.bodyFont, align: 'center', role: 'list_title' }));
  let cy = y + titleH + 8 * u;
  rows.forEach((r, i) => {
    const rh = Math.max(30 * u, r.lines * fs * 1.35);
    objects.push(C({ cx: x + 40 * u, cy: cy + rh / 2, r: 13 * u, fill: theme.deep, role: 'list_bullet' }));
    objects.push(T({ text: String(i + 1), x: x + 27 * u, y: cy + rh / 2 - 8 * u, w: 26 * u, size: 13 * u, weight: 800, color: '#FFFFFF', font: theme.bodyFont, align: 'center', role: 'list_number' }));
    objects.push(T({ text: r.t, x: x + 66 * u, y: cy + (rh - r.lines * fs * 1.35) / 2 + 2, w: w - 90 * u, size: fs, weight: 600, color: theme.ink, font: theme.bodyFont, lh: 1.35, role: 'list_item' }));
    cy += rh + 8 * u;
  });
  return { objects, h };
}

export function peopleRow({ x, y, w, people, theme, u }) {
  const n = people.length;
  const colW = w / n;
  const objects = [];
  let maxH = 0;
  people.forEach((p, i) => {
    const cx = x + colW * i + colW / 2;
    const pill = pillLabel({ text: p.role, cx, y, theme, u, fill: i % 2 ? theme.secondary : theme.primary, size: 13 });
    objects.push(...pill.objects);
    let cy = y + pill.h + 8 * u;
    const ns = fitSize(p.name, { maxW: colW - 20 * u, max: Math.round(20 * u), min: 11, font: theme.bodyFont, weight: 800, maxLines: 2 });
    const nl = wrapLines(p.name, ns, colW - 20 * u, theme.bodyFont, 800).length;
    objects.push(T({ text: p.name, x: cx - colW / 2 + 10 * u, y: cy, w: colW - 20 * u, size: ns, weight: 800, color: theme.ink, font: theme.bodyFont, align: 'center', role: 'person_name', lh: 1.1 }));
    cy += nl * ns * 1.15 + 4 * u;
    if (p.title) {
      const ts = Math.round(11.5 * u);
      const tl = wrapLines(p.title, ts, colW - 20 * u, theme.bodyFont, 600).length;
      objects.push(T({ text: p.title, x: cx - colW / 2 + 10 * u, y: cy, w: colW - 20 * u, size: ts, weight: 600, color: theme.muted, font: theme.bodyFont, align: 'center', role: 'person_title', lh: 1.25 }));
      cy += tl * ts * 1.3;
    }
    maxH = Math.max(maxH, cy - y);
  });
  if (n > 1) for (let i = 1; i < n; i += 1) objects.push(R({ x: x + colW * i - 1, y, w: 2, h: maxH, fill: tint(theme.primary, 0.6), role: 'people_divider' }));
  return { objects, h: maxH };
}

export function footerBand({ W, y, h, theme, u, address, website }) {
  const objects = [R({ x: 0, y, w: W, h: H_(h), fill: gradient(0, y, W, y, [[0, theme.deep], [1, theme.primary]]), role: 'footer_band' })];
  const items = [address && { ic: 'pin', t: address }, website && { ic: 'globe', t: website }].filter(Boolean);
  if (!items.length) return { objects, h };
  const fs = Math.round(13 * u);
  const gap = 28 * u;
  const widths = items.map((it) => Math.min(textWidth(it.t, fs, theme.bodyFont, 600) + 30 * u, W * 0.62));
  const total = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1);
  let x = (W - total) / 2;
  items.forEach((it, i) => {
    const ww = widths[i];
    objects.push(icon(it.ic, x, y + (h - 20 * u) / 2, 20 * u, '#FFFFFF', nid('fico')));
    objects.push(T({ text: it.t, x: x + 28 * u, y: y + (h - fs * 1.2) / 2, w: ww - 28 * u + 6, size: fs, weight: 600, color: '#FFFFFF', font: theme.bodyFont, role: 'footer_text' }));
    x += ww + gap;
  });
  return { objects, h };
}
const H_ = (h) => h;

/** Photo on an arch with ring + glow. Without a photo, a monogram placeholder. */
export function photoHero({ cx, y, w, h, theme, src, initials, u }) {
  const x = cx - w / 2;
  const r = w / 2;
  const objects = [];
  objects.push(C({ cx, cy: y + r, r: r * 1.12, fill: tint(theme.secondary, 0.65), opacity: 0.55, role: 'photo_glow' }));
  // arch backplate (offset ring)
  const arch = (ax, ay, aw, ah) => `M ${ax} ${ay + ah} V ${ay + aw / 2} A ${aw / 2} ${aw / 2} 0 0 1 ${ax + aw} ${ay + aw / 2} V ${ay + ah} Z`;
  const pad = 10 * u;
  objects.push(path(arch(x - pad, y - pad, w + pad * 2, h + pad), { fill: gradient(x, y, x + w, y + h, [[0, theme.secondary], [1, theme.primary]]), left: x - pad, top: y - pad, id: nid('arch_ring'), role: 'photo_ring' }));
  objects.push(path(arch(x, y, w, h), { fill: tint(theme.primary, 0.85), left: x, top: y, id: nid('arch_plate'), role: 'photo_plate' }));
  if (src) {
    objects.push(IMG({ src, x, y, w, h, fit: 'cover', clip: 'arch', role: 'student_photo' }));
  } else {
    objects.push(T({ text: initials || '★', x, y: y + h * 0.38, w, size: Math.min(w * 0.38, 120 * u), weight: 800, color: theme.primary, font: theme.headingFont, align: 'center', role: 'photo_monogram', lh: 1 }));
    objects.push(T({ text: 'Add photo', x, y: y + h * 0.75, w, size: 12 * u, weight: 600, color: theme.muted, font: theme.bodyFont, align: 'center', role: 'placeholder_label' }));
  }
  return { objects, h };
}
