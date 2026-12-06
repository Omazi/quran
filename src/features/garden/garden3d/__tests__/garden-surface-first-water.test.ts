/**
 * The home garden since « L'eau d'abord » (D111): its angle of rest on the way back, the frame
 * that changes without a jump, the first water's moment (with and without motion), and the water
 * that comes back to a young garden's dry bed.
 */
import type * as THREE from 'three';

import { plantKey } from '../../growth-motion';
import { skyStateAt } from '../../sky/sky-state';
import { closeUpOf, DEFAULT_ORBIT, sameOrbit } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { FIRST_WATER, WATER_REACH_ALL } from '../first-water';
import { readGardenModel } from '../garden-model';
import { DROP_WAIT_MS, GardenSurface, type GardenSurfaceOptions } from '../garden-surface';
import type { GardenThree } from '../garden-three';
import { parseGlb } from '../glb';
import { projectGardenPoint } from '../project-point';
import { fakeFrames } from '../test-support/fake-frames';
import { shippedGardenBytes } from '../test-support/shipped-model';
import { stageFrameFor } from '../stage-frame';

// No GL here: the renderer is a stand-in that counts the frames drawn; the scene is the real one.
const drawn: THREE.Scene[] = [];
jest.mock('../garden-renderer', () => ({
  createGardenRenderer: () => ({ shadowMap: { needsUpdate: false }, dispose: () => undefined }),
  drawFrame: (_renderer: unknown, _gl: unknown, scene: THREE.Scene) => {
    drawn.push(scene);
    return true;
  },
}));

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const GL = { drawingBufferWidth: 786, drawingBufferHeight: 1704 } as never;
const VIEW = { width: 393, height: 852 };
const ROOM = { top: 150, bottom: 690 };
const page = (n: number) => n / FIRST_WATER.pages;
const FIRST_PAGE = [{ plant: plantKey(1, 1), hizb: 1, from: 0, to: page(1) }] as const;
const BARE = { count: 0, water: 0, foliage: 0 } as const;

function homeSurface(options: Partial<GardenSurfaceOptions> = {}) {
  const frames = fakeFrames();
  const onGrow = jest.fn();
  const onGlideChange = jest.fn();
  const view = new GardenSurface({
    onReady: () => undefined,
    onFail: (error) => {
      throw error;
    },
    anchor: 'stage',
    living: true,
    glides: true,
    restsOnReturn: true,
    onGrow,
    onGlideChange,
    frames: frames.scheduler,
    ...options,
  });
  view.setSize(VIEW);
  view.setSky(skyStateAt(13));
  view.attach(GL, MODEL);
  view.setStage(BARE);
  const three = (view as unknown as { engine: { three: GardenThree } }).engine.three;
  /** The shared uniform of the water, read from the scene's own shaders. */
  const water = (name: 'uWaterReach' | 'uWaterShown'): number => {
    let value: number | undefined;
    three.scene.traverse((child) => {
      const mesh = child as THREE.Mesh;
      const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
        THREE.Material | undefined;
      if (material === undefined || !/6cc3d0/.test(material.name)) return;
      const shader = {
        uniforms: {} as Record<string, { value: number }>,
        vertexShader: '',
        fragmentShader: '',
      };
      material.onBeforeCompile(shader as never, undefined as never);
      value = shader.uniforms[name]?.value;
    });
    if (value === undefined) throw new Error('no water in the scene');
    return value;
  };
  return { view, frames, onGrow, onGlideChange, three, water };
}

const TURNED = { ...DEFAULT_ORBIT, azimuth: 1.2, zoom: 1.4 };

describe('the garden goes back to its angle of rest on the way back', () => {
  it('stays where the finger left it while it is looked at', () => {
    const { view, frames } = homeSurface();
    view.controller.jumpTo(TURNED);
    frames.advance(5000);
    expect(view.controller.orbit.azimuth).toBeCloseTo(TURNED.azimuth, 6);
  });

  it('glides back to rest when the app comes back in front, and any touch stops it', () => {
    const { view, frames } = homeSurface();
    frames.advance(100);
    view.controller.jumpTo(TURNED);
    view.setActive(false);
    // Nothing moves while nobody looks.
    expect(view.controller.orbit.azimuth).toBeCloseTo(TURNED.azimuth, 6);
    view.setActive(true);
    frames.advance(32);
    const onTheWay = view.controller.orbit.azimuth;
    expect(onTheWay).toBeLessThan(TURNED.azimuth);
    expect(onTheWay).toBeGreaterThan(0);
    frames.advance(1500);
    expect(sameOrbit(view.controller.orbit, DEFAULT_ORBIT)).toBe(true);
    // A finger on the way: it stays the person's.
    view.controller.jumpTo(TURNED);
    view.setActive(false);
    view.setActive(true);
    frames.advance(32);
    view.controller.fingerDown();
    const held = view.controller.orbit.azimuth;
    frames.advance(1000);
    expect(view.controller.orbit.azimuth).toBeCloseTo(held, 6);
  });

  it('is at rest at once when its picture shows first (the tab comes back), without a glide', () => {
    const { view, frames } = homeSurface();
    frames.advance(100);
    view.controller.jumpTo(TURNED);
    view.setActive(false);
    view.detach();
    view.setActive(true);
    expect(sameOrbit(view.controller.orbit, DEFAULT_ORBIT)).toBe(true);
  });

  it('is at rest at once with Reduce Motion', () => {
    const { view, frames } = homeSurface();
    frames.advance(100);
    view.setMotionReduced(true);
    view.controller.jumpTo(TURNED);
    view.setActive(false);
    view.setActive(true);
    expect(sameOrbit(view.controller.orbit, DEFAULT_ORBIT)).toBe(true);
  });

  it('leaves a friend’s garden, or any garden not asked to, where it was', () => {
    const { view, frames } = homeSurface({ restsOnReturn: false });
    frames.advance(100);
    view.controller.jumpTo(TURNED);
    view.setActive(false);
    view.setActive(true);
    frames.advance(1500);
    expect(view.controller.orbit.azimuth).toBeCloseTo(TURNED.azimuth, 6);
  });

  it('comes back to rest after a growth played on the way back, not to where it was left turned', () => {
    const { view, frames } = homeSurface();
    frames.advance(100);
    view.controller.jumpTo(TURNED);
    view.setActive(false);
    view.setActive(true);
    // A page was read meanwhile: the growth plays at once, while the garden was going to rest.
    view.playGrowth(FIRST_PAGE);
    const { toMs, growMaxMs, holdMs, backMs } = GARDEN_3D.glide;
    frames.advance(toMs + growMaxMs + holdMs + backMs + 200);
    expect(view.isGliding).toBe(false);
    expect(sameOrbit(view.controller.orbit, DEFAULT_ORBIT)).toBe(true);
  });

  it('leaves a contemplated garden turning', () => {
    const { view, frames } = homeSurface();
    frames.advance(100);
    view.contemplate(true);
    frames.advance(3000);
    const turning = view.controller.orbit.azimuth;
    view.setActive(false);
    view.setActive(true);
    frames.advance(32);
    expect(view.controller.orbit.azimuth).toBeGreaterThanOrEqual(turning);
  });
});

describe('the frame changes without a jump (the whole island, then the close garden)', () => {
  const island = stageFrameFor(VIEW, ROOM, { framing: 'island' });
  const close = stageFrameFor(VIEW, ROOM, { framing: 'close' });
  const frameOf = (view: GardenSurface) =>
    (view as unknown as { frameAnchor: { widthShare: number } }).frameAnchor;

  it('glides to the new frame when it changes in front of the person', () => {
    const { view, frames } = homeSurface();
    view.setAnchor(island);
    frames.advance(100);
    view.setAnchor(close, true);
    frames.advance(GARDEN_3D.framing.changeMs / 2);
    const half = frameOf(view).widthShare;
    expect(half).toBeGreaterThan(island.widthShare);
    expect(half).toBeLessThan(close.widthShare);
    frames.advance(GARDEN_3D.framing.changeMs);
    expect(frameOf(view)).toBe(close);
  });

  it('is in its new frame at once while its screen is away: nothing moves for nobody', () => {
    const { view, frames } = homeSurface();
    view.setAnchor(island);
    frames.advance(100);
    view.setActive(false);
    view.setAnchor(close, true);
    expect(frameOf(view)).toBe(close);
  });

  it('changes at once with Reduce Motion, and when the room is only measured again', () => {
    const { view, frames } = homeSurface();
    view.setAnchor(island);
    frames.advance(100);
    view.setAnchor(close);
    expect(frameOf(view)).toBe(close);
    view.setMotionReduced(true);
    view.setAnchor(island, true);
    expect(frameOf(view)).toBe(island);
  });
});

describe('« La première eau »: the moment of the first page', () => {
  it('fills the basin when the drop lands, with a wave of light on the plan, and says what it is', () => {
    const { view, frames, onGrow, three, water } = homeSurface();
    view.setPlan(true);
    frames.advance(100);
    view.playGrowth(FIRST_PAGE);
    expect(view.isGliding).toBe(true);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(onGrow).toHaveBeenCalledTimes(1);
    expect(onGrow).toHaveBeenLastCalledWith('first-water');
    expect(three.isAnimating()).toBe(true);
    // The basin fills while the growth plays, then the camera comes back.
    frames.advance(GARDEN_3D.glide.growMaxMs + 50);
    expect(water('uWaterReach')).toBeGreaterThan(1.7);
    expect(water('uWaterReach')).toBeLessThan(1.9);
    frames.advance(GARDEN_3D.glide.holdMs + GARDEN_3D.glide.backMs + 100);
    expect(view.isGliding).toBe(false);
  });

  it('takes its final value at once when touched: the water is there, the camera comes back', () => {
    const { view, frames, onGrow, water } = homeSurface();
    frames.advance(100);
    view.playGrowth(FIRST_PAGE);
    frames.advance(300);
    view.interruptGlide();
    expect(view.isGliding).toBe(false);
    expect(water('uWaterReach')).toBeGreaterThan(1.7);
    expect(onGrow).not.toHaveBeenCalled();
    frames.advance(GARDEN_3D.glide.interruptedBackMs);
    expect(view.controller.orbit.zoom).toBeCloseTo(1, 1);
  });

  it('says a page for the pages after, and a finished hizb when an element is done', () => {
    const { view, frames, onGrow } = homeSurface();
    frames.advance(100);
    view.setGrowth({ hizb: 1, growth: page(1) });
    view.playGrowth([{ plant: plantKey(1, 1), hizb: 1, from: page(1), to: page(2) }]);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(onGrow).toHaveBeenLastCalledWith('page');
    frames.advance(5000);
    view.playGrowth([
      { plant: plantKey(1, 1), hizb: 1, from: page(10), to: 1 },
      { plant: plantKey(1, 2), hizb: 2, from: 0, to: 0.1 },
    ]);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(onGrow).toHaveBeenLastCalledWith('hizb-done');
  });

  it('with Reduce Motion: no glide; the water arrives in a short fade, a little after, with its sound', () => {
    const { view, frames, onGrow, onGlideChange, water } = homeSurface();
    frames.advance(100);
    view.setMotionReduced(true);
    view.settleGrowth(FIRST_PAGE);
    expect(view.isGliding).toBe(false);
    expect(onGlideChange).not.toHaveBeenCalled();
    // Nothing yet: the screen is as it was left.
    frames.advance(FIRST_WATER.reducedDelayMs - 50);
    expect(onGrow).not.toHaveBeenCalled();
    expect(water('uWaterReach')).toBe(0);
    frames.advance(100);
    // The sound and the haptic stay (D48); the water is at its place, fading in.
    expect(onGrow).toHaveBeenCalledTimes(1);
    expect(onGrow).toHaveBeenLastCalledWith('first-water');
    expect(water('uWaterReach')).toBeGreaterThan(1.7);
    expect(water('uWaterShown')).toBeLessThan(1);
    frames.advance(FIRST_WATER.reducedFadeMs + 50);
    expect(water('uWaterShown')).toBe(1);
    expect(frames.isIdle()).toBe(true);
  });

  it('with Reduce Motion: the same growth asked again while the water waits changes nothing', () => {
    const { view, frames, onGrow } = homeSurface();
    frames.advance(100);
    view.setMotionReduced(true);
    view.settleGrowth(FIRST_PAGE);
    view.setGrowth({ hizb: 1, growth: page(1) });
    frames.advance(FIRST_WATER.reducedDelayMs + 50);
    expect(onGrow).toHaveBeenCalledTimes(1);
  });

  it('with Reduce Motion: any other growth is shown at once, without a sound', () => {
    const { view, frames, onGrow, water } = homeSurface();
    frames.advance(100);
    view.setMotionReduced(true);
    view.setGrowth({ hizb: 1, growth: page(1) });
    view.settleGrowth([{ plant: plantKey(1, 1), hizb: 1, from: page(1), to: page(4) }]);
    expect(water('uWaterReach')).toBeGreaterThan(3);
    expect(onGrow).not.toHaveBeenCalled();
  });
});

describe('water comes back to the dry bed of a young garden', () => {
  const dry = { count: 1, water: 0, foliage: 0 } as const;
  const wet = { count: 1, water: 2, foliage: 0 } as const;
  const paving = [{ plant: plantKey(1, 2), hizb: 2, from: 0.2, to: 0.3 }] as const;

  it('keeps the bed dry until the drop lands, then runs from the basin with the sound of water', () => {
    const { view, frames, onGrow, water } = homeSurface();
    view.setStage(dry);
    view.setGrowth({ hizb: 2, growth: 0.2 });
    frames.advance(100);
    view.setStage(wet);
    expect(water('uWaterReach')).toBe(0);
    view.playGrowth(paving);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(onGrow).toHaveBeenCalledTimes(1);
    expect(onGrow).toHaveBeenLastCalledWith('water-return');
    frames.advance(FIRST_WATER.returnMs / 2);
    expect(water('uWaterReach')).toBeGreaterThan(1);
    expect(water('uWaterReach')).toBeLessThan(9);
    frames.advance(FIRST_WATER.returnMs);
    expect(water('uWaterReach')).toBe(WATER_REACH_ALL);
  });

  it('comes by itself when no drop is on its way', () => {
    const { view, frames, onGrow, water } = homeSurface();
    view.setStage(dry);
    frames.advance(100);
    view.setStage(wet);
    frames.advance(DROP_WAIT_MS - 100);
    expect(water('uWaterReach')).toBe(0);
    frames.advance(200);
    expect(onGrow).toHaveBeenLastCalledWith('water-return');
    frames.advance(FIRST_WATER.returnMs + 100);
    expect(water('uWaterReach')).toBe(WATER_REACH_ALL);
  });

  it('shows all its water at once when the moment is touched', () => {
    const { view, frames, water } = homeSurface();
    view.setStage(dry);
    view.setGrowth({ hizb: 2, growth: 0.2 });
    frames.advance(100);
    view.setStage(wet);
    view.playGrowth(paving);
    frames.advance(200);
    view.interruptGlide();
    expect(water('uWaterReach')).toBe(WATER_REACH_ALL);
  });

  it('does not play for a garden that has grown: its water is simply there', () => {
    const { view, frames, water } = homeSurface();
    view.setStage({ count: 30, water: 0, foliage: 2 });
    frames.advance(100);
    view.setStage({ count: 30, water: 2, foliage: 0 });
    expect(water('uWaterReach')).toBe(WATER_REACH_ALL);
  });

  it('nor when the first hizb is finished: its water came with its pages', () => {
    const { view, frames, water } = homeSurface();
    frames.advance(100);
    view.setStage(wet);
    expect(water('uWaterReach')).toBe(WATER_REACH_ALL);
  });
});

describe('nothing runs when nothing moves', () => {
  it('leaves no frame asked for once the garden is still (Reduce Motion: no render loop)', () => {
    const { view, frames, three } = homeSurface();
    view.setMotionReduced(true);
    view.setPlan([true, true, true, true, false, false]);
    view.setWaterMood('golden');
    view.setGrowthRingPlace('centre');
    frames.advance(50);
    expect(frames.isIdle()).toBe(true);
    expect(three.isAnimating()).toBe(false);
    const before = drawn.length;
    frames.advance(2000);
    expect(drawn.length).toBe(before);
  });
});

describe('the camera of the first hizb’s water shows the whole cross (D117)', () => {
  // The validated mockup (sequence-premiere-page-fr.jpg): the camera goes to the basin and the
  // four beds stay in view, the wave of light crossing the plan and the water running along the
  // arms. The glide was the plant's close-up (1.9 times the close garden, 2.9 times the whole
  // island): on the phone the arms and the plan were off the screen.
  const ISLAND = stageFrameFor(VIEW, ROOM, { framing: 'island' });
  /** The four far ends of the arms, on the ground (the plot is 18 m: the arms stop near 8 m). */
  const ENDS = [
    [8, 0, 0],
    [-8, 0, 0],
    [0, 0, 8],
    [0, 0, -8],
  ] as const;

  it('goes to the basin wide enough for the four arms and the four beds to stay on the screen', () => {
    const { view, frames } = homeSurface();
    view.setAnchor(ISLAND);
    view.playGrowth(FIRST_PAGE);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    const orbit = view.controller.orbit;
    expect(orbit.zoom).toBeCloseTo(GARDEN_3D.glide.waterZoom, 3);
    for (const end of ENDS) {
      const at = projectGardenPoint(orbit, ISLAND, VIEW, end);
      expect(at.x).toBeGreaterThan(0);
      expect(at.x).toBeLessThan(VIEW.width);
      expect(at.y).toBeGreaterThan(0);
      expect(at.y).toBeLessThan(VIEW.height);
    }
    // The basin at the middle of the screen, as any growth is.
    const basin = projectGardenPoint(orbit, ISLAND, VIEW, [0, 0, 0]);
    expect(basin.x).toBeCloseTo(VIEW.width / 2, 0);
  });

  it('every page of the first hizb, whose water runs along the arms: the same wide view', () => {
    const { view, frames } = homeSurface();
    view.setAnchor(ISLAND);
    view.setGrowth({ hizb: 1, growth: page(5) });
    view.playGrowth([{ plant: plantKey(1, 1), hizb: 1, from: page(5), to: page(6) }]);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(view.controller.orbit.zoom).toBeCloseTo(GARDEN_3D.glide.waterZoom, 3);
  });

  it('keeps the close-up for a plant: the first tree, at the second hizb', () => {
    const { view, frames } = homeSurface();
    view.setAnchor(ISLAND);
    view.setStage({ count: 1, water: 2, foliage: 0 });
    view.setGrowth({ hizb: 2, growth: page(1) });
    view.playGrowth([{ plant: plantKey(1, 2), hizb: 2, from: page(1), to: page(2) }]);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(view.controller.orbit.zoom).toBeCloseTo(GARDEN_3D.glide.zoom * closeUpOf(ISLAND), 3);
  });
});

describe('the camera of the water that comes back to a young garden is the wide one (D119)', () => {
  // The water runs again from the basin to the four ends: the same moment as the first hizb's
  // water, seen from as far (D117, 1.45 times the whole island), not the close-up of the sprout.
  const ISLAND = stageFrameFor(VIEW, ROOM, { framing: 'island' });
  const ENDS = [
    [8, 0, 0],
    [-8, 0, 0],
    [0, 0, 8],
    [0, 0, -8],
  ] as const;

  it('goes to the basin wide enough for the four arms to stay on the screen', () => {
    const { view, frames, onGrow } = homeSurface();
    view.setAnchor(ISLAND);
    view.setStage({ count: 1, water: 0, foliage: 0 });
    view.setGrowth({ hizb: 2, growth: 0.2 });
    frames.advance(100);
    view.setStage({ count: 1, water: 2, foliage: 0 });
    view.playGrowth([{ plant: plantKey(1, 2), hizb: 2, from: 0.2, to: 0.3 }]);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(onGrow).toHaveBeenLastCalledWith('water-return');
    const orbit = view.controller.orbit;
    expect(orbit.zoom).toBeCloseTo(GARDEN_3D.glide.waterZoom, 3);
    for (const end of ENDS) {
      const at = projectGardenPoint(orbit, ISLAND, VIEW, end);
      expect(at.x).toBeGreaterThan(0);
      expect(at.x).toBeLessThan(VIEW.width);
      expect(at.y).toBeGreaterThan(0);
      expect(at.y).toBeLessThan(VIEW.height);
    }
    // The drop falls where the water leaves from: the basin, at the middle of the screen.
    const basin = projectGardenPoint(orbit, ISLAND, VIEW, [0, 0, 0]);
    expect(basin.x).toBeCloseTo(VIEW.width / 2, 0);
  });

  it('keeps the close-up of the sprout when the water is simply there', () => {
    const { view, frames } = homeSurface();
    view.setAnchor(ISLAND);
    view.setStage({ count: 1, water: 2, foliage: 0 });
    view.setGrowth({ hizb: 2, growth: 0.2 });
    view.playGrowth([{ plant: plantKey(1, 2), hizb: 2, from: 0.2, to: 0.3 }]);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(view.controller.orbit.zoom).toBeCloseTo(GARDEN_3D.glide.zoom * closeUpOf(ISLAND), 3);
  });
});
