/**
 * The earth of the garden pictures, for what the stage draws on them (the falling leaves of the
 * drought, the voice's thread): the prototype's seeded sequence and the earth's top in picture
 * pixels.
 */

import { EARTH_TOP } from './config';

/** The Park–Miller sequence the prototype draws with (`rnd`). */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

/** A point of the earth's top, from its two sides (0 to 1), in picture pixels (`isoPt`). */
export function earthPoint(u: number, v: number): readonly [number, number] {
  const { top, right, left } = EARTH_TOP;
  return [
    top[0] + u * (right[0] - top[0]) + v * (left[0] - top[0]),
    top[1] + u * (right[1] - top[1]) + v * (left[1] - top[1]),
  ];
}
