/**
 * CHECK BUILD ONLY (D155): the experiment on the missing ground. On the iOS simulator's photographs
 * the island of a young garden often floats in the sky, without its lake or its earth; a pass of
 * the check takes more than two hours, so one idea at a time cannot be tried. Here a frame of the
 * home garden can be composed in other ways than the app's (`drawFrame`, `garden-renderer.ts`),
 * chosen by a launch argument (`-screenCheckGroundVariant`), and the same screen is photographed
 * with each: the photographs say which way brings the ground back, and so which cause it is (the
 * table of predictions is in D155).
 *
 * - `normal`: the app's own frame, call for call (the control).
 * - `one-pass`: the garden alone, `autoClear` on, without the sky's pass first.
 * - `depth-state`: the depth state (test, mask, function) put in the GL itself, not only in
 *   three.js's cache, before the depth is cleared between the passes.
 * - `clear-depth-stencil`: depth and stencil cleared together between the passes, instead of the
 *   depth alone (the two live in one multisampled buffer).
 * - `reset-state`: three.js's whole reset between the passes (`resetState`), the context first
 *   given the canvas expo-gl lacks: its cache and the GL agree again.
 * - `partial-reset`: what D153's probe did by accident, before every frame: the same reset on a
 *   context without a canvas, which stops half way (`three-reset-state.test.ts`). The control
 *   that reproduces the probe's photographs.
 * - `opaque-ground`: the water and the earth opaque (no blending, drawn with the opaque things).
 * - `blend-replace`: still transparent and drawn where it was, but written without blending.
 * - `double-side`: the ground never culled.
 * - `near-back`: the camera's near and far planes moved around the whole ground plane while the
 *   garden is drawn: no triangle of it is cut.
 * - `old-camera`: the camera's distance and the plane's size of before D152 while the garden is
 *   drawn.
 * - `no-reflection` (D157): the water never draws its reflection again (it keeps its colours,
 *   without the island's image), and nothing draws it in its place.
 * - `reflection-first` (D157): when the reflection is stale, it is drawn in a pass of its own at
 *   the start of the frame, before the sky's and the garden's: no render nested in another.
 * - `reflection-8bit` (D157): the reflection still nested, as in the app, but drawn into a target
 *   of 8 bits a channel instead of half floats (this simulator lacks `EXT_color_buffer_float`):
 *   its target is made again so once, before the first frame that draws it.
 *
 * D157: for the first frames of each GL context, the time of each frame since the context's first
 * and whether the reflection was drawn again in it are noted as they are drawn (`framesLine`),
 * with nothing asked of the GL for it.
 *
 * And for every variant, the GL's errors are read after each step of the first frames of each
 * context (`GlStep`). On a phone expo-gl only queues GL calls; `getError` is one of its blocking
 * calls: it returns once the GL thread has run everything queued before it, and reads the error
 * there. So each reading holds what the steps since the last one raised, plus what expo-gl itself
 * did meanwhile on the same thread (the copy of the frame to the screen after a flush, a resize of
 * the view's buffers): those fall in the step read next.
 *
 * Imported by the check's rest signal only (`screen-check/rest-signal.tsx`), which a published
 * bundle does not contain.
 */

import type { ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';

import { GARDEN_3D } from './config';
import { bufferSize, waitForPreviousFrame, type FrameOptions } from './garden-renderer';
import type { LakeReflection } from './lake-three';
import {
  pendingGlErrors,
  type CheckFrames,
  type CheckFrameScene,
  type GlStep,
  type GlStepError,
} from './ground-check';

export const GROUND_VARIANTS = [
  'normal',
  'one-pass',
  'depth-state',
  'clear-depth-stencil',
  'reset-state',
  'partial-reset',
  'opaque-ground',
  'blend-replace',
  'double-side',
  'near-back',
  'old-camera',
  'no-reflection',
  'reflection-first',
  'reflection-8bit',
] as const;

export type GroundVariant = (typeof GROUND_VARIANTS)[number];

/** The variant a launch asked for (`-screenCheckGroundVariant`); the app's own way otherwise. */
export function parseGroundVariant(raw: unknown): GroundVariant {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (GROUND_VARIANTS as readonly unknown[]).includes(value)
    ? (value as GroundVariant)
    : 'normal';
}

type Size = { readonly width: number; readonly height: number };

/** The materials of the ground made otherwise, once each (a program made again costs seconds). */
function prepareGround(variant: GroundVariant, material: THREE.Material): void {
  switch (variant) {
    case 'opaque-ground':
      material.transparent = false;
      material.needsUpdate = true;
      return;
    case 'blend-replace':
      material.blending = THREE.CustomBlending;
      material.blendEquation = THREE.AddEquation;
      material.blendEquationAlpha = THREE.AddEquation;
      material.blendSrc = THREE.OneFactor;
      material.blendDst = THREE.ZeroFactor;
      material.blendSrcAlpha = THREE.OneFactor;
      material.blendDstAlpha = THREE.ZeroFactor;
      return;
    case 'double-side':
      material.side = THREE.DoubleSide;
      material.needsUpdate = true;
      return;
    default:
      return;
  }
}

/** The camera's near and far planes around the whole ground plane; returns what puts them back. */
function unclipCamera(camera: THREE.OrthographicCamera): () => void {
  const { near, far } = camera;
  const reach = 2 * GARDEN_3D.lake.size;
  camera.near = -reach;
  camera.far = reach + GARDEN_3D.camera.distance;
  camera.updateProjectionMatrix();
  return () => {
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  };
}

/**
 * The camera as far from what it looks at, and the ground plane as wide, as before D152 (the
 * camera is orthographic: the picture is the same, the planes cut elsewhere); returns what puts
 * them back.
 */
function cameraBeforeD152(frame: CheckFrameScene): () => void {
  const { camera, ground } = frame;
  const { cameraDistance, groundSize } = GARDEN_3D.groundCheck.beforeD152;
  const position = camera.position.clone();
  const scale = ground.group.scale.clone();
  const towards = camera.getWorldDirection(new THREE.Vector3());
  camera.position.addScaledVector(towards, GARDEN_3D.camera.distance - cameraDistance);
  camera.updateMatrixWorld();
  const share = groundSize / GARDEN_3D.lake.size;
  ground.group.scale.set(scale.x * share, scale.y, scale.z * share);
  return () => {
    camera.position.copy(position);
    camera.updateMatrixWorld();
    ground.group.scale.copy(scale);
  };
}

/** Around the garden's pass: what the variant changes for it alone; returns what puts it back. */
function aroundGarden(variant: GroundVariant, frame: CheckFrameScene): () => void {
  if (variant === 'near-back') return unclipCamera(frame.camera);
  if (variant === 'old-camera') return cameraBeforeD152(frame);
  return () => undefined;
}

/**
 * The depth state three.js believes it has, put in the GL itself: three.js's own setters change
 * nothing when its cache already says so, and a cache that disagrees with the GL is what is tried.
 */
function forceDepthState(renderer: THREE.WebGLRenderer, gl: ExpoWebGLRenderingContext): void {
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  const depth = renderer.state.buffers.depth;
  depth.setTest(true);
  depth.setMask(true);
  depth.setFunc(THREE.LessEqualDepth);
}

/** The canvas three.js's reset reads its size from (`gl.canvas.width`), which expo-gl lacks. */
function giveCanvas(gl: ExpoWebGLRenderingContext, size: Size): void {
  const held = (gl as { canvas?: unknown }).canvas;
  if (held !== undefined && held !== null) return;
  Object.defineProperty(gl, 'canvas', {
    value: { width: size.width, height: size.height },
    configurable: true,
    writable: true,
  });
}

/** D157: what the variant changes of the reflection, once, before the first frame drawn. */
function prepareReflection(variant: GroundVariant, reflection: LakeReflection): void {
  switch (variant) {
    case 'no-reflection':
    case 'reflection-first':
      reflection.setNested(false);
      return;
    case 'reflection-8bit': {
      // three.js reads the type when it makes the target: let go, it is made again in 8 bits.
      const target = reflection.target();
      target.texture.type = THREE.UnsignedByteType;
      target.dispose();
      return;
    }
    default:
      return;
  }
}

/** What is noted of a GL context (D157): its first frame asked, then its first frames drawn. */
interface ContextRecord {
  readonly context: number;
  /** When its first frame was asked, on the clock given (milliseconds). */
  readonly startedAt: number;
  frames: number;
  /** For each of its first frames drawn: milliseconds since `startedAt`. */
  readonly times: number[];
  /** For each: `1` the reflection was drawn again in it, `0` not, `?` nothing to count. */
  readonly reflected: string[];
}

const seconds = (ms: number) => (ms / 1000).toFixed(1);

/**
 * `clock`: milliseconds (`performance.now`, the clock of the lines the check's rest signal
 * stamps). The time of a frame is taken when it is composed, once the frame before is done.
 */
export function createCheckFrames(
  variant: GroundVariant,
  watchedFrames: number = GARDEN_3D.groundCheck.watchedFrames,
  clock: () => number = () => performance.now(),
): CheckFrames {
  const contexts = new WeakMap<object, ContextRecord>();
  let contextCount = 0;
  let watched = 0;
  let lastDrawn: ContextRecord | null = null;
  const stepErrors: GlStepError[] = [];
  const variantErrors: string[] = [];
  const prepared = new WeakSet<THREE.Material>();
  const preparedReflections = new WeakSet<LakeReflection>();

  /** The context's record, made when its first frame is asked (the context has just come). */
  function contextOf(gl: ExpoWebGLRenderingContext): ContextRecord {
    let held = contexts.get(gl);
    if (held === undefined) {
      contextCount += 1;
      held = { context: contextCount, startedAt: clock(), frames: 0, times: [], reflected: [] };
      contexts.set(gl, held);
    }
    return held;
  }

  /** The frame's place: which context, which frame of it, and whether its steps are read. */
  function frameOf(held: ContextRecord) {
    held.frames += 1;
    const isWatched = held.frames <= watchedFrames;
    if (isWatched) watched += 1;
    return { context: held.context, frame: held.frames, isWatched };
  }

  function noteError(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    if (!variantErrors.includes(message)) variantErrors.push(message);
  }

  return {
    variant,
    draw(
      renderer: THREE.WebGLRenderer,
      gl: ExpoWebGLRenderingContext,
      frame: CheckFrameScene,
      options?: FrameOptions,
    ): boolean {
      const record = contextOf(gl);
      const buffer = bufferSize(gl, options);
      if (buffer === null) return false;
      waitForPreviousFrame(gl, options);
      const composedAt = clock();
      const place = frameOf(record);
      const reflection = frame.ground.reflection;
      const redrawnBefore = reflection?.redrawn() ?? 0;
      const mark = (step: GlStep) => {
        if (!place.isWatched) return;
        const codes = pendingGlErrors(gl);
        if (codes.length > 0) {
          stepErrors.push({ context: place.context, frame: place.frame, step, codes });
        }
      };
      mark('before');
      const size = renderer.getSize(new THREE.Vector2());
      if (size.x !== buffer.width || size.y !== buffer.height) {
        renderer.setSize(buffer.width, buffer.height, false);
      }
      const materials = frame.ground.materials();
      for (const material of [materials.water, materials.earth]) {
        if (prepared.has(material)) continue;
        prepared.add(material);
        prepareGround(variant, material);
      }
      if (reflection !== undefined && !preparedReflections.has(reflection)) {
        preparedReflections.add(reflection);
        prepareReflection(variant, reflection);
      }
      if (variant === 'reflection-first') {
        try {
          reflection?.drawNow(renderer, frame.scene, frame.camera);
        } catch (error) {
          noteError(error);
          // Outside a render the reflection's own target was none: back to the screen's buffer.
          renderer.setRenderTarget(null);
        }
        mark('reflection');
      }
      if (variant === 'partial-reset') {
        try {
          renderer.resetState();
        } catch {
          // Stops at `gl.canvas.width` on expo-gl, as the probe's did: that is the point.
        }
        mark('reset');
      }
      const drawGarden = () => {
        const putBack = aroundGarden(variant, frame);
        try {
          renderer.render(frame.scene, frame.camera);
        } finally {
          putBack();
        }
        mark('garden');
      };
      const { backdrop, fade } = frame;
      if (variant !== 'one-pass' && backdrop?.isVisible()) {
        // The sky's lights first, then the garden over them, without clearing them.
        renderer.render(backdrop.scene, backdrop.camera);
        mark('sky');
        if (variant === 'reset-state') {
          try {
            giveCanvas(gl, buffer);
            renderer.resetState();
          } catch (error) {
            noteError(error);
          }
          mark('reset');
        }
        renderer.autoClear = false;
        if (variant === 'depth-state') forceDepthState(renderer, gl);
        if (variant === 'clear-depth-stencil') renderer.clear(false, true, true);
        else renderer.clearDepth();
        mark('clear-depth');
        drawGarden();
        renderer.autoClear = true;
      } else {
        drawGarden();
      }
      if (fade?.isVisible()) {
        // Over the garden, without clearing it: the edges dissolve into the page.
        renderer.autoClear = false;
        renderer.render(fade.scene, fade.camera);
        renderer.autoClear = true;
        mark('fade');
      }
      gl.endFrameEXP();
      mark('present');
      if (record.times.length < GARDEN_3D.groundCheck.recordedFrames) {
        record.times.push(composedAt - record.startedAt);
        record.reflected.push(
          reflection === undefined ? '?' : reflection.redrawn() > redrawnBefore ? '1' : '0',
        );
      }
      lastDrawn = record;
      return true;
    },
    glSteps: () => ({ watched, errors: [...stepErrors] }),
    errors: () => [...variantErrors],
    framesLine() {
      const held = lastDrawn;
      if (held === null || held.times.length === 0) return null;
      return [
        'frames',
        `variant=${variant}`,
        `ctx=${held.context}`,
        `t0=${seconds(held.startedAt)}`,
        `n=${held.times.length}`,
        `reflect=${held.reflected.join('')}`,
        `t=${held.times.map(seconds).join(',')}`,
      ].join(' ');
    },
  };
}
