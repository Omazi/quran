/**
 * CHECK BUILD's eyes on the ground of the home garden (D153). On the iOS simulator's photographs
 * the island often floats in the sky, its lake or its earth missing, and nothing said why. At the
 * moment of each photograph the check now writes one line: the ground the screen asked for, what
 * the scene holds of it, how many frames were drawn with it, the errors of the GL, of the shaders
 * and of three.js, and whether the ground is in the frame the screen shows (`ground-probe.ts`
 * reads it back). Pure: what was measured in, the verdict and the line out.
 *
 * Nothing here runs in the app people have: only the check's rest signal asks for it.
 */

import { GARDEN_3D } from './config';
import type { GroundShown } from './lake-three';

/**
 * The handle the check's rest signal opens before the home garden mounts (`screen-check/handles`):
 * its presence is what tells the garden to watch its ground. Never opened in another build.
 */
export const GROUND_CHECK_HANDLE = 'garden-ground-check';

/** What the scene holds of the ground (`LakeView.inspect`). */
export interface GroundInspection {
  readonly kind: GroundShown;
  /** The ground's group is in the scene drawn. */
  readonly isInScene: boolean;
  readonly isGroupVisible: boolean;
  readonly isWaterVisible: boolean;
  readonly isEarthVisible: boolean;
  /** How much of the water shows (the arrival's fade), 0 to 1. */
  readonly waterShown: number;
  /** The earth's material opacity, 0 to 1. */
  readonly earthOpacity: number;
}

/**
 * Three frames read back at the same small size, RGBA rows from the bottom (as GL reads): the
 * frame the screen shows (null when it could not be read), then the scene drawn again with its
 * ground and without it.
 */
export interface GroundFrames {
  readonly width: number;
  readonly height: number;
  readonly screen: Uint8Array | null;
  readonly withGround: Uint8Array;
  readonly withoutGround: Uint8Array;
  /**
   * The scene with its ground again, the camera's near plane moved back so that no triangle of
   * the ground crosses it (the plane's corner nearest the viewer lies behind the camera).
   */
  readonly unclipped?: Uint8Array;
}

/** Where the ground alone covers the view, and how much of that the screen shows. */
export interface GroundCoverage {
  /** Points solid with the ground and clear without it. */
  readonly groundPoints: number;
  /** The share of those points solid on the screen, or null when the screen was not read. */
  readonly onScreen: number | null;
  /** Points solid with the near plane moved back and clear without the ground, when measured. */
  readonly unclippedPoints?: number;
}

export interface GroundDiagnosis {
  /** The ground the screen asked for. */
  readonly expected: GroundShown;
  /** What the scene holds, or null without a scene (no GL context yet). */
  readonly scene: GroundInspection | null;
  /** Frames handed to the GL since the ground took its present kind. */
  readonly framesWithGround: number;
  readonly sinceMs: number | null;
  /** How long the last frame waited for the GL thread (2.7 s on the simulator). */
  readonly lastWaitMs: number | null;
  /** Whether three.js has a program for the water's and the earth's materials. */
  readonly programs: { readonly water: boolean; readonly earth: boolean } | null;
  /** Draw calls of the last frame. */
  readonly drawCalls: number | null;
  readonly coverage: GroundCoverage | null;
  /** Why the frames could not be read, when they could not. */
  readonly probeError: string | null;
  /** `gl.getError()` codes, all those pending. */
  readonly glErrors: readonly number[];
  /** What `renderer.debug.onShaderError` was told. */
  readonly shaderErrors: readonly string[];
}

/**
 * - `seen`: the ground is in the frame the screen shows.
 * - `missing-on-screen`: the scene holds it and the GL draws it when asked, the screen lacks it.
 * - `not-drawn`: the scene holds it, the GL does not draw it even when asked.
 * - `clipped`: the GL draws it only once no triangle of it crosses the camera's near plane.
 * - `not-in-scene`: the scene holds another ground, or none, or hides it.
 * - `drawn-unread`: drawn when asked, the screen's frame could not be read.
 * - `unknown`: nothing could be read. `none`: no ground asked (a friend's garden).
 */
export type GroundVerdict =
  | 'seen'
  | 'missing-on-screen'
  | 'not-drawn'
  | 'clipped'
  | 'not-in-scene'
  | 'drawn-unread'
  | 'unknown'
  | 'none';

const CHANNELS = 4;
const ALPHA = 3;
const FULL = 255;

/** The points the ground alone covers, and the share of them the screen shows solid. */
export function groundCoverage(frames: GroundFrames): GroundCoverage {
  const { width, height, screen, withGround, withoutGround, unclipped } = frames;
  const length = width * height * CHANNELS;
  for (const pixels of [screen, withGround, withoutGround, unclipped ?? null]) {
    if (pixels !== null && pixels.length !== length) {
      throw new RangeError(
        `A frame of ${width} by ${height} has ${length} values, not ${pixels.length}.`,
      );
    }
  }
  const { solidAlpha, clearAlpha } = GARDEN_3D.groundCheck;
  const solid = solidAlpha * FULL;
  const clear = clearAlpha * FULL;
  let groundPoints = 0;
  let shown = 0;
  let unclippedPoints = 0;
  for (let at = ALPHA; at < length; at += CHANNELS) {
    if ((withoutGround[at] ?? FULL) > clear) continue;
    if (unclipped !== undefined && (unclipped[at] ?? 0) >= solid) unclippedPoints += 1;
    if ((withGround[at] ?? 0) < solid) continue;
    groundPoints += 1;
    if (screen !== null && (screen[at] ?? 0) >= solid) shown += 1;
  }
  return {
    groundPoints,
    onScreen: screen === null ? null : groundPoints === 0 ? 0 : shown / groundPoints,
    ...(unclipped === undefined ? {} : { unclippedPoints }),
  };
}

/** What the measures say of the ground at the photograph. */
export function groundVerdictOf(diagnosis: GroundDiagnosis): GroundVerdict {
  const { expected, scene, coverage } = diagnosis;
  if (expected === 'none') return 'none';
  if (
    scene === null ||
    scene.kind !== expected ||
    !scene.isInScene ||
    !scene.isGroupVisible ||
    !(scene.isWaterVisible || scene.isEarthVisible)
  ) {
    return 'not-in-scene';
  }
  if (coverage === null) return 'unknown';
  if (coverage.groundPoints === 0) {
    return (coverage.unclippedPoints ?? 0) > 0 ? 'clipped' : 'not-drawn';
  }
  if (coverage.onScreen === null) return 'drawn-unread';
  return coverage.onScreen >= GARDEN_3D.groundCheck.seenShare ? 'seen' : 'missing-on-screen';
}

const yesNo = (value: boolean) => (value ? 'yes' : 'no');

/** A share as a whole percentage, or `-` when it was not measured. */
const shareOf = (share: number | null) => (share === null ? '-' : `${Math.round(share * 100)}%`);

/** A message as plain printable characters, on one line, without the quotes it is put in. */
function plain(message: string): string {
  const flat = message
    .replace(/[^\x20-\x7e]/g, (character) => (/\s/.test(character) ? ' ' : '?'))
    .replace(/[`"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const { textMax } = GARDEN_3D.groundCheck;
  return flat.length > textMax ? `${flat.slice(0, textMax - 3)}...` : flat;
}

function quoted(messages: readonly string[]): string {
  if (messages.length === 0) return '-';
  return messages
    .slice(0, GARDEN_3D.groundCheck.listMax)
    .map((message) => `"${plain(message)}"`)
    .join(' | ');
}

/**
 * The line written at the photograph: `ground <verdict>` then every measure, `-` for what could
 * not be measured. Printable characters only, one line.
 */
export function groundDiagnosisLine(
  diagnosis: GroundDiagnosis,
  extra: { readonly three?: readonly string[] } = {},
): string {
  const { scene, programs, coverage } = diagnosis;
  const parts = [`ground ${groundVerdictOf(diagnosis)}`, `expected=${diagnosis.expected}`];
  if (scene === null) parts.push('scene=-');
  else {
    parts.push(
      `scene=${scene.kind}`,
      `in-scene=${yesNo(scene.isInScene)}`,
      `visible=${yesNo(scene.isGroupVisible)}`,
      `water=${yesNo(scene.isWaterVisible)}`,
      `earth=${yesNo(scene.isEarthVisible)}`,
      `shown=${scene.waterShown.toFixed(2)}`,
      `opacity=${scene.earthOpacity.toFixed(2)}`,
    );
  }
  parts.push(
    `frames=${diagnosis.framesWithGround}`,
    `since=${diagnosis.sinceMs === null ? '-' : `${(diagnosis.sinceMs / 1000).toFixed(1)}s`}`,
    `last-frame=${diagnosis.lastWaitMs === null ? '-' : `${Math.round(diagnosis.lastWaitMs)}ms`}`,
    `programs=${programs === null ? '-' : `water:${yesNo(programs.water)},earth:${yesNo(programs.earth)}`}`,
    `calls=${diagnosis.drawCalls ?? '-'}`,
    `probe=${coverage === null ? '-' : `${coverage.groundPoints}pts`}`,
    ...(coverage?.unclippedPoints === undefined
      ? []
      : [`unclipped=${coverage.unclippedPoints}pts`]),
    `screen=${shareOf(coverage?.onScreen ?? null)}`,
    `probe-error=${diagnosis.probeError === null ? '-' : quoted([diagnosis.probeError])}`,
    `gl=${diagnosis.glErrors.length === 0 ? '-' : diagnosis.glErrors.slice(0, GARDEN_3D.groundCheck.listMax).join(',')}`,
    `shader=${quoted(diagnosis.shaderErrors)}`,
    `three=${quoted(extra.three ?? [])}`,
  );
  return parts.join(' ');
}
