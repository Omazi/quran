/**
 * The home garden arriving from the launch (D140, second round): the water of the page opens on
 * the fountain seen close, then the camera steps back to the home's own view.
 */
import type * as THREE from 'three';

import { skyStateAt } from '../../sky/sky-state';
import { closeUpOf, DEFAULT_ORBIT, sameOrbit } from '../camera-rig';
import { projectGardenPoint } from '../project-point';
import { islandScreenBox, stageFrameFor } from '../stage-frame';
import { GARDEN_3D } from '../config';
import { readGardenModel } from '../garden-model';
import { GardenSurface, type GardenSurfaceOptions } from '../garden-surface';
import { parseGlb } from '../glb';
import { fakeFrames } from '../test-support/fake-frames';
import { shippedGardenBytes } from '../test-support/shipped-model';

jest.mock('../garden-renderer', () => ({
  createGardenRenderer: () => ({ shadowMap: { needsUpdate: false }, dispose: () => undefined }),
  drawFrame: (_renderer: unknown, _gl: unknown, _scene: THREE.Scene) => true,
}));

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const GL = { drawingBufferWidth: 786, drawingBufferHeight: 1704 } as never;
const VIEW = { width: 393, height: 852 };

function homeSurface(options: Partial<GardenSurfaceOptions> = {}) {
  const frames = fakeFrames();
  const view = new GardenSurface({
    onReady: () => undefined,
    onFail: (error) => {
      throw error;
    },
    anchor: 'stage',
    living: true,
    glides: true,
    restsOnReturn: true,
    frames: frames.scheduler,
    ...options,
  });
  view.setSize(VIEW);
  view.setSky(skyStateAt(13));
  view.attach(GL, MODEL);
  view.setStage({ count: 4, water: 2, foliage: 0 });
  return { view, frames };
}

describe('the camera of the home garden arrives from the launch', () => {
  it('holds close on the fountain while the page is still there', () => {
    const { view } = homeSurface();
    view.setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    const held = view.controller.orbit;
    expect(sameOrbit(held, DEFAULT_ORBIT)).toBe(false);
    expect(held.zoom).toBeCloseTo(GARDEN_3D.glide.arrive.zoom * closeUpOf('stage'), 5);
    // The basin of the fountain lands where the drop fell, not at the middle of the screen.
    const where = projectGardenPoint(held, 'stage', VIEW, [0, 0, 0]);
    expect(where.x / VIEW.width).toBeCloseTo(0.66, 2);
    expect(where.y / VIEW.height).toBeCloseTo(0.65, 2);
    expect(view.isAtRest).toBe(false);
    view.dispose();
  });

  it('steps back to the home’s own view over the time the launch gives, then rests', () => {
    const { view, frames } = homeSurface();
    view.setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    view.setLaunchArrival({ phase: 'back', ms: 600 });
    frames.advance(300);
    const halfway = view.controller.orbit;
    expect(halfway.zoom).toBeLessThan(GARDEN_3D.glide.arrive.zoom * closeUpOf('stage'));
    expect(halfway.zoom).toBeGreaterThan(DEFAULT_ORBIT.zoom);
    frames.advance(400);
    expect(sameOrbit(view.controller.orbit, DEFAULT_ORBIT)).toBe(true);
    expect(view.isAtRest).toBe(true);
    view.dispose();
  });

  it('can be held part of the way, for the check’s picture', () => {
    const { view, frames } = homeSurface();
    view.setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    const held = view.controller.orbit;
    view.setLaunchArrival({ phase: 'back', ms: 600, stopAt: 0.5 });
    const stopped = view.controller.orbit;
    expect(stopped.zoom).toBeLessThan(held.zoom);
    expect(stopped.zoom).toBeGreaterThan(DEFAULT_ORBIT.zoom);
    frames.advance(2000);
    expect(sameOrbit(view.controller.orbit, stopped)).toBe(true);
    view.dispose();
  });

  it('a finger on the garden takes it over: nothing pulls against it', () => {
    const { view, frames } = homeSurface();
    view.setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    view.setLaunchArrival({ phase: 'back', ms: 600 });
    frames.advance(120);
    view.controller.fingerDown();
    const stopped = view.controller.orbit;
    frames.advance(500);
    expect(sameOrbit(view.controller.orbit, stopped)).toBe(true);
    view.dispose();
  });

  it('holds nothing before it has a size, and takes its place once it has one', () => {
    const frames = fakeFrames();
    const view = new GardenSurface({
      onReady: () => undefined,
      onFail: (error) => {
        throw error;
      },
      anchor: 'stage',
      living: true,
      glides: true,
      frames: frames.scheduler,
    });
    view.setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    expect(sameOrbit(view.controller.orbit, DEFAULT_ORBIT)).toBe(true);
    view.setSize(VIEW);
    expect(view.controller.orbit.zoom).toBeCloseTo(
      GARDEN_3D.glide.arrive.zoom * closeUpOf('stage'),
      5,
    );
    view.dispose();
  });

  it('keeps the fountain when the screen comes in front under the page', () => {
    const { view } = homeSurface();
    view.setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    const held = view.controller.orbit;
    // The home screen goes behind and comes back while the page still covers it: the camera of
    // the home garden normally goes back to its angle of rest (D111), never under the launch.
    view.setActive(false);
    view.setActive(true);
    expect(sameOrbit(view.controller.orbit, held)).toBe(true);
    view.dispose();
  });

  it('keeps the fountain where the drop fell when the home measures its frame', () => {
    const { view } = homeSurface();
    view.setLaunchArrival({ phase: 'held', at: { x: 0.66, y: 0.65 } });
    view.setAnchor({ kind: 'stage', widthShare: 1.46, centerYShare: 0.52 });
    const where = projectGardenPoint(view.controller.orbit, view.shownAnchor, VIEW, [0, 0, 0]);
    expect(where.x / VIEW.width).toBeCloseTo(0.66, 2);
    expect(where.y / VIEW.height).toBeCloseTo(0.65, 2);
    view.dispose();
  });

  /**
   * D142: the home garden rests bigger (`homeRest.widthShare`, as large as its room allows), so
   * the orbit the launch arrives on has changed. The arrival must still land exactly on the home
   * at rest, and the fountain must still fill the opening while the page is there.
   */
  describe('on the home’s own frame, as the screen measures it (D142)', () => {
    const ROOM = { top: 154, bottom: 636 };
    const HOME_FRAME = stageFrameFor(VIEW, ROOM, { framing: 'close' });

    it('arrives on the garden at rest, framed exactly as the screen leaves it', () => {
      const { view, frames } = homeSurface();
      view.setAnchor(HOME_FRAME);
      view.setLaunchArrival({ phase: 'held', at: { x: 0.5, y: 0.5 } });
      view.setLaunchArrival({ phase: 'back', ms: 600 });
      frames.advance(700);
      expect(sameOrbit(view.controller.orbit, DEFAULT_ORBIT)).toBe(true);
      // The island lands where it rests: the same box the still picture is laid in.
      const arrived = islandScreenBox(
        view.controller.orbit,
        view.shownAnchor as typeof HOME_FRAME,
        VIEW,
      );
      const resting = islandScreenBox(DEFAULT_ORBIT, HOME_FRAME, VIEW);
      expect(arrived.left).toBeCloseTo(resting.left, 6);
      expect(arrived.right).toBeCloseTo(resting.right, 6);
      expect(arrived.top).toBeCloseTo(resting.top, 6);
      expect(arrived.bottom).toBeCloseTo(resting.bottom, 6);
      expect(view.isAtRest).toBe(true);
      view.dispose();
    });

    it('still opens on the fountain alone, the four arms just around it', () => {
      const { view } = homeSurface();
      view.setAnchor(HOME_FRAME);
      view.setLaunchArrival({ phase: 'held', at: { x: 0.5, y: 0.5 } });
      const held = view.controller.orbit;
      expect(held.zoom).toBeCloseTo(GARDEN_3D.glide.arrive.zoom * closeUpOf(HOME_FRAME), 5);
      // The mockup's picture at 1.00 s: the basin fills the opening and the island runs well past
      // the screen on every side, but not so far that the arms are gone.
      const box = islandScreenBox(held, HOME_FRAME, VIEW);
      const widths = (box.right - box.left) / VIEW.width;
      expect(widths).toBeGreaterThan(3);
      expect(widths).toBeLessThan(9);
      const where = projectGardenPoint(held, HOME_FRAME, VIEW, [0, 0, 0]);
      expect(where.x / VIEW.width).toBeCloseTo(0.5, 2);
      expect(where.y / VIEW.height).toBeCloseTo(0.5, 2);
      view.dispose();
    });
  });

  it('with Reduce Motion the launch asks for nothing, and the garden stays at rest', () => {
    const { view } = homeSurface();
    view.setMotionReduced(true);
    view.setLaunchArrival({ phase: 'none' });
    expect(sameOrbit(view.controller.orbit, DEFAULT_ORBIT)).toBe(true);
    expect(view.isAtRest).toBe(true);
    view.dispose();
  });
});
