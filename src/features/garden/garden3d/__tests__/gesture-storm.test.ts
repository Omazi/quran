/**
 * The owner's iPhone 13 closed natively on the home garden (D92): about ten seconds of pans and
 * pinches, alternating fast, on the living garden of TestFlight df0b227 (D75: rest = the whole
 * island, the close-ups ×1.55). These tests replay such storms on the real scene, through the real
 * controller and surface, with a stand-in GL that records every frame it is asked to draw: no
 * camera value that is not a number, nor an empty or inverted frame, may ever reach the GL, and a
 * gesture allocates nothing that stays.
 */
import * as THREE from 'three';

import { plantKey } from '../../growth-motion';
import { skyStateAt } from '../../sky/sky-state';
import { closeUpOf, frustumOf, isDrawableFrame, type Orbit, type StageFrame } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { readGardenModel } from '../garden-model';
import { GardenSurface } from '../garden-surface';
import { parseGlb } from '../glb';
import type { OrbitController } from '../orbit-controller';
import { stageFrameFor } from '../stage-frame';
import { fakeFrames } from '../test-support/fake-frames';
import { shippedGardenBytes } from '../test-support/shipped-model';

/** What the stand-in GL was asked to draw: the camera of each frame. */
const mockFrames: { left: number; right: number; top: number; bottom: number; matrix: number[] }[] =
  [];
const mockScenes = new Set<THREE.Scene>();
jest.mock('../garden-renderer', () => ({
  createGardenRenderer: () => ({ shadowMap: { needsUpdate: false }, dispose: () => undefined }),
  drawFrame: (
    _renderer: unknown,
    _gl: unknown,
    scene: THREE.Scene,
    camera: THREE.OrthographicCamera,
    _fade: unknown,
    backdrop: { scene: THREE.Scene } | undefined,
  ) => {
    mockScenes.add(scene);
    if (backdrop !== undefined) mockScenes.add(backdrop.scene);
    mockFrames.push({
      left: camera.left,
      right: camera.right,
      top: camera.top,
      bottom: camera.bottom,
      matrix: [...camera.projectionMatrix.elements, ...camera.matrixWorldInverse.elements],
    });
    return true;
  },
}));

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
/** The owner's phone: an iPhone 13, 390 × 844 points, 3 pixels a point. */
const VIEW = { width: 390, height: 844 };
const GL = { drawingBufferWidth: 1170, drawingBufferHeight: 2532 } as never;
/** The room the home layout leaves the garden (header bottom, « Aujourd'hui » top). */
const ROOM = { top: 190, bottom: 600 };
const FRAME_MS = 16;
/** A thousand gestures: a hundred times the owner's ten seconds. */
const STORM_ROUNDS = 1000;

function homeGarden() {
  const clock = fakeFrames();
  const notes: string[] = [];
  const view = new GardenSurface({
    note: (line) => notes.push(line),
    onReady: () => undefined,
    onFail: (error) => {
      throw error;
    },
    anchor: 'stage',
    living: true,
    glides: true,
    frames: clock.scheduler,
  });
  view.setSize(VIEW);
  view.setSky(skyStateAt(13));
  view.attach(GL, MODEL);
  view.setStage({ count: 20, water: 2, foliage: 1 });
  view.setGrowth({ hizb: 21, growth: 0.4 });
  const anchor = stageFrameFor(VIEW, ROOM);
  view.setAnchor(anchor);
  view.setContemplateAnchor(stageFrameFor(VIEW, { top: 60, bottom: 760 }));
  return { view, clock, anchor, notes };
}

/** A small, repeatable random: the same storm every run. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}

function expectFiniteOrbit(orbit: Orbit) {
  for (const value of Object.values(orbit)) expect(Number.isFinite(value)).toBe(true);
}

/** Every frame drawn so far had a camera made of numbers, its frame neither empty nor inverted. */
function expectEveryFrameSound() {
  expect(mockFrames.length).toBeGreaterThan(0);
  const bad = mockFrames.filter(
    (frame) =>
      !frame.matrix.every(Number.isFinite) ||
      !(frame.right - frame.left > 0) ||
      !(frame.top - frame.bottom > 0),
  );
  expect(bad).toEqual([]);
}

/** What the scenes hold: objects, and the distinct geometries, materials and textures. */
function resources() {
  const geometries = new Set<unknown>();
  const materials = new Set<unknown>();
  const textures = new Set<unknown>();
  let objects = 0;
  for (const scene of mockScenes) {
    scene.traverse((object) => {
      objects += 1;
      const mesh = object as THREE.Mesh;
      if (mesh.geometry !== undefined) geometries.add(mesh.geometry);
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of list) {
        if (material === undefined) continue;
        materials.add(material);
        for (const value of Object.values(material as unknown as Record<string, unknown>)) {
          if (value instanceof THREE.Texture) textures.add(value);
        }
      }
    });
  }
  return {
    objects,
    geometries: geometries.size,
    materials: materials.size,
    textures: textures.size,
  };
}

/** One pan, as the gesture hook drives the controller (use-garden-gestures.ts). */
function pan(
  c: OrbitController,
  clock: ReturnType<typeof fakeFrames>,
  dx: number,
  dy: number,
  velocity: number,
) {
  c.fingerDown();
  c.dragStart();
  for (let step = 1; step <= 4; step += 1) {
    c.dragMove((dx * step) / 4, (dy * step) / 4);
    clock.advance(FRAME_MS);
  }
  c.dragEnd(velocity, false);
}

/** One pinch: from `from` to `to` (scale), its focal point moving. */
function pinch(
  c: OrbitController,
  clock: ReturnType<typeof fakeFrames>,
  to: number,
  focal: { x: number; y: number },
) {
  c.fingerDown();
  c.pinchStart(focal);
  for (let step = 1; step <= 4; step += 1) {
    const scale = 1 + ((to - 1) * step) / 4;
    c.pinchMove(scale, { x: focal.x + step * 9, y: focal.y - step * 7 });
    clock.advance(FRAME_MS);
  }
  c.pinchEnd();
}

describe('a storm of pans and pinches on the home garden never feeds the GL a bad camera (D92)', () => {
  beforeEach(() => {
    mockFrames.length = 0;
    mockScenes.clear();
  });

  it('frames the home garden with the close-up factor of D75, as on the owner’s phone', () => {
    const { anchor } = homeGarden();
    expect(closeUpOf(anchor)).toBeGreaterThan(1.3);
  });

  it('alternating pan and pinch fast, with fast flings, keeps every frame drawn finite', () => {
    const { view, clock } = homeGarden();
    const c = view.controller;
    const random = seeded(7);
    for (let round = 0; round < STORM_ROUNDS; round += 1) {
      pan(c, clock, (random() - 0.5) * 800, (random() - 0.5) * 400, (random() - 0.5) * 20_000);
      clock.advance(FRAME_MS * Math.floor(random() * 4));
      pinch(c, clock, 0.2 + random() * 8, { x: random() * VIEW.width, y: random() * VIEW.height });
      clock.advance(FRAME_MS * Math.floor(random() * 4));
      expectFiniteOrbit(c.orbit);
    }
    clock.advance(3000);
    expectEveryFrameSound();
    expect(c.orbit.zoom).toBeGreaterThanOrEqual(GARDEN_3D.zoom.min - 1e-9);
  });

  it('pinch below rest, then pan; pinch at the maximum, then pan; the two fingers at once', () => {
    const { view, clock, anchor } = homeGarden();
    const c = view.controller;
    const max = GARDEN_3D.zoom.max * closeUpOf(anchor);
    for (let round = 0; round < 200; round += 1) {
      // Below rest: the spring back caught by the next finger.
      pinch(c, clock, 0.05, { x: 195, y: 420 });
      pan(c, clock, 300, -200, 9000);
      // Past the maximum, then a pan at once.
      pinch(c, clock, 50, { x: 10, y: 830 });
      expect(c.orbit.zoom).toBeLessThan(max * GARDEN_3D.zoom.overshoot + 1e-9);
      pan(c, clock, -500, 300, -15_000);
      // Pan and pinch together: the second finger lands while the first turns.
      c.fingerDown();
      c.dragStart();
      c.dragMove(40, 10);
      c.pinchStart({ x: 200, y: 300 });
      c.pinchMove(6, { x: 380, y: 10 });
      c.dragEnd(30_000, true);
      c.pinchMove(0.1, { x: 0, y: 0 });
      clock.advance(FRAME_MS);
      c.pinchEnd();
      // A double tap in the middle of it.
      c.doubleTap({ x: 195, y: 500 });
      clock.advance(FRAME_MS * 3);
      expectFiniteOrbit(c.orbit);
    }
    clock.advance(3000);
    expectEveryFrameSound();
  });

  it('gestures while the garden is contemplated, entered and left by a hold, keep it finite', () => {
    const { view, clock } = homeGarden();
    const c = view.controller;
    for (let round = 0; round < 100; round += 1) {
      view.contemplate(true);
      clock.advance(FRAME_MS * 5);
      pinch(c, clock, 9, { x: 100, y: 100 });
      pan(c, clock, 200, 0, 12_000);
      view.contemplate(false);
      pinch(c, clock, 0.3, { x: 300, y: 700 });
      clock.advance(FRAME_MS * 5);
      expectFiniteOrbit(c.orbit);
    }
    clock.advance(5000);
    expectEveryFrameSound();
  });

  it('a return glide (the garden grew while reading) interrupted by the storm keeps it finite', () => {
    const { view, clock } = homeGarden();
    const c = view.controller;
    for (let round = 0; round < 100; round += 1) {
      view.setStage({ count: 20, water: 2, foliage: 1 });
      view.playGrowth([{ plant: plantKey(1, 21), hizb: 21, from: 0.2, to: 0.6 }]);
      clock.advance(FRAME_MS * (round % 40));
      pinch(c, clock, 7, { x: 50, y: 800 });
      pan(c, clock, 400, 100, 18_000);
      view.lookAtGrowth();
      clock.advance(FRAME_MS * 4);
      pinch(c, clock, 0.1, { x: 195, y: 420 });
      expectFiniteOrbit(c.orbit);
    }
    clock.advance(5000);
    expectEveryFrameSound();
  });

  it('allocates nothing that stays: the scenes hold as much after a thousand gestures as before', () => {
    const { view, clock } = homeGarden();
    const c = view.controller;
    pan(c, clock, 100, 0, 0);
    pinch(c, clock, 2, { x: 195, y: 420 });
    clock.advance(1000);
    const before = resources();
    const random = seeded(11);
    for (let round = 0; round < STORM_ROUNDS; round += 1) {
      pan(c, clock, (random() - 0.5) * 800, (random() - 0.5) * 400, (random() - 0.5) * 20_000);
      pinch(c, clock, 0.2 + random() * 8, { x: random() * VIEW.width, y: random() * VIEW.height });
    }
    clock.advance(3000);
    expect(resources()).toEqual(before);
  });

  it('the frustum of the widest pinch and of the rest frame are numbers on every iPhone size', () => {
    for (const size of [
      { width: 320, height: 568 },
      { width: 375, height: 667 },
      { width: 390, height: 844 },
      { width: 440, height: 956 },
    ]) {
      // A room squeezed to nothing (a transient layout) still frames.
      for (const room of [null, { top: 200, bottom: 600 }, { top: 600, bottom: 200 }]) {
        const anchor = stageFrameFor(size, room);
        const max = GARDEN_3D.zoom.max * closeUpOf(anchor) * GARDEN_3D.zoom.overshoot;
        for (const zoom of [1 / GARDEN_3D.zoom.overshoot, 1, max]) {
          const frame = frustumOf(
            { azimuth: 0, elevation: GARDEN_3D.elevation.max, zoom, panX: 0, panY: 0 },
            size.width / size.height,
            anchor,
          );
          expect(Object.values(frame).every(Number.isFinite)).toBe(true);
          expect(frame.right - frame.left).toBeGreaterThan(0);
          expect(frame.top - frame.bottom).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('a camera that cannot be drawn never reaches the GL (D92, defence in depth)', () => {
  beforeEach(() => {
    mockFrames.length = 0;
    mockScenes.clear();
  });

  it('isDrawableFrame: a frame of numbers, neither empty nor inverted', () => {
    expect(isDrawableFrame({ left: -1, right: 1, top: 1, bottom: -1 })).toBe(true);
    expect(isDrawableFrame({ left: Number.NaN, right: 1, top: 1, bottom: -1 })).toBe(false);
    expect(isDrawableFrame({ left: -Infinity, right: 1, top: 1, bottom: -1 })).toBe(false);
    expect(isDrawableFrame({ left: 1, right: 1, top: 1, bottom: -1 })).toBe(false);
    expect(isDrawableFrame({ left: -1, right: 1, top: -1, bottom: 1 })).toBe(false);
  });

  it('closeUpOf: a frame without a width share multiplies nothing', () => {
    for (const widthShare of [0, -0.5, Number.NaN, Infinity]) {
      const anchor: StageFrame = { kind: 'stage', widthShare, centerYShare: 0.5 };
      expect(closeUpOf(anchor)).toBe(1);
    }
  });

  it('a camera that is not a number is refused: the frame before stays, and it is noted once', () => {
    const { view, clock, notes } = homeGarden();
    clock.advance(100);
    const drawnBefore = mockFrames.length;
    view.controller.orbit = { ...view.controller.orbit, zoom: 0 };
    view.draw();
    clock.advance(100);
    view.controller.orbit = { ...view.controller.orbit, zoom: Number.NaN };
    view.draw();
    clock.advance(100);
    expect(mockFrames.length).toBe(drawnBefore);
    expectEveryFrameSound();
    expect(notes.filter((line) => line.startsWith('3D garden: camera refused'))).toHaveLength(1);
  });

  it('a frame without a size is refused too', () => {
    const { view, clock } = homeGarden();
    clock.advance(100);
    const drawnBefore = mockFrames.length;
    view.setAnchor({ kind: 'stage', widthShare: 0, centerYShare: 0.5 });
    clock.advance(100);
    expect(mockFrames.length).toBe(drawnBefore);
    view.setAnchor(stageFrameFor(VIEW, ROOM));
    clock.advance(100);
    expect(mockFrames.length).toBeGreaterThan(drawnBefore);
  });
});

describe('the zoom’s extremes go to the journal (D92)', () => {
  it('notes a pinch released past the maximum or under the rest, with its zoom and the limit', () => {
    const { view, clock, notes, anchor } = homeGarden();
    const c = view.controller;
    pinch(c, clock, 40, { x: 195, y: 420 });
    // Back at the maximum, then a pinch out from there, under the rest.
    clock.advance(2000);
    pinch(c, clock, 0.01, { x: 195, y: 420 });
    clock.advance(2000);
    const max = (GARDEN_3D.zoom.max * closeUpOf(anchor)).toFixed(2);
    const lines = notes.filter((line) => line.startsWith('3D garden: pinch released'));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(new RegExp(`past the maximum \\(zoom [0-9.]+, max ${max}\\)`));
    expect(lines[1]).toMatch(/under the rest \(zoom 0\.[0-9]+, min 1\.00\)/);
  });

  it('notes nothing for a pinch within the limits', () => {
    const { view, clock, notes } = homeGarden();
    pinch(view.controller, clock, 1.5, { x: 195, y: 420 });
    expect(notes.filter((line) => line.startsWith('3D garden: pinch released'))).toEqual([]);
  });
});
