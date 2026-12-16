/**
 * The ground under the first day's story never depends on the 3D garden drawing it (D152).
 *
 * The simulator photographed moments 2 and 3 of the first day with the island floating on the
 * page's gradient: neither the 3D lake nor the 3D earth on the screen, while the island, the sky's
 * clouds and the canals' water were (all drawn by the same GL view). The same happens to home
 * pictures of the young garden since at least e36c7d0e, at random from one run to the next; the
 * web export, with the 3D early or late, always shows the ground. What fails is the GL drawing of
 * the ground on that GPU-less simulator, not the story's state: so the story's ground is drawn in
 * 2D too (the still ground of D149, which the simulator draws: the entrance's pictures) and stays
 * under the 3D for as long as the story is told, of the kind the moment says.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ExpoWebGLRenderingContext } from 'expo-gl';

import { previewGardenState } from '../../garden-preview';
import { gardenLifeOf } from '../../living/life-rules';
import { skyStateAt } from '../../sky/sky-state';
import { showLanguage } from '../../test-support/screen-conditions';
import { GardenView3D, type LivingGarden } from '../garden-view-3d';
import { forgetGardenModel } from '../use-garden-model';
import { shippedGardenBytes } from '../test-support/shipped-model';
import '../garden-three';

const mockGl: { createContext: ((gl: ExpoWebGLRenderingContext) => void) | null } = {
  createContext: null,
};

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
  drawFrame: () => true,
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

const VIEW = { width: 402, height: 874 };
const GL = {} as ExpoWebGLRenderingContext;

beforeEach(async () => {
  mockGl.createContext = null;
  forgetGardenModel();
  loadGardenModelBytes.mockReset();
  loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
  await showLanguage('fr');
});

const living = (story: Partial<LivingGarden>): LivingGarden => ({
  sky: skyStateAt(10),
  life: gardenLifeOf([], { isLowPower: false, isMotionReduced: false }),
  room: { top: 230, bottom: 760 },
  ...story,
});

// The lake laid flat, or the lake's bed when the water is not there (D165).
const stillGround = () =>
  screen.queryByTestId('still-lake', { includeHiddenElements: true }) ??
  screen.queryAllByTestId('still-bed', { includeHiddenElements: true })[0] ??
  null;
const bed = () => screen.queryAllByTestId('still-bed', { includeHiddenElements: true })[0] ?? null;
const picture = () => screen.queryByTestId('garden-scene', { includeHiddenElements: true });

async function showDrawn(garden: LivingGarden, hizb = 1) {
  const view = await render(
    <GardenView3D state={previewGardenState({ hizbCompleted: hizb })} living={garden} />,
  );
  await fireEvent(screen.getByTestId('garden-3d'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: VIEW.width, height: VIEW.height } },
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 40));
  });
  await screen.findByTestId('garden-3d-gl');
  await act(async () => mockGl.createContext?.(GL));
  // The 3D garden has taken the still picture's place.
  await waitFor(() => expect(picture()).toBeNull());
  return view;
}

describe('the ground under the first day (D152)', () => {
  it('stays drawn under the 3D garden while the story is told, of the moment’s kind', async () => {
    const view = await showDrawn(living({ tellsStory: true, ground: 'lake', framing: 'story' }));
    const lake = stillGround();
    expect(lake).not.toBeNull();
    // The lake: water, with its ripples (an earth has none).
    expect(screen.getByTestId('still-lake-ripples', { includeHiddenElements: true })).toBeTruthy();
    // The moment changes the ground, not an animation that played: the drought's dry earth.
    await view.rerender(
      <GardenView3D
        state={previewGardenState({ hizbCompleted: 40, daysWithoutReading: 9 })}
        living={living({ tellsStory: true, ground: 'dry', framing: 'story' })}
      />,
    );
    expect(stillGround()).not.toBeNull();
    expect(bed()).not.toBeNull();
    expect(screen.queryByTestId('still-lake-ripples', { includeHiddenElements: true })).toBeNull();
  });

  it('reaches the bottom of the screen from the horizon, at the goal’s framing too', async () => {
    await showDrawn(
      living({
        tellsStory: true,
        ground: 'bare',
        framing: 'island',
        room: { top: 110, bottom: 430 },
      }),
      0,
    );
    const box = screen.getByTestId('garden-3d-still-ground', { includeHiddenElements: true });
    const style = box.props.style as {
      top?: number;
      bottom?: number;
      left?: number;
      right?: number;
    }[];
    const flat = Object.assign({}, ...[style].flat(3)) as Record<string, number>;
    expect(flat.bottom).toBe(0);
    expect(flat.left).toBe(0);
    expect(flat.right).toBe(0);
    expect(flat.top).toBeGreaterThanOrEqual(0);
    expect(flat.top).toBeLessThan(VIEW.height / 2);
  });

  it('leaves a living garden that is not the home as it was: no still ground once its 3D is there', async () => {
    // The home itself keeps its ground since D159 (`home-ground.test.tsx`), by `keepsFlatGround`.
    await showDrawn(living({ ground: 'lake', framing: 'close' }), 25);
    expect(stillGround()).toBeNull();
  });
});
