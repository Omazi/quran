/**
 * The drought of the first launch, as pictures of the real 3D garden drying (owner, 27 November
 * 2026: "sad but beautiful, never a flat drawing"): drawn by the app's own 3D scene with the dead
 * garden's decor and a light that dims page after page (tools/garden-3d/render.py `onboarding`,
 * src/features/garden/garden3d/dead-three.ts). Same frame as the level pictures (1170 × 816), so
 * that they lie exactly over the garden they follow.
 */

import { introDrought } from './intro-pictures';

/**
 * At the introduction's size (D66): `tools/garden-pictures/intro-pictures.py` makes them from the
 * full-size renders kept in assets/images/onboarding (the sources, not shipped).
 */
export const DROUGHT_PICTURES = {
  /** Three days: the water low, the first leaves turning (stage 60, water 1, foliage 1). */
  d3: introDrought('d3'),
  /** Six days: the canals dry, autumn colours (60, 0, 2). */
  d6: introDrought('d6'),
  /** Ten days: bare branches, straw lawn (60, 0, 3). */
  d10: introDrought('d10'),
  /** Fourteen days: dead earth, two withered trees, stumps, dry stalks, fallen leaves. */
  d14: introDrought('d14'),
} as const;
