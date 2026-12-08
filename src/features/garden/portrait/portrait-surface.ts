/**
 * The garden's portrait on its GL view, outside React (D133): the scene of the home garden
 * (`buildGardenThree`), still, in the light of an hour, one image per request. It draws only when
 * asked: no render loop, nothing between two requests but the 0.15 s of a fade.
 *
 * - **The last request wins**: a request only replaces the one waiting; at most one image is drawn
 *   per screen frame, the latest asked. A finger running over the week never builds a queue.
 * - **A fade from what is on screen**: a request during a fade keeps the image as it is at that
 *   moment, and the new one fades in over it (animate › Interruption: retarget from the current
 *   value).
 * - **Memory**: one GL context, let go with `detach` (the view leaves, its screen is not in front)
 *   and `dispose`; a smaller shadow map than the home's.
 */

import type { ExpoWebGLRenderingContext } from 'expo-gl';

import { DEFAULT_ORBIT } from '../garden3d/camera-rig';
import type { GardenModel } from '../garden3d/garden-model';
import type * as Renderer from '../garden3d/garden-renderer';
import type * as Three from '../garden3d/garden-three';
import { queuesFrames, waitForGlThread } from '../garden3d/gl-thread';
import { easeAlong } from '../garden3d/glide';
import { screenFrames, type FrameScheduler, type ViewSize } from '../garden3d/orbit-controller';
import { skyStateAt } from '../sky/sky-state';
import { PORTRAIT } from './config';
import type * as Glow from './portrait-glow';
import type * as Gpu from './portrait-renderer';
import { portraitFrameFor, type PortraitRequest } from './portrait-state';

export interface PortraitSurfaceOptions {
  /** The first image is on the screen (on a phone: the GL thread has drawn it). */
  readonly onReady: () => void;
  /** The image of this request is whole on the screen (its fade is over); `setShownListener` too. */
  readonly onShown?: (key: string) => void;
  /** Something failed: the picture stays. */
  readonly onFail: (error: unknown) => void;
  readonly frames?: FrameScheduler;
  /** The journal of the session (D52): a context taken, let go, the first frame's wait. */
  readonly note?: (label: string) => void;
  /** Pixels per point of the GL view's buffers, for a buffer expo-gl reports as 0×0 (D52). */
  readonly pixelRatio?: () => number;
}

interface Engine {
  readonly gl: ExpoWebGLRenderingContext;
  readonly gpu: Gpu.PortraitGpu;
  readonly three: Three.GardenThree;
  readonly masks: Glow.GlowMasks;
}

/** three.js comes with the first GL context: the tests and a screen without GL never load it. */
function engineModules(): {
  gpu: typeof Gpu;
  three: typeof Three;
  glow: typeof Glow;
  renderer: typeof Renderer;
} {
  return {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    gpu: require('./portrait-renderer') as typeof Gpu,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    three: require('../garden3d/garden-three') as typeof Three,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    glow: require('./portrait-glow') as typeof Glow,
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    renderer: require('../garden3d/garden-renderer') as typeof Renderer,
  };
}

/** Nothing lives in the portrait: no firefly, no bird, no falling leaf frozen in the air. */
const NO_LIFE = { fireflies: 0, leaves: 0, butterflies: 0, birds: 0 } as const;

/** How the image of `request` is composed, in the light of its hour (`night` 0 to 1). */
export function portraitLook(request: PortraitRequest, night: number): Gpu.PortraitLook {
  const { glow, focus } = PORTRAIT;
  const byLight = (pair: { readonly day: number; readonly night: number }) =>
    pair.day + (pair.night - pair.day) * night;
  const isFocused = request.focus !== null;
  const glows = request.glow.length > 0;
  return {
    glow: glows ? byLight(isFocused ? focus.strength : glow.strength) : 0,
    glowGain: glow.gain,
    glowSigmaPt: glow.sigma,
    glowMax: glow.max,
    dim: isFocused ? byLight(focus.dim) : 0,
    dimGain: focus.gain,
    dimSigmaPt: focus.sigma,
    edgePt: PORTRAIT.edgeFadePt,
  };
}

export class PortraitSurface {
  private engine: Engine | null = null;
  private size: ViewSize = { width: 0, height: 0 };
  private wanted: PortraitRequest | null = null;
  /** The request the targets hold, for this context. */
  private drawnKey: string | null = null;
  /** This context has put an image on the screen. */
  private hasImage = false;
  /** The fade in progress: when it started, towards which request. */
  private fade: { readonly start: number; readonly key: string } | null = null;
  /** Where the fade on screen is (1 at rest): what a new request keeps. */
  private shownT = 1;
  private frame: number | null = null;
  /** The first frame is with expo-gl's GL thread: the wait for it, at the next screen frame. */
  private firstFrame: { frame: number | null; readonly queuedAt: number } | null = null;
  private isDisposed = false;
  private failed = false;
  private readonly frames: FrameScheduler;

  private shownListener: ((key: string) => void) | undefined;

  constructor(private readonly options: PortraitSurfaceOptions) {
    this.frames = options.frames ?? screenFrames;
    this.shownListener = options.onShown;
  }

  /** Who is told that an image is whole on the screen. */
  setShownListener(listener: ((key: string) => void) | undefined): void {
    this.shownListener = listener;
  }

  /** The image to show. The same image asked again changes nothing. */
  request(request: PortraitRequest): void {
    if (request.key === this.wanted?.key) return;
    this.wanted = request;
    this.schedule();
  }

  /** The view in points: the image is drawn again at its new size. */
  setSize(size: ViewSize): void {
    if (size.width === this.size.width && size.height === this.size.height) return;
    this.size = size;
    this.drawnKey = null;
    this.schedule();
  }

  /** The GL context is there: builds the still scene and draws the image asked for. */
  attach(gl: ExpoWebGLRenderingContext, model: GardenModel): void {
    if (this.failed || this.isDisposed) return;
    this.release();
    this.options.note?.('garden portrait: GL context');
    try {
      const modules = engineModules();
      const gpu = modules.gpu.createPortraitRenderer(gl);
      const three = modules.three.buildGardenThree(model, {
        shadowMapSize: PORTRAIT.shadowMapSize,
      });
      // The home garden's look, stopped: its water and its light, its shadow under the island,
      // without the sky's lights behind it (the screen draws its own sky) nor any life.
      three.setLiving(true);
      three.setLife(NO_LIFE);
      three.setGrowthRingLook('hidden');
      three.setPlan(false);
      three.setWaterMood('running');
      const masks = modules.glow.buildGlowMasks(model, three.resources);
      this.engine = { gl, gpu, three, masks };
      this.schedule();
    } catch (error) {
      this.fail(error);
    }
  }

  /**
   * The GL view goes (its screen is not in front, D57): the context is let go with all it holds.
   * The request stays; a new context draws it again.
   */
  detach(): void {
    if (this.frame !== null) this.frames.cancel(this.frame);
    this.frame = null;
    if (this.engine !== null) this.options.note?.('garden portrait: GL released');
    this.release();
  }

  dispose(): void {
    this.detach();
    this.isDisposed = true;
  }

  /** Whether a fade is on screen: for the tests. */
  get isFading(): boolean {
    return this.fade !== null;
  }

  /**
   * The image asked for is whole on the screen and nothing more is to draw: what the check waits
   * for before its photograph (`screen-check/rest-watch`).
   */
  get isAtRest(): boolean {
    return (
      this.engine !== null &&
      this.hasImage &&
      this.firstFrame === null &&
      this.fade === null &&
      this.frame === null &&
      this.wanted !== null &&
      this.wanted.key === this.drawnKey
    );
  }

  /** Returns once what was drawn is on the screen: on a phone, expo-gl's GL thread has caught up. */
  settle(): void {
    const engine = this.engine;
    if (engine === null || !queuesFrames(engine.gl)) return;
    try {
      waitForGlThread(engine.gl);
    } catch (error) {
      this.fail(error);
    }
  }

  private release(): void {
    const engine = this.engine;
    this.engine = null;
    this.drawnKey = null;
    this.hasImage = false;
    this.fade = null;
    this.shownT = 1;
    const first = this.firstFrame;
    this.firstFrame = null;
    if (first !== null && first.frame !== null) this.frames.cancel(first.frame);
    if (engine === null) return;
    try {
      engine.masks.dispose();
      engine.three.dispose();
      engine.gpu.dispose();
    } catch {
      // The context may already be gone with its view: nothing left to free.
    }
  }

  private schedule(): void {
    if (this.frame !== null || this.engine === null || this.isDisposed) return;
    this.frame = this.frames.request(this.step);
  }

  private readonly step = (time: number): void => {
    this.frame = null;
    const engine = this.engine;
    if (engine === null || this.isDisposed || this.firstFrame !== null) return;
    try {
      const wanted = this.wanted;
      if (wanted !== null && wanted.key !== this.drawnKey) {
        this.drawRequest(engine, wanted, time);
        return;
      }
      const fade = this.fade;
      if (fade === null) return;
      const t = easeAlong(PORTRAIT.fadeCurve, (time - fade.start) / PORTRAIT.fadeMs);
      engine.gpu.present(t);
      this.shownT = t;
      if (t >= 1) {
        this.fade = null;
        this.shownListener?.(fade.key);
        return;
      }
      this.schedule();
    } catch (error) {
      this.fail(error);
    }
  };

  private drawRequest(engine: Engine, request: PortraitRequest, time: number): void {
    const { gl, gpu, three, masks } = engine;
    const { width, height } = this.size;
    if (width === 0 || height === 0) return;
    const ratio = this.options.pixelRatio?.() ?? 1;
    const buffer = engineModules().renderer.bufferSize(gl, {
      fallbackSize: { width: Math.round(width * ratio), height: Math.round(height * ratio) },
    });
    if (buffer === null || !gpu.resize(buffer, this.size)) return;
    // What is on screen now is kept, whole or halfway through a fade.
    if (this.hasImage) gpu.bake(this.shownT);
    const sky = skyStateAt(request.hour);
    three.setView(width, height, buffer.width / width);
    let shadows = three.setSky(sky);
    if (three.showStage(request.stage)) shadows = true;
    if (three.showGrowth(request.growth)) shadows = true;
    three.tick(PORTRAIT.lifeTimeS, 0);
    three.setOrbit(DEFAULT_ORBIT, width / height, portraitFrameFor(this.size));
    masks.show(request.glow, request.stage);
    if (shadows || this.drawnKey === null) gpu.renderer.shadowMap.needsUpdate = true;
    if (!gpu.draw(three, masks, portraitLook(request, sky.night))) return;
    this.drawnKey = request.key;
    if (!this.hasImage) {
      gpu.present(1);
      this.hasImage = true;
      this.shownT = 1;
      this.confirmFirstFrame(engine, request.key);
      return;
    }
    this.fade = { start: time, key: request.key };
    this.schedule();
  }

  /**
   * In a browser the first image is drawn: ready. On a phone it is only queued for expo-gl's GL
   * thread, which compiles every shader first (D117): « ready » waits for it, at the next screen
   * frame, so that the picture under the GL view is never taken away for nothing.
   */
  private confirmFirstFrame(engine: Engine, key: string): void {
    if (!queuesFrames(engine.gl)) {
      this.options.onReady();
      this.shownListener?.(key);
      this.schedule();
      return;
    }
    const first = { frame: null as number | null, queuedAt: this.frames.now() };
    this.firstFrame = first;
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
      this.options.note?.(`garden portrait: first frame on screen after ${waited} ms`);
      this.options.onReady();
      this.shownListener?.(key);
      // What was asked while the first frame was with the GL thread.
      this.schedule();
    });
  }

  private fail(error: unknown): void {
    this.failed = true;
    this.dispose();
    this.options.onFail(error);
  }
}
