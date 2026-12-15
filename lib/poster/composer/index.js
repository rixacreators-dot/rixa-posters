import { buildTheme } from './theme.js';
import { resetIds } from './components.js';
import { placementRecipe } from './recipes/placement.js';
import { eventRecipe } from './recipes/event.js';
import { genericRecipe } from './recipes/generic.js';

export function pickRecipe(slug = '') {
  if (/placement/.test(slug)) return 'placement';
  if (/event-announcement|event-promotion|competition-announcement|seminar|workshop|fest/.test(slug)) return 'event';
  return 'generic';
}

/**
 * Deterministically composes a rich, layered Fabric JSON poster.
 * All text, logos and photos come from the supplied data, never from a model.
 */
export function composePoster({
  purpose,
  details = {},
  assets = [],
  branding = null,
  school = null,
  department = null,
  dimensions,
  preferences = null,
  aiTheme = null,
  seed = 0,
}) {
  resetIds();
  const W = dimensions.width;
  const H = dimensions.height;
  const u = Math.min(W / 794, H / 1123);
  const theme = buildTheme({ branding, aiTheme, preferences, seed });
  const m = Math.max(28, 44 * u);
  const ctx = { W, H, u, m, theme, branding, school, department, details, assets, purpose, seed: Math.abs(seed) + 1 };
  const kind = pickRecipe(purpose?.slug);
  const recipe = kind === 'placement' ? placementRecipe : kind === 'event' ? eventRecipe : genericRecipe;
  const { objects, headline } = recipe(ctx);
  const bgObj = objects[0];
  return {
    version: '7.0.0',
    width: W,
    height: H,
    background: theme.bgFrom,
    meta: {
      layoutArchetype: `composer_${kind}_${theme.layoutVariant}`,
      colorPalette: {
        background: theme.bgFrom,
        surface: theme.cardFill,
        primary: theme.primary,
        secondary: theme.secondary,
        accent: theme.accent,
        textPrimary: theme.ink,
        textSecondary: theme.muted,
      },
      typography: { headingFont: theme.headingFont, bodyFont: theme.bodyFont },
      headline,
      motif: theme.motif,
      layoutVariant: theme.layoutVariant,
    },
    objects: bgObj ? objects : [],
  };
}
