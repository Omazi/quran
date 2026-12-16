/**
 * D159: the home garden keeps its flat ground under its 3D (a net against the lake the simulator's
 * GL sometimes does not draw: the island floating on the sky's gradient, for one to three
 * minutes), as the first day's story already does (D152). Only the home: a friend's garden, a
 * badge, a band have none. The ground follows the garden's frame where that can be known (a room
 * measured again, the island then the close garden, contemplating) and goes where it cannot (a
 * camera the person tilted or zoomed, the glide to the plant).
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ExpoWebGLRenderingContext } from 'expo-gl';

import { closeHandles, getHandle, openHandles } from '@/features/screen-check/handles';

import { previewGardenState } from '../../garden-preview';
import { gardenLifeOf } from '../../living/life-rules';
import { skyStateAt } from '../../sky/sky-state';
import { showLanguage } from '../../test-support/screen-conditions';
import { DEFAULT_ORBIT } from '../camera-rig';
import { GARDEN_3D } from '../config';
import type { OrbitController } from '../orbit-controller';
import { landingPoints } from '../launch-landing';
import { stageFrameFor } from '../stage-frame';
import { GardenView3D, type GardenControls, type LivingGarden } from '../garden-view-3d';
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
const ROOM = { top: 140, bottom: 560 };
const CONTEMPLATE_ROOM = { top: 59, bottom: 800 };
const GL = {} as ExpoWebGLRenderingContext;

beforeEach(async () => {
  mockGl.createContext = null;
  forgetGardenModel();
  loadGardenModelBytes.mockReset();
  loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
  await showLanguage('fr');
});

afterEach(closeHandles);

const living = (garden: Partial<LivingGarden>): LivingGarden => ({
  sky: skyStateAt(10),
  life: gardenLifeOf([], { isLowPower: false, isMotionReduced: false }),
  room: ROOM,
  contemplateRoom: CONTEMPLATE_ROOM,
  ...garden,
});

/** The home as it lives: its flat ground kept (what `LivingHome` asks for). */
const home = (garden: Partial<LivingGarden> = {}) =>
  living({ keepsFlatGround: true, ground: 'lake', framing: 'island', ...garden });

// The lake laid flat, or the lake's bed when the water is not there (D165).
const stillGround = () =>
  screen.queryByTestId('still-lake', { includeHiddenElements: true }) ??
  screen.queryAllByTestId('still-bed', { includeHiddenElements: true })[0] ??
  null;
const bed = () => screen.queryAllByTestId('still-bed', { includeHiddenElements: true })[0] ?? null;
const ripples = () => screen.queryByTestId('still-lake-ripples', { includeHiddenElements: true });
const picture = () => screen.queryByTestId('garden-scene', { includeHiddenElements: true });
const GROUND_BOX = 'garden-3d-still-ground';

/** The top of the flat ground's box, in points from the top of the view. */
function groundTop(): number {
  const box = screen.getByTestId(GROUND_BOX, { includeHiddenElements: true });
  const flat = Object.assign({}, ...[box.props.style as object].flat(3)) as { top: number };
  return flat.top;
}

/** Where the 3D garden's horizon is at rest in this room, for this way of resting. */
function horizonOf(framing: 'island' | 'close', room = ROOM): number {
  return landingPoints(stageFrameFor(VIEW, room, { framing }), VIEW, { x: 0, y: 0 }).horizonY;
}

async function showDrawn(garden: LivingGarden, hizb = 25) {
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

describe('the flat ground under the home garden, once its 3D has drawn (D159)', () => {
  it('keeps the lake, with its ripples', async () => {
    await showDrawn(home({ ground: 'lake' }));
    expect(stillGround()).not.toBeNull();
    expect(ripples()).not.toBeNull();
  });

  it.each(['dry', 'bare'] as const)(
    'keeps the earth of a garden that is %s: the lake’s bed (D165)',
    async (ground) => {
      await showDrawn(home({ ground }));
      expect(stillGround()).not.toBeNull();
      expect(bed()).not.toBeNull();
      expect(ripples()).toBeNull();
    },
  );

  it('keeps the kind the state says when the state changes', async () => {
    const view = await showDrawn(home({ ground: 'lake' }));
    await view.rerender(
      <GardenView3D
        state={previewGardenState({ hizbCompleted: 25, daysWithoutReading: 9 })}
        living={home({ ground: 'dry' })}
      />,
    );
    expect(stillGround()).not.toBeNull();
    expect(ripples()).toBeNull();
  });

  it('keeps nothing when the home has no ground to show', async () => {
    await showDrawn(home({ ground: 'none' }));
    expect(stillGround()).toBeNull();
  });

  it('is not kept by a living garden that is not the home (a friend’s, a memorial)', async () => {
    await showDrawn(living({ ground: 'lake', framing: 'island' }));
    expect(stillGround()).toBeNull();
  });

  it('is not kept when the check asks to see what the GL draws alone', async () => {
    await showDrawn(home({ ground: 'lake', keepsFlatGround: false }));
    expect(stillGround()).toBeNull();
  });

  it('is kept as before while the first day is told, whatever the flag says (D152)', async () => {
    await showDrawn(home({ tellsStory: true, keepsFlatGround: false, framing: 'story' }));
    expect(stillGround()).not.toBeNull();
  });

  it('has a foot under the box, so that a horizon moving down leaves no empty band', async () => {
    await showDrawn(home());
    const foot = screen.getByTestId('garden-3d-still-ground-foot', { includeHiddenElements: true });
    const flat = Object.assign({}, ...[foot.props.style as object].flat(3)) as {
      top: string;
      height: number;
    };
    expect(flat.top).toBe('100%');
    expect(flat.height).toBeGreaterThanOrEqual(VIEW.height);
  });
});

/** How far the flat ground's box is shifted from its horizon: what its glide starts from. */
function groundShift(): number {
  const box = screen.getByTestId(GROUND_BOX, { includeHiddenElements: true });
  const flat = Object.assign({}, ...[box.props.style as object].flat(3)) as {
    transform: { translateY: number }[];
  };
  return flat.transform[0]?.translateY ?? Number.NaN;
}

describe('the horizon of the flat ground follows the frame of the home garden (D159)', () => {
  it('glides there from the horizon it had, as the frame does (D111)', async () => {
    const view = await showDrawn(home({ framing: 'island' }));
    expect(groundShift()).toBe(0);
    const state = previewGardenState({ hizbCompleted: 25 });
    await view.rerender(<GardenView3D state={state} living={home({ framing: 'close' })} />);
    expect(groundShift()).toBeCloseTo(horizonOf('island') - horizonOf('close'), 3);
  });

  it('does not glide for a room measured again: the 3D frame jumps, so does the ground', async () => {
    const view = await showDrawn(home({ framing: 'island' }));
    const state = previewGardenState({ hizbCompleted: 25 });
    await view.rerender(
      <GardenView3D
        state={state}
        living={home({ framing: 'island', room: { top: 140, bottom: 640 } })}
      />,
    );
    expect(groundShift()).toBe(0);
  });

  it('glides to the contemplated horizon with the frame', async () => {
    let controls: GardenControls | null = null;
    await showDrawn(home({ onControlsReady: (given) => (controls = given) }));
    await act(async () => controls?.contemplate(true));
    expect(groundShift()).toBeCloseTo(
      horizonOf('island') - horizonOf('island', CONTEMPLATE_ROOM),
      3,
    );
  });

  it('starts where the 3D garden’s horizon is at rest', async () => {
    await showDrawn(home());
    expect(groundTop()).toBeCloseTo(horizonOf('island'), 5);
  });

  it('goes to the other horizon when the garden rests close (D111)', async () => {
    const view = await showDrawn(home({ framing: 'island' }));
    const before = groundTop();
    await view.rerender(
      <GardenView3D
        state={previewGardenState({ hizbCompleted: 25 })}
        living={home({ framing: 'close' })}
      />,
    );
    expect(groundTop()).toBeCloseTo(horizonOf('close'), 5);
    expect(groundTop()).not.toBeCloseTo(before, 1);
  });

  it('goes to the horizon of a room measured again', async () => {
    const view = await showDrawn(home({ framing: 'island' }));
    const taller = { top: 140, bottom: 640 };
    await view.rerender(
      <GardenView3D
        state={previewGardenState({ hizbCompleted: 25 })}
        living={home({ framing: 'island', room: taller })}
      />,
    );
    expect(groundTop()).toBeCloseTo(horizonOf('island', taller), 5);
  });

  it('goes to the contemplated garden’s horizon, and comes back', async () => {
    let controls: GardenControls | null = null;
    await showDrawn(home({ onControlsReady: (given) => (controls = given) }));
    const rest = groundTop();
    await act(async () => controls?.contemplate(true));
    expect(groundTop()).toBeCloseTo(horizonOf('island', CONTEMPLATE_ROOM), 5);
    expect(groundTop()).not.toBeCloseTo(rest, 1);
    await act(async () => controls?.contemplate(false));
    expect(groundTop()).toBeCloseTo(rest, 5);
    expect(stillGround()).not.toBeNull();
  });
});

describe('the flat ground gives way where the camera’s horizon cannot be followed (D159)', () => {
  async function showWithController() {
    openHandles();
    await showDrawn(home());
    const controller = getHandle<OrbitController>('garden-controller');
    if (controller === undefined) throw new Error('the garden published no controller');
    return controller;
  }

  it('goes while the camera is zoomed, tilted or moved, and comes back at the rest', async () => {
    const controller = await showWithController();
    expect(stillGround()).not.toBeNull();

    for (const orbit of [
      { ...DEFAULT_ORBIT, zoom: 1.8 },
      { ...DEFAULT_ORBIT, elevation: 0.9 },
      { ...DEFAULT_ORBIT, zoom: 1.8, panY: 0.5 },
    ]) {
      await act(async () => controller.jumpTo(DEFAULT_ORBIT));
      await waitFor(() => expect(stillGround()).not.toBeNull());
      await act(async () => controller.jumpTo(orbit));
      await waitFor(() => expect(stillGround()).toBeNull());
    }

    await act(async () => controller.jumpTo(DEFAULT_ORBIT));
    await waitFor(() => expect(stillGround()).not.toBeNull());
  });

  it('stays while the garden only turns: the horizon is behind the island', async () => {
    const controller = await showWithController();
    await act(async () => controller.jumpTo({ ...DEFAULT_ORBIT, azimuth: 1.3 }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 3 * GARDEN_3D.groundFollow.pollMs));
    });
    expect(stillGround()).not.toBeNull();
  });

  it('follows a finger that tilts the garden, and the return to rest after it', async () => {
    const controller = await showWithController();
    await act(async () => {
      controller.dragStart();
      controller.dragMove(0, 80);
    });
    await waitFor(() => expect(stillGround()).toBeNull());
    await act(async () => controller.dragEnd(0, true));
    await act(async () => controller.reset());
    await waitFor(() => expect(stillGround()).not.toBeNull());
  });
});
