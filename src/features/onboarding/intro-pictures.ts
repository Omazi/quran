/**
 * The garden pictures of the first launch (D66): the shipped set's pictures at the size the
 * introduction shows them (tools/garden-pictures/intro-pictures.py), and a count of those mounted.
 *
 * Why smaller copies: expo-image keeps every picture it has decoded in its memory cache, which
 * has no limit of its own, and the introduction can show some thirty pictures; at 1170 × 816 each
 * one was 3.8 MB decoded. The garden is shown about 414 points wide, so two pixels per point is
 * 828 × 577, 1.9 MB. The home screen and the gardens keep the full-size set.
 */
import {
  INTRO_BASE_ASSETS,
  INTRO_DROUGHT_ASSETS,
  INTRO_PICTURE_PIXELS,
  INTRO_RISE_ASSETS,
  INTRO_WATER_ASSETS,
} from './intro-pictures.generated';

export { INTRO_PICTURE_PIXELS };

/** Bytes of one picture once decoded (4 a pixel, as iOS keeps it). */
export const INTRO_PICTURE_BYTES = INTRO_PICTURE_PIXELS.width * INTRO_PICTURE_PIXELS.height * 4;

/** A dry garden by the set's name (`hNN-fF`), or undefined when the introduction ships none. */
export function introBase(name: string): number | undefined {
  return INTRO_BASE_ASSETS[name];
}

/** A garden's water by the set's name (`hNN-fF-wW`), or undefined. */
export function introWater(name: string): number | undefined {
  return INTRO_WATER_ASSETS[name];
}

/** What the garden of `hizb` elements adds to the stage before it (rise-layers.py), or undefined. */
export function introRise(hizb: number): number | undefined {
  return INTRO_RISE_ASSETS[hizb];
}

/** The drought's pictures, by their page of the story. */
export type DroughtPage = 'd3' | 'd6' | 'd10' | 'd14';

export function introDrought(page: DroughtPage): number {
  const asset = INTRO_DROUGHT_ASSETS[page];
  if (asset === undefined) throw new RangeError(`No drought picture for ${page}.`);
  return asset;
}

/**
 * The pictures mounted now, by asset, for the session journal (D52, D66): one count per view, so
 * that a picture shown by two views (the revival's garden is also the complete garden) is one
 * decoded picture. Module state, as the journal's: a number per view, never a picture.
 */
const mounted = new Map<number, number>();

/** A view shows `asset` from now on; call what it returns when it lets it go. */
export function notePictureMounted(asset: number): () => void {
  mounted.set(asset, (mounted.get(asset) ?? 0) + 1);
  let isReleased = false;
  return () => {
    if (isReleased) return;
    isReleased = true;
    const left = (mounted.get(asset) ?? 1) - 1;
    if (left <= 0) mounted.delete(asset);
    else mounted.set(asset, left);
  };
}

/** The distinct pictures mounted now, and what they decode to, in megabytes (rounded). */
export function picturesMounted(): { count: number; megabytes: number } {
  return {
    count: mounted.size,
    megabytes: Math.round((mounted.size * INTRO_PICTURE_BYTES) / 1e6),
  };
}
