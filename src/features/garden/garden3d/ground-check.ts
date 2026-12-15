/**
 * CHECK BUILD's eyes on the ground of the home garden (D153, made passive by D155, lightened by
 * D164). On the iOS simulator's photographs the island sometimes floated in the sky, its lake or
 * its earth missing. At the moment of each photograph the check writes one line: the ground the
 * screen asked for, what the scene holds of it, how many frames were drawn with it, the errors of
 * the GL, of the shaders and of three.js. Nothing is drawn again and nothing is read back from the
 * screen: D153's probe did, and it spoiled the photographs (D155). The photograph says whether the
 * ground is on the screen. Pure: what was measured in, the line out.
 *
 * Nothing here runs in the app people have: only the check's rest signal asks for it (the one thing
 * the app holds of it is `FirstFrameHold`'s type, for the hair's guard).
 */

import type { FrameAnchor } from './camera-rig';
import { GARDEN_3D } from './config';
import type { GroundShown } from './lake-three';

/**
 * The handle the check's rest signal opens before the home garden mounts (`screen-check/handles`),
 * holding a `GroundCheckRequest`: its presence is what tells the garden to watch its ground. Never
 * opened in another build.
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
 * D164, the hair's guard: whether the first frame of a GL context (`context`) must wait, given the
 * home's frame (`anchor`) it would be drawn with. Asked at each try until it says false; never again
 * once the context's first frame is on the screen. Given by the check's rest signal only
 * (`screen-check/hair-guard.ts`), and only to the launch that asks for the guard.
 */
export type FirstFrameHold = (context: object, anchor: FrameAnchor) => boolean;

/** What the handle holds: present, the ground is watched; with `holdsFirstFrame`, the guard is on. */
export interface GroundCheckRequest {
  readonly holdsFirstFrame?: FirstFrameHold;
}

export interface GroundDiagnosis {
  /** The ground the screen asked for. */
  readonly expected: GroundShown;
  /** What the scene holds, or null without a scene (no GL context yet). */
  readonly scene: GroundInspection | null;
  /** Frames handed to the GL since the ground took its present kind. */
  readonly framesWithGround: number;
  /** `gl.getError()` codes, all those pending; null when they could not be read. */
  readonly glErrors: readonly number[] | null;
  /** What `renderer.debug.onShaderError` was told. */
  readonly shaderErrors: readonly string[];
}

/**
 * - `in-scene`: the scene holds the ground asked, shown; the photograph says whether the GL put it
 *   on the screen.
 * - `not-in-scene`: the scene holds another ground, or none, or hides it.
 * - `no-gl`: no GL context yet (the still picture stands in).
 * - `none`: no ground asked (a friend's garden).
 */
export type GroundVerdict = 'in-scene' | 'not-in-scene' | 'no-gl' | 'none';

/** A lost context answers an error forever: never more than this many are read. */
const MAX_PENDING_ERRORS = 8;

/** Every error the GL has pending (`getError` clears one at a time). */
export function pendingGlErrors(
  gl: Pick<WebGL2RenderingContext, 'getError' | 'NO_ERROR'>,
): number[] {
  const errors: number[] = [];
  for (let k = 0; k < MAX_PENDING_ERRORS; k += 1) {
    const error = gl.getError();
    if (error === gl.NO_ERROR) break;
    errors.push(error);
  }
  return errors;
}

/** What the scene holds says of the ground at the photograph. */
export function groundVerdictOf(diagnosis: GroundDiagnosis): GroundVerdict {
  const { expected, scene } = diagnosis;
  if (expected === 'none') return 'none';
  if (scene === null) return 'no-gl';
  if (
    scene.kind !== expected ||
    !scene.isInScene ||
    !scene.isGroupVisible ||
    !(scene.isWaterVisible || scene.isEarthVisible)
  ) {
    return 'not-in-scene';
  }
  return 'in-scene';
}

const yesNo = (value: boolean) => (value ? 'yes' : 'no');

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

function glField(errors: readonly number[] | null): string {
  if (errors === null) return '?';
  if (errors.length === 0) return '-';
  return errors.slice(0, GARDEN_3D.groundCheck.listMax).join(',');
}

/**
 * The line written at the photograph: `ground <verdict>`, then every measure, `-` for what could
 * not be measured. Printable characters only, one line.
 */
export function groundDiagnosisLine(
  diagnosis: GroundDiagnosis,
  extra: { readonly three?: readonly string[] } = {},
): string {
  const { scene } = diagnosis;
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
    `gl=${glField(diagnosis.glErrors)}`,
    `shader=${quoted(diagnosis.shaderErrors)}`,
    `three=${quoted(extra.three ?? [])}`,
  );
  return parts.join(' ');
}
