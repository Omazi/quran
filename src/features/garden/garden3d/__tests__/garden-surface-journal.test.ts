/**
 * What the 3D garden tells the journal of the session (D51): the GL context taken and let go,
 * and the GPU falling behind (a frame that waited for the previous one), at most once in a while.
 */
import { skyStateAt } from '../../sky/sky-state';
import { GPU_BEHIND, GardenSurface } from '../garden-surface';
import { readGardenModel } from '../garden-model';
import { parseGlb } from '../glb';
import type { FrameTiming } from '../garden-renderer';
import { fakeFrames } from '../test-support/fake-frames';
import { shippedGardenBytes } from '../test-support/shipped-model';

/** How long each frame waits for the GL thread, as the test says. */
let mockWaitMs = 0;
jest.mock('../garden-renderer', () => ({
  createGardenRenderer: () => ({ shadowMap: { needsUpdate: false }, dispose: () => undefined }),
  drawFrame: (...args: unknown[]) => {
    (args[6] as FrameTiming | undefined)?.onWait?.(mockWaitMs);
    return true;
  },
}));

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const GL = { drawingBufferWidth: 786, drawingBufferHeight: 1704 } as never;

function livingSurface() {
  const frames = fakeFrames();
  const notes: string[] = [];
  const view = new GardenSurface({
    onReady: () => undefined,
    onFail: (error) => {
      throw error;
    },
    anchor: 'stage',
    living: true,
    frames: frames.scheduler,
    note: (label) => notes.push(label),
  });
  view.setSize({ width: 393, height: 852 });
  view.setSky(skyStateAt(13));
  view.setStage({ count: 4, water: 2, foliage: 0 });
  view.attach(GL, MODEL);
  return { view, frames, notes };
}

beforeEach(() => {
  mockWaitMs = 0;
});

it('notes the GL context taken and let go', () => {
  const { view, notes } = livingSurface();
  view.dispose();
  expect(notes).toEqual(['3D garden: GL context (living)', '3D garden: GL released']);
});

it('says nothing while the GPU keeps up', () => {
  const { frames, notes } = livingSurface();
  mockWaitMs = GPU_BEHIND.waitMs - 1;
  frames.advance(10_000);
  expect(notes).toEqual(['3D garden: GL context (living)']);
});

it('notes the GPU falling behind once per period, with the longest wait', () => {
  const { frames, notes } = livingSurface();
  mockWaitMs = 80;
  frames.advance(1000);
  mockWaitMs = 140;
  frames.advance(GPU_BEHIND.noteEveryMs);
  const behind = notes.filter((label) => label.includes('GPU behind'));
  expect(behind).toEqual([
    '3D garden: GPU behind, a frame waited 80 ms',
    '3D garden: GPU behind, a frame waited 140 ms',
  ]);
});
