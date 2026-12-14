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
 * - `settled-first` (D158): the first frame of a GL context waits until the home's frame (its
 *   room measured) has not moved for `groundCheck.settledMs`: the order of the launches whose lake
 *   was missing, made sure. The other `settled-…` variants do the same, then change one thing:
 * - `settled-first-errors` (D158): the GL's errors also read just before the ground is drawn in
 *   the garden's pass, after the reflection the water drew then, and just after its own draw. Those
 *   reads empty expo-gl's queue around the ground's draw: in this variant only, so that they cannot
 *   change what every other variant shows.
 * - `settled-ground-later` (D158): the ground left out of the first frame, drawn from the second.
 * - `settled-heal-camera` (D158): at frame `groundCheck.healFrame`, the camera's frustum a hair
 *   wider for that frame's garden: three.js sends every program the camera's projection again,
 *   as when the room is measured after the first frame.
 * - `settled-heal-uniforms` (D158): at that frame, three.js forgets what it believes it sent to
 *   the water's and the earth's programs, and sends all their uniforms again.
 * - `settled-heal-dispose` (D158): at that frame, the water's and the earth's materials let go:
 *   three.js makes their programs again.
 * - `settled-first-no-nudge` (D160): the order of `settled-first`, and the app's camera hair cut
 *   (`cutsHair`): the control, where the missing lake should be seen again. `settled-first` itself
 *   keeps the app's hair since D160 (worn for good from the 2nd frame since D161), as every other
 *   variant does but the next three.
 * - D161, the hair worn other ways, the app's own cut (`cutsHair`), the frame a hair wider
 *   (`healNudge`) for the garden's pass of some frames: `settled-hair-once-2` (the 2nd frame only),
 *   `settled-hair-once-3` (the 3rd only), `settled-hair-window` (one frame in two, the even frames
 *   from the 2nd to `hairWindowFrames`: the frame's value changes at every frame).
 *
 * D157: for the first frames of each GL context, the time of each frame since the context's first
 * and whether the reflection was drawn again in it are noted as they are drawn (`framesLine`),
 * with nothing asked of the GL for it. D158: with the ground shown, the home's frame, the zoom and
 * the buffer of each; and a journal of what the home told its garden (`note`, `eventsLine`).
 * D161: whether each frame wore the hair (`hair=`), and in the journal each frame whose camera
 * frame (the frustum of the garden's pass) changed value, stamped when the frame is composed
 * (`frame:<n>`; after `frameChangesListed` of a context, `frame-more:<count>`). D160's `nudge:`
 * was stamped after the frame's blocking reads of the GL's errors, that is once the GL thread had
 * drawn it: at the time the next frame was composed.
 *
 * And for every variant, the GL's errors are read after each step of the first frames of each
 * context (`GlStep`). On a phone expo-gl only queues GL calls; `getError` is one of its blocking
 * calls: it returns once the GL thread has run everything queued before it, and reads the error
 * there. So each reading holds what the steps since the last one raised, plus what expo-gl itself
 * did meanwhile on the same thread (the copy of the frame to the screen after a flush, a resize of
 * the view's buffers): those fall in the step read next. D158, `settled-first-errors` only: also
 * inside the garden's pass, around the ground's own draw (hooks on its meshes, set by the check).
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
  type CheckFrameView,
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
  'settled-first',
  'settled-first-errors',
  'settled-ground-later',
  'settled-heal-camera',
  'settled-heal-uniforms',
  'settled-heal-dispose',
  'settled-first-no-nudge',
  'settled-hair-once-2',
  'settled-hair-once-3',
  'settled-hair-window',
] as const;

export type GroundVariant = (typeof GROUND_VARIANTS)[number];

/** D158: the variants whose first frame waits for the home to settle. */
const isSettled = (variant: GroundVariant) => variant.startsWith('settled-');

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

/**
 * D158: the frustum a hair wider (`groundCheck.healNudge`): three.js sees a new projection and
 * sends it to every program drawn; returns what puts it back.
 */
function nudgeCamera(camera: THREE.OrthographicCamera): () => void {
  const { left, right, top, bottom } = camera;
  const wider = 1 + GARDEN_3D.groundCheck.healNudge;
  camera.left = left * wider;
  camera.right = right * wider;
  camera.top = top * wider;
  camera.bottom = bottom * wider;
  camera.updateProjectionMatrix();
  return () => {
    camera.left = left;
    camera.right = right;
    camera.top = top;
    camera.bottom = bottom;
    camera.updateProjectionMatrix();
  };
}

/** D161: the variants that wear the hair their own way, the app's cut. */
const OWN_HAIR: readonly GroundVariant[] = [
  'settled-hair-once-2',
  'settled-hair-once-3',
  'settled-hair-window',
];

/** D161: whether frame `frameIndex` of a context wears the variant's own hair. */
function wearsOwnHair(variant: GroundVariant, frameIndex: number): boolean {
  const { hairOnceEarly, hairOnceLate, hairWindowFrames } = GARDEN_3D.groundCheck;
  switch (variant) {
    case 'settled-hair-once-2':
      return frameIndex === hairOnceEarly;
    case 'settled-hair-once-3':
      return frameIndex === hairOnceLate;
    case 'settled-hair-window':
      return frameIndex >= 2 && frameIndex <= hairWindowFrames && frameIndex % 2 === 0;
    default:
      return false;
  }
}

/** Around the garden's pass: what the variant changes for it alone; returns what puts it back. */
function aroundGarden(
  variant: GroundVariant,
  frame: CheckFrameScene,
  frameIndex: number,
): () => void {
  if (variant === 'near-back') return unclipCamera(frame.camera);
  if (variant === 'old-camera') return cameraBeforeD152(frame);
  if (variant === 'settled-heal-camera' && frameIndex === GARDEN_3D.groundCheck.healFrame) {
    return nudgeCamera(frame.camera);
  }
  if (wearsOwnHair(variant, frameIndex)) return nudgeCamera(frame.camera);
  return () => undefined;
}

/**
 * D161: the camera's frame the garden's pass of frame `frameIndex` is drawn with (its frustum,
 * the variant's own hair or cure included), as a key: a change of key is a change of value.
 */
function frameKeyOf(variant: GroundVariant, frame: CheckFrameScene, frameIndex: number): string {
  const { camera } = frame;
  const sides = [camera.left, camera.right, camera.top, camera.bottom];
  const healed =
    variant === 'settled-heal-camera' && frameIndex === GARDEN_3D.groundCheck.healFrame;
  const wider =
    healed || wearsOwnHair(variant, frameIndex) ? 1 + GARDEN_3D.groundCheck.healNudge : 1;
  return sides.map((side) => side * wider).join(',');
}

/**
 * What three.js keeps of a program's uniforms (`WebGLUniforms`, r187): each uniform remembers the
 * value it last sent (`cache`) and sends a value again only when it differs; a structure holds
 * others (`seq`).
 */
interface UniformNode {
  cache?: unknown[];
  readonly seq?: readonly UniformNode[];
}

/** D158: every value `node` remembers, forgotten; how many uniforms that was. */
function forgetSent(node: UniformNode): number {
  let forgotten = 0;
  if (Array.isArray(node.cache)) {
    node.cache = [];
    forgotten += 1;
  }
  for (const child of node.seq ?? []) forgotten += forgetSent(child);
  return forgotten;
}

/** D158: what three.js believes it sent to the program of `material`, forgotten. */
function forgetUniformsOf(renderer: THREE.WebGLRenderer, material: THREE.Material): number {
  const held = (renderer as Partial<THREE.WebGLRenderer>).properties?.get(material) as
    { currentProgram?: { getUniforms?: () => UniformNode } } | undefined;
  const uniforms = held?.currentProgram?.getUniforms?.();
  return uniforms === undefined ? 0 : forgetSent(uniforms);
}

/** D158: the ground the scene shows, as a letter: `W` water, `E` earth, `B` both, `-` none. */
function shownGround(frame: CheckFrameScene): string {
  const seen = frame.ground.inspect?.();
  if (seen === undefined) return '?';
  const drawn = seen.isInScene && seen.isGroupVisible;
  const water = drawn && seen.isWaterVisible;
  const earth = drawn && seen.isEarthVisible;
  if (water && earth) return 'B';
  if (water) return 'W';
  return earth ? 'E' : '-';
}

/** D158: the home's frame, as the frames line writes it (`0.840/0.430`, or its name). */
function anchorText(view: CheckFrameView | undefined): string {
  if (view === undefined) return '?';
  const { anchor } = view;
  if (typeof anchor !== 'object') return anchor;
  return `${anchor.widthShare.toFixed(3)}/${anchor.centerYShare.toFixed(3)}`;
}

/** D158: where a value changed (`1:lake,5:dry`), or null when it was never known. */
function changesOf(values: readonly string[]): string | null {
  if (values.every((value) => value === '?')) return null;
  const changes = values.flatMap((value, k) =>
    k === 0 || value !== values[k - 1] ? [`${k + 1}:${value}`] : [],
  );
  const { changesMax } = GARDEN_3D.groundCheck;
  if (changes.length <= changesMax) return changes.join(',');
  return [...changes.slice(0, changesMax), `+${changes.length - changesMax}`].join(',');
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
  /** D158, for each: the ground shown (`shownGround`), its kind, the home's frame, zoom, buffer. */
  readonly grounds: string[];
  readonly kinds: string[];
  readonly anchors: string[];
  readonly zooms: string[];
  readonly buffers: string[];
  /** D158, a `settled-…` variant: the home's frame its first frame waits on, and since when. */
  hold: { readonly key: string; readonly since: number } | null;
  /** D161, for each: `1` the frame wore the hair (the app's or the variant's), `0` not, `?`. */
  readonly hairs: string[];
  /** D161: the camera's frame of the last frame drawn (`frameKeyOf`), and its changes since. */
  frameKey: string | null;
  frameChanges: number;
  /** D161: the journal's count of the changes past those listed, once there is one. */
  moreChanges: JournalEvent | null;
}

/** D158: an event of the journal; the same told again in a row is counted, its last value kept. */
interface JournalEvent {
  readonly name: string;
  value: string | null;
  readonly at: number;
  count: number;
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
  const journal: JournalEvent[] = [];
  let told = 0;
  let dropped = 0;
  let lastWasKept = false;
  /** D158: the ground's meshes whose draw is read around, and the garden's pass being read. */
  const hookedMeshes = new WeakSet<THREE.Object3D>();
  let readingGarden: {
    readonly mark: (step: GlStep) => void;
    readonly reflection?: LakeReflection;
  } | null = null;
  let insideGround = false;

  /**
   * `runsTogether`: the same event told just before is counted with it (D158); D161's changes of
   * frame are each kept apart. Returns the event kept, or null.
   */
  function note(event: string, runsTogether = true): JournalEvent | null {
    told += 1;
    const split = event.indexOf(':');
    const name = split < 0 ? event : event.slice(0, split);
    const value = split < 0 ? null : event.slice(split + 1);
    // Run together only with the event told just before, if it was kept.
    const last = journal[journal.length - 1];
    if (runsTogether && lastWasKept && last !== undefined && last.name === name) {
      last.value = value;
      last.count += 1;
      return last;
    }
    lastWasKept = journal.length < GARDEN_3D.groundCheck.eventsMax;
    if (!lastWasKept) {
      dropped += 1;
      return null;
    }
    const kept = { name, value, at: clock(), count: 1 };
    journal.push(kept);
    return kept;
  }

  /**
   * D161: the frame drawn changed the camera's frame from the one before it in its context: told
   * one by one up to `frameChangesListed`, then counted in one event.
   */
  function noteFrameChange(record: ContextRecord, frameIndex: number): void {
    record.frameChanges += 1;
    if (record.frameChanges <= GARDEN_3D.groundCheck.frameChangesListed) {
      note(`frame:${frameIndex}`, false);
      return;
    }
    const more = record.frameChanges - GARDEN_3D.groundCheck.frameChangesListed;
    if (record.moreChanges === null) {
      record.moreChanges = note(`frame-more:${more}`, false);
      return;
    }
    told += 1;
    record.moreChanges.value = `${more}`;
  }

  /** The context's record, made when its first frame is asked (the context has just come). */
  function contextOf(gl: ExpoWebGLRenderingContext): ContextRecord {
    let held = contexts.get(gl);
    if (held === undefined) {
      contextCount += 1;
      held = {
        context: contextCount,
        startedAt: clock(),
        frames: 0,
        times: [],
        reflected: [],
        grounds: [],
        kinds: [],
        anchors: [],
        zooms: [],
        buffers: [],
        hold: null,
        hairs: [],
        frameKey: null,
        frameChanges: 0,
        moreChanges: null,
      };
      contexts.set(gl, held);
    }
    return held;
  }

  /**
   * D158: whether the first frame of a `settled-…` variant may be drawn: once the home's frame has
   * not moved for `settledMs`, counted again each time it moves.
   */
  function hasSettled(record: ContextRecord, view: CheckFrameView | undefined): boolean {
    const now = clock();
    const key = anchorText(view);
    if (record.hold === null) note('hold');
    if (record.hold === null || record.hold.key !== key) record.hold = { key, since: now };
    if (now - record.hold.since < GARDEN_3D.groundCheck.settledMs) return false;
    note(`held:${seconds(now - record.startedAt)}`);
    return true;
  }

  /**
   * D158: the GL's errors read just before each mesh of the ground is drawn in the garden's pass,
   * after the reflection the water drew then, and just after its own draw. Not inside the
   * reflection (the garden drawn again from the water's `onBeforeRender`).
   */
  function readAroundGround(frame: CheckFrameScene): void {
    const { water, earth } = frame.ground.materials();
    for (const child of frame.ground.group.children) {
      const mesh = child as THREE.Mesh;
      if (hookedMeshes.has(mesh) || (mesh.material !== water && mesh.material !== earth)) continue;
      hookedMeshes.add(mesh);
      const before = mesh.onBeforeRender;
      const after = mesh.onAfterRender;
      mesh.onBeforeRender = function onBeforeRender(this: THREE.Mesh, ...given) {
        const reading = readingGarden;
        if (reading === null || insideGround) {
          before.apply(this, given);
          return;
        }
        reading.mark('garden.before-ground');
        const redrawn = reading.reflection?.redrawn() ?? 0;
        insideGround = true;
        try {
          before.apply(this, given);
        } finally {
          insideGround = false;
        }
        if ((reading.reflection?.redrawn() ?? 0) > redrawn) reading.mark('garden.reflection');
      };
      mesh.onAfterRender = function onAfterRender(this: THREE.Mesh, ...given) {
        if (readingGarden !== null && !insideGround) readingGarden.mark('garden.ground');
        after.apply(this, given);
      };
    }
  }

  /** D158: the one cure of a `settled-heal-…` variant, before its frame's passes. */
  function healBefore(renderer: THREE.WebGLRenderer, frame: CheckFrameScene): void {
    const { water, earth } = frame.ground.materials();
    if (variant === 'settled-heal-uniforms') {
      note(
        `heal:uniforms:${forgetUniformsOf(renderer, water) + forgetUniformsOf(renderer, earth)}`,
      );
    } else if (variant === 'settled-heal-dispose') {
      water.dispose();
      earth.dispose();
      note('heal:dispose');
    } else if (variant === 'settled-heal-camera') {
      note('heal:camera');
    }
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
    cutsHair: variant === 'settled-first-no-nudge' || OWN_HAIR.includes(variant),
    draw(
      renderer: THREE.WebGLRenderer,
      gl: ExpoWebGLRenderingContext,
      frame: CheckFrameScene,
      options?: FrameOptions,
      view?: CheckFrameView,
    ): boolean {
      const record = contextOf(gl);
      const buffer = bufferSize(gl, options);
      if (buffer === null) return false;
      if (isSettled(variant) && record.frames === 0 && !hasSettled(record, view)) return false;
      waitForPreviousFrame(gl, options);
      const composedAt = clock();
      const place = frameOf(record);
      // D161: a change of the camera's frame, stamped now, as the frame is composed.
      const frameKey = frameKeyOf(variant, frame, place.frame);
      if (record.frameKey !== null && frameKey !== record.frameKey) {
        noteFrameChange(record, place.frame);
      }
      record.frameKey = frameKey;
      const wearsHair = view?.hasHair === true || wearsOwnHair(variant, place.frame);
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
      if (variant === 'settled-first-errors') readAroundGround(frame);
      if (place.frame === GARDEN_3D.groundCheck.healFrame) healBefore(renderer, frame);
      // D158: the ground left out of the context's first frame, put back once it is drawn.
      const group = frame.ground.group;
      const hidesGround = variant === 'settled-ground-later' && place.frame === 1 && group.visible;
      if (hidesGround) {
        group.visible = false;
        note('ground-hidden');
      }
      const seenGround = shownGround(frame);
      try {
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
          const putBack = aroundGarden(variant, frame, place.frame);
          readingGarden = { mark, reflection };
          try {
            renderer.render(frame.scene, frame.camera);
          } finally {
            readingGarden = null;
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
      } finally {
        if (hidesGround) group.visible = true;
      }
      gl.endFrameEXP();
      mark('present');
      if (record.times.length < GARDEN_3D.groundCheck.recordedFrames) {
        record.times.push(composedAt - record.startedAt);
        record.reflected.push(
          reflection === undefined ? '?' : reflection.redrawn() > redrawnBefore ? '1' : '0',
        );
        record.grounds.push(seenGround);
        record.kinds.push(frame.ground.inspect?.().kind ?? '?');
        record.anchors.push(anchorText(view));
        record.zooms.push(view === undefined ? '?' : view.zoom.toFixed(3));
        record.buffers.push(`${buffer.width}x${buffer.height}`);
        record.hairs.push(view === undefined ? '?' : wearsHair ? '1' : '0');
      }
      lastDrawn = record;
      return true;
    },
    glSteps: () => ({ watched, errors: [...stepErrors] }),
    errors: () => [...variantErrors],
    framesLine() {
      const held = lastDrawn;
      if (held === null || held.times.length === 0) return null;
      const grounds = held.grounds.join('');
      const hairs = held.hairs.join('');
      const changes = (
        [
          ['kind', held.kinds],
          ['anchor', held.anchors],
          ['zoom', held.zooms],
          ['buf', held.buffers],
        ] as const
      ).flatMap(([name, values]) => {
        const listed = changesOf(values);
        return listed === null ? [] : [`${name}=${listed}`];
      });
      return [
        'frames',
        `variant=${variant}`,
        `ctx=${held.context}`,
        `t0=${seconds(held.startedAt)}`,
        `n=${held.times.length}`,
        `reflect=${held.reflected.join('')}`,
        `t=${held.times.map(seconds).join(',')}`,
        ...(/^\?+$/.test(grounds) ? [] : [`ground=${grounds}`]),
        ...(/^\?+$/.test(hairs) ? [] : [`hair=${hairs}`]),
        ...changes,
      ].join(' ');
    },
    note: (event) => {
      note(event);
    },
    eventsLine() {
      if (journal.length === 0) return null;
      const events = journal.map(
        ({ name, value, at, count }) =>
          `${name}${count > 1 ? `*${count}` : ''}${value === null ? '' : `:${value}`}@${seconds(at)}`,
      );
      return [
        'events',
        `variant=${variant}`,
        `n=${told}`,
        `e=${events.join(',')}`,
        ...(dropped > 0 ? [`dropped=${dropped}`] : []),
      ].join(' ');
    },
  };
}
