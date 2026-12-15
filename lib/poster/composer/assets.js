// Procedural decorative assets as Fabric Path objects (no external files needed).
import { tint } from './theme.js';

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const f = (n) => Math.round(n * 10) / 10;

export function path(d, o = {}) {
  return {
    type: 'Path',
    path: d,
    left: f(o.left || 0),
    top: f(o.top || 0),
    originX: 'left',
    originY: 'top',
    fill: o.fill === undefined ? null : o.fill,
    stroke: o.stroke || null,
    strokeWidth: o.strokeWidth || 0,
    strokeLineCap: 'round',
    strokeLineJoin: 'round',
    strokeUniform: true,
    scaleX: o.scale || 1,
    scaleY: o.scale || 1,
    opacity: o.opacity ?? 1,
    rixaId: o.id,
    rixaRole: o.role || 'decorative',
    selectable: true,
    evented: true,
  };
}

/** Closed organic blob around (cx,cy). */
function blobPath(cx, cy, r, rand) {
  const n = 9;
  const pts = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (0.7 + rand() * 0.5);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * (0.85 + rand() * 0.3)]);
  }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = `M ${f(mid(pts[n - 1], pts[0])[0])} ${f(mid(pts[n - 1], pts[0])[1])}`;
  for (let i = 0; i < n; i += 1) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    d += ` Q ${f(pts[i][0])} ${f(pts[i][1])} ${f(m[0])} ${f(m[1])}`;
  }
  return `${d} Z`;
}

function blobObject(cx, cy, r, color, opacity, rand, id) {
  const d = blobPath(cx, cy, r, rand);
  return path(d, { fill: color, opacity, id, role: 'decorative_splash', left: cx - r, top: cy - r });
}

/** Watercolour-style splashes concentrated at the corners, centre left light. */
export function cornerSplashes(theme, W, H, seed = 1) {
  const rand = rng(seed * 7919);
  const out = [];
  const R = Math.min(W, H);
  const spec = [
    [0.02, 0.03, theme.secondary],
    [0.98, 0.02, theme.accent],
    [0.0, 0.42, theme.primary],
    [1.0, 0.5, theme.secondary],
    [0.04, 0.72, theme.accent],
    [0.97, 0.78, theme.primary],
  ];
  spec.forEach(([fx, fy, color], i) => {
    for (let k = 0; k < 3; k += 1) {
      const r = R * (0.1 + rand() * 0.1) * (1 - k * 0.2);
      out.push(
        blobObject(
          W * fx + (rand() - 0.5) * R * 0.08,
          H * fy + (rand() - 0.5) * R * 0.08,
          r,
          k === 0 ? color : tint(color, 0.35 * k),
          0.28 - k * 0.05,
          rand,
          `splash_${i}_${k}`
        )
      );
    }
  });
  return out;
}

function building(x, base, w, h, kind) {
  const top = base - h;
  switch (kind) {
    case 'dome':
      return `M ${x} ${base} V ${top + w * 0.5} Q ${x} ${top} ${x + w / 2} ${top - w * 0.15} Q ${x + w} ${top} ${x + w} ${top + w * 0.5} V ${base} Z`;
    case 'tower': {
      const n = w * 0.3;
      return `M ${x} ${base} V ${top + n} L ${x + n} ${top + n} L ${x + n} ${top} L ${x + w - n} ${top} L ${x + w - n} ${top + n} L ${x + w} ${top + n} V ${base} Z`;
    }
    case 'gopuram':
      return `M ${x} ${base} L ${x + w * 0.1} ${top + h * 0.55} L ${x + w * 0.2} ${top + h * 0.55} L ${x + w * 0.3} ${top + h * 0.3} L ${x + w * 0.4} ${top + h * 0.3} L ${x + w / 2} ${top} L ${x + w * 0.6} ${top + h * 0.3} L ${x + w * 0.7} ${top + h * 0.3} L ${x + w * 0.8} ${top + h * 0.55} L ${x + w * 0.9} ${top + h * 0.55} L ${x + w} ${base} Z`;
    case 'arch':
      return `M ${x} ${base} V ${top} H ${x + w} V ${base} H ${x + w * 0.72} V ${top + h * 0.45} Q ${x + w / 2} ${top + h * 0.15} ${x + w * 0.28} ${top + h * 0.45} V ${base} Z`;
    case 'spire':
      return `M ${x} ${base} V ${top + h * 0.35} L ${x + w / 2} ${top} L ${x + w} ${top + h * 0.35} V ${base} Z`;
    default:
      return `M ${x} ${base} V ${top} H ${x + w} V ${base} Z`;
  }
}

const MOTIF_KINDS = {
  corporate: ['block', 'tower', 'block', 'spire', 'block'],
  heritage: ['gopuram', 'dome', 'arch', 'dome', 'gopuram', 'tower'],
  campus: ['block', 'dome', 'block', 'tower', 'arch'],
  celebration: ['block', 'spire', 'tower', 'block'],
};

/** Layered skyline silhouette strip along y = base. */
export function skylineStrip(theme, W, base, maxH, seed = 3) {
  const rand = rng(seed * 104729);
  const kinds = MOTIF_KINDS[theme.motif] || MOTIF_KINDS.corporate;
  const layers = [
    { color: tint(theme.primary, 0.6), op: 0.4, hs: 1 },
    { color: tint(theme.secondary, 0.6), op: 0.45, hs: 0.72 },
    { color: tint(theme.accent, 0.55), op: 0.45, hs: 0.45 },
  ];
  return layers.map((ly, li) => {
    let d = '';
    let minTop = base;
    let x = -rand() * 30;
    let i = li;
    while (x < W) {
      const w = (W / 11) * (0.7 + rand() * 0.7);
      const h = maxH * ly.hs * (0.55 + rand() * 0.45);
      const kind = kinds[i % kinds.length];
      d += `${building(f(x), f(base), f(w), f(h), kind)} `;
      minTop = Math.min(minTop, base - h - (kind === 'dome' ? w * 0.15 : 0));
      x += w * 0.92;
      i += 1;
    }
    return path(d, { fill: ly.color, opacity: ly.op, id: `skyline_${li}`, role: 'decorative_skyline', left: 0, top: minTop });
  });
}

export function confetti(theme, x, y, w, h, count = 26, seed = 5) {
  const rand = rng(seed * 31337);
  const colors = [theme.secondary, theme.primary, theme.accent, theme.highlight];
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const cx = x + rand() * w;
    const cy = y + rand() * h;
    const s = 4 + rand() * 7;
    const c = colors[i % colors.length];
    const d =
      i % 3 === 0
        ? `M ${f(cx)} ${f(cy)} m ${-s} 0 a ${s} ${s} 0 1 0 ${s * 2} 0 a ${s} ${s} 0 1 0 ${-s * 2} 0`
        : `M ${f(cx)} ${f(cy)} l ${f(s * 1.6)} ${f(s * 0.5)} l ${f(-s * 0.3)} ${f(s * 1.2)} z`;
    out.push(path(d, { fill: c, opacity: 0.85, id: `confetti_${i}`, role: 'decorative_confetti', left: cx - s, top: cy - s }));
  }
  return out;
}

export const ICONS = {
  calendar: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  clock: 'M12 6v6l4 2M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
  pin: 'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  globe: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM2 12h20M12 2c2.5 2.7 4 6.3 4 10s-1.5 7.3-4 10c-2.5-2.7-4-6.3-4-10s1.5-7.3 4-10z',
  briefcase: 'M3 7h18v13H3zM8 7V4h8v3M3 13h18',
  user: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-4.4 3.6-8 8-8s8 3.6 8 8',
  building: 'M4 21V3h10v18M14 9h6v12M8 7h2M8 11h2M8 15h2',
  award: 'M12 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8.5 13.5 7 22l5-3 5 3-1.5-8.5',
  star: 'M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.5 5.8 21l1.4-7L2 9.3l7-.8z',
};

export function icon(name, x, y, size, color, id) {
  const sc = size / 24;
  return path(ICONS[name] || ICONS.star, {
    left: x,
    top: y,
    scale: sc,
    stroke: color,
    strokeWidth: 2 * sc * 1.1,
    id,
    role: `icon_${name}`,
  });
}

/** Brush-stroke ribbon with jagged ends. */
export function brushPath(x, y, w, h, seed = 9) {
  const rand = rng(seed * 2654435761);
  const j = h * 0.12;
  const steps = 14;
  let top = '';
  let bot = '';
  for (let i = 0; i <= steps; i += 1) {
    const px = x + (w * i) / steps;
    top += `${i === 0 ? 'M' : 'L'} ${f(px)} ${f(y + (rand() - 0.5) * j)} `;
  }
  const rightEdge = [];
  for (let k = 1; k <= 5; k += 1) rightEdge.push(`L ${f(x + w + (rand() - 0.3) * h * 0.25)} ${f(y + (h * k) / 6)} `);
  for (let i = steps; i >= 0; i -= 1) {
    const px = x + (w * i) / steps;
    bot += `L ${f(px)} ${f(y + h + (rand() - 0.5) * j)} `;
  }
  const leftEdge = [];
  for (let k = 5; k >= 1; k -= 1) leftEdge.push(`L ${f(x - rand() * h * 0.25)} ${f(y + (h * k) / 6)} `);
  return `${top}${rightEdge.join('')}${bot}${leftEdge.join('')}Z`;
}

/** Bold diagonal & geometric accents for Modern, Creative, and Cinematic layouts. */
export function geometricAccents(theme, W, H, seed = 7) {
  const out = [];
  if (theme.layoutVariant === 'swiss_minimal') {
    const pad = Math.round(Math.min(W, H) * 0.025);
    out.push(
      path(`M ${pad} ${pad} H ${W - pad} V ${H - pad} H ${pad} Z`, {
        stroke: tint(theme.primary, 0.45),
        strokeWidth: 2,
        opacity: 0.7,
        id: `swiss_frame_${seed}`,
        role: 'decorative_frame',
        left: pad,
        top: pad,
      })
    );
    out.push(
      path(`M ${pad} ${pad} H ${pad + W * 0.18} V ${pad + 8} H ${pad} Z`, {
        fill: theme.secondary,
        opacity: 0.9,
        id: `swiss_bar_${seed}`,
        role: 'decorative_accent',
        left: pad,
        top: pad,
      })
    );
    return out;
  }

  if (theme.layoutVariant === 'bold_diagonal') {
    out.push(
      path(`M 0 0 L ${f(W * 0.45)} 0 L ${f(W * 0.16)} ${f(H * 0.22)} L 0 ${f(H * 0.14)} Z`, {
        fill: theme.primary,
        opacity: 0.14,
        id: `diag_tl_${seed}`,
        role: 'decorative_diagonal',
        left: 0,
        top: 0,
      })
    );
    out.push(
      path(`M ${W} ${f(H * 0.18)} L ${f(W * 0.78)} ${f(H * 0.34)} L ${W} ${f(H * 0.48)} Z`, {
        fill: theme.secondary,
        opacity: 0.18,
        id: `diag_tr_${seed}`,
        role: 'decorative_diagonal',
        left: f(W * 0.78),
        top: f(H * 0.18),
      })
    );
    out.push(
      path(`M 0 ${f(H * 0.76)} L ${f(W * 0.3)} ${f(H * 0.92)} L 0 ${H} Z`, {
        fill: theme.accent,
        opacity: 0.16,
        id: `diag_bl_${seed}`,
        role: 'decorative_diagonal',
        left: 0,
        top: f(H * 0.76),
      })
    );
    return out;
  }

  if (theme.layoutVariant === 'cinematic_hero') {
    const cx = W / 2;
    const cy = H * 0.36;
    const r = Math.min(W, H) * 0.38;
    out.push(
      path(`M ${f(cx - r)} ${f(cy)} a ${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0 a ${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0`, {
        fill: theme.primary,
        opacity: 0.16,
        id: `cine_glow_${seed}`,
        role: 'decorative_glow',
        left: f(cx - r),
        top: f(cy - r),
      })
    );
    out.push(
      path(`M ${f(W * 0.72)} 0 L ${W} 0 L ${W} ${f(H * 0.26)} Z`, {
        fill: theme.secondary,
        opacity: 0.22,
        id: `cine_corner_${seed}`,
        role: 'decorative_corner',
        left: f(W * 0.72),
        top: 0,
      })
    );
    return out;
  }

  return out;
}
