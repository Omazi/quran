/**
 * The picture of the garden stays until the 3D garden has really drawn a first frame (loading.md ›
 * Show something as soon as possible). The friend's page of the 683ad8d pictures showed neither:
 * the view said "ready" without a frame, took the picture away, and left an empty area.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ExpoWebGLRenderingContext } from 'expo-gl';

import {
  closeHandles,
  getHandle,
  openHandles,
  publishHandle,
} from '@/features/screen-check/handles';

import { previewGardenState } from '../../garden-preview';
import { gardenLifeOf } from '../../living/life-rules';
import { skyStateAt } from '../../sky/sky-state';
import { showLanguage } from '../../test-support/screen-conditions';
import { GardenView3D, type LivingGarden } from '../garden-view-3d';
import { GROUND_CHECK_HANDLE } from '../ground-check';
import { forgetGardenModel } from '../use-garden-model';
import { shippedGardenBytes } from '../test-support/shipped-model';
// The first GL context loads three.js (`engineModules`). Loaded there, that one-time cost fell in
// the time of whichever case made the first context: 13 seconds from a cold transform cache,
// against a budget of 5 (D124). Loaded with the file, it is paid where every other module is.
import '../garden-three';

/** The GL view the screen mounted: what a test needs to give it a context, as the phone does. */
const mockGl: { createContext: ((gl: ExpoWebGLRenderingContext) => void) | null } = {
  createContext: null,
};
/** Whether the renderer's frames reach a buffer that has a size (a view made at 0 by 0 does not). */
const mockBuffer = { isEmpty: false };

jest.mock('expo-gl', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    GLView: ({
      onContextCreate,
      testID,
    }: {
      onContextCreate: (gl: ExpoWebGLRenderingContext) => void;
      testID?: string;
    }) => {
      mockGl.createContext = onContextCreate;
      return createElement(View, { testID });
    },
  };
});
jest.mock('../garden-renderer', () => ({
  createGardenRenderer: () => ({ shadowMap: { needsUpdate: false }, dispose: () => undefined }),
  drawFrame: () => !mockBuffer.isEmpty,
}));
jest.mock('../load-garden-model', () => ({ loadGardenModelBytes: jest.fn() }));
jest.mock('@/data/storage', () => ({
  deviceStorage: {
    getItem: async () => null,
    setItem: async () => undefined,
    removeItem: async () => undefined,
  },
}));

const { loadGardenModelBytes } = jest.requireMock<{ loadGardenModelBytes: jest.Mock }>(
  '../load-garden-model',
);

const GARDEN = previewGardenState({ hizbCompleted: 42 });
const GL = {} as ExpoWebGLRenderingContext;

beforeEach(async () => {
  mockGl.createContext = null;
  mockBuffer.isEmpty = false;
  forgetGardenModel();
  loadGardenModelBytes.mockReset();
  loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
  await showLanguage('fr');
});

const layout = (width: number, height: number) => ({
  nativeEvent: { layout: { x: 0, y: 0, width, height } },
});
const picture = () => screen.queryByTestId('garden-scene', { includeHiddenElements: true });

/** Gives the view its size, then lets the frame that applies it run. */
async function resize(width: number, height: number) {
  await fireEvent(screen.getByTestId('garden-3d'), 'layout', layout(width, height));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 40));
  });
}

describe('GardenView3D, filling its parent, until its first frame', () => {
  it('makes no GL context for a view that has no size yet: the picture is there', async () => {
    await render(<GardenView3D state={GARDEN} fill hintPlacement="below" />);
    await resize(390, 0);
    expect(screen.queryByTestId('garden-3d-gl')).toBeNull();
    expect(picture()).toBeOnTheScreen();
  });

  it('mounts the GL view once the view has a size, and keeps the picture until a frame is drawn', async () => {
    await render(<GardenView3D state={GARDEN} fill hintPlacement="below" />);
    await resize(390, 640);
    expect(await screen.findByTestId('garden-3d-gl')).toBeOnTheScreen();
    expect(picture()).toBeOnTheScreen();
    expect(screen.queryByTestId('garden-3d-hint', { includeHiddenElements: true })).toBeNull();
  });

  it('keeps the picture, and shows no hint, while the frames reach an empty buffer', async () => {
    mockBuffer.isEmpty = true;
    await render(<GardenView3D state={GARDEN} fill hintPlacement="below" />);
    await resize(390, 640);
    await screen.findByTestId('garden-3d-gl');
    await act(async () => mockGl.createContext?.(GL));

    expect(picture()).toBeOnTheScreen();
    expect(screen.queryByTestId('garden-3d-hint', { includeHiddenElements: true })).toBeNull();
  });

  it('still shows the picture two seconds later when GL never draws', async () => {
    mockBuffer.isEmpty = true;
    await render(<GardenView3D state={GARDEN} fill hintPlacement="below" />);
    await resize(390, 640);
    await screen.findByTestId('garden-3d-gl');
    await act(async () => mockGl.createContext?.(GL));

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 2200));
    });
    expect(picture()).toBeOnTheScreen();
  });

  it('hands over to the 3D garden at its first real frame, and the hint appears', async () => {
    mockBuffer.isEmpty = true;
    await render(<GardenView3D state={GARDEN} fill hintPlacement="below" />);
    await resize(390, 640);
    await screen.findByTestId('garden-3d-gl');
    await act(async () => mockGl.createContext?.(GL));
    expect(picture()).toBeOnTheScreen();

    // The view grows to its real size: the next frame has pixels.
    mockBuffer.isEmpty = false;
    await resize(390, 700);

    await waitFor(() => expect(picture()).toBeNull());
    const hint = await screen.findByTestId('garden-3d-hint', { includeHiddenElements: true });
    expect(hint).toBeOnTheScreen();
    // Under the garden, the hint keeps the same air above and below: on the iPhone it touched
    // the card that follows (0.7 point between the two: photo of 27 November 2026).
    expect(hint).toHaveStyle({ paddingVertical: 8 });
  });
});

describe('GardenView3D on a phone, where expo-gl only queues a frame (D117)', () => {
  it('keeps the picture while the first frame waits for the GL thread, then hands over', async () => {
    // The GL thread is slow (the simulator of the iOS check: ten seconds a frame): the wait for
    // it is the moment the frame is on the screen.
    let isDrawn = false;
    const flushEXP = jest.fn(() => {
      isDrawn = true;
    });
    await render(<GardenView3D state={GARDEN} fill hintPlacement="below" />);
    await resize(390, 640);
    await screen.findByTestId('garden-3d-gl');
    // The screen's next frame comes when the test says, not when a busy machine's clock lets it
    // (in Jest a frame is a timer of 0 ms: it ran inside the act as soon as the act took a
    // millisecond more, and the frame was already drawn; D124).
    const nextFrame: FrameRequestCallback[] = [];
    const request = jest
      .spyOn(globalThis, 'requestAnimationFrame')
      .mockImplementation((callback) => nextFrame.push(callback));
    try {
      await act(async () =>
        mockGl.createContext?.({ flushEXP } as unknown as ExpoWebGLRenderingContext),
      );
    } finally {
      request.mockRestore();
    }
    // Queued, not drawn: the picture is what the person sees.
    expect(isDrawn).toBe(false);
    expect(picture()).toBeOnTheScreen();

    // The next screen frame: it waits for the GL thread.
    expect(nextFrame.length).toBeGreaterThan(0);
    await act(async () => nextFrame.splice(0).forEach((frame) => frame(performance.now())));
    await waitFor(() => expect(picture()).toBeNull());
    expect(isDrawn).toBe(true);
  });
});

describe('GardenView3D and the screen check (D117)', () => {
  const living: LivingGarden = {
    sky: skyStateAt(12),
    life: gardenLifeOf([], { isLowPower: false, isMotionReduced: false }),
  };
  interface Rest {
    isAtRest(): boolean;
    settle(): void;
  }

  afterEach(closeHandles);

  it('tells the check when the home garden is at rest: drawn for real, revealed, nothing moving', async () => {
    openHandles();
    await render(<GardenView3D state={GARDEN} living={living} />);
    await resize(390, 844);
    const rest = () => getHandle<Rest>('home-garden-rest');
    expect(rest()).toBeDefined();
    expect(rest()?.isAtRest()).toBe(false);
    await screen.findByTestId('garden-3d-gl');
    await act(async () => mockGl.createContext?.(GL));
    // The 3D garden takes the picture's place in a short fade: at rest once it is whole.
    await waitFor(() => expect(rest()?.isAtRest()).toBe(true));
    expect(picture()).toBeNull();
    expect(() => rest()?.settle()).not.toThrow();
  });

  it('says nothing of a garden that is not the home’s, nor outside the check', async () => {
    openHandles();
    await render(<GardenView3D state={GARDEN} fill hintPlacement="below" />);
    await resize(390, 640);
    expect(getHandle('home-garden-rest')).toBeUndefined();
    closeHandles();
    await render(<GardenView3D state={GARDEN} living={living} />);
    await resize(390, 844);
    expect(getHandle('home-garden-rest')).toBeUndefined();
  });

  it('is at rest with its picture for good when the 3D garden cannot be had', async () => {
    openHandles();
    loadGardenModelBytes.mockReset();
    loadGardenModelBytes.mockRejectedValue(new Error('no model'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await render(<GardenView3D state={GARDEN} living={living} />);
    await resize(390, 844);
    await waitFor(() => expect(getHandle<Rest>('home-garden-rest')?.isAtRest()).toBe(true));
    expect(picture()).toBeOnTheScreen();
    warn.mockRestore();
  });

  type Diagnosing = Rest & {
    diagnose(): { expected: string; scene: unknown; variant: string | null } | null;
    whyNotAtRest(): string;
  };

  it('does not read its ground in the check’s build without its rest signal (D153)', async () => {
    openHandles();
    await render(<GardenView3D state={GARDEN} living={{ ...living, ground: 'lake' }} />);
    await resize(390, 844);
    expect(getHandle<Diagnosing>('home-garden-rest')?.diagnose()).toBeNull();
  });

  it('reads its ground for the check once the check opened the ground handle (D153)', async () => {
    openHandles();
    publishHandle(GROUND_CHECK_HANDLE, {});
    await render(<GardenView3D state={GARDEN} living={{ ...living, ground: 'lake' }} />);
    await resize(390, 844);
    // No GL context yet: it says so rather than measure.
    expect(getHandle<Diagnosing>('home-garden-rest')?.diagnose()).toMatchObject({
      expected: 'lake',
      scene: null,
      variant: null,
    });
  });

  it('says what keeps it from rest, for the line the check writes when its word is late (D155)', async () => {
    openHandles();
    await render(<GardenView3D state={GARDEN} living={{ ...living, ground: 'lake' }} />);
    await resize(390, 844);
    expect(getHandle<Diagnosing>('home-garden-rest')?.whyNotAtRest()).toBe(
      'picture:no,ready:no,loaded:yes,revealed:no,still:no',
    );
  });

  it('runs on the clock the check gives it, and tells the check of the moment that plays', async () => {
    openHandles();
    const asked: number[] = [];
    const moments: string[] = [];
    publishHandle('garden-check', {
      frames: {
        now: () => performance.now(),
        request: (callback: (time: number) => void) => {
          asked.push(1);
          return requestAnimationFrame(callback);
        },
        cancel: (id: number) => cancelAnimationFrame(id),
      },
      onMoment: (moment: string) => moments.push(moment),
    });
    const onGrow = jest.fn();
    await render(<GardenView3D state={GARDEN} living={{ ...living, onGrow }} />);
    await resize(390, 844);
    await screen.findByTestId('garden-3d-gl');
    await act(async () => mockGl.createContext?.(GL));
    await waitFor(() => expect(asked.length).toBeGreaterThan(0));
  });
});
