/**
 * CHECK BUILD's eyes on the ground of the home garden (D153, made passive by D155). On the iOS
 * simulator's photographs the island often floats in the sky, its lake or its earth missing. At the
 * moment of each photograph the check writes one line: the ground the screen asked for, what the
 * scene holds of it, how many frames were drawn with it, the errors of the GL (pending, and after
 * each step of the first frames: `ground-experiment.ts`), of the shaders and of three.js, and the
 * way the frame is composed (the variant of D155's experiment). Nothing is drawn again and nothing
 * is read back from the screen: D153's probe did, and it spoiled the photographs (D155). The
 * photograph says whether the ground is on the screen. Pure: what was measured in, the line out.
 *
 * Nothing here runs in the app people have: only the check's rest signal asks for it.
 */

import type { ExpoWebGLRenderingContext } from 'expo-gl';
import type * as THREE from 'three';

import type { FrameAnchor } from './camera-rig';
import { GARDEN_3D } from './config';
import type { FrameOptions, Overlay } from './garden-renderer';
import type { GroundShown, LakeReflection } from './lake-three';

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
 * A step of a frame after which the check reads the GL's errors (D155). D158, inside the garden's
 * pass: just before the ground is drawn, after the reflection the water drew then, and just after
 * the ground's own draw.
 */
export type GlStep =
  | 'before'
  | 'reflection'
  | 'sky'
  | 'reset'
  | 'clear-depth'
  | 'garden.before-ground'
  | 'garden.reflection'
  | 'garden.ground'
  | 'garden'
  | 'fade'
  | 'present';

/** The errors the GL had after one step of one of the first frames of a context. */
export interface GlStepError {
  /** The GL context, counted from 1 (a garden that left its screen comes back with a new one). */
  readonly context: number;
  /** The frame of that context, counted from 1. */
  readonly frame: number;
  readonly step: GlStep;
  readonly codes: readonly number[];
}

/** What was read step by step: how many frames, and the errors met. */
export interface GlSteps {
  readonly watched: number;
  readonly errors: readonly GlStepError[];
}

/** The part of the garden's scene a frame of the check is composed of. */
export interface CheckFrameScene {
  readonly scene: THREE.Scene;
  readonly camera: THREE.OrthographicCamera;
  readonly fade?: Overlay;
  readonly backdrop?: Overlay;
  readonly ground: {
    readonly group: THREE.Object3D;
    /** D158: what the scene holds of the ground, noted at each of the first frames. */
    inspect?(): GroundInspection;
    materials(): { readonly water: THREE.Material; readonly earth: THREE.Material };
    /** D157: the water's reflection (absent: a scene without a lake's seam, the record says `?`). */
    readonly reflection?: LakeReflection;
  };
}

/** D158: what the home garden's surface knows of a frame it asks for: its frame on the view, its zoom. */
export interface CheckFrameView {
  readonly anchor: FrameAnchor;
  readonly zoom: number;
  /** D160: the frame carries the camera's hair (`GardenThree.setOrbit`), noted in `hair=` (D161). */
  readonly hasHair?: boolean;
}

/**
 * CHECK BUILD ONLY (D155): what draws the frames of the home garden in the check's build, in place
 * of `drawFrame` (`ground-experiment.ts`): the frame composed as the launch asked (`normal` is the
 * app's own way), the GL's errors read after each step of the first frames.
 */
export interface CheckFrames {
  readonly variant: string;
  /**
   * D160, the control `settled-first-no-nudge`, and D161's variants that wear the hair their own
   * way: the app's camera hair cut (the surface does not tell the engine its frames are drawn, so
   * no frame carries the app's hair).
   */
  readonly cutsHair: boolean;
  draw(
    renderer: THREE.WebGLRenderer,
    gl: ExpoWebGLRenderingContext,
    frame: CheckFrameScene,
    options?: FrameOptions,
    view?: CheckFrameView,
  ): boolean;
  glSteps(): GlSteps;
  /** What the variant could not do as asked (a context that refused a canvas). */
  errors(): readonly string[];
  /**
   * D157: the line on the first frames of the GL context drawn last (`frames variant=… ctx=…
   * t0=… n=… reflect=… t=…`), or null before any frame. Read from what was noted while drawing:
   * nothing is asked of the GL for it. D158: then, for each of those frames, the ground shown
   * (`W` water, `E` earth, `B` both, `-` none), and where the ground's kind, the home's frame, the
   * zoom and the buffer changed (`<frame>:<value>`).
   */
  framesLine(): string | null;
  /**
   * D158: told by the home garden's surface what it is told and does (`ground:lake`, `anchor:…`,
   * `ctx`, `first-queued`…), on the same clock as the frames line. Nothing is asked of the GL.
   */
  note(event: string): void;
  /** D158: the journal of those events (`events variant=… n=… e=<name>:<value>@<s>,…`), or null. */
  eventsLine(): string | null;
}

/** What the handle holds: present, the ground is watched; with `frames`, they are drawn so. */
export interface GroundCheckRequest {
  readonly frames?: CheckFrames;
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
  /** How the frames are composed (D155): `normal` is the app's way; null outside the experiment. */
  readonly variant: string | null;
  /** `gl.getError()` codes, all those pending; null when they could not be read. */
  readonly glErrors: readonly number[] | null;
  /** D155: the errors after each step of the first frames; null when not read. */
  readonly glSteps: GlSteps | null;
  /** What `renderer.debug.onShaderError` was told. */
  readonly shaderErrors: readonly string[];
  /** What the variant could not do as asked. */
  readonly variantErrors: readonly string[];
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

/**
 * `gl-steps=`: `-` when no frame was read step by step, `none` when they were and nothing was
 * wrong, else `<frame>.<step>:<codes>` for each step that raised one (`c<n>.` before it for a
 * context after the first).
 */
export function glStepsField(steps: GlSteps | null): string {
  if (steps === null || steps.watched === 0) return '-';
  if (steps.errors.length === 0) return 'none';
  return steps.errors
    .slice(0, GARDEN_3D.groundCheck.listMax * 2)
    .map(
      ({ context, frame, step, codes }) =>
        `${context > 1 ? `c${context}.` : ''}${frame}.${step}:${codes.join('+')}`,
    )
    .join(',');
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
 * The line written at the photograph: `ground <verdict>`, the variant, then every measure, `-`
 * for what could not be measured. Printable characters only, one line.
 */
export function groundDiagnosisLine(
  diagnosis: GroundDiagnosis,
  extra: { readonly three?: readonly string[] } = {},
): string {
  const { scene, programs } = diagnosis;
  const parts = [
    `ground ${groundVerdictOf(diagnosis)}`,
    `variant=${diagnosis.variant ?? '-'}`,
    `expected=${diagnosis.expected}`,
  ];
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
    `gl=${glField(diagnosis.glErrors)}`,
    `gl-steps=${glStepsField(diagnosis.glSteps)}`,
    `shader=${quoted(diagnosis.shaderErrors)}`,
  );
  if (diagnosis.variantErrors.length > 0) {
    parts.push(`variant-error=${quoted(diagnosis.variantErrors)}`);
  }
  parts.push(`three=${quoted(extra.three ?? [])}`);
  return parts.join(' ');
}
