/**
 * The 3D garden on its GL view, outside React: the renderer, the scene, the stage shown, the size
 * of the view and the camera's controller. `GardenView3D` creates one and tells it what changed;
 * it draws a frame only then (render on demand: idle, it costs nothing).
 */

import type { ExpoWebGLRenderingContext } from 'expo-gl';
import type * as THREE from 'three';

import { hasPlant } from '@/domain/garden';

import type { GardenStage } from '../garden-picture';
import type { GrowthSegment } from '../growth-motion';
import type { GardenLife } from '../living/life-rules';
import { nextTilt, RESTING_TILT, type Tilt, type TiltState } from '../living/tilt';
import type { SkyState } from '../sky/sky-state';
import {
  closeUpOf,
  DEFAULT_ORBIT,
  frustumOf,
  isDrawableFrame,
  MOCKUP_STAGE,
  type FrameAnchor,
  type Orbit,
  type StageFrame,
} from './camera-rig';
import { GARDEN_3D, HOME_PASSAGE } from './config';
import { FIRST_WATER, WATER_REACH_ALL } from './first-water';
import type { GardenModel } from './garden-model';
import type * as Renderer from './garden-renderer';
import type * as Three from './garden-three';
import { queuesFrames, waitForGlThread } from './gl-thread';
import { pendingGlErrors, type CheckFrames, type GroundDiagnosis } from './ground-check';
import { easeAlong, focusOrbit, shouldGlideOnGrowth } from './glide';
import { GrowthPlayer, type ShownGrowthFrame } from './growth-player';
import type { GrowthRingLook } from './life-three';
import { projectGardenPoint, type ProjectedPoint } from './project-point';
import {
  OrbitController,
  screenFrames,
  type FrameScheduler,
  type ViewSize,
} from './orbit-controller';

export interface GardenSurfaceOptions {
  /**
   * The first frame is on the screen, drawn into a view that has a size: the 3D garden can
   * replace the picture. Never before, so that the picture is never taken away for nothing: on a
   * phone, not while the frame is only queued for expo-gl's GL thread (`confirmFirstFrame`).
   */
  readonly onReady: () => void;
  /** Something failed: the picture stays. */
  readonly onFail: (error: unknown) => void;
  /** Where the picture rests in a taller view. Bottom if not given. */
  readonly anchor?: FrameAnchor;
  /**
   * The home garden: alive (water, wind, the sky's lights, fireflies, leaves, earned birds and
   * butterflies), drawn every frame by one render loop while it is active. Off: drawn only when
   * something changes, as the pictures' garden.
   */
  readonly living?: boolean;
  /**
   * The return glide (maquette-wow, owner's decision of 27 November 2026): a growth to play takes
   * the camera to the plant, which grows one step with a ripple of light; then the camera comes
   * back. A touch interrupts it.
   */
  readonly glides?: boolean;
  /**
   * The plant grows on screen during a glide: the moment for the sound and the haptic, told what
   * the moment is (`GrowthMoment`).
   */
  readonly onGrow?: (moment: GrowthMoment) => void;
  /**
   * The home garden goes back to its angle of rest when its screen or the app comes back in front
   * (D111): a garden left turned or zoomed was found cut by the screen's edges.
   */
  readonly restsOnReturn?: boolean;
  /** A glide starts (true) or ends (false): what floats over the garden can step aside. */
  readonly onGlideChange?: (isGliding: boolean) => void;
  readonly frames?: FrameScheduler;
  /**
   * Told of the native steps (a GL context taken, the GPU falling behind, the context let go),
   * for the journal of the session (diagnostics, D52). Nothing if not given.
   */
  readonly note?: (label: string) => void;
  /**
   * CHECK BUILD ONLY (D153): the screen check reads the ground at its photographs
   * (`diagnoseGround`). Frames drawn with the ground are counted and three.js's shader errors
   * are kept; nothing of it without this.
   */
  readonly diagnosesGround?: boolean;
  /**
   * CHECK BUILD ONLY (D155): what draws the frames in place of `drawFrame`: the frame composed
   * as the launch asked for the experiment on the missing ground (`normal`: the app's way), the
   * GL's errors read after each step of the first frames (`ground-experiment.ts`). Never given
   * in another build. D158: each frame is told the home's frame and the zoom it is drawn with,
   * and they are told what the surface is told and does (`note`): a journal, nothing more.
   */
  readonly checkFrames?: CheckFrames;
  /**
   * Pixels per point of the GL view's buffers (the screen's, capped by `GARDEN_3D.maxPixelRatio`):
   * the size to draw at when expo-gl reports a 0×0 buffer (garden-renderer.ts). None: such a
   * buffer is not drawn into.
   */
  readonly pixelRatio?: () => number;
}

/**
 * What the growth played on screen is, for what is heard and felt with it (D111):
 * - `page`: the element grew with the pages read;
 * - `first-water`: the first page of a garden, its basin fills (« La première eau »);
 * - `water-return`: water runs back into the dry bed of a young garden;
 * - `hizb-done`: an element is finished.
 */
export type GrowthMoment = 'page' | 'first-water' | 'water-return' | 'hizb-done';

/** The longest frame the living garden moves by: back from the background, it does not jump. */
const MAX_LIFE_STEP_S = 0.064;
const MS_PER_SECOND = 1000;
/** The basin, at the garden's centre, on the ground: where the water of the channels leaves from. */
const BASIN: readonly [number, number, number] = [0, 0, 0];
/**
 * The life alone (wind, water, fireflies, light following the tilt) is drawn at 30 frames a
 * second at most (D52): it is slow, and a full-screen frame is the costly part. A frame asked by
 * the camera (the finger, a glide, a settle) or by a growth is drawn at the next screen frame, so
 * that the garden follows the finger 1:1. A little tolerance keeps a 60 Hz screen at every other
 * frame.
 */
export const LIFE_FRAME_MS = 1000 / 30 - 4;
/**
 * How long water held for the drop of a return glide waits before it comes by itself, should the
 * glide never start (the garden needs its first frame and its memory first).
 */
export const DROP_WAIT_MS = 1500;
/**
 * The shadows follow the tilted sun, but are drawn again only when it moved enough to show
 * (metres) and at most this often (ms): a shadow map is the costly part of a frame.
 */
const TILT_SHADOW = { minMove: 0.25, minIntervalMs: 66 } as const;
/**
 * A frame that waited this long for the GL thread to finish the previous one (garden-renderer.ts,
 * `waitForPreviousFrame`) means the GPU no longer keeps up: worth a line in the journal of the
 * session (D52), at most once per `noteEveryMs`, with the longest wait since the last line.
 */
export const GPU_BEHIND = { waitMs: 50, noteEveryMs: 5000 } as const;

/**
 * Told, once the camera has reached the growing plant, where it stands on screen (points from the
 * view's top left); calls `proceed` when the drop has landed on it, and the plant grows.
 */
export type GlideDropListener = (plant: { x: number; y: number }, proceed: () => void) => void;

/**
 * Where the growing plant (null when nothing grows) and the fountain stand on the view, in points
 * from its top left (home design B: the callout pinned to the plant).
 */
export interface GardenAnchors {
  readonly growth: ProjectedPoint | null;
  readonly centre: ProjectedPoint;
}

/**
 * Told where the plant and the fountain stand: by the surface after each frame that moved them,
 * and by `GardenView3D` from the still picture before the first frame. `null`: no anchor known.
 */
export type GardenAnchorListener = (anchors: GardenAnchors | null) => void;

/** Whether two anchors are within `GARDEN_3D.anchorStep` of each other. */
function samePoint(a: ProjectedPoint | null, b: ProjectedPoint | null): boolean {
  if (a === null || b === null) return a === b;
  const step = GARDEN_3D.anchorStep;
  return Math.abs(a.x - b.x) < step && Math.abs(a.y - b.y) < step && a.isInFront === b.isInFront;
}

/** A frame that can be moved smoothly: a stage frame, the first guess for `'stage'`, else none. */
function stageFrameOf(anchor: FrameAnchor): StageFrame | null {
  if (anchor === 'stage') return MOCKUP_STAGE;
  return typeof anchor === 'object' ? anchor : null;
}

interface Glide {
  /** Where the camera was: it comes back there. */
  readonly from: Orbit;
  readonly segments: readonly GrowthSegment[];
  phase: 'to' | 'drop' | 'grow' | 'hold' | 'back';
  /** The wait between the growth and the way back. */
  holdFrame: number | null;
}

/**
 * three.js is loaded with the first GL context, not with the app: a screen without a 3D garden
 * (and the tests, which have no GL) never runs its code.
 */
function engineModules(): { renderer: typeof Renderer; three: typeof Three } {
  return {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    renderer: require('./garden-renderer') as typeof Renderer,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    three: require('./garden-three') as typeof Three,
  };
}

interface Engine {
  readonly gl: ExpoWebGLRenderingContext;
  readonly renderer: THREE.WebGLRenderer;
  readonly three: Three.GardenThree;
  readonly drawFrame: typeof Renderer.drawFrame;
}

export class GardenSurface {
  readonly controller: OrbitController;
  private engine: Engine | null = null;
  private size: ViewSize = { width: 0, height: 0 };
  private stage: GardenStage | null = null;
  private motionReduced = false;
  private onUse: () => void = () => undefined;
  private failed = false;
  /** A frame drawn into a buffer with a size is on the screen, and `onReady` has been told. */
  private hasDrawnFrame = false;
  /**
   * The first frame is queued for the GL thread and not known to be drawn yet: the wait for it,
   * at the next screen frame. No other frame is queued behind it meanwhile.
   */
  private firstFrame: { frame: number | null; readonly queuedAt: number } | null = null;
  /** The element growing on screen, and how far: what the player or `setGrowth` last said. */
  private growth: ShownGrowthFrame | null = null;
  /**
   * A growth is about to play: the stage is shown as during it (`shownStage`), so that the plant of
   * a hizb just finished is there to be looked at (D122).
   */
  private isStartingGrowth = false;
  private readonly player: GrowthPlayer;
  private readonly frames: FrameScheduler;
  /** The screen is in front and the app in the foreground: the living garden may move. */
  private isActive = true;
  /** The render loop of the living garden, while it runs. */
  private loopFrame: number | null = null;
  private lastLoopTime = 0;
  /** Something other than the life changed (the camera, a growth): draw at the next frame. */
  private wantsFrame = false;
  /** Seconds of life: the wind, the water, the fireflies. */
  private lifeTime = 0;
  private sky: SkyState | null = null;
  private life: GardenLife | null = null;
  private plan: boolean | readonly boolean[] = false;
  private growthRingLook: GrowthRingLook = 'pulse';
  private growthRingPlace: Three.GrowthRingPlace = 'growth';
  private ground: Three.GroundShown = 'none';
  /** CHECK BUILD (D153, `diagnosesGround`): what the check reads of the ground. */
  private groundWatch = {
    frames: 0,
    since: null as number | null,
    lastWaitMs: null as number | null,
  };
  private readonly shaderErrors: string[] = [];
  private sunPlace: number | null = null;
  private waterMood: Three.WaterMood = 'running';
  /**
   * Water came back to the dry bed of a young garden (D111): `held`, the bed stays dry until the
   * drop of the return glide lands (or `withoutDropMs` without one); then it runs back.
   */
  private waterReturn: 'none' | 'held' = 'none';
  /** A wait counted in frames (`after`): the water arriving without a glide. */
  private arrival: { readonly to: ShownGrowthFrame | null; frame: number | null } | null = null;
  /** The water fading in (Reduce Motion), while it does. */
  private waterFade: { frame: number | null } | null = null;
  /**
   * The first day told by the home (D150): a stage shown in place of the state's while the finger
   * runs along the thread of time, without a React render per hizb; and the lake arriving.
   */
  private storyStage: GardenStage | null = null;
  private groundSpread: { frame: number | null } | null = null;
  /** The garden was away (its screen behind another, the app in the background). */
  private wasAway = false;
  /**
   * It is gliding back to rest: a growth that plays meanwhile comes back to rest too, not to
   * where the camera happened to be on the way. A finger on the garden ends it.
   */
  private isGoingToRest = false;
  private glide: Glide | null = null;
  /** The latest tilt measured by the phone, or null without a sensor; and the filtered tilt. */
  private tiltSample: Tilt | null = null;
  private tilt: TiltState = RESTING_TILT;
  private lastTiltShadow = 0;
  /** Where the camera was before it went to look at the growing plant, while it looks. */
  private lookingFrom: Orbit | null = null;
  /** Where the camera was before the passage to a friend's garden turned it. */
  private passingFrom: Orbit | null = null;
  private onGrow: ((moment: GrowthMoment) => void) | undefined;
  private onGlideChange: ((isGliding: boolean) => void) | undefined;
  /**
   * Arrived at the plant, before it grows (v3, the drop that comes home): told where the plant
   * stands on screen, it calls `proceed` when the drop lands. Absent: the plant grows at once.
   */
  private beforeGrow: GlideDropListener | undefined;
  /** Contemplating the garden (v3): where the camera and the frame were, to come back to. */
  private contemplation: { readonly from: Orbit; readonly anchor: FrameAnchor } | null = null;
  /**
   * The frame of the contemplated garden (« l'île entière », point 6): the island in the screen
   * under its safe area, over the signature. Null until measured: contemplating keeps the frame.
   */
  private contemplateAnchor: FrameAnchor | null = null;
  /** The frame moving from one stage frame to another, while it moves. */
  private anchorTween: {
    readonly from: StageFrame;
    readonly to: StageFrame;
    readonly start: number;
    readonly ms: number;
    frame: number | null;
  } | null = null;
  /**
   * Set when the view goes. A GL context that arrives later (expo-gl calls `onContextCreate`
   * from the native side, possibly after the screen closed) is never drawn into: the native
   * context goes with its view, and a call into a context that is gone ends the app.
   */
  private isDisposed = false;
  /** The longest wait for the GL thread not yet noted, and when the last one was. */
  private longestWait = 0;
  private lastWaitNote = Number.NEGATIVE_INFINITY;
  private readonly onWait = (ms: number) => this.noteWait(ms);
  private hasNotedEmptyBuffer = false;
  private hasNotedRefusedCamera = false;
  /** Where the picture's frame rests: given at first, measured again for the home garden. */
  private frameAnchor: FrameAnchor;
  /** Who is told where the plant and the fountain stand (the home callout), and what it was told. */
  private anchorListener: GardenAnchorListener | undefined;
  private toldAnchors: GardenAnchors | null = null;

  constructor(private readonly options: GardenSurfaceOptions) {
    this.frameAnchor = options.anchor ?? 'bottom';
    this.frames = options.frames ?? screenFrames;
    this.onGrow = options.onGrow;
    this.onGlideChange = options.onGlideChange;
    this.player = new GrowthPlayer({
      frames: options.frames,
      onFrame: (frame) => this.showGrowthFrame(frame),
      // The stage takes the finished plant back.
      onDone: () => this.refresh(),
    });
    this.controller = new OrbitController({
      size: () => this.size,
      onChange: () => this.draw(),
      onUse: () => this.onUse(),
      isMotionReduced: () => this.motionReduced,
      anchor: () => this.frameAnchor,
      onFingerDown: () => {
        this.isGoingToRest = false;
        this.interruptGlide();
        this.stopLooking();
        this.cancelPassage();
      },
      // The camera's extremes in the journal (D92): a native end right after one says so.
      onZoomExtreme: (extreme) =>
        this.options.note?.(
          extreme.side === 'max'
            ? `3D garden: pinch released past the maximum (zoom ${extreme.zoom.toFixed(2)}, max ${extreme.limit.toFixed(2)})`
            : `3D garden: pinch released under the rest (zoom ${extreme.zoom.toFixed(2)}, min ${extreme.limit.toFixed(2)})`,
        ),
      frames: options.frames,
    });
  }

  setMotionReduced(isReduced: boolean): void {
    this.motionReduced = isReduced;
    this.updateLoop();
  }

  /**
   * The screen is in front and the app in the foreground (true), or not: the render loop stops,
   * and a glide in progress ends at once.
   */
  setActive(isActive: boolean): void {
    const comesBack = isActive && !this.isActive;
    this.isActive = isActive;
    if (!isActive) {
      this.finishGlideAtOnce();
      if (this.lookingFrom !== null) this.controller.jumpTo(this.lookingFrom);
      this.stopLooking();
      this.wasAway = true;
    }
    if (comesBack) this.returnToRest();
    this.updateLoop();
  }

  /**
   * Back in front, the home garden goes back to its angle of rest (D111; the owner's phone showed
   * a slab left turned, cut by the screen): never while it is looked at, only on the way back.
   * Gliding when the garden is on screen at once (the app comes back: `settleTo`, the way a
   * release does, which any touch interrupts); at once when its picture shows first (the tab
   * comes back: the picture is at rest, and the 3D garden must replace it without a jump) and
   * with Reduce Motion. A contemplated garden is left as it turns.
   */
  private returnToRest(): void {
    if (this.options.restsOnReturn !== true || !this.wasAway) return;
    this.wasAway = false;
    if (this.contemplation !== null) return;
    // The passage to a friend's garden comes back to rest too, not to where it turned from.
    if (this.passingFrom !== null) this.passingFrom = DEFAULT_ORBIT;
    if (this.motionReduced || this.engine === null || !this.hasDrawnFrame) {
      this.controller.jumpTo(DEFAULT_ORBIT);
    } else {
      this.isGoingToRest = true;
      this.controller.settleTo(DEFAULT_ORBIT);
    }
  }

  /** Who is told of the return glide: the plant grows (feedback), the glide starts or ends. */
  setGlideListeners(listeners: {
    readonly onGrow?: (moment: GrowthMoment) => void;
    readonly onGlideChange?: (isGliding: boolean) => void;
    readonly beforeGrow?: GlideDropListener;
  }): void {
    this.onGrow = listeners.onGrow;
    this.onGlideChange = listeners.onGlideChange;
    this.beforeGrow = listeners.beforeGrow;
  }

  /** Whether the render loop of the living garden runs: for the tests and the screen check. */
  get isLooping(): boolean {
    return this.loopFrame !== null;
  }

  /**
   * Draws the garden as it is now and returns once that frame is on the screen (it waits for
   * expo-gl's GL thread; nothing to wait for in a browser). For the screen check, which
   * photographs right after (D117): a garden whose clock is held draws nothing by itself.
   */
  settle(): void {
    const engine = this.engine;
    if (engine === null || this.isDisposed) return;
    this.drawNow();
    try {
      waitForGlThread(engine.gl);
    } catch (error) {
      this.fail(error);
    }
  }

  /**
   * Whether the garden is on the screen and nothing moves in it but its life (the wind, the
   * water): no glide, no growth playing, no water arriving, no frame or trace changing, the camera
   * still. The screen check photographs the garden then (D117); nothing else reads it.
   */
  get isAtRest(): boolean {
    return (
      this.hasDrawnFrame &&
      this.glide === null &&
      this.lookingFrom === null &&
      this.passingFrom === null &&
      this.arrival === null &&
      this.waterFade === null &&
      this.groundSpread === null &&
      this.anchorTween === null &&
      this.waterReturn === 'none' &&
      !this.player.isPlaying &&
      !this.controller.isMoving &&
      this.engine?.three.isAnimating() !== true &&
      this.engine?.three.isRippling() !== true
    );
  }

  /**
   * CHECK BUILD ONLY (D158): what the surface is told and does, for the check's journal; the event
   * is written only when the check's frames are there.
   */
  private noteCheck(event: () => string): void {
    const frames = this.options.checkFrames;
    if (frames !== undefined) frames.note(event());
  }

  /** The sky of the hour: its light on the garden, its lights behind it. */
  setSky(sky: SkyState): void {
    this.noteCheck(() => `sky:${sky.night.toFixed(2)}`);
    this.sky = sky;
    const engine = this.engine;
    if (engine === null) return;
    try {
      if (engine.three.setSky(sky)) engine.renderer.shadowMap.needsUpdate = true;
      this.draw();
    } catch (error) {
      this.fail(error);
    }
  }

  /**
   * The phone's tilt from gravity (`gravityTilt`), or null when the sensor stops: the light
   * follows it in the render loop, smoothed (tilt.ts).
   */
  setTiltSample(sample: Tilt | null): void {
    this.tiltSample = sample;
  }

  /** The filtered tilt the light follows: for the tests and the screen check. */
  get shownTilt(): Tilt {
    return this.tilt.tilt;
  }

  /** What lives in the garden. */
  setLife(life: GardenLife): void {
    this.life = life;
    this.engine?.three.setLife(life);
  }

  /** Something of the scene eases in the frames of the render loop, seen: not at once. */
  private get eases(): boolean {
    return this.loopFrame !== null && this.hasDrawnFrame;
  }

  /**
   * The gold plan on the earth (rapport 4.5; D111): all of it, none, or which of its loops
   * (`earthPlanShown`). A trace that goes while the garden is seen fades; drawn at the next frame.
   */
  setPlan(shown: boolean | readonly boolean[]): void {
    const same =
      typeof shown === 'boolean' || typeof this.plan === 'boolean'
        ? shown === this.plan
        : shown.length === this.plan.length && shown.every((is, k) => is === this.planAt(k));
    if (same) return;
    this.plan = typeof shown === 'boolean' ? shown : [...shown];
    const engine = this.engine;
    if (engine === null) return;
    engine.three.setPlan(this.plan, this.eases);
    this.draw();
  }

  private planAt(index: number): boolean {
    return typeof this.plan === 'boolean' ? this.plan : this.plan[index] === true;
  }

  /**
   * The place the island rests in (D142): the lake, the dry earth of a thirst, the bare earth of
   * the first day, or none for a garden that is not the home's. Drawn at the next frame.
   */
  setGround(ground: Three.GroundShown): void {
    if (this.ground === ground) return;
    this.noteCheck(() => `ground:${ground}`);
    this.ground = ground;
    this.restartGroundWatch();
    const engine = this.engine;
    if (engine === null) return;
    engine.three.setGround(ground);
    this.draw();
  }

  /** Where the interface draws the sun across the screen, for the lake's own path (D142). */
  setSunPlace(place: number | null): void {
    if (this.sunPlace === place) return;
    this.noteCheck(() => `sun:${place === null ? 'none' : place.toFixed(3)}`);
    this.sunPlace = place;
    const engine = this.engine;
    if (engine === null) return;
    engine.three.setSunPlace(place);
    this.draw();
  }

  /** Where the ring of light is: on what grows, or on the basin (D111). */
  setGrowthRingPlace(place: Three.GrowthRingPlace): void {
    if (this.growthRingPlace === place) return;
    this.growthRingPlace = place;
    const engine = this.engine;
    if (engine === null) return;
    engine.three.setGrowthRingPlace(place);
    this.draw();
  }

  /** The water of the day (D111): eased while the garden is seen, at once otherwise. */
  setWaterMood(mood: Three.WaterMood): void {
    if (this.waterMood === mood) return;
    this.waterMood = mood;
    const engine = this.engine;
    if (engine === null) return;
    engine.three.setWaterMood(mood, this.eases);
    this.draw();
  }

  /** A wave of light across the gold plan, from the basin (the first goal reached: D111). */
  wavePlan(): void {
    if (this.motionReduced || this.loopFrame === null) return;
    this.engine?.three.wavePlan(this.lifeTime);
  }

  /** How the ring of light on the growing plant shows (D90): drawn at the next frame. */
  setGrowthRingLook(look: GrowthRingLook): void {
    if (this.growthRingLook === look) return;
    this.growthRingLook = look;
    const engine = this.engine;
    if (engine === null) return;
    engine.three.setGrowthRingLook(look);
    this.draw();
  }

  /**
   * Told, after a frame is drawn, where the growing plant and the
   * fountain stand, only when one of them moved (the camera, the frame, the view, the plant). The
   * projection is a few multiplications on the camera of the frame just drawn: no GL, no extra
   * frame (D52, D57).
   */
  setAnchorListener(listener: GardenAnchorListener | undefined): void {
    this.anchorListener = listener;
    this.toldAnchors = null;
    if (listener !== undefined) this.draw();
  }

  /**
   * Someone else told the listener where to pin (the still picture, before the first frame): the
   * next frame drawn tells again, even if nothing moved since the last one.
   */
  retellAnchors(): void {
    this.toldAnchors = null;
    if (this.anchorListener !== undefined) this.draw();
  }

  private tellAnchors(engine: Engine): void {
    const listener = this.anchorListener;
    if (listener === undefined) return;
    const view = this.size;
    const focus = engine.three.growthFocus();
    const orbit = this.controller.orbit;
    const anchors: GardenAnchors = {
      growth: focus === null ? null : projectGardenPoint(orbit, this.frameAnchor, view, focus),
      centre: projectGardenPoint(orbit, this.frameAnchor, view, GARDEN_3D.centreAnchor),
    };
    const told = this.toldAnchors;
    if (
      told !== null &&
      samePoint(told.growth, anchors.growth) &&
      samePoint(told.centre, anchors.centre)
    ) {
      return;
    }
    this.toldAnchors = anchors;
    listener(anchors);
  }

  setOnUse(onUse: () => void): void {
    this.onUse = onUse;
  }

  setSize(size: ViewSize): void {
    this.noteCheck(() => `size:${size.width}x${size.height}`);
    this.size = size;
    this.tellView();
    this.draw();
  }

  /** The view in points and in pixels: the sky's lights and the fireflies keep their size. */
  private tellView(): void {
    const engine = this.engine;
    if (engine === null || this.size.width === 0) return;
    const ratio =
      engine.gl.drawingBufferWidth > 0
        ? engine.gl.drawingBufferWidth / this.size.width
        : (this.options.pixelRatio?.() ?? 1);
    this.noteCheck(() => `view:${this.size.width}x${this.size.height}`);
    engine.three.setView(this.size.width, this.size.height, ratio);
  }

  /**
   * The buffer's size from the view, only for a context whose buffer expo-gl reports as 0×0
   * (noted once in the journal: it would explain a garden that never replaces its picture).
   */
  private fallbackSize(engine: Engine): { width: number; height: number } | undefined {
    if (engine.gl.drawingBufferWidth > 0 && engine.gl.drawingBufferHeight > 0) return undefined;
    const ratio = this.options.pixelRatio?.();
    if (ratio === undefined || ratio <= 0) return undefined;
    if (!this.hasNotedEmptyBuffer) {
      this.hasNotedEmptyBuffer = true;
      this.options.note?.('3D garden: expo-gl reports a 0×0 buffer; drawing at the view size');
    }
    return {
      width: Math.round(this.size.width * ratio),
      height: Math.round(this.size.height * ratio),
    };
  }

  /** The GL context is there: builds the scene of `model` and draws its first frame. */
  attach(gl: ExpoWebGLRenderingContext, model: GardenModel): void {
    if (this.failed || this.isDisposed) return;
    // A second context for the same view (its surface was made again): the first one is let go.
    this.forgetFirstFrame();
    this.releaseEngine();
    this.options.note?.(
      `3D garden: GL context (${this.options.living === true ? 'living' : 'still'})`,
    );
    this.noteCheck(() => 'ctx');
    try {
      const modules = engineModules();
      const renderer = modules.renderer.createGardenRenderer(gl);
      const three = modules.three.buildGardenThree(model);
      const stage = this.shownStage();
      if (stage !== null) {
        three.showStage(stage);
        this.noteCheck(() => `stage:${stage.count}-${stage.water}-${stage.foliage}`);
      }
      three.showGrowth(this.growth);
      const isLiving = this.options.living === true;
      three.setLiving(isLiving);
      if (isLiving && this.sky !== null) three.setSky(this.sky);
      if (isLiving && this.life !== null) three.setLife(this.life);
      three.setPlan(this.plan);
      three.setGround(this.ground);
      three.setSunPlace(this.sunPlace);
      three.setGrowthRingLook(this.growthRingLook);
      three.setGrowthRingPlace(this.growthRingPlace);
      three.setWaterMood(this.waterMood);
      if (this.waterReturn === 'held') this.holdWater(three);
      this.engine = { gl, renderer, three, drawFrame: modules.renderer.drawFrame };
      if (this.options.diagnosesGround === true) this.watchShaders(renderer);
      this.restartGroundWatch();
      this.tellView();
      // Ready is told by the first frame that really draws, now or when the view has its size.
      this.draw();
      this.updateLoop();
    } catch (error) {
      this.fail(error);
    }
  }

  /** A new stage: new ranges, new colours, and the shadows drawn again. */
  /**
   * D150: a stage shown in place of the state's (the thread of time), or null for the state's
   * own. Drawn at the next frame; nothing moves but what the stage shows.
   */
  previewStage(stage: GardenStage | null): void {
    const before = this.storyStage;
    if (
      before === stage ||
      (before !== null &&
        stage !== null &&
        before.count === stage.count &&
        before.water === stage.water &&
        before.foliage === stage.foliage)
    ) {
      return;
    }
    this.storyStage = stage;
    this.refresh();
  }

  /** D150: the 3D garden has drawn a frame (it starts only once the entrance is gone, D149). */
  get isDrawn(): boolean {
    return this.engine !== null && this.hasDrawnFrame;
  }

  /**
   * D150: the story is back at day one: no stage of its own, no growth played in place (the
   * first water it showed goes, as the person's own garden has none yet).
   */
  endStory(): void {
    this.storyStage = null;
    this.player.stop();
    if (this.groundSpread !== null && this.groundSpread.frame !== null)
      this.frames.cancel(this.groundSpread.frame);
    this.groundSpread = null;
    this.engine?.three.setGroundSpread({ reach: WATER_REACH_ALL, shown: 1 });
    this.showGrowthFrame(null);
  }

  /**
   * D150: plays a growth where the garden stands, without the camera's glide (the first water of
   * the first day fills the channels in the home's own frame), then calls `onPlayed`. With Reduce
   * Motion, the end of the growth arrives in a fade.
   */
  playInPlace(segments: readonly GrowthSegment[], maxMs: number, onPlayed: () => void): void {
    this.finishGlideAtOnce();
    this.cancelArrival();
    const last = segments[segments.length - 1];
    if (last === undefined) {
      onPlayed();
      return;
    }
    if (this.motionReduced || this.engine === null) {
      this.player.stop();
      this.showGrowthFrame({ hizb: last.hizb, growth: last.to });
      if (this.engine !== null) this.fadeWaterIn();
      onPlayed();
      return;
    }
    this.player.play(segments, { maxMs, onPlayed });
  }

  /**
   * D150: the lake arrives on the bare earth, spreading from the island in `ms` (on the strong
   * ease-out of the app's motion tokens), or in a fade with Reduce Motion; `onDone` when whole.
   * The ground must already be the lake (`setGround('lake')`).
   */
  spreadGround(ms: number, ease: (t: number) => number, onDone: () => void): void {
    if (this.groundSpread !== null && this.groundSpread.frame !== null)
      this.frames.cancel(this.groundSpread.frame);
    const engine = this.engine;
    if (engine === null) {
      this.groundSpread = null;
      onDone();
      return;
    }
    const { from, to } = GARDEN_3D.lake.spread;
    const reduced = this.motionReduced;
    const duration = reduced ? FIRST_WATER.reducedFadeMs : ms;
    const run = { frame: null as number | null };
    this.groundSpread = run;
    const start = this.frames.now();
    const step = (time: number) => {
      if (this.groundSpread !== run) return;
      const k = Math.min(1, (time - start) / duration);
      const done = k >= 1;
      try {
        this.engine?.three.setGroundSpread(
          done
            ? { reach: WATER_REACH_ALL, shown: 1 }
            : reduced
              ? { reach: WATER_REACH_ALL, shown: k }
              : { reach: from + (to - from) * ease(k), shown: 1 },
        );
      } catch (error) {
        this.fail(error);
        return;
      }
      this.draw();
      if (done) {
        this.groundSpread = null;
        onDone();
        return;
      }
      run.frame = this.frames.request(step);
    };
    engine.three.setGroundSpread(
      reduced ? { reach: WATER_REACH_ALL, shown: 0 } : { reach: from, shown: 1 },
    );
    run.frame = this.frames.request(step);
  }

  setStage(stage: GardenStage): void {
    const before = this.stage;
    this.stage = stage;
    // Water comes back to the dry bed of a young garden (D111): it will run back from the basin.
    if (
      this.options.living === true &&
      before !== null &&
      before.water === 0 &&
      stage.water > 0 &&
      before.count >= 1 &&
      !hasPlant(stage.count)
    ) {
      this.waterReturn = 'held';
      if (this.engine !== null) this.holdWater(this.engine.three);
      // Without a drop to wait for (nothing grows, the glide never starts), it comes by itself.
      this.arriveAfter(null, DROP_WAIT_MS, () => {
        if (this.glide === null) this.letWaterReturn();
      });
    }
    this.refresh();
  }

  /** The bed stays dry: no reach with motion, not shown with Reduce Motion (it will fade in). */
  private holdWater(three: Three.GardenThree): void {
    if (this.motionReduced) three.setWaterShown(0);
    else three.holdWater();
  }

  /** The held water comes: running from the basin, or in a fade with Reduce Motion. */
  private letWaterReturn(): void {
    if (this.waterReturn !== 'held') return;
    this.waterReturn = 'none';
    this.cancelArrival();
    const three = this.engine?.three;
    if (three === undefined) return;
    if (this.motionReduced || this.loopFrame === null) {
      three.showAllWater();
      this.fadeWaterIn();
    } else {
      three.returnWater(this.lifeTime);
    }
    this.onGrow?.('water-return');
    this.draw();
  }

  /** Calls `then` once `ms` have passed, counted in frames; one wait at a time. */
  private arriveAfter(to: ShownGrowthFrame | null, ms: number, then: () => void): void {
    this.cancelArrival();
    const arrival = { to, frame: null as number | null };
    this.arrival = arrival;
    const start = this.frames.now();
    const wait = (time: number) => {
      if (this.arrival !== arrival) return;
      if (time - start < ms) {
        arrival.frame = this.frames.request(wait);
        return;
      }
      this.arrival = null;
      then();
    };
    arrival.frame = this.frames.request(wait);
  }

  private cancelArrival(): void {
    if (this.arrival !== null && this.arrival.frame !== null)
      this.frames.cancel(this.arrival.frame);
    this.arrival = null;
  }

  /** The water arrives in a short fade (Reduce Motion: no advance; apple-design § 14). */
  private fadeWaterIn(): void {
    if (this.waterFade !== null && this.waterFade.frame !== null)
      this.frames.cancel(this.waterFade.frame);
    const fade = { frame: null as number | null };
    this.waterFade = fade;
    const start = this.frames.now();
    const step = (time: number) => {
      if (this.waterFade !== fade) return;
      const k = Math.min(1, (time - start) / FIRST_WATER.reducedFadeMs);
      try {
        this.engine?.three.setWaterShown(k);
      } catch (error) {
        this.fail(error);
        return;
      }
      this.draw();
      if (k >= 1) {
        this.waterFade = null;
        return;
      }
      fade.frame = this.frames.request(step);
    };
    this.engine?.three.setWaterShown(0);
    fade.frame = this.frames.request(step);
  }

  /**
   * The element of the hizb in progress, shown at once at its growth (or nothing). A growth
   * playing towards the same place goes on; any other stops.
   */
  setGrowth(growth: ShownGrowthFrame | null): void {
    // The same growth asked again while the camera glides to play it: the glide goes on.
    const glidesTo = this.glide?.segments[this.glide.segments.length - 1];
    if (
      glidesTo !== undefined &&
      growth !== null &&
      glidesTo.hizb === growth.hizb &&
      glidesTo.to === growth.growth
    ) {
      return;
    }
    this.finishGlideAtOnce();
    const destination = this.player.destination;
    if (
      destination !== null &&
      growth !== null &&
      destination.hizb === growth.hizb &&
      destination.to === growth.growth
    ) {
      return;
    }
    // The same growth asked again while its water waits to arrive (Reduce Motion): it goes on.
    const arriving = this.arrival?.to ?? null;
    if (
      arriving !== null &&
      growth !== null &&
      arriving.hizb === growth.hizb &&
      arriving.growth === growth.growth
    ) {
      return;
    }
    if (arriving !== null) this.cancelArrival();
    this.player.stop();
    this.showGrowthFrame(growth);
  }

  /**
   * The growth to show without playing it (Reduce Motion: no glide, no drop, no advance). The
   * first water of a garden still arrives in front of the person (D111): `reducedDelayMs` after
   * the garden is in front again, in a fade of `reducedFadeMs`, with its sound and its haptic
   * (D48: the setting does not touch the sounds). Any other growth is shown at once.
   */
  settleGrowth(segments: readonly GrowthSegment[]): void {
    const first = segments[0];
    const last = segments[segments.length - 1];
    if (first === undefined || last === undefined) return;
    const final: ShownGrowthFrame = { hizb: last.hizb, growth: last.to };
    this.finishGlideAtOnce();
    this.player.stop();
    this.cancelArrival();
    // Built at its start, so that the scene says what it is.
    this.showGrowthFrame({ hizb: first.hizb, growth: first.from });
    const isFirstWater =
      this.options.living === true &&
      segments.length === 1 &&
      first.from === 0 &&
      this.engine?.three.growsFirstWater() === true;
    if (!isFirstWater) {
      this.showGrowthFrame(final);
      return;
    }
    this.arriveAfter(final, FIRST_WATER.reducedDelayMs, () => {
      this.showGrowthFrame(final);
      this.fadeWaterIn();
      this.onGrow?.('first-water');
    });
  }

  /**
   * Plays a growth (growth-motion.ts `growthSegments`), drawn frame by frame. On the home garden,
   * the camera first glides to the plant (`shouldGlideOnGrowth`).
   */
  playGrowth(segments: readonly GrowthSegment[]): void {
    this.finishGlideAtOnce();
    const first = segments[0];
    // The plant is built at its starting growth, so that the camera knows where it stands: with
    // the stage as during the growth, also when its hizb is already counted as finished (D122).
    this.isStartingGrowth = true;
    if (first !== undefined) this.showGrowthFrame({ hizb: first.hizb, growth: first.from });
    const growthFocus = this.engine?.three.growthFocus() ?? null;
    // Water coming back to a young garden's dry bed runs from the basin to the four ends (D111):
    // the camera looks at the basin, from as far as for the first hizb's water (D119).
    const bringsWaterBack = this.waterReturn === 'held';
    const focus = bringsWaterBack && growthFocus !== null ? BASIN : growthFocus;
    const glides = shouldGlideOnGrowth({
      segments: segments.length,
      isMotionReduced: this.motionReduced,
      isEnabled: this.options.glides === true && this.isActive && this.hasSize,
      hasFocus: focus !== null,
    });
    if (!glides || focus === null) {
      this.player.play(segments);
      this.isStartingGrowth = false;
      return;
    }
    this.isStartingGrowth = false;
    const from = this.isGoingToRest ? DEFAULT_ORBIT : this.controller.orbit;
    this.isGoingToRest = false;
    const glide: Glide = { from, segments, phase: 'to', holdFrame: null };
    this.glide = glide;
    this.onGlideChange?.(true);
    // A plant is looked at close; the first hizb's water, which is the whole cross, from far
    // enough to see it run (D117), and so is the water that comes back to a dry bed (D119).
    const zoom =
      bringsWaterBack || this.engine?.three.growsFirstWater() === true
        ? GARDEN_3D.glide.waterZoom
        : GARDEN_3D.glide.zoom * closeUpOf(this.anchor);
    const target = focusOrbit(from, focus, this.size.width / this.size.height, this.anchor, zoom);
    const { toMs, easeInOut } = GARDEN_3D.glide;
    this.controller.glideTo(target, toMs, easeInOut, () => this.growDuringGlide(glide));
  }

  private get hasSize(): boolean {
    return this.size.width > 0 && this.size.height > 0;
  }

  /** The frame the picture rests in, as it is drawn now: for the tests and the screen check. */
  get shownAnchor(): FrameAnchor {
    return this.frameAnchor;
  }

  private get anchor(): FrameAnchor {
    return this.frameAnchor;
  }

  /**
   * The home garden's frame for this screen (`stageFrameFor`): measured once the glass around it
   * has its size. Drawn again at once; a glide in progress keeps going from where it is.
   */
  /**
   * The frame of the contemplated garden, measured (`stageFrameFor` on the contemplated screen).
   * Measured again while contemplating, the frame goes there in the time the move had left.
   */
  setContemplateAnchor(anchor: FrameAnchor | null): void {
    this.contemplateAnchor = anchor;
    if (this.contemplation === null || anchor === null) return;
    const tween = this.anchorTween;
    const left = tween === null ? 0 : Math.max(0, tween.start + tween.ms - this.frames.now());
    this.tweenAnchor(anchor, this.motionReduced ? 0 : left);
  }

  /**
   * `glides`: the way the garden rests changed in front of the person (the whole island, then the
   * close garden: D111): the frame moves there in `framing.changeMs` instead of jumping, unless
   * the garden is not seen or motion is reduced.
   */
  setAnchor(anchor: FrameAnchor, glides = false): void {
    this.noteCheck(() =>
      typeof anchor === 'object'
        ? `anchor:${anchor.widthShare.toFixed(3)}/${anchor.centerYShare.toFixed(3)}`
        : `anchor:${anchor}`,
    );
    // Measured again while the garden is contemplated: it is where the frame comes back to.
    if (this.contemplation !== null) {
      this.contemplation = { ...this.contemplation, anchor };
      return;
    }
    const isSeen = this.isActive && this.hasDrawnFrame && !this.motionReduced;
    this.tweenAnchor(anchor, glides && isSeen ? GARDEN_3D.framing.changeMs : 0);
  }

  /**
   * Arrived at the plant. With a drop to wait for (v3), the plant grows when the drop lands: the
   * camera has put the plant at the middle of the screen's width, at `glide.focusY` of its height.
   */
  private growDuringGlide(glide: Glide): void {
    if (this.glide !== glide) return;
    const before = this.beforeGrow;
    if (before === undefined) {
      this.growNow(glide);
      return;
    }
    glide.phase = 'drop';
    before({ x: this.size.width / 2, y: this.size.height * GARDEN_3D.glide.focusY }, () =>
      this.growNow(glide),
    );
  }

  /** It grows one step, with a ripple of light, then the camera goes back. */
  private growNow(glide: Glide): void {
    if (this.glide !== glide || glide.phase === 'grow') return;
    glide.phase = 'grow';
    const three = this.engine?.three;
    const moment = this.momentOf(glide.segments);
    // The ripple is where the drop fell: on the basin when the water comes back from it (D119).
    if (moment === 'water-return') three?.rippleAtCentre(this.lifeTime);
    else three?.rippleAtGrowth(this.lifeTime);
    // The first water and a finished element send a wave of light across the gold plan.
    if (moment === 'first-water' || moment === 'hizb-done') three?.wavePlan(this.lifeTime);
    if (this.waterReturn === 'held') {
      this.waterReturn = 'none';
      this.cancelArrival();
      three?.returnWater(this.lifeTime);
    }
    this.onGrow?.(moment);
    this.player.play(glide.segments, {
      maxMs: GARDEN_3D.glide.growMaxMs,
      onPlayed: () => this.holdThenReturn(glide),
    });
  }

  /** What the growth about to play is (`GrowthMoment`), by what the person will see. */
  private momentOf(segments: readonly GrowthSegment[]): GrowthMoment {
    if (this.waterReturn === 'held') return 'water-return';
    if (segments.some((segment) => segment.to === 1)) return 'hizb-done';
    const first = segments[0];
    if (first !== undefined && first.from === 0 && this.engine?.three.growsFirstWater() === true) {
      return 'first-water';
    }
    return 'page';
  }

  private holdThenReturn(glide: Glide): void {
    if (this.glide !== glide) return;
    glide.phase = 'hold';
    const start = this.frames.now();
    const wait = (time: number) => {
      if (this.glide !== glide) return;
      if (time - start < GARDEN_3D.glide.holdMs) {
        glide.holdFrame = this.frames.request(wait);
        return;
      }
      glide.holdFrame = null;
      glide.phase = 'back';
      const { backMs, easeOut } = GARDEN_3D.glide;
      this.controller.glideTo(glide.from, backMs, easeOut, () => this.endGlide(glide));
    };
    glide.holdFrame = this.frames.request(wait);
  }

  private endGlide(glide: Glide): void {
    if (this.glide !== glide) return;
    if (glide.holdFrame !== null) this.frames.cancel(glide.holdFrame);
    this.glide = null;
    this.onGlideChange?.(false);
  }

  /** Whether the camera is on its return glide: for the tests and the screen check. */
  get isGliding(): boolean {
    return this.glide !== null;
  }

  /**
   * A touch during a glide (on the garden or on what floats over it): the plant takes its new
   * size at once, the camera comes back, and the person is free (motion.md › Let people cancel
   * motion).
   */
  interruptGlide(): void {
    const glide = this.glide;
    if (glide === null) return;
    this.player.stop();
    const last = glide.segments[glide.segments.length - 1];
    if (last !== undefined) this.showGrowthFrame({ hizb: last.hizb, growth: last.to });
    this.showHeldWater();
    this.endGlide(glide);
    this.controller.settleTo(glide.from);
  }

  /** A moment stopped before its water came: all the water, at once (no wait, ever). */
  private showHeldWater(): void {
    this.cancelArrival();
    if (this.waterReturn !== 'held') return;
    this.waterReturn = 'none';
    try {
      this.engine?.three.showAllWater();
      this.engine?.three.setWaterShown(1);
    } catch (error) {
      this.fail(error);
    }
  }

  /**
   * A tap on the line of what grows (maquette-wow, `#growRow`): the camera goes to the plant;
   * a second tap brings it back. Nothing while the return glide plays.
   */
  lookAtGrowth(): void {
    if (this.glide !== null || !this.hasSize) return;
    const { look, easeInOut } = GARDEN_3D.glide;
    const from = this.lookingFrom;
    if (from !== null) {
      this.lookingFrom = null;
      this.controller.glideTo(from, look.backMs, easeInOut, () => this.onGlideChange?.(false));
      return;
    }
    const focus = this.engine?.three.growthFocus() ?? null;
    if (focus === null) return;
    this.lookingFrom = this.controller.orbit;
    this.onGlideChange?.(true);
    const aspect = this.size.width / this.size.height;
    const target = focusOrbit(
      this.controller.orbit,
      focus,
      aspect,
      this.anchor,
      look.zoom * closeUpOf(this.anchor),
    );
    this.controller.glideTo(target, look.toMs, easeInOut);
    this.engine?.three.rippleAtGrowth(this.lifeTime);
  }

  /**
   * The passage to a friend's garden (maquette-wow toFriend): the garden turns a quarter while a
   * wave of light leaves the basin, then `onDone` opens his garden. With Reduce Motion, at once.
   * Any touch on the garden stops it where it is (the passage then does not happen).
   */
  passToFriend(onDone: () => void): void {
    if (this.glide !== null || this.passingFrom !== null) return;
    if (this.motionReduced || !this.hasSize || !this.isActive) {
      onDone();
      return;
    }
    this.stopLooking();
    const from = this.controller.orbit;
    this.passingFrom = from;
    this.onGlideChange?.(true);
    this.engine?.three.rippleAtCentre(this.lifeTime);
    const { turnMs } = HOME_PASSAGE;
    this.controller.glideTo(
      { ...from, azimuth: from.azimuth + Math.PI / 2 },
      turnMs,
      GARDEN_3D.glide.easeInOut,
      () => {
        // Only if no touch took the garden in hand on the way.
        if (this.passingFrom === from) onDone();
      },
    );
  }

  /** A touch during the passage: the garden stays the person's, nothing opens. */
  cancelPassage(): void {
    if (this.passingFrom === null) return;
    this.passingFrom = null;
    this.onGlideChange?.(false);
  }

  /** Back from the friend's garden: the home garden as it was, at once (his garden was in front). */
  comeBackFromFriend(): void {
    const from = this.passingFrom;
    if (from === null) return;
    this.passingFrom = null;
    this.controller.jumpTo(from);
    this.onGlideChange?.(false);
  }

  /**
   * Contemplating the garden (v3, approved on 28 November 2026): the frame moves to the island's
   * frame of the contemplated screen (`setContemplateAnchor`, « l'île entière ») and the garden turns very slowly, one turn in about three minutes;
   * leaving, the camera and the frame go back where they were. With Reduce Motion, no turning, and
   * the frame changes at once (motion.md › Make motion optional).
   */
  contemplate(isOn: boolean): void {
    const { contemplate } = GARDEN_3D;
    if (isOn) {
      if (this.contemplation !== null) return;
      this.interruptGlide();
      this.stopLooking();
      this.cancelPassage();
      this.contemplation = { from: this.controller.orbit, anchor: this.frameAnchor };
      this.tweenAnchor(
        this.contemplateAnchor ?? this.frameAnchor,
        this.motionReduced ? 0 : contemplate.toMs,
      );
      return;
    }
    const was = this.contemplation;
    if (was === null) return;
    this.contemplation = null;
    this.tweenAnchor(was.anchor, this.motionReduced ? 0 : contemplate.backMs);
    this.controller.glideTo(was.from, contemplate.orbitBackMs, GARDEN_3D.glide.easeInOut);
  }

  /** Whether the garden is being contemplated: for the tests and the screen check. */
  get isContemplating(): boolean {
    return this.contemplation !== null;
  }

  /** Moves the frame to `target` over `ms` (ease-in-out), or at once. */
  private tweenAnchor(target: FrameAnchor, ms: number): void {
    if (this.anchorTween?.frame !== null && this.anchorTween?.frame !== undefined) {
      this.frames.cancel(this.anchorTween.frame);
    }
    this.anchorTween = null;
    const from = stageFrameOf(this.frameAnchor);
    const to = stageFrameOf(target);
    if (ms <= 0 || from === null || to === null) {
      this.frameAnchor = target;
      this.draw();
      return;
    }
    const tween = { from, to, start: this.frames.now(), ms, frame: null as number | null };
    this.anchorTween = tween;
    const step = (time: number) => {
      if (this.anchorTween !== tween) return;
      const k = easeAlong(GARDEN_3D.glide.easeInOut, (time - tween.start) / tween.ms);
      this.frameAnchor = {
        ...tween.to,
        widthShare: tween.from.widthShare + (tween.to.widthShare - tween.from.widthShare) * k,
        centerYShare:
          tween.from.centerYShare + (tween.to.centerYShare - tween.from.centerYShare) * k,
      };
      this.draw();
      if (k >= 1) {
        this.anchorTween = null;
        // The frame it was given, exactly (a measured frame is kept as it was measured).
        this.frameAnchor = target;
        return;
      }
      tween.frame = this.frames.request(step);
    };
    tween.frame = this.frames.request(step);
  }

  /** Whether the camera is at the growing plant after a tap on its line. */
  get isLookingAtGrowth(): boolean {
    return this.lookingFrom !== null;
  }

  /** The person took the garden in hand while the camera looked at the plant: it stays theirs. */
  private stopLooking(): void {
    if (this.lookingFrom === null) return;
    this.lookingFrom = null;
    this.onGlideChange?.(false);
  }

  /** The screen goes (the reader opens): the glide ends where it would have, without moving. */
  private finishGlideAtOnce(): void {
    const glide = this.glide;
    if (glide === null) return;
    this.player.stop();
    const last = glide.segments[glide.segments.length - 1];
    if (last !== undefined) this.showGrowthFrame({ hizb: last.hizb, growth: last.to });
    this.showHeldWater();
    this.endGlide(glide);
    this.controller.jumpTo(glide.from);
  }

  /** Starts or stops the render loop: alive, active, attached, and motion not reduced. */
  private updateLoop(): void {
    const shouldRun =
      this.options.living === true &&
      this.isActive &&
      !this.motionReduced &&
      !this.isDisposed &&
      this.engine !== null;
    if (shouldRun && this.loopFrame === null) {
      this.lastLoopTime = this.frames.now();
      this.loopFrame = this.frames.request(this.loop);
    } else if (!shouldRun && this.loopFrame !== null) {
      this.frames.cancel(this.loopFrame);
      this.loopFrame = null;
      this.restTilt();
      // The still garden where the life stopped.
      this.drawNow();
    }
  }

  private readonly loop = (time: number): void => {
    const engine = this.engine;
    if (engine === null || this.isDisposed) {
      this.loopFrame = null;
      return;
    }
    if (!this.wantsFrame && time - this.lastLoopTime < LIFE_FRAME_MS) {
      // Nothing but the life to draw, and its last frame is recent: skip this screen frame.
      this.loopFrame = this.frames.request(this.loop);
      return;
    }
    this.wantsFrame = false;
    const dt = Math.min(MAX_LIFE_STEP_S, Math.max(0, (time - this.lastLoopTime) / MS_PER_SECOND));
    this.lastLoopTime = time;
    this.lifeTime += dt;
    try {
      engine.three.tick(this.lifeTime, dt);
      this.followTilt(engine, time, dt * MS_PER_SECOND);
      // Contemplated, the garden turns very slowly (the loop does not run with Reduce Motion).
      if (this.contemplation !== null && this.anchorTween === null) {
        const orbit = this.controller.orbit;
        this.controller.drift({
          ...orbit,
          azimuth: orbit.azimuth + GARDEN_3D.contemplate.turnPerSecond * dt,
        });
      }
    } catch (error) {
      this.fail(error);
      return;
    }
    this.loopFrame = this.frames.request(this.loop);
    this.drawNow();
  };

  /**
   * The stage to draw. While a plant whose hizb was just finished ends its growth, the stage
   * waits without it: the growing plant stands in for it, then the stage takes over at growth 1,
   * where the two are the same.
   */
  private shownStage(): GardenStage | null {
    const stage = this.storyStage ?? this.stage;
    const growth = this.growth;
    const isGrowing = this.player.isPlaying || this.isStartingGrowth || this.glide !== null;
    if (stage === null || growth === null || !isGrowing) return stage;
    return stage.count >= growth.hizb ? { ...stage, count: growth.hizb - 1 } : stage;
  }

  private showGrowthFrame(frame: ShownGrowthFrame | null): void {
    this.noteCheck(() =>
      frame === null ? 'growth:none' : `growth:${frame.hizb}/${frame.growth.toFixed(2)}`,
    );
    this.growth = frame;
    this.refresh();
  }

  /** Shows the stage and the growing element, and draws if anything changed. */
  private refresh(): void {
    const engine = this.engine;
    const stage = this.shownStage();
    if (engine === null || stage === null) return;
    try {
      const stageChanged = engine.three.showStage(stage);
      if (stageChanged) {
        this.noteCheck(() => `stage:${stage.count}-${stage.water}-${stage.foliage}`);
      }
      const growthChanged = engine.three.showGrowth(this.growth);
      if (stageChanged || growthChanged) {
        // The growing element casts its shadow too: drawn again with it.
        engine.renderer.shadowMap.needsUpdate = true;
        this.draw();
      }
    } catch (error) {
      this.fail(error);
    }
  }

  /** One frame of the light following the phone; the shadows follow when it shows. */
  private followTilt(engine: Engine, time: number, dtMs: number): void {
    this.tilt = nextTilt(this.tilt, this.tiltSample, dtMs);
    const moved = engine.three.setTilt(this.tilt.tilt);
    if (moved >= TILT_SHADOW.minMove && time - this.lastTiltShadow >= TILT_SHADOW.minIntervalMs) {
      this.lastTiltShadow = time;
      engine.renderer.shadowMap.needsUpdate = true;
      engine.three.markShadowsDrawn();
    }
  }

  /** The light back at its place of the hour, at once (the loop stopped). */
  private restTilt(): void {
    this.tilt = RESTING_TILT;
    const engine = this.engine;
    if (engine === null) return;
    try {
      if (engine.three.setTilt(this.tilt.tilt) > 0) {
        engine.renderer.shadowMap.needsUpdate = true;
        engine.three.markShadowsDrawn();
      }
    } catch (error) {
      this.fail(error);
    }
  }

  /**
   * Draws now, or in the next frame of the render loop when it runs (one frame drawn per frame,
   * at once rather than at the life's 30 frames a second).
   */
  draw(): void {
    if (this.loopFrame !== null) {
      this.wantsFrame = true;
      return;
    }
    this.drawNow();
  }

  private drawNow(): void {
    const engine = this.engine;
    if (engine === null || this.size.width === 0 || this.size.height === 0) return;
    // The first frame is still with the GL thread: what changed since is drawn once it is there.
    if (this.firstFrame !== null) return;
    const orbit = this.controller.orbit;
    const aspect = this.size.width / this.size.height;
    // The last gate before the GL (D92): a camera that is not a number, or an empty frame, is
    // never drawn; the frame before stays on screen.
    if (!isDrawableFrame(frustumOf(orbit, aspect, this.frameAnchor))) {
      this.noteRefusedCamera(orbit, aspect);
      return;
    }
    try {
      // D160: the frame may carry the camera's hair (one frame a hair wider); the anchors told to
      // the interface are worked out from the orbit, without it (`tellAnchors`).
      const hasHair = engine.three.setOrbit(orbit, aspect, this.frameAnchor);
      const timing = { onWait: this.onWait, fallbackSize: this.fallbackSize(engine) };
      const { three } = engine;
      const checkFrames = this.options.checkFrames;
      const isDrawn =
        checkFrames === undefined
          ? engine.drawFrame(
              engine.renderer,
              engine.gl,
              three.scene,
              three.camera,
              three.fade,
              three.backdrop,
              timing,
            )
          : checkFrames.draw(engine.renderer, engine.gl, three, timing, {
              anchor: this.frameAnchor,
              zoom: orbit.zoom,
              hasHair,
            });
      // D160: the engine counts the frames drawn for the hair (the check's control cuts it).
      if (isDrawn && checkFrames?.cutsHair !== true) three.frameDrawn();
      if (isDrawn && this.options.diagnosesGround === true && this.ground !== 'none')
        this.groundWatch.frames += 1;
      if (isDrawn && !this.hasDrawnFrame) this.confirmFirstFrame(engine);
      if (isDrawn) this.tellAnchors(engine);
    } catch (error) {
      this.fail(error);
    }
  }

  /**
   * The first frame was handed to the GL (D117). In a browser it is drawn: the garden is ready.
   * On a phone it is only queued for expo-gl's GL thread, which has every shader to compile
   * before anything shows: a moment on a phone, ten seconds on the simulator of the iOS check,
   * whose photographs showed the sky and no island (the picture had been taken away for a frame
   * nobody could see yet). So « ready » waits for the GL thread, at the next screen frame, once:
   * until then the picture stays and no other frame is queued behind the first.
   */
  private confirmFirstFrame(engine: Engine): void {
    if (!queuesFrames(engine.gl)) {
      this.firstFrameShown();
      return;
    }
    const first = { frame: null as number | null, queuedAt: this.frames.now() };
    this.firstFrame = first;
    this.noteCheck(() => 'first-queued');
    first.frame = this.frames.request(() => {
      first.frame = null;
      if (this.firstFrame !== first || this.engine !== engine || this.isDisposed) return;
      try {
        waitForGlThread(engine.gl);
      } catch (error) {
        this.firstFrame = null;
        this.fail(error);
        return;
      }
      this.firstFrame = null;
      const waited = Math.round(this.frames.now() - first.queuedAt);
      this.options.note?.(`3D garden: first frame on screen after ${waited} ms`);
      this.firstFrameShown();
      // What changed while the first frame was with the GL thread.
      this.draw();
    });
  }

  private firstFrameShown(): void {
    this.noteCheck(() => 'first-shown');
    this.hasDrawnFrame = true;
    this.options.onReady();
  }

  private forgetFirstFrame(): void {
    const first = this.firstFrame;
    this.firstFrame = null;
    if (first !== null && first.frame !== null) this.frames.cancel(first.frame);
  }

  /**
   * The GL view goes while the screen is away (the home left for the reader, a listening, another
   * tab; D52): the loop stops and the context is let go with everything it holds (buffers, shadow
   * map, programs). The scene state stays (stage, growth, sky, camera); `attach` with a new
   * context builds it again and tells `onReady` once its first frame is drawn.
   */
  detach(): void {
    if (this.isDisposed) return;
    if (this.loopFrame !== null) this.frames.cancel(this.loopFrame);
    this.loopFrame = null;
    if (this.engine !== null) this.options.note?.('3D garden: GL released (screen left)');
    this.noteCheck(() => 'detach');
    this.forgetFirstFrame();
    this.releaseEngine();
    this.hasDrawnFrame = false;
    this.toldAnchors = null;
  }

  /** CHECK BUILD (D153): the count of frames with the ground starts again (a new kind, a new context). */
  private restartGroundWatch(): void {
    if (this.options.diagnosesGround !== true) return;
    this.groundWatch = { ...this.groundWatch, frames: 0, since: this.frames.now() };
  }

  /** CHECK BUILD (D153): three.js tells its shader errors here instead of its console. */
  private watchShaders(renderer: THREE.WebGLRenderer): void {
    const debug = (renderer as Partial<THREE.WebGLRenderer>).debug;
    if (debug === undefined) return;
    debug.onShaderError = (gl, program, vertexShader, fragmentShader) => {
      const parts = [
        gl.getProgramInfoLog(program)?.trim() ?? '',
        ...[
          ['vertex', gl.getShaderInfoLog(vertexShader)],
          ['fragment', gl.getShaderInfoLog(fragmentShader)],
        ].map(([kind, log]) => (log?.trim() ? `${kind}: ${log.trim()}` : '')),
      ].filter((part) => part !== '');
      const message = parts.join(' / ') || 'shader error without a log';
      this.shaderErrors.push(message);
      console.error(`The 3D garden's shader failed: ${message}`);
    };
  }

  /**
   * CHECK BUILD ONLY (D153, D155): what the screen check writes of the ground at its photograph,
   * read after `settle`. Nothing is drawn and nothing is read back from the screen (D153's probe
   * did, and spoiled the photographs): what the scene holds, the frames drawn, the GL's errors,
   * the way the frames are composed. Null outside the check's build.
   */
  diagnoseGround(): GroundDiagnosis | null {
    if (this.options.diagnosesGround !== true) return null;
    const watch = this.groundWatch;
    const checkFrames = this.options.checkFrames;
    const base = {
      expected: this.ground,
      framesWithGround: watch.frames,
      sinceMs: watch.since === null ? null : this.frames.now() - watch.since,
      lastWaitMs: watch.lastWaitMs,
      shaderErrors: [...this.shaderErrors],
      variant: checkFrames?.variant ?? null,
      glSteps: checkFrames?.glSteps() ?? null,
      variantErrors: checkFrames?.errors() ?? [],
    };
    const engine = this.engine;
    if (engine === null || this.isDisposed) {
      return { ...base, scene: null, programs: null, drawCalls: null, glErrors: [] };
    }
    const { gl, renderer, three } = engine;
    let glErrors: number[] | null;
    try {
      glErrors = pendingGlErrors(gl);
    } catch {
      glErrors = null;
    }
    const drawCalls = (renderer as Partial<THREE.WebGLRenderer>).info?.render.calls ?? null;
    const programOf = (material: THREE.Material) =>
      (renderer as Partial<THREE.WebGLRenderer>).properties?.get(material) as
        { currentProgram?: unknown } | undefined;
    const materials = three.ground.materials();
    const programs = {
      water: programOf(materials.water)?.currentProgram !== undefined,
      earth: programOf(materials.earth)?.currentProgram !== undefined,
    };
    return { ...base, scene: three.ground.inspect(), programs, drawCalls, glErrors };
  }

  /** Noted once per view: what the camera was when it was refused. */
  private noteRefusedCamera(orbit: Orbit, aspect: number): void {
    if (this.hasNotedRefusedCamera) return;
    this.hasNotedRefusedCamera = true;
    const anchor = this.frameAnchor;
    const share = typeof anchor === 'object' ? ` widthShare ${anchor.widthShare}` : '';
    this.options.note?.(
      `3D garden: camera refused (zoom ${orbit.zoom}, elevation ${orbit.elevation}, pan ${orbit.panX},${orbit.panY}, aspect ${aspect}${share})`,
    );
  }

  /** One frame waited `ms` for the GL thread: noted when the GPU falls behind (`GPU_BEHIND`). */
  private noteWait(ms: number): void {
    if (this.options.diagnosesGround === true) this.groundWatch.lastWaitMs = ms;
    if (ms < GPU_BEHIND.waitMs) return;
    this.longestWait = Math.max(this.longestWait, ms);
    const time = this.frames.now();
    if (time - this.lastWaitNote < GPU_BEHIND.noteEveryMs) return;
    this.lastWaitNote = time;
    this.options.note?.(`3D garden: GPU behind, a frame waited ${Math.round(this.longestWait)} ms`);
    this.longestWait = 0;
  }

  dispose(): void {
    if (!this.isDisposed && this.engine !== null) this.options.note?.('3D garden: GL released');
    this.isDisposed = true;
    if (this.loopFrame !== null) this.frames.cancel(this.loopFrame);
    this.loopFrame = null;
    if (this.glide !== null && this.glide.holdFrame !== null)
      this.frames.cancel(this.glide.holdFrame);
    // A moment in progress ends with the view (D117): what stepped aside for it (the header, the
    // count of the day) is told, or it would never come back. The GL failing in the middle of a
    // glide left the home screen without its header for good.
    const wasAway = this.glide !== null || this.lookingFrom !== null || this.passingFrom !== null;
    this.glide = null;
    this.lookingFrom = null;
    this.passingFrom = null;
    if (wasAway) this.onGlideChange?.(false);
    this.cancelArrival();
    if (this.waterFade !== null && this.waterFade.frame !== null)
      this.frames.cancel(this.waterFade.frame);
    this.waterFade = null;
    this.controller.dispose();
    this.player.stop();
    this.forgetFirstFrame();
    this.releaseEngine();
  }

  private releaseEngine(): void {
    const engine = this.engine;
    this.engine = null;
    if (engine === null) return;
    try {
      engine.three.dispose();
      engine.renderer.dispose();
    } catch {
      // The context may already be gone with its view: nothing left to free.
    }
  }

  private fail(error: unknown): void {
    this.failed = true;
    this.dispose();
    this.options.onFail(error);
  }
}
