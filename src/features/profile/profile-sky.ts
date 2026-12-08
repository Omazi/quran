/**
 * The sky at the head of the profile (D137): where its sun or moon stands, and the veil that keeps
 * the name and the level readable on it at every hour. Pure: the head's measured layout and the
 * sky of the hour in, a centre and a veil out. It follows the home's rule and mechanism
 * (`homeSkyBodyCentre`, `veilOpacityFor`), nothing of its own.
 */

import { mixHex, skyBodiesOf } from '@/features/garden';
import {
  HOME_SKY_BODY,
  homeSkyBodyCentre,
  LARGE_TEXT_CONTRAST,
  moonLightOver,
  sunLightOver,
  TEXT_CONTRAST,
  veilOpacityFor,
  type Ink,
  type ScreenBox,
  type SkyChrome,
} from '@/features/home';
import {
  colorValuesFor,
  glassVeilMinimum,
  scrollEdgeShade,
  scrollEdgeVeilSolid,
  skyFadeLength,
} from '@/ui';

/** The head as laid out, in its own points (its top left corner at 0, 0). */
export interface ProfileHeadLayout {
  readonly viewWidth: number;
  /** Arabic: the words start on the right, the free end of the head is on the left. */
  readonly isRightToLeft: boolean;
  /** The sky's box: its top (above the head, by the status bar and the pull room) and height. */
  readonly skyTop: number;
  readonly skyHeight: number;
  /** The name, as wide as its words. */
  readonly name: ScreenBox;
  /** « Niveau N » and the garden's name, as wide as their words, or null without a level. */
  readonly level: ScreenBox | null;
}

function distanceTo(centre: { x: number; y: number }, box: ScreenBox): number {
  const x = Math.min(Math.max(centre.x, box.left), box.right);
  const y = Math.min(Math.max(centre.y, box.top), box.bottom);
  return Math.hypot(centre.x - x, centre.y - y);
}

/**
 * The centre of the sun (by day) or the moon (by night), by the home's rule: at the trailing end
 * of the screen, mirrored in Arabic as the mockup draws it; beside the level line when its free
 * end leaves the disc and its gap, and the name above is clear of it; otherwise under the words.
 */
export function profileSkyBodyCentre(layout: ProfileHeadLayout): { x: number; y: number } {
  const { viewWidth, isRightToLeft, name, level } = layout;
  const headerBottom = (level ?? name).bottom;
  const beside = homeSkyBodyCentre({ viewWidth, isRightToLeft, headerBottom, friends: level });
  if (distanceTo(beside, name) >= HOME_SKY_BODY.radius + HOME_SKY_BODY.gap) return beside;
  return homeSkyBodyCentre({ viewWidth, isRightToLeft, headerBottom, friends: null });
}

/** How finely the sky behind the words is sampled, in points. */
const SAMPLE_STEP = 2;

/** The veil behind the head's words: where it lies, how thick, of what. */
export interface ProfileHeadVeil {
  readonly opacity: number;
  readonly tone: 'glass' | 'shade';
  /** The veil's box, in the head's points: from the sky's top, its full part down past the words. */
  readonly top: number;
  readonly height: number;
}

/**
 * The scroll edge veil behind the name and the level (`ScrollEdgeVeil`, as on the home): under the
 * light words of a dark sky, the mockups' deep blue shade, never thinner than on the home (D88);
 * under the dark words of a light sky, the glass's warm tint, only as thick as needed. Thick
 * enough for the name (large title, 3:1), « Niveau N » and the garden's name (4.5:1) over every
 * point of the sky behind them, and over the light of the sun or the moon where it reaches them.
 * `page`: the device's page colour, which the head's gradient ends on (`ProfileHero`).
 */
export function profileHeadVeil(
  chrome: SkyChrome,
  page: string,
  layout: ProfileHeadLayout,
  centre: { x: number; y: number },
): ProfileHeadVeil {
  const { sky, appearance } = chrome;
  const colors = colorValuesFor(appearance);
  const isShade = appearance === 'dark';
  // The stops `ProfileHero` gives its `SkyGradient` (0, 46, 82, 100 %), and its dark foot's fade.
  const stops: readonly [number, string][] = [
    [0, sky.top],
    [0.46, sky.mid],
    [0.82, sky.low],
    [1, isShade ? sky.low : page],
  ];
  const fadeStart = layout.skyTop + layout.skyHeight - skyFadeLength;
  const skyAt = (y: number): string => {
    const share = (y - layout.skyTop) / layout.skyHeight;
    let colour = stops[stops.length - 1]![1];
    for (let k = 1; k < stops.length; k += 1) {
      const [from, a] = stops[k - 1]!;
      const [to, b] = stops[k]!;
      if (share <= to) {
        colour = mixHex(a, b, Math.max(0, (share - from) / (to - from)));
        break;
      }
    }
    return isShade && y > fadeStart
      ? mixHex(colour, page, Math.min(1, (y - fadeStart) / skyFadeLength))
      : colour;
  };
  const { sun, moon } = skyBodiesOf(
    sky,
    { width: layout.viewWidth, height: layout.skyHeight },
    { centre },
  );
  const behind = (box: ScreenBox): string[] => {
    const colours: string[] = [];
    for (let y = box.top; y < box.bottom; y += SAMPLE_STEP) colours.push(skyAt(y));
    colours.push(skyAt(box.bottom));
    const base = skyAt(Math.min(Math.max(centre.y, box.top), box.bottom));
    const distance = distanceTo(centre, box);
    const sunLit = sun === null ? null : sunLightOver(base, sun, distance);
    const moonLit = moon === null ? null : moonLightOver(base, moon, distance);
    if (sunLit !== null) colours.push(sunLit);
    if (moonLit !== null) colours.push(moonLit);
    return colours;
  };
  const tint = isShade ? scrollEdgeShade : colors.glassVeil;
  const least = isShade
    ? glassVeilMinimum.titleShade[appearance]
    : glassVeilMinimum.header[appearance];
  const text = (color: string): Ink => ({ color, minimum: TEXT_CONTRAST });
  const nameVeil = veilOpacityFor(
    behind(layout.name),
    tint,
    [{ color: colors.heading, minimum: LARGE_TEXT_CONTRAST }],
    least,
  );
  const opacity =
    layout.level === null
      ? nameVeil
      : veilOpacityFor(behind(layout.level), tint, [text(colors.ink), text(colors.ink2)], nameVeil);
  const wordsBottom = (layout.level ?? layout.name).bottom;
  return {
    opacity,
    tone: isShade ? 'shade' : 'glass',
    top: layout.skyTop,
    height: (wordsBottom - layout.skyTop) / scrollEdgeVeilSolid,
  };
}
