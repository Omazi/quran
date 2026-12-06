import type * as THREE from 'three';

import { plantKey } from '../../growth-motion';
import { skyStateAt } from '../../sky/sky-state';
import { closeUpOf, DEFAULT_ORBIT, type StageFrame } from '../camera-rig';
import { GARDEN_3D, HOME_PASSAGE } from '../config';
import { readGardenModel } from '../garden-model';
import { GardenSurface, type GardenSurfaceOptions } from '../garden-surface';
import { parseGlb } from '../glb';
import { projectGardenPoint, type GardenPoint } from '../project-point';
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
const SEGMENTS = [{ plant: plantKey(1, 5), hizb: 5, from: 0.2, to: 0.5 }] as const;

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
    onGrow,
    onGlideChange,
    frames: frames.scheduler,
    ...options,
  });
  view.setSize({ width: 393, height: 852 });
  view.setSky(skyStateAt(13));
  view.attach(GL, MODEL);
  view.setStage({ count: 4, water: 2, foliage: 0 });
  view.setGrowth({ hizb: 5, growth: 0.2 });
  return { view, frames, onGrow, onGlideChange };
}

describe('the living garden has one render loop, paused when it is not seen', () => {
  beforeEach(() => {
    drawn.length = 0;
  });

  it('draws the life at 30 frames a second at most while nothing moves the camera (D52)', () => {
    const { view, frames } = homeSurface();
    expect(view.isLooping).toBe(true);
    frames.advance(500);
    const before = drawn.length;
    frames.advance(1000);
    // The wind, the water and the fireflies are slow: half the frames of the screen.
    expect(drawn.length - before).toBeGreaterThanOrEqual(28);
    expect(drawn.length - before).toBeLessThanOrEqual(32);
  });

  it('draws every frame while the finger moves the camera: it follows 1:1', () => {
    const { view, frames } = homeSurface();
    frames.advance(500);
    const before = drawn.length;
    view.controller.dragStart();
    for (let frame = 0; frame < 60; frame += 1) {
      view.controller.dragMove(2, 0);
      frames.advance(16);
    }
    expect(drawn.length - before).toBeGreaterThanOrEqual(58);
    expect(drawn.length - before).toBeLessThanOrEqual(62);
  });

  it('keeps the time of the life whatever frames it skips', () => {
    const { view, frames } = homeSurface();
    const watched = view as unknown as { lifeTime: number };
    const start = watched.lifeTime;
    frames.advance(1000);
    expect(watched.lifeTime - start).toBeGreaterThan(0.95);
    expect(watched.lifeTime - start).toBeLessThan(1.05);
  });

  it('stops when the screen is not in front (the reader, the background), and starts again', () => {
    const { view, frames } = homeSurface();
    view.setActive(false);
    expect(view.isLooping).toBe(false);
    frames.advance(500);
    expect(frames.isIdle()).toBe(true);
    const before = drawn.length;
    frames.advance(1000);
    expect(drawn.length).toBe(before);
    view.setActive(true);
    expect(view.isLooping).toBe(true);
  });

  it('does not run with Reduce Motion: the garden stays still', () => {
    const { view, frames } = homeSurface();
    view.setMotionReduced(true);
    expect(view.isLooping).toBe(false);
    frames.advance(500);
    expect(frames.isIdle()).toBe(true);
  });

  it('never runs for a garden that is not alive (a friend’s), which draws only on change', () => {
    const { view, frames } = homeSurface({ living: false, glides: false });
    expect(view.isLooping).toBe(false);
    frames.advance(500);
    expect(frames.isIdle()).toBe(true);
  });

  it('stops for good once its view is gone', () => {
    const { view, frames } = homeSurface();
    view.dispose();
    frames.advance(200);
    expect(frames.isIdle()).toBe(true);
  });
});

describe('the return glide, when the garden grew (owner, 27 November 2026)', () => {
  it('goes to the plant, grows it once with the feedback, and comes back', () => {
    const { view, frames, onGrow, onGlideChange } = homeSurface();
    view.playGrowth(SEGMENTS);
    expect(view.isGliding).toBe(true);
    expect(onGlideChange).toHaveBeenLastCalledWith(true);
    expect(onGrow).not.toHaveBeenCalled();

    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(view.controller.orbit.zoom).toBeCloseTo(GARDEN_3D.glide.zoom, 3);
    expect(onGrow).toHaveBeenCalledTimes(1);

    const { growMaxMs, holdMs, backMs } = GARDEN_3D.glide;
    frames.advance(growMaxMs + holdMs + backMs + 200);
    expect(view.isGliding).toBe(false);
    expect(onGlideChange).toHaveBeenLastCalledWith(false);
    expect(view.controller.orbit).toEqual(DEFAULT_ORBIT);
    expect(onGrow).toHaveBeenCalledTimes(1);
  });

  // D122, point 9: back from the reader with hizb 5 finished on its last page, the garden is at
  // stage 5 and the plant of hizb 5 ends its growth (`finishedGrowth`). The plant was looked for
  // with the stage as it is (5 elements, nothing growing): no plant, no focus, no camera, no
  // drop, and the sheet « Hizb terminé » came on its fallback. The stage of the growth is used.
  it('goes to the plant of a hizb just finished, grows it to its end, and comes back', () => {
    const { view, frames, onGrow, onGlideChange } = homeSurface();
    view.setGrowth(null);
    view.setStage({ count: 5, water: 2, foliage: 0 });
    view.playGrowth([{ plant: plantKey(1, 5), hizb: 5, from: 0.9, to: 1 }]);
    expect(view.isGliding).toBe(true);
    expect(onGlideChange).toHaveBeenLastCalledWith(true);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(onGrow).toHaveBeenCalledWith('hizb-done');
    const { growMaxMs, holdMs, backMs } = GARDEN_3D.glide;
    frames.advance(growMaxMs + holdMs + backMs + 200);
    expect(onGlideChange).toHaveBeenLastCalledWith(false);
    expect(view.controller.orbit).toEqual(DEFAULT_ORBIT);
  });

  it('takes about two seconds and a half from start to end', () => {
    const { view, frames } = homeSurface();
    view.playGrowth(SEGMENTS);
    let elapsed = 0;
    while (view.isGliding && elapsed < 6000) {
      frames.advance(16);
      elapsed += 16;
    }
    expect(elapsed).toBeGreaterThan(1800);
    expect(elapsed).toBeLessThan(3000);
  });

  it('stops at a touch: the plant takes its size at once and the camera comes back', () => {
    const { view, frames, onGrow, onGlideChange } = homeSurface();
    view.playGrowth(SEGMENTS);
    frames.advance(300);
    view.controller.fingerDown();
    expect(view.isGliding).toBe(false);
    expect(onGlideChange).toHaveBeenLastCalledWith(false);
    // Touched before it reached the plant: no growth on screen, so no feedback.
    expect(onGrow).not.toHaveBeenCalled();
    frames.advance(1500);
    expect(view.controller.orbit.zoom).toBeCloseTo(1, 3);
  });

  it('can be stopped from what floats over the garden too', () => {
    const { view } = homeSurface();
    view.playGrowth(SEGMENTS);
    view.interruptGlide();
    expect(view.isGliding).toBe(false);
  });

  it('ends at once, without moving, when the screen goes', () => {
    const { view } = homeSurface();
    view.playGrowth(SEGMENTS);
    view.setActive(false);
    expect(view.isGliding).toBe(false);
    expect(view.controller.orbit).toEqual(DEFAULT_ORBIT);
  });

  it('does not glide with Reduce Motion, nor on a garden that does not ask for it', () => {
    const reduced = homeSurface();
    reduced.view.setMotionReduced(true);
    reduced.view.playGrowth(SEGMENTS);
    expect(reduced.view.isGliding).toBe(false);

    const still = homeSurface({ glides: false });
    still.view.playGrowth(SEGMENTS);
    expect(still.view.isGliding).toBe(false);
    expect(still.onGrow).not.toHaveBeenCalled();
  });
});

describe('the glide and the look go as close as before « l’île entière » (coordinator)', () => {
  const size = { width: 393, height: 852 };
  const home = stageFrameFor(size, { top: 154, bottom: 636 });

  it('scales the return glide’s zoom by how much smaller the island’s frame is', () => {
    const { view, frames } = homeSurface();
    view.setAnchor(home);
    view.playGrowth(SEGMENTS);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    expect(view.controller.orbit.zoom).toBeCloseTo(GARDEN_3D.glide.zoom * closeUpOf(home), 3);
  });

  it('scales the look at the plant the same way', () => {
    const { view, frames } = homeSurface();
    view.setAnchor(home);
    view.lookAtGrowth();
    frames.advance(GARDEN_3D.glide.look.toMs + 50);
    expect(view.controller.orbit.zoom).toBeCloseTo(GARDEN_3D.glide.look.zoom * closeUpOf(home), 3);
  });
});

describe('a tap on the line of what grows looks at the plant (maquette-wow, #growRow)', () => {
  it('goes to the plant, and a second tap comes back', () => {
    const { view, frames, onGlideChange } = homeSurface();
    view.lookAtGrowth();
    expect(view.isLookingAtGrowth).toBe(true);
    expect(onGlideChange).toHaveBeenLastCalledWith(true);
    frames.advance(GARDEN_3D.glide.look.toMs + 50);
    expect(view.controller.orbit.zoom).toBeCloseTo(GARDEN_3D.glide.look.zoom, 3);
    view.lookAtGrowth();
    frames.advance(GARDEN_3D.glide.look.backMs + 50);
    expect(view.isLookingAtGrowth).toBe(false);
    expect(onGlideChange).toHaveBeenLastCalledWith(false);
    expect(view.controller.orbit).toEqual(DEFAULT_ORBIT);
  });

  it('leaves the garden to the person who takes it in hand', () => {
    const { view, onGlideChange } = homeSurface();
    view.lookAtGrowth();
    view.controller.fingerDown();
    expect(view.isLookingAtGrowth).toBe(false);
    expect(onGlideChange).toHaveBeenLastCalledWith(false);
  });
});

describe('the passage to a friend’s garden (maquette-wow toFriend)', () => {
  it('turns the garden a quarter, then opens his garden', () => {
    const { view, frames, onGlideChange } = homeSurface();
    const open = jest.fn();
    view.passToFriend(open);
    expect(onGlideChange).toHaveBeenLastCalledWith(true);
    frames.advance(HOME_PASSAGE.turnMs / 2);
    expect(open).not.toHaveBeenCalled();
    frames.advance(HOME_PASSAGE.turnMs / 2 + 50);
    expect(open).toHaveBeenCalledTimes(1);
    expect(view.controller.orbit.azimuth).toBeCloseTo(Math.PI / 2, 3);
  });

  it('comes back as it was when the person returns to the home screen', () => {
    const { view, frames, onGlideChange } = homeSurface();
    view.passToFriend(() => undefined);
    frames.advance(HOME_PASSAGE.turnMs + 50);
    view.comeBackFromFriend();
    expect(view.controller.orbit).toEqual(DEFAULT_ORBIT);
    expect(onGlideChange).toHaveBeenLastCalledWith(false);
  });

  it('opens nothing when a touch takes the garden in hand on the way', () => {
    const { view, frames } = homeSurface();
    const open = jest.fn();
    view.passToFriend(open);
    frames.advance(300);
    view.controller.fingerDown();
    frames.advance(HOME_PASSAGE.turnMs);
    expect(open).not.toHaveBeenCalled();
  });

  it('opens his garden at once with Reduce Motion', () => {
    const { view } = homeSurface();
    view.setMotionReduced(true);
    const open = jest.fn();
    view.passToFriend(open);
    expect(open).toHaveBeenCalledTimes(1);
    expect(view.controller.orbit).toEqual(DEFAULT_ORBIT);
  });
});

describe('the light follows the phone (owner, 27 November 2026)', () => {
  it('shifts with the tilt in the render loop, smoothly', () => {
    const { view, frames } = homeSurface();
    view.setTiltSample({ x: 0, y: -0.7 });
    frames.advance(1000);
    view.setTiltSample({ x: 0.3, y: -0.7 });
    frames.advance(300);
    expect(view.shownTilt.x).toBeGreaterThan(0.2);
  });

  it('comes back to its place of the hour when the screen is left', () => {
    const { view, frames } = homeSurface();
    view.setTiltSample({ x: 0, y: -0.7 });
    frames.advance(1000);
    view.setTiltSample({ x: 0.3, y: -0.7 });
    frames.advance(300);
    view.setActive(false);
    expect(view.shownTilt).toEqual({ x: 0, y: 0 });
  });

  it('does not follow the phone with Reduce Motion: no loop, the light stays', () => {
    const { view, frames } = homeSurface();
    view.setMotionReduced(true);
    view.setTiltSample({ x: 0.5, y: 0 });
    frames.advance(500);
    expect(view.shownTilt).toEqual({ x: 0, y: 0 });
  });
});

describe('the home garden lets its GL go while the home is left (D52)', () => {
  it('detaches: no loop, no frame; attached again, it draws and is ready again', () => {
    const onReady = jest.fn();
    const { view, frames } = homeSurface({ onReady });
    expect(onReady).toHaveBeenCalledTimes(1);
    view.setActive(false);
    view.detach();
    expect(view.isLooping).toBe(false);
    const before = drawn.length;
    view.draw();
    frames.advance(500);
    expect(drawn.length).toBe(before);

    view.setActive(true);
    view.attach(GL, MODEL);
    expect(onReady).toHaveBeenCalledTimes(2);
    expect(view.isLooping).toBe(true);
  });
});

describe('the drop comes home before the plant grows (v3, approved on 28 November 2026)', () => {
  it('waits at the plant for the drop, says where the plant is, and grows when it lands', () => {
    const { view, frames, onGrow } = homeSurface();
    let land: (() => void) | null = null;
    let plant: { x: number; y: number } | null = null;
    view.setGlideListeners({
      onGrow,
      beforeGrow: (where, proceed) => {
        plant = where;
        land = proceed;
      },
    });
    view.playGrowth(SEGMENTS);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    // Arrived: the drop falls; nothing grows until it lands.
    expect(plant).toEqual({ x: 393 / 2, y: 852 * GARDEN_3D.glide.focusY });
    expect(onGrow).not.toHaveBeenCalled();
    frames.advance(2000);
    expect(view.isGliding).toBe(true);
    land!();
    expect(onGrow).toHaveBeenCalledTimes(1);
    // Landing twice grows once.
    land!();
    expect(onGrow).toHaveBeenCalledTimes(1);
    const { growMaxMs, holdMs, backMs } = GARDEN_3D.glide;
    frames.advance(growMaxMs + holdMs + backMs + 200);
    expect(view.isGliding).toBe(false);
  });

  it('a touch while the drop falls: the plant takes its size, a late landing does nothing', () => {
    const { view, frames, onGrow } = homeSurface();
    let land: (() => void) | null = null;
    view.setGlideListeners({ onGrow, beforeGrow: (_where, proceed) => (land = proceed) });
    view.playGrowth(SEGMENTS);
    frames.advance(GARDEN_3D.glide.toMs + 50);
    view.interruptGlide();
    expect(view.isGliding).toBe(false);
    land!();
    expect(onGrow).not.toHaveBeenCalled();
  });
});

describe('contemplating the garden (v3, approved on 28 November 2026)', () => {
  it('turns very slowly while contemplated, and comes back where it was', () => {
    const { view, frames } = homeSurface();
    view.contemplate(true);
    expect(view.isContemplating).toBe(true);
    frames.advance(GARDEN_3D.contemplate.toMs + 50);
    const turned = view.controller.orbit.azimuth;
    frames.advance(10_000);
    const perSecond = (view.controller.orbit.azimuth - turned) / 10;
    expect(perSecond).toBeGreaterThan(0);
    // About one turn in three minutes.
    expect((2 * Math.PI) / perSecond).toBeGreaterThan(150);
    expect((2 * Math.PI) / perSecond).toBeLessThan(240);
    view.contemplate(false);
    expect(view.isContemplating).toBe(false);
    frames.advance(GARDEN_3D.contemplate.orbitBackMs + GARDEN_3D.contemplate.backMs + 100);
    expect(view.controller.orbit.azimuth).toBeCloseTo(DEFAULT_ORBIT.azimuth, 5);
  });

  it('frames the whole island of the contemplated screen, and comes back to the home frame', () => {
    const { view, frames } = homeSurface();
    const size = { width: 393, height: 852 };
    const home = stageFrameFor(size, { top: 154, bottom: 636 });
    const contemplated = stageFrameFor(size, { top: 59, bottom: 690 });
    view.setAnchor(home);
    view.setContemplateAnchor(contemplated);
    const onAnchors = jest.fn();
    view.setAnchorListener(onAnchors);
    const centreY = (frame: StageFrame) =>
      projectGardenPoint(DEFAULT_ORBIT, frame, size, GARDEN_3D.centreAnchor).y;
    // Told again only once it moved by `anchorStep` (a quarter point): compared to the half point.
    const lastCentreY = () => onAnchors.mock.lastCall?.[0].centre.y as number;
    frames.advance(50);
    expect(lastCentreY()).toBeCloseTo(centreY(home), 0);
    view.contemplate(true);
    frames.advance(GARDEN_3D.contemplate.toMs + 50);
    expect(lastCentreY()).toBeCloseTo(centreY(contemplated), 0);
    // Measured again while contemplated (the signature laid out): the frame follows.
    const lower = stageFrameFor(size, { top: 59, bottom: 640 });
    view.setContemplateAnchor(lower);
    frames.advance(50);
    expect(lastCentreY()).toBeCloseTo(centreY(lower), 0);
    view.contemplate(false);
    frames.advance(GARDEN_3D.contemplate.backMs + GARDEN_3D.contemplate.orbitBackMs + 100);
    expect(lastCentreY()).toBeCloseTo(centreY(home), 0);
  });

  it('stops a return glide first', () => {
    const { view } = homeSurface();
    view.playGrowth(SEGMENTS);
    view.contemplate(true);
    expect(view.isGliding).toBe(false);
  });

  it('does not turn with Reduce Motion', () => {
    const { view, frames } = homeSurface();
    view.setMotionReduced(true);
    view.contemplate(true);
    frames.advance(5000);
    expect(view.controller.orbit.azimuth).toBeCloseTo(DEFAULT_ORBIT.azimuth, 5);
  });
});

describe('the home callout is told where the growing plant and the fountain are (home design B)', () => {
  it('tells where the plant stands on screen, from the same camera as the frame drawn', () => {
    const { view, frames } = homeSurface();
    const onAnchors = jest.fn();
    view.setAnchorListener(onAnchors);
    frames.advance(50);
    const anchors = onAnchors.mock.lastCall?.[0];
    expect(anchors.growth).not.toBeNull();
    const focus = (
      view as unknown as { engine: { three: { growthFocus(): GardenPoint } } }
    ).engine.three.growthFocus();
    const expected = projectGardenPoint(DEFAULT_ORBIT, 'stage', { width: 393, height: 852 }, focus);
    expect(anchors.growth.x).toBeCloseTo(expected.x, 3);
    expect(anchors.growth.y).toBeCloseTo(expected.y, 3);
    expect(anchors.centre).toEqual(
      projectGardenPoint(
        DEFAULT_ORBIT,
        'stage',
        { width: 393, height: 852 },
        GARDEN_3D.centreAnchor,
      ),
    );
  });

  it('says nothing more while the camera rests, even as the life is drawn (30 fps idle, D52)', () => {
    const { view, frames } = homeSurface();
    const onAnchors = jest.fn();
    view.setAnchorListener(onAnchors);
    frames.advance(50);
    const told = onAnchors.mock.calls.length;
    frames.advance(1000);
    expect(onAnchors.mock.calls.length).toBe(told);
  });

  it('follows the camera frame by frame while the finger turns the garden', () => {
    const { view, frames } = homeSurface();
    const onAnchors = jest.fn();
    view.setAnchorListener(onAnchors);
    frames.advance(50);
    const before = onAnchors.mock.lastCall?.[0];
    const told = onAnchors.mock.calls.length;
    view.controller.dragStart();
    for (let frame = 0; frame < 10; frame += 1) {
      view.controller.dragMove(12 * (frame + 1), 0);
      frames.advance(16);
    }
    expect(onAnchors.mock.calls.length - told).toBeGreaterThanOrEqual(9);
    expect(onAnchors.mock.lastCall?.[0].growth.x).not.toBeCloseTo(before.growth.x, 1);
  });

  it('tells again at the next frame when the picture told the callout meanwhile', () => {
    const { view, frames } = homeSurface();
    const onAnchors = jest.fn();
    view.setAnchorListener(onAnchors);
    frames.advance(50);
    const told = onAnchors.mock.calls.length;
    view.retellAnchors();
    frames.advance(50);
    expect(onAnchors.mock.calls.length).toBe(told + 1);
  });

  it('tells no plant when nothing grows, and the fountain still', () => {
    const { view, frames } = homeSurface();
    const onAnchors = jest.fn();
    view.setAnchorListener(onAnchors);
    view.setGrowth(null);
    frames.advance(50);
    expect(onAnchors.mock.lastCall?.[0].growth).toBeNull();
    expect(onAnchors.mock.lastCall?.[0].centre).not.toBeNull();
  });
});
