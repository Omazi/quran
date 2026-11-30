/**
 * The six gardens to come (levels 2 to 7), complete, as the first launch shows them far behind the
 * first garden on its third page (D81) and as a friend's garden on the page of the loved ones.
 * Small pictures made for it (tools/garden-pictures/gardens-to-come.py; provenance and licences:
 * assets/images/onboarding/NOTICE.txt): the levels themselves are downloaded (D46), not shipped.
 */

/** Size of each picture, in pixels: the proportions of the garden set (1170 / 816). */
export const GARDENS_TO_COME_PIXELS = { width: 420, height: 293 } as const;

/** Decoded bytes of one of them (4 a pixel, as iOS keeps it): about 0.49 MB. */
export const GARDEN_TO_COME_BYTES =
  GARDENS_TO_COME_PIXELS.width * GARDENS_TO_COME_PIXELS.height * 4;

/** The pictures of levels 2 to 7, in order. */
export const GARDENS_TO_COME: readonly number[] = [
  require('../../../assets/images/onboarding/gardens/level-2.webp'),
  require('../../../assets/images/onboarding/gardens/level-3.webp'),
  require('../../../assets/images/onboarding/gardens/level-4.webp'),
  require('../../../assets/images/onboarding/gardens/level-5.webp'),
  require('../../../assets/images/onboarding/gardens/level-6.webp'),
  require('../../../assets/images/onboarding/gardens/level-7.webp'),
];

/** The picture of the complete garden of a level from 2 to 7. */
export function gardenToCome(level: number): number {
  const asset = GARDENS_TO_COME[level - 2];
  if (asset === undefined) throw new RangeError(`No garden to come for level ${level}.`);
  return asset;
}
