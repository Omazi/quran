/**
 * The look of a garden: how its light is shaped and how its picture is graded, so that a garden
 * of plain low-poly models reads as one small world with a mood of its own (golden oasis, misty
 * pines, blue night) rather than as models under a white lamp.
 *
 * Four things, all cheap on a phone (a few lines at the end of each material's shader, no extra
 * pass, no extra texture):
 *
 * - the light: the sun stronger, the fill of the sky weaker and cooler, the bounce of the ground
 *   warmer, the shadows darker: forms turn, shadows read and take the colour of the sky;
 * - a rim: what turns away from the eye catches a little sky, which lifts silhouettes;
 * - a haze: the far side of the garden fades a little toward the air's colour (depth);
 * - a grade: contrast, saturation, and one tint for the shadows, another for the lights.
 *
 * A garden names its look in its file (`extras.garden.look`, written by tools/garden-3d from the
 * level's layout); a garden that names none has `DAYLIGHT_LOOK`. Pure: no three.js.
 */

import { GardenModelError } from './glb';

export interface GardenLook {
  /** The sun's intensity, as a multiple of the light of the hour. */
  readonly key: number;
  /** The sky's fill, as a multiple of the light of the hour. */
  readonly fill: number;
  /** Multiplied into the colour of the sky's light (0xRRGGBB): the colour of the shadows. */
  readonly fillTint: number;
  /** Multiplied into the colour the ground sends back up. */
  readonly bounceTint: number;
  /** How dark the shadows are at least, 0 to 1. */
  readonly shadow: number;
  readonly rim: { readonly color: number; readonly strength: number };
  /** The air: what the far side of the garden fades toward, and how much (0 to 1). */
  readonly haze: { readonly color: number; readonly amount: number };
  readonly grade: {
    /** 0: none; 1: a full S-curve. */
    readonly contrast: number;
    /** 1: unchanged. */
    readonly saturation: number;
    /** Tints of the dark and of the light parts: 0x808080 changes nothing, lighter adds. */
    readonly shadows: number;
    readonly highlights: number;
  };
}

/**
 * The look of a garden in daylight (the level-1 garden, and any garden that names none): a warm
 * afternoon sun, blue-violet shadows, a pale warm air.
 */
export const DAYLIGHT_LOOK: GardenLook = {
  key: 1.5,
  fill: 0.62,
  fillTint: 0xc2d3ff,
  bounceTint: 0xe6c9a0,
  shadow: 0.8,
  rim: { color: 0xfff1d6, strength: 0.5 },
  haze: { color: 0xf3ead9, amount: 0.2 },
  grade: { contrast: 0.32, saturation: 1.1, shadows: 0x747a94, highlights: 0x89837a },
};

const LIMITS = {
  key: [0, 4],
  fill: [0, 2],
  shadow: [0, 1],
  strength: [0, 2],
  amount: [0, 1],
  contrast: [0, 1],
  saturation: [0, 2],
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function amountOf(record: Record<string, unknown>, key: string, limit: keyof typeof LIMITS) {
  const value = record[key];
  const [low, high] = LIMITS[limit];
  if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) {
    throw new GardenModelError(`The look's "${key}" is not a number from ${low} to ${high}.`);
  }
  return value;
}

function colorOf(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 0xffffff) {
    throw new GardenModelError(`The look's "${key}" is not a colour.`);
  }
  return value;
}

/** The look of `extras.garden.look`, or null when the garden names none. */
export function lookOf(value: unknown): GardenLook | null {
  if (value === undefined || value === null) return null;
  if (!isRecord(value) || !isRecord(value.rim) || !isRecord(value.haze) || !isRecord(value.grade)) {
    throw new GardenModelError('The look of the garden is not described.');
  }
  return {
    key: amountOf(value, 'key', 'key'),
    fill: amountOf(value, 'fill', 'fill'),
    fillTint: colorOf(value, 'fillTint'),
    bounceTint: colorOf(value, 'bounceTint'),
    shadow: amountOf(value, 'shadow', 'shadow'),
    rim: {
      color: colorOf(value.rim, 'color'),
      strength: amountOf(value.rim, 'strength', 'strength'),
    },
    haze: { color: colorOf(value.haze, 'color'), amount: amountOf(value.haze, 'amount', 'amount') },
    grade: {
      contrast: amountOf(value.grade, 'contrast', 'contrast'),
      saturation: amountOf(value.grade, 'saturation', 'saturation'),
      shadows: colorOf(value.grade, 'shadows'),
      highlights: colorOf(value.grade, 'highlights'),
    },
  };
}

/** Two colours (0xRRGGBB) multiplied channel by channel. */
export function multipliedColor(a: number, b: number): number {
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const channel = Math.round((((a >> shift) & 0xff) * ((b >> shift) & 0xff)) / 0xff);
    out |= channel << shift;
  }
  return out;
}

/** A light on the garden: the sky's two colours, the sun, and how dark the shadows are. */
export interface LookLight {
  readonly sky: { readonly color: number; readonly ground: number; readonly intensity: number };
  readonly sun: { readonly color: number; readonly intensity: number };
  readonly shadow: number;
}

/** A colour `amount` of the way from white to `tint`: a tint applied in part. */
function partOfTint(tint: number, amount: number): number {
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const channel = Math.round(0xff + (((tint >> shift) & 0xff) - 0xff) * amount);
    out |= channel << shift;
  }
  return out;
}

/**
 * The light of an hour (or of a garden's own moon) as the look shapes it. `amount` (0 to 1) is
 * the share of the shaping applied: whole by day, less as the night comes, when the light of the
 * hour is already low and coloured and must stay as it was drawn.
 */
export function shapedLight(light: LookLight, look: GardenLook, amount = 1): LookLight {
  const share = Math.min(1, Math.max(0, amount));
  const part = (factor: number) => 1 + (factor - 1) * share;
  return {
    sky: {
      color: multipliedColor(light.sky.color, partOfTint(look.fillTint, share)),
      ground: multipliedColor(light.sky.ground, partOfTint(look.bounceTint, share)),
      intensity: light.sky.intensity * part(look.fill),
    },
    sun: { color: light.sun.color, intensity: light.sun.intensity * part(look.key) },
    shadow: Math.max(light.shadow, look.shadow * share),
  };
}
