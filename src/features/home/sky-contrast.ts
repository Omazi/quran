/**
 * The glass and the words over the home garden's sky stay readable at every hour (maquette-wow,
 * README: "le coucher de soleil est le cas le plus délicat"; accessibility.md › Vision: 4.5:1 for
 * text, 3:1 for large text). Pure: the sky behind, the glass's tint and the words on it in; the
 * least opacity of the tint that lets every word reach its contrast out.
 */

import {
  SKY_BODIES,
  mixHex,
  relativeLuminance,
  skyBodiesOf,
  type SkyState,
} from '@/features/garden';
import { skyLights, skyLightShapes } from '@/ui/sky-tokens';

/** A colour of words and the contrast it needs (4.5 for text, 3 for large text). */
export interface Ink {
  readonly color: string;
  readonly minimum: number;
}

export const TEXT_CONTRAST = 4.5;
export const LARGE_TEXT_CONTRAST = 3;

/** How finely the opacity is searched. */
const STEP = 0.01;

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * The least opacity, from `least`, of the tint `veil` over each colour of `behind` at which every
 * ink reaches its contrast. 1 when even the tint alone cannot (it then does what it can).
 */
export function veilOpacityFor(
  behind: readonly string[],
  veil: string,
  inks: readonly Ink[],
  least: number,
): number {
  if (!(least >= 0 && least <= 1))
    throw new RangeError(`An opacity goes from 0 to 1, not ${least}.`);
  for (let alpha = least; alpha < 1; alpha = Math.round((alpha + STEP) * 100) / 100) {
    const reads = behind.every((colour) => {
      const surface = mixHex(colour, veil, alpha);
      return inks.every((ink) => contrastRatio(ink.color, surface) >= ink.minimum);
    });
    if (reads) return alpha;
  }
  return 1;
}

/**
 * Where each piece floats, as colours of the sky behind it (the gradient at 0, 46, 82, 100 %).
 * `pageFoot`: the page the sky melts into at its foot, when it does (`SkyChrome.pageFoot`, D106):
 * the panel then lies on it too, and on the way between the low sky and it.
 */
export function skyBehind(
  sky: SkyState,
  pageFoot: string | null = null,
): {
  readonly header: readonly string[];
  readonly panel: readonly string[];
} {
  const bottom = mixHex(sky.low, sky.mid, 0.25);
  const panel = [mixHex(sky.mid, sky.low, 0.4), sky.low, bottom];
  return {
    // The date and title, from the top of the screen down to a quarter of it.
    header: [sky.top, mixHex(sky.top, sky.mid, 0.55)],
    // The panel, from about 60 % of the height to the tab bar.
    panel: pageFoot === null ? panel : [...panel, mixHex(bottom, pageFoot, 0.5), pageFoot],
  };
}

/**
 * Where the date and the title sit on the mockup's phone (393 × 852 points, maquette-wow): what
 * the sun's halo must not wash out (owner's brief of 29 November 2026: the light behind the date
 * and « Ton jardin » made them hard to read).
 */
export const TITLE_REGION = {
  view: { width: 393, height: 852 },
  left: 20,
  right: 240,
  top: 70,
  bottom: 150,
} as const;

/**
 * How far under the header the sun's centre stays (rapport ui-complet 4.1 to 4.11, « le soleil
 * hors du titre »): the radius of its bright core and inner glow, out to the ring where the halo
 * has faded to its soft tint (`skyLightShapes.sun`, the stop at 26 %). Beyond it only the faint
 * tint reaches the words, and the veil behind them is made thick enough for it (`chromeOf`).
 */
export function sunClearance(): number {
  const stops = skyLightShapes.sun;
  const soft = stops[stops.length - 2];
  const halfDiagonal = (SKY_BODIES.sun.size / 2) * Math.SQRT2;
  return (soft?.at ?? 0) * halfDiagonal;
}

/** The highest the home sun climbs: under the header's bottom (title and friend line), cleared. */
export function homeSunApex(headerBottom: number): number {
  return headerBottom + sunClearance();
}

/** The halo's opacity `distance` points from the sun's centre (the gradient of `SkyLights`). */
function haloAlphaAt(distance: number, radius: number): { alpha: number; isCore: boolean } {
  const stops = skyLightShapes.sun;
  const at = distance / radius;
  const first = stops[0];
  if (first === undefined) return { alpha: 0, isCore: false };
  if (at <= first.at) return { alpha: first.alpha, isCore: first.color === 'core' };
  for (let k = 1; k < stops.length; k += 1) {
    const before = stops[k - 1]!;
    const after = stops[k]!;
    if (at <= after.at) {
      const share = (at - before.at) / (after.at - before.at);
      return {
        alpha: before.alpha + (after.alpha - before.alpha) * share,
        isCore: before.color === 'core' && after.color === 'core',
      };
    }
  }
  return { alpha: 0, isCore: false };
}

/** The wide halo's opacity `distance` points from the sun's centre (`skyLightShapes.halo`). */
export function wideHaloAlphaAt(distance: number, radius: number): number {
  const stops = skyLightShapes.halo;
  const at = radius > 0 ? distance / radius : Number.POSITIVE_INFINITY;
  for (let k = 1; k < stops.length; k += 1) {
    const before = stops[k - 1]!;
    const after = stops[k]!;
    if (at <= after.at) {
      const share = Math.max(0, (at - before.at) / (after.at - before.at));
      return before.alpha + (after.alpha - before.alpha) * share;
    }
  }
  return 0;
}

/**
 * The sky behind the title where the sun's halo lies over it, or null when the halo does not reach
 * it: the colour of the halo at the title's nearest point, over the top of the sky.
 */
export function sunHaloBehindTitle(sky: SkyState): string | null {
  const { view, left, right, top, bottom } = TITLE_REGION;
  // The sun is kept under the header (`homeSunApex`); here under the title alone, which puts it
  // higher than the friend line would: the veil this asks for is never too thin.
  const { sun } = skyBodiesOf(sky, view, { sunApex: homeSunApex(bottom) });
  if (sun === null) return null;
  const nearestX = Math.min(Math.max(sun.center.x, left), right);
  const nearestY = Math.min(Math.max(sun.center.y, top), bottom);
  const distance = Math.hypot(sun.center.x - nearestX, sun.center.y - nearestY);
  // The gradient's radius: half the square's side, to its corners (`SunLight`).
  const { alpha, isCore } = haloAlphaAt(distance, (sun.size / 2) * Math.SQRT2);
  // The wide halo of the award redesign lies under the disc's own light (D88): both reach the title.
  const wide = wideHaloAlphaAt(distance, sun.halo);
  const strength = 1 - (1 - alpha * sun.opacity) * (1 - wide * sun.opacity);
  if (strength <= 0) return null;
  return mixHex(sky.top, isCore ? skyLights.sunCore : sun.tint, strength);
}
