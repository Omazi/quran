/**
 * The lake's bed (maquette « sol-nuit », direction A, « le lit du lac », validated by the owner on
 * 15 December 2026, D165): when the water is not there, the home shows the bottom of its lake. By
 * night an indigo of the sky's family, darker than the sky at the horizon and melting into a haze
 * of its exact colour; a fine, calm matter (wind ripples on the bare earth, mud cracks on the dry
 * earth) that catches the moon on its side, under a pale light; the island's contact shadow.
 *
 * Pure. One description for the two drawings of the bed: the 3D one (lake-three.ts, its shader)
 * and the flat one laid before it and under it (still-bed.tsx). `bedColorAt` is the rule both
 * follow, layer after layer: the profile from the horizon down, the glow under the moon, the
 * light and the shade of the relief, the island's shadow, the haze. The 3D garden fading over the
 * flat ground then changes nothing that can be seen.
 *
 * Colours are mixed in sRGB, as a gradient and a layer laid over another are on the screen.
 */

import { lakeColors, skyEnrichment } from '@/ui/sky-tokens';

import { mixHex, relativeLuminance, type SkyState } from '../sky/sky-state';
import { BED_LIGHT, BED_LIT_RANGE, BED_RELIEF, type BedReliefTile } from './bed-relief.generated';
import { cameraDirection, DEFAULT_ORBIT, type FrameAnchor } from './camera-rig';
import { GARDEN_3D } from './config';
import { landingPoints } from './launch-landing';
import type { EarthKind } from './lake-look';
import { projectGardenPoint, type ProjectionView } from './project-point';
import { stageFrameFor, type StageFraming } from './stage-frame';

/** The bed under the sky of an hour: its colours and how much of each layer. */
export interface BedLook {
  /** Close to the viewer: the foot of the screen. */
  readonly near: string;
  /** At the horizon. */
  readonly far: string;
  /** The colour of the sky at the horizon, which the bed melts into. */
  readonly haze: string;
  /** What the ridges catch on the moon's (the sun's) side. */
  readonly light: string;
  /** Their other side, the grooves, the island's shadow. */
  readonly shade: string;
  /** The pale light under the moon (the sun). */
  readonly glow: string;
  readonly glowOpacity: number;
  /** How much of the light, how much of the shade the relief takes (0 to 1). */
  readonly lightAmount: number;
  readonly shadeAmount: number;
  /** The island's contact shadow where it meets the bed: its tight foot, its wide shade. */
  readonly contactNear: number;
  readonly contactWide: number;
}

/** One point of the bed's profile, `at` points under the horizon. */
export interface BedProfilePoint {
  /** The bed's own colour there, from far to near. */
  readonly base: string;
  /** How much of the bed shows over the sky (0 at the horizon). */
  readonly alpha: number;
  /** How much of the haze lies over it. */
  readonly haze: number;
  /** How much of its relief shows (the far bed loses it). */
  readonly relief: number;
}

/** The ellipse of light under the moon on the bed, in points. */
export interface BedGlow {
  readonly x: number;
  readonly y: number;
  readonly rx: number;
  readonly ry: number;
}

/** An affine map of the tile's frame (metres across, metres away) to the screen (points). */
export interface Affine {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly e: number;
  readonly f: number;
}

/** Everything both drawings of the bed need, for one view at rest. */
export interface BedScene {
  readonly kind: EarthKind;
  readonly look: BedLook;
  /** 1: the moon (the sun) on the right of the screen; -1: on the left (Arabic). */
  readonly side: 1 | -1;
  /** Where the bed meets the sky, in points from the top of the view. */
  readonly horizonY: number;
  readonly view: ProjectionView;
  readonly glow: BedGlow;
  /** The tile's frame on the screen: a tile of the relief lies there exactly. */
  readonly ground: Affine;
  /**
   * The island's shadow: the square it is the shadow of, on the ground (metres of x and z: the
   * island's own sides), shifted away from the moon.
   */
  readonly contact: {
    readonly centre: readonly [number, number];
    readonly half: number;
  };
}

/**
 * The luminance of the top of the sky at which the near bed starts to leave its day, and is at
 * its night: around the sky's own turn to night (`SKY_NIGHT_LUMINANCE`, 0.16), where the words of
 * the foot turn from dark to light.
 */
const NEAR_DAY_LUMINANCE = 0.3;
const NEAR_NIGHT_LUMINANCE = 0.1;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function smoothstep(from: number, to: number, value: number): number {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

// --- Colour in OKLCH: the twilight's way from the sand to the indigo, without a muddy brown -----

function channels(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toLinear(value: number): number {
  const unit = value / 255;
  return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

function fromLinear(value: number): number {
  const unit = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  return Math.round(clamp01(unit) * 255);
}

function oklabOf(hex: string): [number, number, number] {
  const [r, g, b] = channels(hex).map(toLinear) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function hexOfOklab([L, A, B]: readonly [number, number, number]): string {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${rgb.map((v) => fromLinear(v).toString(16).padStart(2, '0')).join('')}`;
}

/** A colour's lightness (0 to 1), chroma and hue (degrees, 0 to 360) in OKLCH. */
export function oklchOf(hex: string): { l: number; c: number; h: number } {
  const [l, a, b] = oklabOf(hex);
  const h = (Math.atan2(b, a) * 180) / Math.PI;
  return { l, c: Math.hypot(a, b), h: h < 0 ? h + 360 : h };
}

/**
 * The colour `t` of the way from `a` to `b` in OKLCH, the hue taking the shorter way round. From
 * the warm sand to the night's indigo that way goes through rose and violet, the colours of a
 * dusk, and not through the grey-brown of a mix channel by channel (« d'un coup c'est gris foncé »,
 * the owner, 14 December 2026).
 */
function mixOklch(a: string, b: string, t: number): string {
  if (t <= 0) return a.toLowerCase();
  if (t >= 1) return b.toLowerCase();
  const from = oklchOf(a);
  const to = oklchOf(b);
  let dh = to.h - from.h;
  if (dh > 180) dh -= 360;
  if (dh < -180) dh += 360;
  const l = from.l + (to.l - from.l) * t;
  const c = from.c + (to.c - from.c) * t;
  const h = ((from.h + dh * t) * Math.PI) / 180;
  return hexOfOklab([l, c * Math.cos(h), c * Math.sin(h)]);
}

/**
 * The way from a day colour to its night by the dusk's pale mauve (`lakeColors.bed.dusk.via`): the
 * first half to it, the second from it, each in OKLCH.
 */
function dayToNight(day: string, night: string, t: number): string {
  const { via } = lakeColors.bed.dusk;
  return t < 0.5 ? mixOklch(day, via, t * 2) : mixOklch(via, night, t * 2 - 1);
}

// --- The sky behind the horizon -------------------------------------------------------------------

/**
 * The colour of the home's sky `y` points from the top of a view `height` points tall: the
 * gradient the screen lays (`SkyGradient`, 0, 46, 82 and 100 %), and over it the haze the 3D sky
 * draws over the horizon (`skyEnrichment.haze`, sky-three.ts). The bed melts into exactly this.
 */
export function skyColorAt(sky: SkyState, y: number, height: number): string {
  const share = clamp01(y / height);
  const bottom = mixHex(sky.low, sky.mid, 0.25);
  const stops: readonly (readonly [number, string])[] = [
    [0, sky.top],
    [0.46, sky.mid],
    [0.82, sky.low],
    [1, bottom],
  ];
  let base = bottom;
  for (let k = 1; k < stops.length; k += 1) {
    const [at, colour] = stops[k]!;
    const [was, before] = stops[k - 1]!;
    if (share <= at) {
      base = mixHex(before, colour, (share - was) / (at - was));
      break;
    }
  }
  const { top, height: band, peakAt } = skyEnrichment.haze;
  const t = (share - top) / band;
  if (!(t > 0 && t < 1) || !(sky.hazeAlpha > 0)) return base;
  const shape = t < peakAt ? t / peakAt : (1 - t) / (1 - peakAt);
  return mixHex(base, sky.haze, sky.hazeAlpha * shape);
}

// --- The bed's look, hour by hour -----------------------------------------------------------------

/**
 * The bed under this sky (D165). The mockup's day and night values; between them the bed follows
 * the sky's own night (`SkyState.night`), its near part first: close to the viewer, under the
 * words of the foot, it is a night before the sky is (the light words keep their contrast). At
 * dawn and at sunset it takes the tones of the hour (`lakeColors.bed.dusk`): the near bed the top
 * of the sky, the far bed its middle, the ridges the light of the low sun. `haze`: the colour of
 * the sky at the horizon (`skyColorAt`).
 */
export function bedLookOf(kind: EarthKind, sky: SkyState, haze: string): BedLook {
  if (kind !== 'bare' && kind !== 'dry') {
    throw new RangeError(`A bed is bare or dry, not ${String(kind)}.`);
  }
  const { day, night, dusk } = lakeColors.bed;
  const D = day[kind];
  const N = night[kind];
  const n = clamp01(sky.night);
  // How much of a dusk the hour is: none at noon nor at midnight, most half way.
  const twilight = 4 * n * (1 - n);
  // The near bed follows the words of the foot: they turn light when the top of the sky falls
  // under `SKY_NIGHT_LUMINANCE` (the sky's theme); the bed under them is dark by then, and still a
  // sand while they are dark.
  const nearNight = clamp01(
    (NEAR_DAY_LUMINANCE - relativeLuminance(sky.top)) / (NEAR_DAY_LUMINANCE - NEAR_NIGHT_LUMINANCE),
  );
  const farNight = smoothstep(0, 0.6, n);
  const towards = (colour: string, tone: string, share: number) =>
    share > 0 ? mixOklch(colour, tone, share) : colour.toLowerCase();
  // The near bed: the night's indigo leaning to the top of the sky, darkened to the bed's depth.
  const nearTone = mixOklch(N.near, mixHex(sky.top, N.shade, 0.55), 1);
  const near = towards(dayToNight(D.near, N.near, nearNight), nearTone, dusk.near * twilight);
  const farTone = mixHex(sky.mid, N.far, 0.45);
  const far = towards(dayToNight(D.far, N.far, farNight), farTone, dusk.far * twilight);
  const light = towards(mixOklch(D.light, N.light, n), sky.low, dusk.light * twilight);
  const lerp = (a: number, b: number) => a + (b - a) * n;
  return {
    near,
    far,
    haze,
    light,
    shade: mixOklch(D.shade, N.shade, nearNight),
    glow: mixHex(day.glow.color, night.glow.color, n),
    glowOpacity: lerp(day.glow.opacity, night.glow.opacity),
    lightAmount: lerp(day.amount.light, night.amount.light),
    shadeAmount: lerp(day.amount.shade, night.amount.shade),
    contactNear: lerp(day.contact.near, night.contact.near),
    contactWide: lerp(day.contact.wide, night.contact.wide),
  };
}

// --- The profile from the horizon down ------------------------------------------------------------

/** The bed `at` points under the horizon, on a screen whose foot is `depth` points under it. */
export function bedProfileAt(look: BedLook, depth: number, at: number): BedProfilePoint {
  const { melt, haze, hazeAmount, reliefFar } = GARDEN_3D.lake.bed;
  // How far the point is: 1 at the horizon, 0 at the foot of the screen.
  const far = smoothstep(0, 1, 1 - at / Math.max(depth, 1));
  return {
    base: mixHex(look.near, look.far, far),
    alpha: smoothstep(0, melt, at),
    haze: hazeAmount * (1 - smoothstep(0, haze, at)),
    relief: 1 - reliefFar * far,
  };
}

/** The profile at `count` + 1 evenly spaced points, from the horizon to the foot: a gradient. */
export function bedProfile(
  look: BedLook,
  depth: number,
  count: number,
): (BedProfilePoint & { readonly at: number })[] {
  const { melt, haze } = GARDEN_3D.lake.bed;
  // The melt and the haze change fast near the horizon: their own points, then even ones.
  const ats = new Set<number>([0, melt / 3, (2 * melt) / 3, melt, haze / 3, (2 * haze) / 3, haze]);
  for (let k = 0; k <= count; k += 1) ats.add((depth * k) / count);
  return [...ats]
    .filter((at) => at >= 0 && at <= depth)
    .sort((a, b) => a - b)
    .map((at) => ({ at, ...bedProfileAt(look, depth, at) }));
}

// --- Where things lie ------------------------------------------------------------------------------

/**
 * The tile's frame on the ground, for the camera at rest: `right` across the screen, `away` from
 * the viewer, unit vectors of the ground's (x, z). The relief lies in this frame, fixed on the
 * ground: it turns with the garden.
 */
export function tileAxes(): {
  right: readonly [number, number];
  away: readonly [number, number];
} {
  const [dx, , dz] = cameraDirection(DEFAULT_ORBIT);
  const across = Math.hypot(dx, dz);
  const away: [number, number] = [-dx / across, -dz / across];
  return { right: [-away[1], away[0]], away };
}

/**
 * Where the tile's frame lies on a view at rest framed by `anchor`: metres across (`u`, towards the
 * moon: mirrored when it is on the left, `side` -1) and away (`v`) to points. The camera is
 * orthographic: a plane comes to the screen by an affine map, exactly.
 */
export function groundToScreen(anchor: FrameAnchor, view: ProjectionView, side: 1 | -1): Affine {
  const { right, away } = tileAxes();
  const y = GARDEN_3D.lake.earthY;
  const at = (u: number, v: number) =>
    projectGardenPoint(DEFAULT_ORBIT, anchor, view, [
      side * u * right[0] + v * away[0],
      y,
      side * u * right[1] + v * away[1],
    ]);
  const o = at(0, 0);
  const pu = at(1, 0);
  const pv = at(0, 1);
  return { a: pu.x - o.x, b: pu.y - o.y, c: pv.x - o.x, d: pv.y - o.y, e: o.x, f: o.y };
}

/** How much of the moon's light lies on the bed at (`x`, `y`): 1 under it, falling softly. */
export function bedGlowAt(glow: BedGlow, x: number, y: number): number {
  const dx = (x - glow.x) / glow.rx;
  const dy = (y - glow.y) / glow.ry;
  return Math.exp(-(dx * dx + dy * dy));
}

/**
 * The island's contact shadow at (`x`, `z`) of the ground: a share of the shade colour. A tight
 * dark foot and a wide soft shade around the island's square, shifted away from the moon.
 */
export function contactAt(scene: BedScene, x: number, z: number): number {
  const { tight, wide, most } = GARDEN_3D.lake.bed.contact;
  const [cx, cz] = scene.contact.centre;
  const qu = Math.abs(x - cx) - scene.contact.half;
  const qv = Math.abs(z - cz) - scene.contact.half;
  const distance = Math.hypot(Math.max(qu, 0), Math.max(qv, 0));
  const { contactNear, contactWide } = scene.look;
  return Math.min(
    most,
    contactNear * Math.exp(-distance / tight) + contactWide * Math.exp(-distance / wide),
  );
}

/**
 * The centre of the island's shadow on the ground (x, z): `shift` metres away from the moon, whose
 * light comes from `BED_LIGHT` in the tile's frame (across towards the moon, `side`, and away).
 */
export function contactCentre(side: 1 | -1): [number, number] {
  const { right, away } = tileAxes();
  const [lu, lv] = BED_LIGHT;
  const { shift } = GARDEN_3D.lake.bed.contact;
  return [
    -shift * (side * lu * right[0] + lv * away[0]),
    -shift * (side * lu * right[1] + lv * away[1]),
  ];
}

/** Where the moon's light comes from in the tile's frame (across towards it, away). */
export function bedLight(): readonly [number, number] {
  return BED_LIGHT;
}

/**
 * The bed of a view at rest: `bodyX`, where the screen draws the moon (the sun) across it; the
 * bed's light comes from its side, its glow lies under it.
 */
export function bedSceneOf(source: {
  readonly kind: EarthKind;
  readonly sky: SkyState;
  readonly frame: FrameAnchor;
  readonly view: ProjectionView;
  readonly bodyX: number;
}): BedScene {
  const { kind, sky, frame, view, bodyX } = source;
  const { horizonY } = landingPoints(frame, view, { x: 0, y: 0 });
  const side: 1 | -1 = bodyX < view.width / 2 ? -1 : 1;
  const { glow } = GARDEN_3D.lake.bed;
  return {
    kind,
    look: bedLookOf(kind, sky, skyColorAt(sky, horizonY, view.height)),
    side,
    horizonY,
    view,
    glow: { x: bodyX, y: horizonY + glow.below, rx: glow.rx, ry: glow.ry },
    ground: groundToScreen(frame, view, side),
    contact: { centre: contactCentre(side), half: GARDEN_3D.island.half },
  };
}

/**
 * Where the ground meets the sky on the home at rest (D165): the horizon of the garden framed in
 * `room` of a view `view` (the frame `GardenView3D` gives its stage). The moon rises above it.
 */
export function homeHorizonY(
  view: ProjectionView,
  room: { readonly top: number; readonly bottom: number },
  framing: StageFraming,
): number {
  const frame = stageFrameFor(view, room, { fades: false, framing });
  return landingPoints(frame, view, { x: 0, y: 0 }).horizonY;
}

/** What the relief gives at a point: its light and its shade (the masks' 0 to 1), the contact. */
export interface BedRelief {
  readonly lit: number;
  readonly shade: number;
  readonly contact: number;
}

/**
 * The colour of the bed at (`x`, `y`) of the view, layer after layer, as both drawings lay it:
 * the profile's base, the glow, the light of the ridges (stronger under the moon), their shade,
 * the island's shadow, the haze; and how much of it shows over the sky.
 */
export function bedColorAt(
  scene: BedScene,
  x: number,
  y: number,
  relief: BedRelief,
): { color: string; alpha: number } {
  const { look } = scene;
  const profile = bedProfileAt(look, scene.view.height - scene.horizonY, y - scene.horizonY);
  const glow = bedGlowAt(scene.glow, x, y);
  let colour = profile.base;
  colour = mixHex(colour, look.glow, look.glowOpacity * glow);
  colour = mixHex(colour, look.light, bedLightShare(look, glow) * relief.lit * profile.relief);
  colour = mixHex(colour, look.shade, look.shadeAmount * relief.shade * profile.relief);
  colour = mixHex(colour, look.shade, relief.contact);
  colour = mixHex(colour, look.haze, profile.haze);
  return { color: colour, alpha: profile.alpha };
}

/**
 * How much of the light colour a ridge of full light takes where the glow is `glow` (0 to 1): the
 * light everywhere, 2.3 times as much under the moon. Never past 1 (a mix, not a burn).
 */
export function bedLightShare(look: BedLook, glow: number): number {
  const { base, peak } = GARDEN_3D.lake.bed.lightUnder;
  return Math.min(1, look.lightAmount * BED_LIT_RANGE * (base + peak * glow));
}

/**
 * What lies behind the words of the foot (« Aujourd'hui », its count, its thread) on the bed under
 * this sky: its near colour and its colour as far as the words go (`footFar`), each plain, under
 * the light most of its ridges take, and in the shade most of its grooves are in (95 in 100 of the
 * tile, `mostLit`, `mostShade`). The veil of the foot is worked out on these, not on the sky.
 */
export function bedBehindFoot(kind: EarthKind, sky: SkyState): string[] {
  const look = bedLookOf(kind, sky, sky.low);
  const tile = BED_RELIEF[kind];
  const { footFar } = GARDEN_3D.lake.bed;
  return [look.near, mixHex(look.near, look.far, footFar)].flatMap((base) => [
    base,
    mixHex(base, look.light, bedLightShare(look, 0) * tile.mostLit),
    mixHex(base, look.shade, look.shadeAmount * tile.mostShade),
  ]);
}

/** Decodes a tile's heights (base64) into one byte a texel. */
export function decodeRelief(tile: BedReliefTile): Uint8Array {
  const text = tile.heights;
  const out = new Uint8Array(Math.floor((text.length * 3) / 4) - padding(text));
  let at = 0;
  for (let k = 0; k < text.length; k += 4) {
    const n =
      (sextet(text.charCodeAt(k)) << 18) |
      (sextet(text.charCodeAt(k + 1)) << 12) |
      (sextet(text.charCodeAt(k + 2)) << 6) |
      sextet(text.charCodeAt(k + 3));
    if (at < out.length) out[at++] = (n >> 16) & 255;
    if (at < out.length) out[at++] = (n >> 8) & 255;
    if (at < out.length) out[at++] = n & 255;
  }
  return out;
}

function padding(text: string): number {
  return text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0;
}

function sextet(code: number): number {
  if (code >= 65 && code <= 90) return code - 65;
  if (code >= 97 && code <= 122) return code - 71;
  if (code >= 48 && code <= 57) return code + 4;
  if (code === 43) return 62;
  if (code === 47) return 63;
  return 0;
}
