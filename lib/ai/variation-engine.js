import prisma from '@/lib/prisma';

export const LAYOUT_ARCHETYPES = [
  {
    id: 'editorial_split',
    label: 'Editorial Split',
    imagePlacement: 'right_card',
    backgroundStyle: 'clean_light',
    decorativeStyle: 'minimal_lines',
    guidance: 'Asymmetric 2-column layout: strong left typography block with vertical accent bar, prominent framed photo card on the right.',
  },
  {
    id: 'framed_spotlight',
    label: 'Framed Spotlight',
    imagePlacement: 'center_circle',
    backgroundStyle: 'gradient_header',
    decorativeStyle: 'ribbons_and_badges',
    guidance: 'Prestige top header band, centered circular or arched portrait spotlight with achievement ribbon below and crisp footer.',
  },
  {
    id: 'diagonal_accent',
    label: 'Diagonal Dynamic',
    imagePlacement: 'left_column',
    backgroundStyle: 'geometric_accent',
    decorativeStyle: 'geometric_circles',
    guidance: 'Bold geometric shapes along top-right and bottom-left corners, subject frame anchored on left, bold metrics/details on right.',
  },
  {
    id: 'minimal_grid',
    label: 'Swiss Minimal Grid',
    imagePlacement: 'top_feature',
    backgroundStyle: 'clean_light',
    decorativeStyle: 'bordered_frame',
    guidance: 'Crisp outer margin frame, generous whitespace, structured modular cards separated by hairline borders.',
  },
  {
    id: 'hero_banner',
    label: 'Hero Banner Prestige',
    imagePlacement: 'top_banner',
    backgroundStyle: 'dark_prestige',
    decorativeStyle: 'gold_or_orange_accents',
    guidance: 'High-contrast deep slate/navy hero top section with bright RIXA accents and clean light bottom details card.',
  },
  {
    id: 'modern_asymmetric',
    label: 'Modern Asymmetric Studio',
    imagePlacement: 'bottom_right_overlap',
    backgroundStyle: 'soft_tinted_canvas',
    decorativeStyle: 'pill_badges_and_dots',
    guidance: 'Oversized display headline across upper third, overlapping rounded photo card, and structured badge pills for key achievements.',
  },
];

export const CURATED_PALETTES = [
  {
    name: 'RIXA Signature Blue',
    background: '#FFFFFF',
    surface: '#F7F9FB',
    primary: '#159BD0',
    secondary: '#20242A',
    accent: '#F36C21',
    textPrimary: '#20242A',
    textSecondary: '#5A626D',
  },
  {
    name: 'RIXA Creative Orange',
    background: '#FFFDFB',
    surface: '#FFF6F0',
    primary: '#F36C21',
    secondary: '#159BD0',
    accent: '#8DBB2B',
    textPrimary: '#20242A',
    textSecondary: '#646B75',
  },
  {
    name: 'RIXA Institutional Slate',
    background: '#F7F9FB',
    surface: '#FFFFFF',
    primary: '#134B70',
    secondary: '#159BD0',
    accent: '#F36C21',
    textPrimary: '#1A202C',
    textSecondary: '#5E6873',
  },
  {
    name: 'RIXA Growth Emerald',
    background: '#FFFFFF',
    surface: '#F5F9F0',
    primary: '#8DBB2B',
    secondary: '#159BD0',
    accent: '#20242A',
    textPrimary: '#20242A',
    textSecondary: '#616A73',
  },
  {
    name: 'Midnight Prestige',
    background: '#111827',
    surface: '#1E293B',
    primary: '#159BD0',
    secondary: '#F36C21',
    accent: '#8DBB2B',
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
  },
];

export const TYPOGRAPHY_COMBOS = [
  { headingFont: 'Plus Jakarta Sans', bodyFont: 'Inter' },
  { headingFont: 'Montserrat', bodyFont: 'Inter' },
  { headingFont: 'Playfair Display', bodyFont: 'Plus Jakarta Sans' },
  { headingFont: 'Space Grotesk', bodyFont: 'Inter' },
  { headingFont: 'Poppins', bodyFont: 'Inter' },
];

export async function getVariationContext({
  schoolId,
  departmentId,
  audienceSlug,
  purposeSlug,
  preferredStyle,
  preferredColorDirection,
  regenerateSeed = 0,
}) {
  const recentHistory = await prisma.designHistory
    .findMany({
      where: {
        OR: [
          { audienceSlug, purposeSlug },
          { schoolId, departmentId },
        ],
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    })
    .catch(() => []);

  const usedArchetypes = new Set(recentHistory.slice(0, 4).map((h) => h.layoutArchetype));
  const usedBackgrounds = new Set(recentHistory.slice(0, 3).map((h) => h.backgroundStyle));
  const usedPalettePrimaries = new Set(
    recentHistory.slice(0, 3).map((h) => h.colorPalette?.primary).filter(Boolean)
  );

  // Pick least-recently-used layout archetypes
  let candidateArchetypes = LAYOUT_ARCHETYPES.filter((a) => !usedArchetypes.has(a.id));
  if (candidateArchetypes.length === 0) {
    candidateArchetypes = [...LAYOUT_ARCHETYPES];
  }
  const offset = Math.abs(Number(regenerateSeed) || 0) % candidateArchetypes.length;
  const recommendedArchetype = candidateArchetypes[offset];

  // Filter palette based on user's preferred color direction if provided
  let candidatePalettes = [...CURATED_PALETTES];
  if (preferredColorDirection && preferredColorDirection !== 'auto') {
    const dir = preferredColorDirection.toLowerCase();
    const matched = candidatePalettes.filter((p) => p.name.toLowerCase().includes(dir));
    if (matched.length > 0) candidatePalettes = matched;
  } else {
    const freshPalettes = candidatePalettes.filter((p) => !usedPalettePrimaries.has(p.primary));
    if (freshPalettes.length > 0) candidatePalettes = freshPalettes;
  }
  const recommendedPalette =
    candidatePalettes[Math.abs(Number(regenerateSeed) || 0) % candidatePalettes.length];

  // Typography selection
  const isAcademicOrFormal = /academic|corporate|classic/i.test(preferredStyle || '');
  const recommendedTypography = isAcademicOrFormal
    ? TYPOGRAPHY_COMBOS[2]
    : TYPOGRAPHY_COMBOS[Math.abs(recentHistory.length + (Number(regenerateSeed) || 0)) % TYPOGRAPHY_COMBOS.length];

  // Compute variation score (higher = more distinct from recent 10 posters)
  const archetypeOverlap = recentHistory.filter(
    (h) => h.layoutArchetype === recommendedArchetype.id
  ).length;
  const bgOverlap = recentHistory.filter(
    (h) => h.backgroundStyle === recommendedArchetype.backgroundStyle
  ).length;
  const variationScore = Math.max(
    0.35,
    Number((1 - (archetypeOverlap * 0.15 + bgOverlap * 0.1)).toFixed(2))
  );

  return {
    recentHistorySummary: recentHistory.slice(0, 6).map((h) => ({
      layoutArchetype: h.layoutArchetype,
      imagePlacement: h.imagePlacement,
      backgroundStyle: h.backgroundStyle,
      primaryColor: h.colorPalette?.primary,
      headingFont: h.typographyCombo?.headingFont,
    })),
    avoidArchetypes: Array.from(usedArchetypes),
    avoidBackgrounds: Array.from(usedBackgrounds),
    recommendedArchetype,
    recommendedPalette,
    recommendedTypography,
    variationScore,
  };
}
