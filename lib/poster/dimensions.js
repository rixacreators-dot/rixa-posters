export const POSTER_DIMENSION_PRESETS = {
  a4_portrait: {
    id: 'a4_portrait',
    label: 'A4 Portrait (Default Print)',
    description: '210 × 297 mm • Ideal for notice boards & official posters',
    orientation: 'portrait',
    width: 794,
    height: 1123,
    exportMultiplier: 3,
    aspectLabel: '1 : 1.414',
  },
  social_4_5: {
    id: 'social_4_5',
    label: 'Social Portrait (4:5)',
    description: '1080 × 1350 px • Optimized for Instagram & LinkedIn',
    orientation: 'portrait',
    width: 864,
    height: 1080,
    exportMultiplier: 2,
    aspectLabel: '4 : 5',
  },
  landscape_a4: {
    id: 'landscape_a4',
    label: 'Landscape (A4 Wide)',
    description: '297 × 210 mm • Ideal for banners, seminars & screens',
    orientation: 'landscape',
    width: 1123,
    height: 794,
    exportMultiplier: 3,
    aspectLabel: '1.414 : 1',
  },
  square_1_1: {
    id: 'square_1_1',
    label: 'Square (1:1)',
    description: '1080 × 1080 px • Balanced social & digital display',
    orientation: 'square',
    width: 900,
    height: 900,
    exportMultiplier: 2,
    aspectLabel: '1 : 1',
  },
  custom: {
    id: 'custom',
    label: 'Custom Dimensions',
    description: 'Specify custom canvas width and height in pixels',
    orientation: 'custom',
    width: 800,
    height: 1100,
    exportMultiplier: 2,
    aspectLabel: 'Custom',
  },
};

export function resolveDimensions(input = {}) {
  const presetKey = input.preset && POSTER_DIMENSION_PRESETS[input.preset] ? input.preset : 'a4_portrait';
  const preset = POSTER_DIMENSION_PRESETS[presetKey];

  if (presetKey === 'custom') {
    const width = Math.min(2400, Math.max(400, Number(input.width) || preset.width));
    const height = Math.min(2400, Math.max(400, Number(input.height) || preset.height));
    const orientation = width === height ? 'square' : width > height ? 'landscape' : 'portrait';
    return {
      preset: 'custom',
      label: `Custom (${width} × ${height})`,
      orientation,
      width,
      height,
      exportMultiplier: 2,
    };
  }

  return {
    preset: preset.id,
    label: preset.label,
    orientation: preset.orientation,
    width: preset.width,
    height: preset.height,
    exportMultiplier: preset.exportMultiplier,
  };
}
