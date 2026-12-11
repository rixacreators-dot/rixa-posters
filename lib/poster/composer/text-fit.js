// Canvas-less text metrics (approximate) used to size and wrap text deterministically.

const FACTORS = {
  Poppins: 0.6,
  Montserrat: 0.63,
  'Dancing Script': 0.4,
  'Plus Jakarta Sans': 0.58,
  Inter: 0.56,
};

export function charWidth(font, weight = 600) {
  const base = FACTORS[font] ?? 0.58;
  return base + (Number(weight) >= 700 ? 0.04 : 0);
}

export function textWidth(text, size, font, weight) {
  const s = String(text || '');
  const upper = (s.match(/[A-Z0-9]/g) || []).length;
  const em = charWidth(font, weight) * (s.length + upper * 0.18);
  return em * size;
}

export function wrapLines(text, size, maxW, font, weight) {
  const out = [];
  for (const para of String(text || '').split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && textWidth(next, size, font, weight) > maxW) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** Largest size in [min,max] such that text fits in `maxLines` lines of width `maxW`. */
export function fitSize(text, { maxW, max, min, font, weight, maxLines = 1 }) {
  for (let s = max; s >= min; s -= 1) {
    if (wrapLines(text, s, maxW, font, weight).length <= maxLines) return s;
  }
  return min;
}
