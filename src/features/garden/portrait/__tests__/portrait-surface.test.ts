import type * as THREE from 'three';

import { readGardenModel } from '../../garden3d/garden-model';
import { parseGlb } from '../../garden3d/glb';
import { fakeFrames } from '../../garden3d/test-support/fake-frames';
import { shippedGardenBytes } from '../../garden3d/test-support/shipped-model';
import { PORTRAIT } from '../config';
import { portraitRequest, type PortraitAsk } from '../portrait-state';
import { PortraitSurface } from '../portrait-surface';

// No GL here: the GPU part is a stand-in that writes down what it is asked; the scene and the
// masks are the real ones.
interface Drawn {
  readonly stage: string;
  readonly glow: number;
  readonly dim: number;
  readonly masks: number;
}
const mockGpu = {
  drawn: [] as Drawn[],
  presented: [] as number[],
  baked: [] as number[],
  disposed: 0,
};
jest.mock('../portrait-renderer', () => ({
  createPortraitRenderer: () => ({
    renderer: { shadowMap: { needsUpdate: false } },
    resize: () => true,
    draw: (
      three: { scene: THREE.Scene },
      masks: { scene: THREE.Scene },
      look: { glow: number; dim: number },
    ) => {
      let shown = 0;
      masks.scene.traverseVisible((object) => {
        if ((object as THREE.Mesh).isMesh) shown += 1;
      });
      const counts: string[] = [];
      three.scene.traverse((object) => {
        if (object.name === 'growing-element') counts.push('growing');
      });
      mockGpu.drawn.push({ stage: counts.join(','), glow: look.glow, dim: look.dim, masks: shown });
      return true;
    },
    bake: (t: number) => mockGpu.baked.push(t),
    present: (t: number) => mockGpu.presented.push(t),
    dispose: () => {
      mockGpu.disposed += 1;
    },
  }),
}));

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const GL = {} as never;
const ASK: PortraitAsk = { hizbDone: 24, pagesInHizb: 0, hour: 10.5, glow: [], focus: null };
const request = (change: Partial<PortraitAsk> = {}) => portraitRequest({ ...ASK, ...change });

function surface() {
  const frames = fakeFrames();
  const events = { ready: 0, shown: [] as string[] };
  const view = new PortraitSurface({
    onReady: () => {
      events.ready += 1;
    },
    onShown: (key) => events.shown.push(key),
    onFail: (error) => {
      throw error;
    },
    frames: frames.scheduler,
  });
  view.setSize({ width: 390, height: 240 });
  return { view, frames, events };
}

beforeEach(() => {
  mockGpu.drawn.length = 0;
  mockGpu.presented.length = 0;
  mockGpu.baked.length = 0;
  mockGpu.disposed = 0;
});

describe('one still image per state, no loop', () => {
  it('draws the first image once, at once, then nothing while nothing is asked', () => {
    const { view, frames, events } = surface();
    view.request(request());
    view.attach(GL, MODEL);
    frames.advance(100);
    expect(mockGpu.drawn).toHaveLength(1);
    // The first image needs no fade inside the GL: the view itself fades in over the picture.
    expect(mockGpu.presented).toEqual([1]);
    expect(events.ready).toBe(1);
    frames.advance(2000);
    expect(mockGpu.drawn).toHaveLength(1);
    expect(frames.isIdle()).toBe(true);
    view.dispose();
  });

  it('a new state is drawn once, then fades in over 0.15 s from the image on screen', () => {
    const { view, frames, events } = surface();
    view.request(request());
    view.attach(GL, MODEL);
    frames.advance(50);
    mockGpu.presented.length = 0;

    view.request(request({ hizbDone: 23 }));
    frames.advance(PORTRAIT.fadeMs + 50);
    expect(mockGpu.drawn).toHaveLength(2);
    // What was on screen was kept whole before the new image was drawn.
    expect(mockGpu.baked).toEqual([1]);
    const steps = mockGpu.presented;
    expect(steps.length).toBeGreaterThanOrEqual(PORTRAIT.fadeMs / 16 - 1);
    expect([...steps].sort((a, b) => a - b)).toEqual(steps);
    expect(steps[0]).toBeLessThan(1);
    expect(steps[steps.length - 1]).toBe(1);
    expect(events.shown[events.shown.length - 1]).toBe(request({ hizbDone: 23 }).key);
    frames.advance(1000);
    expect(frames.isIdle()).toBe(true);
    view.dispose();
  });

  it('the same image asked again draws nothing', () => {
    const { view, frames } = surface();
    view.request(request());
    view.attach(GL, MODEL);
    frames.advance(50);
    view.request(request());
    frames.advance(500);
    expect(mockGpu.drawn).toHaveLength(1);
    view.dispose();
  });
});

describe('at rest: what the check waits for before its photograph', () => {
  it('is not at rest before the image asked for is whole on the screen, and is after', () => {
    const { view, frames } = surface();
    expect(view.isAtRest).toBe(false);
    view.request(request());
    expect(view.isAtRest).toBe(false);
    view.attach(GL, MODEL);
    expect(view.isAtRest).toBe(false);
    frames.advance(100);
    expect(view.isAtRest).toBe(true);

    // Another evening: not at rest while it is drawn and fades in.
    view.request(request({ hizbDone: 23 }));
    expect(view.isAtRest).toBe(false);
    frames.advance(PORTRAIT.fadeMs / 2);
    expect(view.isAtRest).toBe(false);
    frames.advance(PORTRAIT.fadeMs);
    expect(view.isAtRest).toBe(true);
    view.dispose();
  });

  it('is not at rest without its GL (let go, or never come)', () => {
    const { view, frames } = surface();
    view.request(request());
    view.attach(GL, MODEL);
    frames.advance(100);
    view.detach();
    expect(view.isAtRest).toBe(false);
    view.dispose();
  });
});

describe('the finger on the channel: the last request wins', () => {
  it('seven evenings in a second: never a queue, the last one on screen', () => {
    const { view, frames, events } = surface();
    view.request(request());
    view.attach(GL, MODEL);
    frames.advance(50);
    const evenings = [18, 19, 20, 21, 22, 23, 24].map((hizbDone) => request({ hizbDone }));
    for (const evening of evenings) {
      view.request(evening);
      frames.advance(1000 / 7);
    }
    frames.advance(PORTRAIT.fadeMs + 50);
    // Each evening was drawn at most once, and the last one is what stays.
    expect(mockGpu.drawn.length).toBeLessThanOrEqual(1 + evenings.length);
    expect(events.shown[events.shown.length - 1]).toBe(evenings[6]?.key);
    expect(frames.isIdle()).toBe(true);
    view.dispose();
  });

  it('requests faster than the frames: only the latest of a frame is drawn', () => {
    const { view, frames, events } = surface();
    view.request(request());
    view.attach(GL, MODEL);
    frames.advance(50);
    const before = mockGpu.drawn.length;
    for (const hizbDone of [10, 11, 12, 13, 14]) view.request(request({ hizbDone }));
    frames.advance(16);
    expect(mockGpu.drawn.length - before).toBe(1);
    frames.advance(500);
    expect(mockGpu.drawn.length - before).toBe(1);
    expect(events.shown).toEqual([request().key, request({ hizbDone: 14 }).key]);
    view.dispose();
  });

  it('a request during a fade starts again from what is on screen, without a jump', () => {
    const { view, frames } = surface();
    view.request(request());
    view.attach(GL, MODEL);
    frames.advance(50);
    view.request(request({ hizbDone: 23 }));
    frames.advance(64);
    const halfway = mockGpu.presented[mockGpu.presented.length - 1] ?? 0;
    expect(halfway).toBeGreaterThan(0);
    expect(halfway).toBeLessThan(1);
    view.request(request({ hizbDone: 22 }));
    frames.advance(16);
    // The image on screen, half of one and half of the other, is kept as it was.
    expect(mockGpu.baked[mockGpu.baked.length - 1]).toBeCloseTo(halfway, 5);
    view.dispose();
  });
});

describe('the glow and the touched element', () => {
  it('glows the elements asked for, and dims nothing', () => {
    const { view, frames } = surface();
    view.request(request({ glow: ['fountain', 'springs'] }));
    view.attach(GL, MODEL);
    frames.advance(50);
    const [drawn] = mockGpu.drawn;
    expect(drawn?.glow).toBeGreaterThan(0);
    expect(drawn?.dim).toBe(0);
    expect(drawn?.masks).toBeGreaterThan(0);
    view.dispose();
  });

  it('without glow, no mask is drawn', () => {
    const { view, frames } = surface();
    view.request(request());
    view.attach(GL, MODEL);
    frames.advance(50);
    expect(mockGpu.drawn[0]).toMatchObject({ glow: 0, dim: 0, masks: 0 });
    view.dispose();
  });

  it('a touched element keeps its light, the rest of the garden is dimmed', () => {
    const { view, frames } = surface();
    view.request(request({ focus: 'fountain' }));
    view.attach(GL, MODEL);
    frames.advance(50);
    const [drawn] = mockGpu.drawn;
    expect(drawn?.glow).toBeGreaterThan(0);
    expect(drawn?.dim).toBeGreaterThan(0);
    view.dispose();
  });
});

describe('memory: the GL is held only while the portrait is drawn', () => {
  it('lets the GPU part go on detach; a new context draws the last image again', () => {
    const { view, frames } = surface();
    view.request(request({ hizbDone: 20 }));
    view.attach(GL, MODEL);
    frames.advance(50);
    view.detach();
    expect(mockGpu.disposed).toBe(1);
    expect(frames.isIdle()).toBe(true);
    view.attach(GL, MODEL);
    frames.advance(50);
    expect(mockGpu.drawn).toHaveLength(2);
    view.dispose();
    expect(mockGpu.disposed).toBe(2);
  });

  it('a context that arrives after the view went is never drawn into', () => {
    const { view, frames } = surface();
    view.request(request());
    view.dispose();
    view.attach(GL, MODEL);
    frames.advance(100);
    expect(mockGpu.drawn).toHaveLength(0);
  });
});
