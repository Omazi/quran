/**
 * What the ground around the island is made of, hour by hour (maquette « accueil v2 », D142):
 * the lake the garden rests on, or the bare earth before its first water. Pure: the sky of the
 * hour in, colours out; the values live in `src/ui/sky-tokens.ts` (`lakeColors`).
 *
 * The mockup draws two waters, the day's and the night's; between them the lake follows the
 * sky's own night (`SkyState.night`), as everything else in the garden does. By day its far
 * water goes a little towards the bottom of the sky, so dawn and sunset warm the lake without
 * the near water losing its depth.
 */

import { lakeColors } from '@/ui/sky-tokens';

import { mixHex, type SkyState } from '../sky/sky-state';

/** What lies around the island: the lake, the dry earth of a thirst, the bare earth of day one. */
export type GroundKind = 'lake' | 'dry' | 'bare';

/** An earth around the island: no reflection, no ripple, only its two colours. */
export type EarthKind = Exclude<GroundKind, 'lake'>;

export interface LakeLook {
  /** The water close to the viewer: deep. */
  readonly near: string;
  /** The water at the horizon: pale. */
  readonly far: string;
  /** The tint the garden's reflection takes in the water. */
  readonly tint: string;
  /** The light of the lying ripples, added over the water. */
  readonly glint: string;
  /** The line of light where the water meets the sky, added. */
  readonly horizon: string;
  /** How much of the reflection shows over the water's own colour, 0 to 1. */
  readonly reflect: number;
  /** The light of the sun's own path on the water, added; black where no sun shows. */
  readonly glitter: string;
}

export interface EarthLook {
  readonly near: string;
  readonly far: string;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** The lake under this sky: the mockup's day water, its night water, and the way between them. */
export function lakeLookOf(sky: SkyState): LakeLook {
  const { day, night, takesSky } = lakeColors.water;
  const n = clamp01(sky.night);
  return {
    // The water near us reflects the sky above us; the water at the horizon reflects the sky it
    // meets. Both keep the lake's own depth: a lake is never just a mirror.
    near: mixHex(mixHex(day.near, night.near, n), sky.top, takesSky.near),
    far: mixHex(mixHex(day.far, night.far, n), sky.mid, takesSky.far),
    tint: mixHex(day.tint, night.tint, n),
    glint: mixHex(day.glint, night.glint, n),
    horizon: mixHex(day.horizon, night.horizon, n),
    reflect: day.reflect + (night.reflect - day.reflect) * n,
    // The sun's path on the water goes out with the sun (`SkyState.sun.on`, dimmed by the night
    // as the drawn sun is): there is no sun path under a moon.
    glitter: mixHex(
      lakeColors.water.nothing,
      lakeColors.water.glitter.color,
      clamp01(sky.sun.on * (1 - n)),
    ),
  };
}

/** The earth around the island: bare before the first water (D111), dry when the garden thirsts. */
export function groundLookOf(kind: EarthKind): EarthLook {
  const look = lakeColors.earth[kind as 'bare' | 'dry'] as EarthLook | undefined;
  if (look === undefined) throw new RangeError(`A ground is bare or dry, not ${kind}.`);
  return look;
}
