/**
 * The sky as the validated mockup computes it (docs/design/maquette-wow, `js/sky.js`): the colours
 * of the gradient, the stars, how much night it is, where the sun and the moon are, and the light
 * the garden receives. Pure: an hour of the mockup's day in, a state out. The values live in
 * `src/ui/sky-tokens.ts`. The mockup's day has fixed hours (its sun rises at 6:00, sets at 19:00);
 * `skyHourAt` re-times it on the real sun of the place (owner's decision, D51), so the look stays
 * the mockup's and only its hours move.
 */

import { referenceHourAt, type GeoPosition, type ReferenceDay } from '@/domain/sun';
import {
  droughtSkies,
  SKY_NIGHT_LUMINANCE,
  skyEnrichment,
  skyKeyframes,
  skyLights,
  type SkyKeyframe,
} from '@/ui/sky-tokens';

export type SkyPhase = 'dawn' | 'day' | 'sunset' | 'night';
export type SkyTheme = 'day' | 'night';
export type Appearance = 'light' | 'dark';

/** A light in the sky: where it is, as shares of the screen's width and height, and how visible. */
export interface SkyBody {
  readonly x: number;
  readonly y: number;
  /** 0 (gone) to 1. */
  readonly on: number;
}

export interface SkyState {
  readonly hour: number;
  readonly phase: SkyPhase;
  /** The gradient behind the garden, top to bottom (`#rrggbb`). */
  readonly top: string;
  readonly mid: string;
  readonly low: string;
  readonly stars: number;
  readonly night: number;
  readonly sunColor: string;
  readonly sunIntensity: number;
  readonly hemiSky: string;
  readonly hemiGround: string;
  readonly hemiIntensity: number;
  readonly shadow: number;
  readonly sun: SkyBody;
  readonly moon: SkyBody;
  /** Where the garden's directional light comes from, in metres from the garden's centre. */
  readonly sunDirection: readonly [number, number, number];
  /** Whether the sky counts as night for what floats on it. */
  readonly theme: SkyTheme;
  /** The water's colour under this sky. */
  readonly water: string;
  /** The sun's warm halo: white high in the sky, the colour of the horizon when low. */
  readonly sunTint: string;
  /** How visible the clouds are, 0 to 1. */
  readonly cloud: number;
  /**
   * How wide the sun's halo is, as a share of its radius in the mockup (`skyEnrichment.halo`):
   * wider as the sun goes down in the evening (D88).
   */
  readonly sunHalo: number;
  /** The band of light over the horizon: its colour and its opacity at its brightest (D88). */
  readonly haze: string;
  readonly hazeAlpha: number;
  /**
   * The share of the sky's grain that is drawn, 0 to 1: absent is all of it. A drought's grey sky
   * keeps a fraction (`droughtSkies.light.grain`, D112).
   */
  readonly grain?: number;
}

/**
 * Phase boundaries, in hours of the mockup's day (`skyHourAt` re-times them on the real sun): dawn
 * from the first light, sunset from the golden hour.
 */
const PHASES = { dawnFrom: 4.8, dayFrom: 7, sunsetFrom: 17.3, nightFrom: 19.8 } as const;

/** In the mockup's day the sun crosses the sky from 6:00 to 19:00; the moon from 19:30 to 6:00. */
const SUN = { rise: 6, span: 13, left: 0.08, width: 0.84, low: 0.8, arc: 0.72 } as const;
/** The sun's arc, as shares of the view's height: its horizon, and its top at noon. */
export const SUN_ARC = { horizon: SUN.low, top: SUN.low - SUN.arc } as const;
/**
 * The mockup's day, as the real sun re-times it: its sun rises at 6:00 and sets at 19:00 (`SUN`),
 * its noon at 12:30 is the keyframe of noon. The mockup has no civil twilight of its own: half an
 * hour each side, about what it lasts between Mecca (24 min) and Paris (37 min). Judgment.
 */
const CIVIL_TWILIGHT_HOURS = 0.5;
export const MOCKUP_DAY: ReferenceDay = Object.freeze({
  civilDawn: SUN.rise - CIVIL_TWILIGHT_HOURS,
  sunrise: SUN.rise,
  sunset: SUN.rise + SUN.span,
  civilDusk: SUN.rise + SUN.span + CIVIL_TWILIGHT_HOURS,
});
const MOON = { rise: 19.5, span: 10.5, right: 0.92, drift: 0.3, high: 0.36, arc: 0.12 } as const;
/**
 * The light on the garden: turned around the garden by the light's place in the sky, raised by its
 * height, from the side the pictures' sun comes from (`GARDEN_3D.light.sun.position`).
 */
const LIGHT = {
  turn: 1.6,
  minElevation: 0.28,
  elevationTop: 1.05,
  elevationPerHeight: 1.1,
  distance: 38,
  pictureSun: { x: -14, z: 22 },
  /** Above this night, the moon lights the garden. */
  moonFromNight: 0.6,
} as const;

const HOURS_PER_DAY = 24;
const HEX = /^#[0-9a-f]{6}$/i;

function assertHour(hour: number): void {
  if (!Number.isFinite(hour)) throw new RangeError(`An hour must be a number, not ${hour}.`);
}

function wrapHour(hour: number): number {
  return ((hour % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
}

function channels(hex: string): [number, number, number] {
  if (!HEX.test(hex)) throw new TypeError(`A colour must be written #rrggbb, not ${hex}.`);
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function toHex(values: readonly number[]): string {
  return `#${values.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
}

/** The colour `t` of the way from `a` to `b`, channel by channel. */
export function mixHex(a: string, b: string, t: number): string {
  const from = channels(a);
  const to = channels(b);
  return toHex(from.map((value, k) => value + ((to[k] ?? value) - value) * t));
}

/** WCAG's relative luminance of a colour. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const unit = value / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothStep(t: number): number {
  return t * t * (3 - 2 * t);
}

/** The two keyframes around `hour` and how far between them (smoothed). */
function bracket(hour: number): { a: SkyKeyframe; b: SkyKeyframe; t: number } {
  let index = 0;
  while (index < skyKeyframes.length - 2 && (skyKeyframes[index + 1] as SkyKeyframe).hour <= hour)
    index += 1;
  const a = skyKeyframes[index] as SkyKeyframe;
  const b = skyKeyframes[index + 1] as SkyKeyframe;
  return { a, b, t: smoothStep((hour - a.hour) / (b.hour - a.hour)) };
}

export function skyPhaseAt(hour: number): SkyPhase {
  assertHour(hour);
  const h = wrapHour(hour);
  if (h >= PHASES.dawnFrom && h < PHASES.dayFrom) return 'dawn';
  if (h >= PHASES.dayFrom && h < PHASES.sunsetFrom) return 'day';
  if (h >= PHASES.sunsetFrom && h < PHASES.nightFrom) return 'sunset';
  return 'night';
}

export function skyStateAt(hour: number): SkyState {
  assertHour(hour);
  const h = wrapHour(hour);
  const { a, b, t } = bracket(h);
  const colour = (key: 'top' | 'mid' | 'low' | 'sunColor' | 'hemiSky' | 'hemiGround') =>
    mixHex(a[key], b[key], t);
  const value = (key: 'stars' | 'night' | 'sunIntensity' | 'hemiIntensity' | 'shadow'): number =>
    a[key] + (b[key] - a[key]) * t;

  const day = (h - SUN.rise) / SUN.span;
  const isSunUp = day > -0.05 && day < 1.05;
  const sunArc = Math.PI * clamp01(day);
  const sun: SkyBody = {
    x: SUN.left + SUN.width * day,
    y: SUN.low - Math.sin(sunArc) * SUN.arc,
    on: isSunUp ? Math.min(1, Math.sin(sunArc) * 3 + 0.15) : 0,
  };
  const nightPhase = (((h - MOON.rise) % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
  const moonShare = nightPhase / MOON.span;
  const moon: SkyBody = {
    x: MOON.right - MOON.drift * moonShare,
    y: MOON.high - Math.sin(Math.PI * clamp01(moonShare)) * MOON.arc,
    on: moonShare <= 1 ? Math.min(1, Math.sin(Math.PI * moonShare) * 3) : 0,
  };
  const night = value('night');
  const source = isSunUp && night < LIGHT.moonFromNight ? sun : moon;
  const turn = (source.x - 0.5) * LIGHT.turn;
  const elevation = Math.max(
    LIGHT.minElevation,
    LIGHT.elevationTop - source.y * LIGHT.elevationPerHeight,
  );
  const base = Math.atan2(LIGHT.pictureSun.x, LIGHT.pictureSun.z);
  const flat = Math.cos(elevation) * LIGHT.distance;
  const top = colour('top');
  const low = colour('low');
  return {
    hour: h,
    phase: skyPhaseAt(h),
    top,
    mid: colour('mid'),
    low,
    stars: value('stars'),
    night,
    sunColor: colour('sunColor'),
    sunIntensity: value('sunIntensity'),
    hemiSky: colour('hemiSky'),
    hemiGround: colour('hemiGround'),
    hemiIntensity: value('hemiIntensity'),
    shadow: value('shadow'),
    sun,
    moon,
    sunDirection: [
      Math.sin(base + turn) * flat,
      Math.sin(elevation) * LIGHT.distance,
      Math.cos(base + turn) * flat,
    ],
    theme: relativeLuminance(top) < SKY_NIGHT_LUMINANCE ? 'night' : 'day',
    water: mixHex(skyLights.water, low, 0.45),
    sunTint: mixHex(skyLights.sunWarm, low, clamp01((sun.y - 0.3) * 2)),
    cloud: Math.max(0, 0.75 - night * 0.95),
    sunHalo: sunHaloOf(sun.y, h),
    ...hazeOf(low, night),
  };
}

/** Noon of the mockup's day: before it the sun rises, after it the sun sets. */
const NOON = SUN.rise + SUN.span / 2;

/**
 * The halo's scale (ui-award, D88): 1.1 with the sun high; lower in the sky it grows towards 1.7 in
 * the evening, and shrinks a little towards 1.05 in the morning (the mockup's three suns).
 */
export function sunHaloOf(sunY: number, hour: number): number {
  const { high, setting, rising } = skyEnrichment.halo;
  const lowness = clamp01((sunY - SUN_ARC.top) / (SUN_ARC.horizon - SUN_ARC.top));
  const towards = hour >= NOON ? setting : rising;
  return high + (towards - high) * lowness;
}

/** The haze over the horizon: its colour lifted towards warm white by day, its opacity (D88). */
export function hazeOf(low: string, night: number): { haze: string; hazeAlpha: number } {
  const { liftDay, liftNight, alphaDay, alphaNight } = skyEnrichment.haze;
  const n = clamp01(night);
  return {
    haze: mixHex(low, skyLights.hazeLight, liftDay + (liftNight - liftDay) * n),
    hazeAlpha: alphaDay + (alphaNight - alphaDay) * n,
  };
}

/**
 * The appearance of the glass and its words over the sky: the night values over a night sky (the
 * mockup's `theme`), and always in Dark Mode, whose palette is the owner's "dusk"
 * (brand-spec.md › Nuit; dark-mode.md › Best practices: respect the person's choice).
 */
export function chromeAppearanceOf(theme: SkyTheme, device: Appearance): Appearance {
  return theme === 'night' || device === 'dark' ? 'dark' : 'light';
}

/** How far a day sky moves towards the evening sky in Dark Mode. */
const DARK_MODE_DIM = 0.6;
/** The evening sky it moves towards: the keyframe of 20:12. */
const EVENING = skyKeyframes.find((keyframe) => keyframe.hour === 20.2) ?? skyKeyframes[0];

/**
 * The sky in Dark Mode (dark-mode.md › Best practices: dimmer backgrounds; the owner's "dusk" at
 * night, brand-spec.md › Nuit): a day sky is dimmed towards the evening, so that the dusk palette
 * of the words floats on a dark enough sky. The garden keeps the light of its hour. A sky that is
 * already night is unchanged.
 */
export function skyForAppearance(sky: SkyState, device: Appearance): SkyState {
  if (device !== 'dark' || sky.theme === 'night' || EVENING === undefined) return sky;
  const top = mixHex(sky.top, EVENING.top, DARK_MODE_DIM);
  const low = mixHex(sky.low, EVENING.low, DARK_MODE_DIM);
  return {
    ...sky,
    top,
    mid: mixHex(sky.mid, EVENING.mid, DARK_MODE_DIM),
    low,
    theme: relativeLuminance(top) < SKY_NIGHT_LUMINANCE ? 'night' : 'day',
    water: mixHex(skyLights.water, low, 0.45),
    cloud: sky.cloud * (1 - DARK_MODE_DIM),
    // The haze follows the dimmed horizon, and the dimmed sky's night (the mockup's `daydark`).
    ...hazeOf(low, Math.max(sky.night, DARK_MODE_DIM)),
  };
}

/**
 * The sky over a garden without water (D90; ui-award `dry`, planche-02: « le ciel grisonne avec
 * le jardin »): its gradient and its haze turn to the drought's greys, in the light or the night
 * appearance of the glass over it; the sun, the moon, the stars and the light on the garden stay
 * those of the hour. The grey goes out with the night (D165, maquette « sol-nuit » validated on
 * 15 December 2026: « Ton jardin se dessèche, la nuit » under the night's blue sky, the lake's
 * bed under it): whole by day, as much of it as the day is still in the sky at dusk and dawn,
 * none at night. Pure.
 */
export function skyInDrought(sky: SkyState, appearance: Appearance): SkyState {
  const grey = droughtSkies[appearance];
  const share = 1 - clamp01(sky.night);
  const grain = sky.grain ?? 1;
  // The ends are the values themselves, as they are written.
  const toGrey = (own: string, dry: string) =>
    share >= 1 ? dry : share <= 0 ? own : mixHex(own, dry, share);
  return {
    ...sky,
    top: toGrey(sky.top, grey.top),
    mid: toGrey(sky.mid, grey.mid),
    low: toGrey(sky.low, grey.low),
    haze: toGrey(sky.haze, grey.haze),
    hazeAlpha: sky.hazeAlpha + (grey.hazeAlpha - sky.hazeAlpha) * share,
    cloud: Math.min(sky.cloud, grey.cloud + (sky.cloud - grey.cloud) * (1 - share)),
    grain: grain + (grey.grain - grain) * share,
  };
}

/**
 * The hour of the mockup's day at a moment, at a place (D51): the mockup's sunrise at the real
 * sunrise, its sunset at the real sunset, its civil twilight on the real one; between them its
 * hours run evenly (`referenceHourAt`, docs/specs/sun.md rule 7). Polar days and nights never show
 * more light, nor more night, than the real sun gives.
 */
export function skyHourAt(instant: number, place: GeoPosition): number {
  return referenceHourAt(instant, place, MOCKUP_DAY);
}

/** The local hour of a date, with its minutes as a fraction (18:24 is 18.4). */
export function hourOfDay(date: Date): number {
  return date.getHours() + date.getMinutes() / 60;
}
