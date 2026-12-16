import prisma from '@/lib/prisma';

/**
 * 8 genuinely distinct institutional poster archetypes modeled after the official RGU reference
 * posters (festival banners, wave spotlights, navy/gold executive diagonals, slanted athlete cards,
 * dark cosmic purple gala, Swiss grid, tech diagonal split, and warm heritage honors).
 */
export const LAYOUT_ARCHETYPES = [
  {
    id: 'cultural_festival_banner',
    label: 'Festival & Competition Ribbon',
    imagePlacement: 'right_or_inset_feature',
    backgroundStyle: 'warm_white_vibrant_ribbons',
    decorativeStyle: 'skewed_ribbons_and_wave',
    preferredStyles: ['Festive', 'Creative', 'Modern', 'Creative Promotional'],
    guidance:
      'Crisp white canvas framed by soft top-corner translucent bursts and bottom curved wave. Official header strip on top, centered School/Dept text, small tilted pill "Organizes", oversized multi-colored display title, bold skewed purple/magenta ribbon banner (angle: -2), warm italic theme strip, crisp outlined 3-column Date | Time | Venue capsule bar, structured highlights/instructions card, bottom 2-column Coordinator & Convenor strip, dark purple campus footer.',
  },
  {
    id: 'spotlight_wave_split',
    label: 'Portrait Wave Spotlight',
    imagePlacement: 'left_curved_wave',
    backgroundStyle: 'clean_light_wave_sweep',
    decorativeStyle: 'organic_svg_waves_and_badges',
    preferredStyles: ['Modern', 'Professional', 'Academic', 'Bold Achievement', 'Elegant Editorial'],
    guidance:
      'Crisp white upper canvas with official RGU header banner. Bold uppercase celebration headline flanked by thin horizontal rule dividers + dark gradient subheadline ribbon + outlined School/Department pill. Lower 60% splits organically: sweeping purple/blue curved SVG path wave behind a tall prominent left portrait (rounded or arch clip), while the right column holds stacked bold Name, class/reg no, glowing gradient achievement pill, secondary badge pill, and ID pill. Bottom sweeping wave footer.',
  },
  {
    id: 'executive_partner_diagonal',
    label: 'Executive Diagonal Prestige',
    imagePlacement: 'center_tilted_card',
    backgroundStyle: 'ice_blue_sky_gradient',
    decorativeStyle: 'navy_gold_corner_swooshes',
    preferredStyles: ['Corporate', 'Professional', 'Modern', 'Modern Corporate', 'Premium Institutional'],
    guidance:
      'Vertical ice-blue-to-white background gradient framed by bold deep navy (#0B1F4A) & metallic gold (#D4AF37) sweeping diagonal corner polygons/paths top-left and bottom. Bold all-caps title + skewed gold parallelogram badge (angle: -2), two-tier ribbon + gold banner ("WELCOME" / event focus), tilted white rounded showcase card (for logo or visual centerpiece), dark navy rounded CTA pill, and crisp dark-navy 3-column Date | Venue | Highlight bottom bar with gold bottom URL pill.',
  },
  {
    id: 'dynamic_athlete_slant',
    label: 'Dynamic Slant Cards',
    imagePlacement: 'left_tall_hero',
    backgroundStyle: 'crisp_white_slant_accents',
    decorativeStyle: 'parallelogram_banners_and_swoosh',
    preferredStyles: ['Creative', 'Modern', 'Festive', 'Dynamic Sports', 'Bold Achievement'],
    guidance:
      'Crisp white canvas with official RGU header strip and purple-to-orange slanted banner headline (angle: -3) at upper right/top. Large vertical subject portrait anchored cleanly on the LEFT column. On the RIGHT column, stack bold angled gradient banners (purple-to-indigo and amber-to-gold, angle: -2) containing Name, Class/Role, Event/Company title, clean Date & Venue rows below, and a tilted slogan ribbon above a sweeping purple-orange bottom swoosh corner & campus footer.',
  },
  {
    id: 'cosmic_gala_prestige',
    label: 'Cosmic Purple & Gold Gala',
    imagePlacement: 'bottom_horizon_or_center',
    backgroundStyle: 'deep_royal_purple_cosmic',
    decorativeStyle: 'gold_borders_and_light_beams',
    preferredStyles: ['Cinematic', 'Festive', 'Academic', 'Premium Institutional', 'Creative Promotional'],
    guidance:
      'Rich deep royal-purple/indigo diagonal gradient backdrop (#1B083D -> #4C1D95 -> #12052C) with subtle translucent diagonal gold highlight beams. Crisp white top rounded band or full-width white strip at very top holding the official RGU header so dark logo text is razor sharp. Crisp white School & Department header, italic golden script invite line ("We cordially invite you to join us"), gold-bordered dark frame + giant gold display headline (#FBBF24) + gold ribbon banner, 3-column translucent frosted Date | Time | Venue strip, ornate gold-bordered Presided By / Convenor cards, and golden swoosh campus footer.',
  },
  {
    id: 'swiss_editorial_grid',
    label: 'Swiss Editorial Grid',
    imagePlacement: 'top_right_card',
    backgroundStyle: 'clean_grid_framed',
    decorativeStyle: 'architectural_stripe_and_rules',
    preferredStyles: ['Minimal', 'Corporate', 'Academic', 'Elegant Editorial', 'Modern Corporate'],
    guidance:
      'Ultra-clean off-white (#F8FAFC) canvas with thin hairline outer border frame and bold vertical architectural color stripe on left margin. Strong left-aligned display headline (Space Grotesk / Montserrat) paired with crisp top-right rounded photo card, modular white bordered info cards with clean hairline separators, structured organizer line, and high-contrast slate campus footer.',
  },
  {
    id: 'diagonal_tech_mosaic',
    label: 'Diagonal Tech Split',
    imagePlacement: 'right_angled_mosaic',
    backgroundStyle: 'dark_navy_top_diagonal_split',
    decorativeStyle: 'geometric_rings_and_pills',
    preferredStyles: ['Modern', 'Corporate', 'Creative'],
    guidance:
      'Crisp white top strip for RGU header, followed by a bold deep-teal/navy diagonal polygon split (path) across the upper-left hero holding crisp white title & cyan badge pill, balanced by a structured right rounded photo card, lower floating white stat/detail cards with vibrant cyan/orange left accent bars, subtle corner geometric rings, and navy campus footer.',
  },
  {
    id: 'warm_heritage_honors',
    label: 'Heritage Gold Citation',
    imagePlacement: 'center_arch_gold_rim',
    backgroundStyle: 'warm_ivory_parchment',
    decorativeStyle: 'double_heritage_border_arch',
    preferredStyles: ['Academic', 'Professional', 'Festive'],
    guidance:
      'Warm ivory/cream canvas (#FFFBF2) framed by refined crimson (#9F1239) and antique gold (#B45309) double border lines. Official RGU white header strip at top, classic Playfair Display serif headline, centered arch-clipped portrait with golden rim frame, formal citation block card, optional signature/convenor row at bottom, and rich crimson campus footer.',
  },
];

export const CURATED_PALETTES = [
  {
    name: 'RGU Royal Purple & Gold',
    archetypes: ['cultural_festival_banner', 'spotlight_wave_split', 'dynamic_athlete_slant'],
    background: '#FFFFFF',
    backgroundFill: {
      type: 'linear',
      direction: 'vertical',
      colors: ['#FFFFFF', '#F8F5FF'],
    },
    surface: '#F5F0FF',
    primary: '#6D28D9',
    secondary: '#F59E0B',
    accent: '#DB2777',
    textPrimary: '#1E1B4B',
    textSecondary: '#4C1D95',
  },
  {
    name: 'Executive Navy & Metallic Gold',
    archetypes: ['executive_partner_diagonal', 'swiss_editorial_grid'],
    background: '#F2F7FD',
    backgroundFill: {
      type: 'linear',
      direction: 'vertical',
      colors: ['#E0EEFA', '#FFFFFF'],
    },
    surface: '#FFFFFF',
    primary: '#0B1F4A',
    secondary: '#D4AF37',
    accent: '#159BD0',
    textPrimary: '#0B1F4A',
    textSecondary: '#475569',
  },
  {
    name: 'Cosmic Violet & Luminous Gold',
    archetypes: ['cosmic_gala_prestige'],
    background: '#1A083B',
    backgroundFill: {
      type: 'linear',
      direction: 'diagonal',
      colors: ['#2E1065', '#4C1D95', '#150633'],
    },
    surface: '#2A1059',
    primary: '#FBBF24',
    secondary: '#A855F7',
    accent: '#F59E0B',
    textPrimary: '#FFFFFF',
    textSecondary: '#E9D5FF',
  },
  {
    name: 'RGU Signature Cyan & Tangerine',
    archetypes: ['spotlight_wave_split', 'diagonal_tech_mosaic', 'swiss_editorial_grid'],
    background: '#FFFFFF',
    backgroundFill: {
      type: 'linear',
      direction: 'diagonal',
      colors: ['#FFFFFF', '#F0F9FF'],
    },
    surface: '#F0F9FF',
    primary: '#159BD0',
    secondary: '#F36C21',
    accent: '#8DBB2B',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
  },
  {
    name: 'Vibrant Indigo & Flame Orange',
    archetypes: ['dynamic_athlete_slant', 'cultural_festival_banner'],
    background: '#FFFDFB',
    backgroundFill: {
      type: 'linear',
      direction: 'vertical',
      colors: ['#FFFFFF', '#FFF7ED'],
    },
    surface: '#FFF7ED',
    primary: '#4F46E5',
    secondary: '#F36C21',
    accent: '#F59E0B',
    textPrimary: '#1E1B4B',
    textSecondary: '#52525B',
  },
  {
    name: 'Teal Tech & Coral Spark',
    archetypes: ['diagonal_tech_mosaic', 'executive_partner_diagonal'],
    background: '#F8FAFC',
    backgroundFill: {
      type: 'linear',
      direction: 'vertical',
      colors: ['#F8FAFC', '#EFF6FF'],
    },
    surface: '#FFFFFF',
    primary: '#0F4C81',
    secondary: '#F36C21',
    accent: '#06B6D4',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
  },
  {
    name: 'Crimson Heritage & Antique Gold',
    archetypes: ['warm_heritage_honors', 'cultural_festival_banner'],
    background: '#FFFBF2',
    backgroundFill: {
      type: 'linear',
      direction: 'vertical',
      colors: ['#FFFDF7', '#FEF3C7'],
    },
    surface: '#FFFFFF',
    primary: '#9F1239',
    secondary: '#B45309',
    accent: '#134B70',
    textPrimary: '#1C1917',
    textSecondary: '#57534E',
  },
  {
    name: 'Emerald Botanical & Slate',
    archetypes: ['swiss_editorial_grid', 'spotlight_wave_split'],
    background: '#FFFFFF',
    backgroundFill: {
      type: 'linear',
      direction: 'vertical',
      colors: ['#FFFFFF', '#F3FAF0'],
    },
    surface: '#F4FBE8',
    primary: '#166534',
    secondary: '#8DBB2B',
    accent: '#159BD0',
    textPrimary: '#0F172A',
    textSecondary: '#475569',
  },
];

export const TYPOGRAPHY_COMBOS = [
  { headingFont: 'Montserrat', bodyFont: 'Plus Jakarta Sans' },
  { headingFont: 'Poppins', bodyFont: 'Inter' },
  { headingFont: 'Playfair Display', bodyFont: 'Plus Jakarta Sans' },
  { headingFont: 'Space Grotesk', bodyFont: 'Inter' },
  { headingFont: 'Plus Jakarta Sans', bodyFont: 'Poppins' },
];

export async function getVariationContext({
  schoolId,
  departmentId,
  audienceSlug,
  purposeSlug,
  preferredStyle,
  preferredColorDirection: _preferredColorDirection,
  regenerateSeed = 0,
}) {
  // Fetch BOTH context-matched history AND overall latest history so consecutive posters NEVER repeat!
  const [contextHistory, globalHistory] = await Promise.all([
    prisma.designHistory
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
      .catch(() => []),
    prisma.designHistory
      .findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
      })
      .catch(() => []),
  ]);

  const seenIds = new Set();
  const recentHistory = [];
  for (const row of [...globalHistory, ...contextHistory]) {
    if (!seenIds.has(row.id)) {
      seenIds.add(row.id);
      recentHistory.push(row);
    }
  }

  // Strictly ban the last 5 used archetypes & last 4 background styles / palette primaries
  const usedArchetypes = new Set(recentHistory.slice(0, 5).map((h) => h.layoutArchetype));
  const usedBackgrounds = new Set(recentHistory.slice(0, 4).map((h) => h.backgroundStyle));
  const usedPalettePrimaries = new Set(
    recentHistory.slice(0, 4).map((h) => h.colorPalette?.primary).filter(Boolean)
  );

  // Filter to non-repeating archetypes first
  let candidateArchetypes = LAYOUT_ARCHETYPES.filter((a) => !usedArchetypes.has(a.id));
  if (candidateArchetypes.length === 0) {
    // At least avoid the single most recently generated poster's archetype
    const lastArch = recentHistory[0]?.layoutArchetype;
    candidateArchetypes = LAYOUT_ARCHETYPES.filter((a) => a.id !== lastArch);
  }

  // Prefer archetypes matching the user's selected Design Style among the non-repeated candidates
  if (preferredStyle) {
    const styleMatches = candidateArchetypes.filter((a) =>
      a.preferredStyles?.some((s) => s.toLowerCase() === preferredStyle.toLowerCase())
    );
    if (styleMatches.length > 0) {
      candidateArchetypes = styleMatches;
    }
  }

  const seedNum = Math.abs(Number(regenerateSeed) || 0) + recentHistory.length;
  const recommendedArchetype = candidateArchetypes[seedNum % candidateArchetypes.length];

  // Pick a fresh non-repeating color palette suited to this archetype
  let candidatePalettes = CURATED_PALETTES.filter((p) => !usedPalettePrimaries.has(p.primary));
  if (candidatePalettes.length === 0) {
    const lastPrimary = recentHistory[0]?.colorPalette?.primary;
    candidatePalettes = CURATED_PALETTES.filter((p) => p.primary !== lastPrimary);
  }
  const archMatchedPalettes = candidatePalettes.filter((p) =>
    p.archetypes?.includes(recommendedArchetype.id)
  );
  if (archMatchedPalettes.length > 0) {
    candidatePalettes = archMatchedPalettes;
  }
  const recommendedPalette = candidatePalettes[seedNum % candidatePalettes.length];

  // Rotate typography away from most recent poster
  const lastFont = recentHistory[0]?.typographyCombo?.headingFont;
  let fontPool = TYPOGRAPHY_COMBOS.filter((t) => t.headingFont !== lastFont);
  if (fontPool.length === 0) fontPool = TYPOGRAPHY_COMBOS;
  const isHeritage = recommendedArchetype.id === 'warm_heritage_honors' || /academic/i.test(preferredStyle || '');
  const recommendedTypography = isHeritage && lastFont !== 'Playfair Display'
    ? TYPOGRAPHY_COMBOS[2]
    : fontPool[seedNum % fontPool.length];

  const archetypeOverlap = recentHistory.filter(
    (h) => h.layoutArchetype === recommendedArchetype.id
  ).length;
  const bgOverlap = recentHistory.filter(
    (h) => h.backgroundStyle === recommendedArchetype.backgroundStyle
  ).length;
  const variationScore = Math.max(
    0.55,
    Number((1 - (archetypeOverlap * 0.12 + bgOverlap * 0.08)).toFixed(2))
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
