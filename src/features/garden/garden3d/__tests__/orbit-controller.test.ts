import {
  clampOrbit,
  closeUpOf,
  DEFAULT_ORBIT,
  frustumOf,
  isOrbitDefault,
  type FrameAnchor,
} from '../camera-rig';
import { GARDEN_3D } from '../config';
import { OrbitController, type FrameScheduler } from '../orbit-controller';
import { stageFrameFor } from '../stage-frame';

/** A frame clock driven by the test: `advance(ms)` runs the frames of that time. */
function fakeFrames() {
  let now = 0;
  let next = 1;
  const waiting = new Map<number, (time: number) => void>();
  const scheduler: FrameScheduler = {
    now: () => now,
    request: (callback) => {
      const id = next;
      next += 1;
      waiting.set(id, callback);
      return id;
    },
    cancel: (id) => {
      waiting.delete(id);
    },
  };
  return {
    scheduler,
    advance(ms: number, step = 16) {
      for (let t = 0; t < ms; t += step) {
        now += step;
        const due = [...waiting.values()];
        waiting.clear();
        for (const callback of due) callback(now);
      }
    },
    isIdle: () => waiting.size === 0,
  };
}

const SIZE = { width: 390, height: 272 };

function controller(options: { isMotionReduced?: boolean; anchor?: FrameAnchor } = {}) {
  const frames = fakeFrames();
  const changes = { count: 0 };
  const uses = { count: 0 };
  const orbit = new OrbitController({
    size: () => SIZE,
    onChange: () => {
      changes.count += 1;
    },
    onUse: () => {
      uses.count += 1;
    },
    isMotionReduced: () => options.isMotionReduced ?? false,
    frames: frames.scheduler,
    ...(options.anchor === undefined ? {} : { anchor: () => options.anchor as FrameAnchor }),
  });
  return { orbit, frames, changes, uses };
}

describe('OrbitController: drag', () => {
  it('turns the garden with the finger and tells that it was used', () => {
    const { orbit, changes, uses } = controller();
    orbit.dragStart();
    orbit.dragMove(80, 0);
    expect(orbit.orbit.azimuth).toBeLessThan(0);
    expect(changes.count).toBe(1);
    expect(uses.count).toBe(1);
  });

  it('goes on turning after a fling, slower and slower, then stops', () => {
    const { orbit, frames } = controller();
    orbit.dragStart();
    orbit.dragMove(40, 0);
    orbit.dragEnd(800, false);
    const atRelease = orbit.orbit.azimuth;
    frames.advance(100);
    const after100 = orbit.orbit.azimuth;
    frames.advance(100);
    const after200 = orbit.orbit.azimuth;
    expect(after100).toBeLessThan(atRelease);
    // Slowing down: the second 100 ms turn less than the first.
    expect(Math.abs(after200 - after100)).toBeLessThan(Math.abs(after100 - atRelease));
    frames.advance(10000);
    expect(frames.isIdle()).toBe(true);
  });

  it('stops a spinning garden at a touch', () => {
    const { orbit, frames } = controller();
    orbit.dragStart();
    orbit.dragEnd(2000, false);
    frames.advance(50);
    orbit.touch();
    const caught = orbit.orbit.azimuth;
    frames.advance(500);
    expect(orbit.orbit.azimuth).toBe(caught);
    expect(frames.isIdle()).toBe(true);
  });

  it('does not spin after a fling with Reduce Motion', () => {
    const { orbit, frames } = controller({ isMotionReduced: true });
    orbit.dragStart();
    orbit.dragMove(40, 0);
    orbit.dragEnd(2000, false);
    const atRelease = orbit.orbit.azimuth;
    frames.advance(500);
    expect(orbit.orbit.azimuth).toBe(atRelease);
  });

  it('glides back inside the tilt limits after a drag past them', () => {
    const { orbit, frames } = controller();
    orbit.dragStart();
    orbit.dragMove(0, 3000);
    expect(orbit.orbit.elevation).toBeGreaterThan(GARDEN_3D.elevation.max);
    orbit.dragEnd(0, false);
    frames.advance(1000);
    expect(orbit.orbit.elevation).toBeCloseTo(GARDEN_3D.elevation.max, 5);
  });

  it('jumps back inside the limits at once with Reduce Motion', () => {
    const { orbit } = controller({ isMotionReduced: true });
    orbit.dragStart();
    orbit.dragMove(0, 3000);
    orbit.dragEnd(0, false);
    expect(orbit.orbit.elevation).toBeCloseTo(GARDEN_3D.elevation.max, 5);
  });
});

describe('OrbitController: pinch', () => {
  it('zooms with the fingers and settles inside the zoom limits', () => {
    const { orbit, frames, uses } = controller();
    orbit.pinchStart({ x: 195, y: 136 });
    orbit.pinchMove(5, { x: 195, y: 136 });
    expect(orbit.orbit.zoom).toBeGreaterThan(GARDEN_3D.zoom.max);
    orbit.pinchEnd();
    frames.advance(1000);
    expect(orbit.orbit.zoom).toBeCloseTo(GARDEN_3D.zoom.max, 5);
    expect(uses.count).toBe(1);
  });
});

describe('OrbitController: the whole island is the rest and the smallest zoom (« l’île entière »)', () => {
  it('lets a pinch close below it, with resistance, and springs back to it on release', () => {
    const { orbit, frames } = controller();
    orbit.pinchStart({ x: 195, y: 136 });
    orbit.pinchMove(0.5, { x: 195, y: 136 });
    expect(orbit.orbit.zoom).toBeLessThan(GARDEN_3D.zoom.min);
    // Resistance: half the fingers' spread is far less than half the zoom.
    expect(orbit.orbit.zoom).toBeGreaterThan(0.5 * GARDEN_3D.zoom.min);
    orbit.pinchEnd();
    frames.advance(1000);
    expect(orbit.orbit.zoom).toBeCloseTo(GARDEN_3D.zoom.min, 5);
    expect(GARDEN_3D.zoom.min).toBe(1);
  });
});

describe('OrbitController: double tap', () => {
  it('zooms in on the default view', () => {
    const { orbit, frames } = controller();
    orbit.doubleTap({ x: 195, y: 136 });
    frames.advance(1000);
    expect(orbit.orbit.zoom).toBeCloseTo(GARDEN_3D.zoom.doubleTap, 5);
  });

  it('brings any other view back to the default', () => {
    const { orbit, frames } = controller();
    orbit.dragStart();
    orbit.dragMove(100, 30);
    orbit.dragEnd(0, false);
    frames.advance(1000);
    orbit.doubleTap({ x: 10, y: 10 });
    frames.advance(1000);
    expect(isOrbitDefault(orbit.orbit)).toBe(true);
  });
});

describe('OrbitController: VoiceOver actions', () => {
  it('turns by a quarter, and two quick actions add up', () => {
    const { orbit, frames } = controller();
    orbit.turnBy(GARDEN_3D.accessibilityTurn);
    orbit.turnBy(GARDEN_3D.accessibilityTurn);
    frames.advance(2000);
    expect(orbit.orbit.azimuth).toBeCloseTo(Math.PI, 3);
  });

  it('goes back to the default view', () => {
    const { orbit } = controller({ isMotionReduced: true });
    orbit.turnBy(1);
    orbit.reset();
    expect(orbit.orbit).toEqual(DEFAULT_ORBIT);
  });

  it('stops every frame when disposed', () => {
    const { orbit, frames } = controller();
    orbit.turnBy(1);
    orbit.dispose();
    expect(frames.isIdle()).toBe(true);
  });
});

describe('OrbitController: after the view is gone, and with readings that are not numbers', () => {
  it('schedules no frame and changes nothing once disposed, whatever a late gesture says', () => {
    const { orbit, frames, changes } = controller();
    orbit.pinchStart({ x: 100, y: 100 });
    orbit.pinchMove(1.6, { x: 100, y: 100 });
    orbit.dispose();
    const before = changes.count;
    // Gesture events already on their way to JavaScript arrive after the screen went.
    orbit.pinchMove(1.8, { x: 120, y: 90 });
    orbit.pinchEnd();
    orbit.dragEnd(-900, false);
    orbit.doubleTap({ x: 10, y: 10 });
    orbit.turnBy(1);
    orbit.reset();
    expect(frames.isIdle()).toBe(true);
    expect(changes.count).toBe(before);
  });

  it('ignores a pinch or a drag that reports no number, so the camera never becomes NaN', () => {
    const { orbit, frames } = controller();
    orbit.pinchStart({ x: 100, y: 100 });
    orbit.pinchMove(Number.NaN, { x: 100, y: 100 });
    orbit.pinchMove(0, { x: Number.NaN, y: 100 });
    orbit.pinchEnd();
    orbit.dragStart();
    orbit.dragMove(Number.NaN, 4);
    orbit.dragEnd(Number.POSITIVE_INFINITY, false);
    for (const value of Object.values(orbit.orbit)) expect(Number.isFinite(value)).toBe(true);
    // And every glide ends: a NaN orbit never reaches its target and would draw forever.
    frames.advance(5000);
    expect(frames.isIdle()).toBe(true);
  });

  it('does not divide by a view of no size', () => {
    const frames = fakeFrames();
    const orbit = new OrbitController({
      size: () => ({ width: 0, height: 0 }),
      onChange: () => undefined,
      onUse: () => undefined,
      isMotionReduced: () => false,
      frames: frames.scheduler,
    });
    orbit.pinchStart({ x: 10, y: 10 });
    orbit.pinchMove(1.5, { x: 20, y: 20 });
    orbit.pinchEnd();
    orbit.doubleTap({ x: 5, y: 5 });
    for (const value of Object.values(orbit.orbit)) expect(Number.isFinite(value)).toBe(true);
    frames.advance(5000);
    expect(frames.isIdle()).toBe(true);
  });
});

/**
 * Device report (iPhone 13, 28 November 2026): « J'ai zoomé max dans le jardin, ensuite je
 * pouvais pas me déplacer, ça bougeait plus ». The gestures at the maximum zoom: each move answers
 * the finger (rubber band, never a wall), pinch and drag compose, and every release springs back
 * inside the limits.
 */
describe('OrbitController: at the maximum zoom', () => {
  const CENTRE = { x: 195, y: 136 };

  /** Pinches all the way in, lets go, and lets the garden settle at the maximum zoom. */
  function zoomedMax() {
    const made = controller();
    made.orbit.pinchStart(CENTRE);
    made.orbit.pinchMove(4, CENTRE);
    made.orbit.pinchEnd();
    made.frames.advance(2000);
    expect(made.orbit.orbit.zoom).toBeCloseTo(GARDEN_3D.zoom.max, 5);
    return made;
  }

  it('moves the frame with two fingers past its limit, with resistance, and answers on the way back', () => {
    const { orbit } = zoomedMax();
    orbit.pinchStart(CENTRE);
    orbit.pinchMove(1, { x: CENTRE.x - 600, y: CENTRE.y });
    const far = orbit.orbit.panX;
    // Past the limit the frame still follows, less and less: the finger is never ignored...
    orbit.pinchMove(1, { x: CENTRE.x - 900, y: CENTRE.y });
    expect(orbit.orbit.panX).toBeGreaterThan(far);
    // ...and it comes back as soon as the finger does, without a dead zone to cross first.
    const farthest = orbit.orbit.panX;
    orbit.pinchMove(1, { x: CENTRE.x - 850, y: CENTRE.y });
    expect(orbit.orbit.panX).toBeLessThan(farthest);
  });

  it('springs the frame back inside its limits when the fingers lift, then rests', () => {
    const { orbit, frames } = zoomedMax();
    orbit.pinchStart(CENTRE);
    orbit.pinchMove(1, { x: CENTRE.x - 900, y: CENTRE.y });
    const stretched = orbit.orbit.panX;
    orbit.pinchEnd();
    frames.advance(2000);
    expect(orbit.orbit.panX).toBeLessThan(stretched);
    expect(clampOrbit(orbit.orbit)).toEqual(orbit.orbit);
    expect(frames.isIdle()).toBe(true);
  });

  it('always zooms out, even when caught during its spring back from past the maximum', () => {
    const { orbit, frames } = controller();
    orbit.pinchStart(CENTRE);
    orbit.pinchMove(4, CENTRE);
    orbit.pinchEnd();
    frames.advance(16);
    const caught = orbit.orbit.zoom;
    expect(caught).toBeGreaterThan(GARDEN_3D.zoom.max);
    // Two fingers land on the garden still springing back: it stops where it is (no jump)...
    orbit.fingerDown();
    orbit.pinchStart(CENTRE);
    orbit.pinchMove(1, CENTRE);
    expect(orbit.orbit.zoom).toBeCloseTo(caught, 5);
    // ...and opening the fingers zooms out at once.
    orbit.pinchMove(0.7, CENTRE);
    expect(orbit.orbit.zoom).toBeLessThan(GARDEN_3D.zoom.max);
  });

  it('still turns with one finger after the maximum zoom, and settles inside the limits', () => {
    const { orbit, frames } = zoomedMax();
    orbit.fingerDown();
    orbit.dragStart();
    orbit.dragMove(120, 40);
    expect(orbit.orbit.azimuth).not.toBeCloseTo(0, 3);
    orbit.dragEnd(0, false);
    frames.advance(3000);
    expect(orbit.orbit.zoom).toBeCloseTo(GARDEN_3D.zoom.max, 5);
    expect(frames.isIdle()).toBe(true);
  });

  it('composes a drag and a pinch at once: each moves its own part of the view', () => {
    const { orbit } = zoomedMax();
    orbit.pinchStart(CENTRE);
    orbit.pinchMove(0.8, CENTRE);
    const zoomed = orbit.orbit.zoom;
    orbit.dragStart();
    orbit.dragMove(100, 0);
    // The drag turns, and leaves the pinch's zoom where the fingers put it.
    expect(orbit.orbit.azimuth).not.toBeCloseTo(0, 3);
    expect(orbit.orbit.zoom).toBeCloseTo(zoomed, 5);
    const turned = orbit.orbit.azimuth;
    // The pinch goes on zooming, and leaves the drag's turn where the finger put it.
    orbit.pinchMove(0.6, CENTRE);
    expect(orbit.orbit.zoom).toBeLessThan(zoomed);
    expect(orbit.orbit.azimuth).toBeCloseTo(turned, 5);
  });

  it('does not pull against a pinch when the drag is cancelled by the second finger', () => {
    const { orbit, frames } = zoomedMax();
    orbit.fingerDown();
    orbit.dragStart();
    orbit.dragMove(60, 0);
    // The second finger lands: the pinch starts, and the one-finger drag is cancelled.
    orbit.pinchStart(CENTRE);
    orbit.dragEnd(0, true);
    orbit.pinchMove(0.6, CENTRE);
    const pinched = orbit.orbit.zoom;
    frames.advance(200);
    // No glide runs while the fingers are down: the zoom stays where the fingers put it.
    expect(orbit.orbit.zoom).toBeCloseTo(pinched, 5);
    orbit.pinchEnd();
    frames.advance(2000);
    expect(clampOrbit(orbit.orbit)).toEqual(orbit.orbit);
  });
});

describe('OrbitController: close-ups as close as before « l’île entière » (coordinator, 30 November 2026)', () => {
  // The home garden of the mockup's phone: the whole island at rest.
  const PHONE = { width: 393, height: 852 };
  const HOME = stageFrameFor(PHONE, { top: 154, bottom: 636 });
  const CENTRE_HOME = { x: PHONE.width / 2, y: PHONE.height / 2 };

  /** Metres of the garden per point of the screen through this orbit and frame. */
  function metresPerPoint(zoom: number, anchor: FrameAnchor): number {
    const frame = frustumOf({ ...DEFAULT_ORBIT, zoom }, PHONE.width / PHONE.height, anchor);
    return (frame.right - frame.left) / PHONE.width;
  }

  it('matches the previous build’s closest pinch within 5 %', () => {
    // The previous build: the home frame 1.46 screens wide at rest (v3), the pinch up to ×2.
    const before = metresPerPoint(2, { kind: 'stage', widthShare: 1.46, centerYShare: 0.444 });
    const { orbit, frames } = controller({ anchor: HOME });
    orbit.pinchStart(CENTRE_HOME);
    orbit.pinchMove(8, CENTRE_HOME);
    orbit.pinchEnd();
    frames.advance(2000);
    const now = metresPerPoint(orbit.orbit.zoom, HOME);
    expect(Math.abs(now / before - 1)).toBeLessThan(0.05);
    // The rest is still the whole island: the zoom's minimum is untouched.
    expect(closeUpOf(HOME)).toBeGreaterThan(1.4);
    expect(closeUpOf(HOME)).toBeCloseTo(1.46 / HOME.widthShare, 6);
  });

  it('springs back to the whole island below the rest zoom on the home frame', () => {
    const { orbit, frames } = controller({ anchor: HOME });
    orbit.pinchStart(CENTRE_HOME);
    orbit.pinchMove(0.5, CENTRE_HOME);
    orbit.pinchEnd();
    frames.advance(1000);
    expect(orbit.orbit.zoom).toBeCloseTo(GARDEN_3D.zoom.min, 5);
  });

  it('still pans with two fingers and turns with one after the closest zoom, then rests', () => {
    const { orbit, frames } = controller({ anchor: HOME });
    orbit.pinchStart(CENTRE_HOME);
    orbit.pinchMove(8, CENTRE_HOME);
    orbit.pinchEnd();
    frames.advance(2000);
    const closest = orbit.orbit.zoom;
    orbit.pinchStart(CENTRE_HOME);
    orbit.pinchMove(1, { x: CENTRE_HOME.x - 120, y: CENTRE_HOME.y });
    expect(orbit.orbit.panX).toBeGreaterThan(0);
    orbit.pinchEnd();
    orbit.fingerDown();
    orbit.dragStart();
    orbit.dragMove(120, 0);
    expect(orbit.orbit.azimuth).not.toBeCloseTo(0, 3);
    orbit.dragEnd(0, false);
    frames.advance(3000);
    expect(orbit.orbit.zoom).toBeCloseTo(closest, 5);
    expect(clampOrbit(orbit.orbit, closeUpOf(HOME))).toEqual(orbit.orbit);
    expect(frames.isIdle()).toBe(true);
  });

  // D90: the home garden rests close, its picture 1.46 views wide; pinch, pan after the closest
  // zoom, turn and spring back behave as on the island's frame, and the close-ups are v3's.
  // Since D142 it rests bigger (`homeRest.widthShare`, as large as its room allows), so the
  // closest pinch is as much closer in metres: the close-up factor is still v3's.
  it('on the close home frame (D90): same closest pinch, pan and turn after it, spring back to rest', () => {
    const CLOSE = stageFrameFor(PHONE, { top: 154, bottom: 636 }, { framing: 'close' });
    expect(closeUpOf(CLOSE)).toBeCloseTo(1, 9);
    const v3 = { kind: 'stage', widthShare: 1.46, centerYShare: 0.444 } as const;
    const before = metresPerPoint(2, v3);
    // How much bigger the home garden rests now than the 1.46 views of D90.
    const widened = CLOSE.widthShare / v3.widthShare;
    const { orbit, frames } = controller({ anchor: CLOSE });
    orbit.pinchStart(CENTRE_HOME);
    orbit.pinchMove(8, CENTRE_HOME);
    orbit.pinchEnd();
    frames.advance(2000);
    expect(Math.abs((metresPerPoint(orbit.orbit.zoom, CLOSE) * widened) / before - 1)).toBeLessThan(
      0.05,
    );
    const closest = orbit.orbit.zoom;
    orbit.pinchStart(CENTRE_HOME);
    orbit.pinchMove(1, { x: CENTRE_HOME.x - 120, y: CENTRE_HOME.y });
    expect(orbit.orbit.panX).toBeGreaterThan(0);
    orbit.pinchEnd();
    orbit.fingerDown();
    orbit.dragStart();
    orbit.dragMove(120, 0);
    expect(orbit.orbit.azimuth).not.toBeCloseTo(0, 3);
    orbit.dragEnd(0, false);
    frames.advance(3000);
    expect(orbit.orbit.zoom).toBeCloseTo(closest, 5);
    orbit.pinchStart(CENTRE_HOME);
    orbit.pinchMove(0.2, CENTRE_HOME);
    orbit.pinchEnd();
    frames.advance(2000);
    expect(orbit.orbit.zoom).toBeCloseTo(GARDEN_3D.zoom.min, 5);
    expect(frames.isIdle()).toBe(true);
  });

  it('does not change the close-ups of a frame the previous build already rested on', () => {
    expect(closeUpOf('stage')).toBe(1);
    expect(closeUpOf('center')).toBe(1);
    expect(closeUpOf({ kind: 'stage', widthShare: 1.46, centerYShare: 0.444 })).toBe(1);
  });
});
