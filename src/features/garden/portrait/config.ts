/**
 * The garden's portrait on the profile (D133, mockup « La semaine au jardin » validated on
 * 8 December 2026): its timing and the numbers of its gold glow. One place, named.
 */

import { motion } from '@/ui';

import type { Curve } from '../garden3d/glide';

const [x1, y1, x2, y2] = motion.curves.out;

export const PORTRAIT = {
  /**
   * One image to the next, and the 3D image over the still picture: a fade of 0.15 s (the
   * contract of D133; animate › Duration: a state change seen tens of times a day stays short).
   * The same fade with Reduce Motion: nothing moves, only the opacity changes.
   */
  fadeMs: 150,
  /** The design system's ease-out (animate › Easing: a change of state). */
  fadeCurve: { x1, y1, x2, y2 } satisfies Curve,
  /**
   * The moment of life the still image is taken at, in seconds: the water and the leaves of the
   * home garden, stopped (the mockup's renders were taken at 3 s, `outils/rendu.py`).
   */
  lifeTimeS: 3,
  /**
   * The shadow map of the portrait, in pixels a side: a quarter of the home's (2048², 32 MB of
   * GPU, D52), for a garden about 330 points wide.
   */
  shadowMapSize: 1024,
  /**
   * The gold glow around an element come in the period (`outils/lueurs.py`, measured on the
   * mockup at 3 pixels a point): a soft light on the ground around the element, never on it.
   * `sigma`: the blur, in points; `gain`: how far the light reaches before it fades (a blurred
   * silhouette multiplied, which stands for the tool's widening); `strength`: by day and by night
   * (0.95 and 0.8 in the tool); `max`: the most the gold covers what is under it.
   */
  glow: { sigma: 9, gain: 2.6, strength: { day: 0.95, night: 0.8 }, max: 0.88 },
  /** A touched element: its glow (1.25 in the tool) and the rest dimmed (0.38 by day, 0.2 at night). */
  focus: {
    strength: { day: 1.2, night: 1.1 },
    dim: { day: 0.38, night: 0.2 },
    /** The light kept around the element, wider than its glow (the tool's 41 and 30 pixels). */
    sigma: 11,
    gain: 2.2,
  },
  /**
   * The edges of the view dissolve over this many points: the island's shadow, wider than the
   * island, never ends on a straight line.
   */
  edgeFadePt: 16,
  /**
   * The width the portrait's proportions are worked out for: the narrowest phone (iPhone SE, first
   * generation), so that on every phone the island's width decides its size, never its height.
   */
  referenceWidth: 320,
} as const;
