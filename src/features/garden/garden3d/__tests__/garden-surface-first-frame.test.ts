/**
 * The picture is taken away only once the 3D garden's first frame is really on the screen (D117).
 *
 * On a phone expo-gl draws on its own GL thread: `endFrameEXP` only queues a frame and returns.
 * The surface used to say « ready » as soon as its first frame was queued; the picture went, and
 * the screen showed no garden until the GL thread had drawn that frame. On the simulator of the
 * iOS check a frame takes ten seconds (« GPU behind, a frame waited 11 344 ms » in its report):
 * its photographs showed the sky, the words, and no island at all. On a phone it is the time
 * of the first frame, when every shader is compiled.
 */
import { plantKey } from '../../growth-motion';
import { skyStateAt } from '../../sky/sky-state';
import { GARDEN_3D } from '../config';
import { readGardenModel } from '../garden-model';
import { GardenSurface, type GardenSurfaceOptions } from '../garden-surface';
import { parseGlb } from '../glb';
import { fakeFrames } from '../test-support/fake-frames';
import { shippedGardenBytes } from '../test-support/shipped-model';

// No GL here: the renderer is a stand-in that counts the frames queued; the scene is the real one.
let mockQueued = 0;
/** The GL stops answering (a context lost): the next frame throws. */
let mockGlFails = false;
jest.mock('../garden-renderer', () => ({
  createGardenRenderer: () => ({ shadowMap: { needsUpdate: false }, dispose: () => undefined }),
  drawFrame: () => {
    if (mockGlFails) throw new Error('GL context lost');
    mockQueued += 1;
    return true;
  },
}));

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const SIZE = { drawingBufferWidth: 786, drawingBufferHeight: 1704 };

/** A context of expo-gl on a phone: its frames are queued; `flushEXP` waits for the GL thread. */
function phoneGl() {
  const flushEXP = jest.fn();
  return { gl: { ...SIZE, flushEXP } as never, flushEXP };
}
/** A browser's context: a frame is drawn when it is asked. */
const BROWSER_GL = { ...SIZE } as never;

function surface(gl: never, options: Partial<GardenSurfaceOptions> = {}) {
  const frames = fakeFrames();
  const onReady = jest.fn();
  const notes: string[] = [];
  const view = new GardenSurface({
    onReady,
    onFail: (error) => {
      throw error;
    },
    anchor: 'stage',
    living: true,
    glides: true,
    frames: frames.scheduler,
    note: (label) => notes.push(label),
    ...options,
  });
  view.setSize({ width: 393, height: 852 });
  view.setSky(skyStateAt(13));
  view.setStage({ count: 1, water: 0, foliage: 1 });
  view.attach(gl, MODEL);
  return { view, frames, onReady, notes };
}

beforeEach(() => {
  mockQueued = 0;
  mockGlFails = false;
});

describe('the first frame of the 3D garden', () => {
  it('is not « ready » while it is only queued for the GL thread of a phone', () => {
    const { gl, flushEXP } = phoneGl();
    const { onReady } = surface(gl);
    expect(mockQueued).toBe(1);
    expect(flushEXP).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
  });

  it('is « ready » once the GL thread has drawn it: the surface waits for it, once', () => {
    const { gl, flushEXP } = phoneGl();
    const { frames, onReady, notes } = surface(gl);
    // The wait: nothing is told before it returns.
    flushEXP.mockImplementation(() => expect(onReady).not.toHaveBeenCalled());
    frames.advance(16);
    expect(flushEXP).toHaveBeenCalledTimes(1);
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(notes.some((note) => /^3D garden: first frame on screen after \d+ ms$/.test(note))).toBe(
      true,
    );
    frames.advance(500);
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('queues no other frame behind it meanwhile: the wait is the first frame’s only', () => {
    const { gl, flushEXP } = phoneGl();
    const { view, frames } = surface(gl);
    // The stage changes, the sky too: all of it is drawn once the first frame is there.
    view.setStage({ count: 1, water: 0, foliage: 3 });
    view.setSky(skyStateAt(22));
    view.draw();
    expect(mockQueued).toBe(1);
    flushEXP.mockImplementation(() => expect(mockQueued).toBe(1));
    frames.advance(16);
    expect(flushEXP).toHaveBeenCalledTimes(1);
    frames.advance(64);
    expect(mockQueued).toBeGreaterThan(1);
  });

  it('is told the same way to a garden drawn only on change (a friend’s, a badge’s)', () => {
    const { gl, flushEXP } = phoneGl();
    const { frames, onReady } = surface(gl, { living: false, glides: false });
    expect(onReady).not.toHaveBeenCalled();
    frames.advance(16);
    expect(flushEXP).toHaveBeenCalledTimes(1);
    expect(onReady).toHaveBeenCalledTimes(1);
    // Nothing is left running for a garden that does not live.
    expect(frames.isIdle()).toBe(true);
  });

  it('is « ready » at once in a browser, where a frame is drawn when it is asked', () => {
    const { onReady } = surface(BROWSER_GL);
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('is never told for a view that went before the GL thread drew it', () => {
    const { gl, flushEXP } = phoneGl();
    const { view, frames, onReady } = surface(gl);
    view.detach();
    frames.advance(100);
    expect(flushEXP).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
    // A new context starts again: its own first frame, its own wait.
    const next = phoneGl();
    view.attach(next.gl, MODEL);
    frames.advance(16);
    expect(next.flushEXP).toHaveBeenCalledTimes(1);
    expect(onReady).toHaveBeenCalledTimes(1);
  });

  it('plays no growth on a garden nobody sees yet: the glide waits for the frame', () => {
    const { gl } = phoneGl();
    const onGlideChange = jest.fn();
    const { view, frames, onReady } = surface(gl, { onGlideChange });
    expect(onReady).not.toHaveBeenCalled();
    frames.advance(16);
    expect(onReady).toHaveBeenCalledTimes(1);
    // What `useGrowthPlayback` does once « ready »: only now does the camera leave.
    view.playGrowth([{ plant: plantKey(1, 2), hizb: 2, from: 0.1, to: 0.2 }]);
    expect(onGlideChange).toHaveBeenLastCalledWith(true);
    frames.advance(GARDEN_3D.glide.toMs + GARDEN_3D.glide.growMaxMs + 2000);
    expect(onGlideChange).toHaveBeenLastCalledWith(false);
  });
});

describe('a moment always ends, even when no frame can be drawn any more (D117)', () => {
  // What floats over the garden steps aside for the moment (`onGlideChange(true)`): the header,
  // the count of the day. It must always be told that the moment is over, or the header never
  // comes back.
  function failingSurface() {
    const onGlideChange = jest.fn();
    const onFail = jest.fn();
    const made = surface(BROWSER_GL, { onGlideChange, onFail });
    made.view.setGrowth({ hizb: 2, growth: 0.1 });
    return { ...made, onGlideChange, onFail };
  }

  it('the return glide: the GL fails on the way, the header is given back', () => {
    const { view, frames, onGlideChange, onFail } = failingSurface();
    view.playGrowth([{ plant: plantKey(1, 2), hizb: 2, from: 0.1, to: 0.2 }]);
    expect(onGlideChange).toHaveBeenLastCalledWith(true);
    frames.advance(200);
    mockGlFails = true;
    frames.advance(100);
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(view.isGliding).toBe(false);
    expect(onGlideChange).toHaveBeenLastCalledWith(false);
  });

  it('the look at what grows, and the passage to a friend’s garden: given back too', () => {
    const looking = failingSurface();
    looking.view.lookAtGrowth();
    expect(looking.onGlideChange).toHaveBeenLastCalledWith(true);
    mockGlFails = true;
    looking.frames.advance(100);
    expect(looking.onGlideChange).toHaveBeenLastCalledWith(false);

    mockGlFails = false;
    const passing = failingSurface();
    passing.view.passToFriend(() => undefined);
    expect(passing.onGlideChange).toHaveBeenLastCalledWith(true);
    mockGlFails = true;
    passing.frames.advance(100);
    expect(passing.onGlideChange).toHaveBeenLastCalledWith(false);
  });

  it('the return glide plays to its end on the clock, whatever the GL draws', () => {
    // Every frame is refused by the GL thread's pace (none is drawn after the first): the glide,
    // the growth and the way back are counted in time, not in frames drawn.
    const { gl } = phoneGl();
    const onGlideChange = jest.fn();
    const onGrow = jest.fn();
    const { view, frames } = surface(gl, { onGlideChange, onGrow });
    frames.advance(16);
    view.setGrowth({ hizb: 2, growth: 0.1 });
    view.playGrowth([{ plant: plantKey(1, 2), hizb: 2, from: 0.1, to: 0.2 }]);
    const { toMs, growMaxMs, holdMs, backMs } = GARDEN_3D.glide;
    // One screen frame in ten: a GL far behind.
    frames.advance(toMs + growMaxMs + holdMs + backMs + 1000, 160);
    expect(onGrow).toHaveBeenCalledTimes(1);
    expect(view.isGliding).toBe(false);
    expect(onGlideChange).toHaveBeenLastCalledWith(false);
  });
});

describe('the garden says when it is at rest (the check photographs it then, D117)', () => {
  it('is not at rest before its first frame is on the screen', () => {
    const { gl } = phoneGl();
    const { view, frames } = surface(gl);
    expect(view.isAtRest).toBe(false);
    frames.advance(16);
    expect(view.isAtRest).toBe(true);
  });

  it('is not at rest during the return glide, from the camera leaving to its return', () => {
    const { view, frames } = surface(BROWSER_GL);
    view.setGrowth({ hizb: 2, growth: 0.1 });
    frames.advance(64);
    expect(view.isAtRest).toBe(true);
    view.playGrowth([{ plant: plantKey(1, 2), hizb: 2, from: 0.1, to: 0.2 }]);
    const { toMs, growMaxMs, holdMs, backMs } = GARDEN_3D.glide;
    for (let t = 0; t < toMs + growMaxMs + holdMs + backMs - 100; t += 100) {
      expect(view.isAtRest).toBe(false);
      frames.advance(100);
    }
    frames.advance(1000);
    expect(view.isAtRest).toBe(true);
  });

  it('is not at rest while the camera settles, a trace of the plan fades or the frame moves', () => {
    const { view, frames } = surface(BROWSER_GL);
    frames.advance(64);
    view.setPlan([true, true, true, true, false, false]);
    frames.advance(GARDEN_3D.earthPlan.fadeMs + 200);
    expect(view.isAtRest).toBe(true);
    // A trace goes: it fades.
    view.setPlan([true, true, true, false, false, false]);
    frames.advance(32);
    expect(view.isAtRest).toBe(false);
    frames.advance(GARDEN_3D.earthPlan.fadeMs + 200);
    expect(view.isAtRest).toBe(true);
    // The camera is sent back to rest from a turn.
    view.controller.jumpTo({ ...view.controller.orbit, azimuth: 1 });
    view.controller.reset();
    expect(view.isAtRest).toBe(false);
    frames.advance(3000);
    expect(view.isAtRest).toBe(true);
  });

  it('puts what it is on the screen when asked: it draws once more and waits for the GL thread', () => {
    // A garden whose clock stands still (a moment held for its photograph) draws nothing by
    // itself: the check asks, and the photograph is what was asked.
    const { gl, flushEXP } = phoneGl();
    const { view, frames } = surface(gl);
    frames.advance(16);
    const queued = mockQueued;
    const waits = flushEXP.mock.calls.length;
    flushEXP.mockImplementation(() => expect(mockQueued).toBe(queued + 1));
    view.settle();
    expect(mockQueued).toBe(queued + 1);
    expect(flushEXP.mock.calls.length).toBe(waits + 1);
    // Nothing to wait for in a browser, nor for a garden that is gone.
    const browser = surface(BROWSER_GL);
    expect(() => browser.view.settle()).not.toThrow();
    view.dispose();
    expect(() => view.settle()).not.toThrow();
  });
});
