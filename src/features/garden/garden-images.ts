/**
 * The pictures of the level-1 garden that ship with the app, by name. The table itself is
 * written by `tools/garden-pictures`; this file only reads it.
 */

import type { GardenImageNames } from './garden-picture';
import { GARDEN_FIRST_WATER_ASSETS } from './garden-first-water.generated';
import { GARDEN_BASE_ASSETS, GARDEN_WATER_ASSETS } from './garden-images.generated';
import { GARDEN_RISE_ASSETS } from './garden-rise.generated';

/** The names of the shipped pictures, for `gardenPicture`. */
export const SHIPPED_GARDEN_IMAGES: GardenImageNames = {
  base: new Set(Object.keys(GARDEN_BASE_ASSETS)),
  water: new Set(Object.keys(GARDEN_WATER_ASSETS)),
};

/** The asset of a dry-garden picture, or undefined when the set has no such picture. */
export function baseAsset(name: string): number | undefined {
  return GARDEN_BASE_ASSETS[name];
}

/** The asset of a water picture, or undefined when the set has no such picture. */
export function waterAsset(name: string): number | undefined {
  return GARDEN_WATER_ASSETS[name];
}

/**
 * What the garden of `hizb` elements adds to the stage of the first launch's story before it,
 * alone, at the size of the pictures (tools/garden-pictures/rise-layers.py), or undefined.
 */
export function riseAsset(hizb: number): number | undefined {
  return GARDEN_RISE_ASSETS[hizb];
}

/**
 * What `pages` pages of the first hizb draw over the bare earth (D111, `firstWaterPage`;
 * tools/garden-pictures/water-steps.py), at the size of the pictures, or undefined.
 */
export function firstWaterAsset(pages: number): number | undefined {
  return GARDEN_FIRST_WATER_ASSETS[pages];
}
