import type { GardenArt, GardenImageSource } from '@/features/garden';

import config from './garden-thumbs-config.json';
import { GARDEN_THUMB_ASSETS } from './garden-thumbs.generated';

/**
 * The thumbnails of the level gardens 2 to 7, shipped with the app (D163,
 * tools/garden-pictures/garden-thumbs.py): every leaf state of each sampled step and its two
 * waters, at 500 pixels wide. A friend's card, a badge, « Mes jardins » draw the garden of its
 * level in its state with them, without downloading the pack of that level.
 */

/** The steps the set holds (hizb completed), in order. */
export const THUMB_COUNTS: readonly number[] = config.counts;

/**
 * The sampled step nearest to `count`, the lower one at equal distance. A garden with its water
 * (one hizb or more) never gets the bare earth.
 */
export function nearestThumbCount(count: number): number {
  const candidates = count > 0 ? THUMB_COUNTS.filter((step) => step > 0) : THUMB_COUNTS;
  let best = candidates[0] ?? 0;
  for (const step of candidates) {
    if (Math.abs(step - count) < Math.abs(best - count)) best = step;
  }
  return best;
}

const pad = (count: number) => String(count).padStart(2, '0');
const STEPS = Array.from({ length: 61 }, (_, count) => count);
const LEAVES = [0, 1, 2, 3];

/** Every stage name: the scene finds a picture for any state, drawn from the nearest step. */
const ALL_NAMES = Object.freeze({
  base: new Set<string>(STEPS.flatMap((count) => LEAVES.map((leaf) => `h${pad(count)}-f${leaf}`))),
  water: new Set<string>(
    STEPS.filter((count) => count > 0).flatMap((count) =>
      LEAVES.flatMap((leaf) => [1, 2].map((water) => `h${pad(count)}-f${leaf}-w${water}`)),
    ),
  ),
});

const BASE_NAME = /^h(\d\d)-f([0-3])$/;
const WATER_NAME = /^h(\d\d)-f[0-3]-w([12])$/;

const arts = new Map<number, GardenArt>();

/** The thumbnail art of a level garden, or null for a level without one (the first ships whole). */
export function thumbnailGardenArt(level: number): GardenArt | null {
  const assets = GARDEN_THUMB_ASSETS[level];
  if (assets === undefined) return null;
  let art = arts.get(level);
  if (art === undefined) {
    const base = (name: string): GardenImageSource | undefined => {
      const match = BASE_NAME.exec(name);
      if (match === null) return undefined;
      return assets.base[`h${pad(nearestThumbCount(Number(match[1])))}-f${match[2]}`];
    };
    const water = (name: string): GardenImageSource | undefined => {
      const match = WATER_NAME.exec(name);
      if (match === null) return undefined;
      // The water of full leaf serves every leaf state (D163: they differ by about one per cent).
      return assets.water[`h${pad(nearestThumbCount(Number(match[1])))}-w${match[2]}`];
    };
    art = Object.freeze({
      key: `level-${level}-thumbs`,
      images: ALL_NAMES,
      base,
      water,
      // No growing element alone: a thumbnail shows the step, not the pages of the hizb.
      sprite: () => undefined,
      loadModel: () => Promise.reject(new Error('A thumbnail has no 3D model')),
    });
    arts.set(level, art);
  }
  return art;
}
