/**
 * The glass and the words over the home garden's sky stay readable at every hour (maquette-wow,
 * README: "le coucher de soleil est le cas le plus délicat"; accessibility.md › Vision: 4.5:1 for
 * text, 3:1 for large text). Pure: the sky behind, the glass's tint and the words on it in; the
 * least opacity of the tint that lets every word reach its contrast out.
 */

import {
  mixHex,
  relativeLuminance,
  skyBodiesOf,
  type MoonBody,
  type SkyState,
  type SunBody,
} from '@/features/garden';
import { skyLights, skyLightShapes } from '@/ui/sky-tokens';

import { homeSkyBodyCentre } from './sky-place';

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
 * and « Ton jardin » made them hard to read). The title may run to the screen's margin.
 */
export const TITLE_REGION = {
  view: { width: 393, height: 852 },
  left: 20,
  right: 373,
  top: 70,
  bottom: 150,
} as const;

/**
 * The friend line on the mockup's phone (avant-apres/proto/accueil.html, `.friends`): the sun
 * stands at its end (`homeSkyBodyCentre`), as close to the title as it ever comes. The veil behind
 * the title is worked out for that place, so it is never too thin where the sun stands lower.
 */
const MOCKUP_FRIEND_LINE = { left: 20, right: 292, top: 172, bottom: 208 } as const;

/** Where the home sun stands on the mockup's phone, beside its friend line. */
export function mockupSunCentre(): { x: number; y: number } {
  return homeSkyBodyCentre({
    viewWidth: TITLE_REGION.view.width,
    isRightToLeft: false,
    headerBottom: MOCKUP_FRIEND_LINE.bottom,
    friends: MOCKUP_FRIEND_LINE,
  });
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
 * The colour of `base` under the sun's light `distance` points from its centre: its disc's glow
 * and its wide halo (D88), as `SkyLights` draws them. Null where neither reaches.
 */
export function sunLightOver(base: string, sun: SunBody, distance: number): string | null {
  // The gradient's radius: half the square's side, to its corners (`SunLight`).
  const { alpha, isCore } = haloAlphaAt(distance, (sun.size / 2) * Math.SQRT2);
  // The wide halo of the award redesign lies under the disc's own light (D88): both reach.
  const wide = wideHaloAlphaAt(distance, sun.halo);
  const strength = 1 - (1 - alpha * sun.opacity) * (1 - wide * sun.opacity);
  if (strength <= 0) return null;
  return mixHex(base, isCore ? skyLights.sunCore : sun.tint, strength);
}

/**
 * The colour of `base` under the moon's light `distance` points from its centre (its face, then
 * its pale blue halo, `MoonLight`). Null where it does not reach (D137).
 */
export function moonLightOver(base: string, moon: MoonBody, distance: number): string | null {
  const stops = skyLightShapes.moon;
  const at = distance / ((moon.size / 2) * Math.SQRT2);
  const colours = { face: skyLights.moonFace, halo: skyLights.moonHalo } as const;
  for (let k = 0; k < stops.length; k += 1) {
    const after = stops[k]!;
    if (at > after.at) continue;
    const before = stops[k - 1] ?? after;
    const share = after.at > before.at ? (at - before.at) / (after.at - before.at) : 0;
    const alpha = (before.alpha + (after.alpha - before.alpha) * share) * moon.opacity;
    if (alpha <= 0) return null;
    return mixHex(base, colours[at <= before.at ? before.color : after.color], alpha);
  }
  return null;
}

/**
 * The sky behind the title where the sun's halo lies over it, or null when the halo does not reach
 * it: the colour of the halo at the title's nearest point, over the top of the sky.
 */
export function sunHaloBehindTitle(sky: SkyState): string | null {
  const { view, left, right, top, bottom } = TITLE_REGION;
  const { sun } = skyBodiesOf(sky, view, { centre: mockupSunCentre() });
  if (sun === null) return null;
  const nearestX = Math.min(Math.max(sun.center.x, left), right);
  const nearestY = Math.min(Math.max(sun.center.y, top), bottom);
  const distance = Math.hypot(sun.center.x - nearestX, sun.center.y - nearestY);
  return sunLightOver(sky.top, sun, distance);
}
