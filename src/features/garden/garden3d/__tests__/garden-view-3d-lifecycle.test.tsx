import { fireEvent, render, screen } from '@testing-library/react-native';
import { PixelRatio, StyleSheet } from 'react-native';

import { previewGardenState } from '../../garden-preview';
import { skyStateAt } from '../../sky/sky-state';
import { showLanguage } from '../../test-support/screen-conditions';
import { GardenSurface } from '../garden-surface';
import { GardenView3D } from '../garden-view-3d';
import { forgetGardenModel } from '../use-garden-model';
import { shippedGardenBytes } from '../test-support/shipped-model';

/** What happened, in order: the GL view leaving, the surface letting its context go. */
const mockEvents: string[] = [];

jest.mock('expo-gl', () => {
  const { Component, createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  // A GL view that says when it leaves: the native context goes with it.
  class GLView extends Component<{ testID?: string }> {
    override componentWillUnmount() {
      mockEvents.push('gl-view-unmounted');
    }
    override render() {
      return createElement(View, { testID: this.props.testID });
    }
  }
  return { GLView };
});
jest.mock('../load-garden-model', () => ({ loadGardenModelBytes: jest.fn() }));
jest.mock('@/data/storage', () => ({
  deviceStorage: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => undefined),
    removeItem: jest.fn(async () => undefined),
  },
}));

const { loadGardenModelBytes } = jest.requireMock<{ loadGardenModelBytes: jest.Mock }>(
  '../load-garden-model',
);

beforeEach(async () => {
  mockEvents.length = 0;
  forgetGardenModel();
  await showLanguage('fr');
});

describe('GardenView3D leaving the screen', () => {
  it('lets the GL context go in the same commit that removes the GL view, before it leaves', async () => {
    const dispose = jest.spyOn(GardenSurface.prototype, 'dispose').mockImplementation(function (
      this: GardenSurface,
    ) {
      mockEvents.push('surface-disposed');
    });
    loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
    const { unmount } = await render(
      <GardenView3D state={previewGardenState({ hizbCompleted: 24 })} />,
    );
    await fireEvent(screen.getByTestId('garden-3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 272 } },
    });
    await screen.findByTestId('garden-3d-gl');
    await unmount();
    // A passive effect would let the surface go after the view, leaving a moment where a frame
    // (a glide, a gesture event, a layout) draws into a context that is gone.
    expect(mockEvents).toEqual(['surface-disposed', 'gl-view-unmounted']);
    dispose.mockRestore();
  });
});

describe('the home garden while the home is left (D52)', () => {
  it('removes its GL view and lets the context go; back in front, the GL view returns', async () => {
    const detach = jest.spyOn(GardenSurface.prototype, 'detach');
    loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
    const living = {
      sky: skyStateAt(13),
      life: { fireflies: 0, leaves: 0, butterflies: 0, birds: 0 },
    };
    const state = previewGardenState({ hizbCompleted: 24 });
    const { rerender } = await render(<GardenView3D state={state} living={living} isActive />);
    await fireEvent(screen.getByTestId('garden-3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } },
    });
    await screen.findByTestId('garden-3d-gl');

    await rerender(<GardenView3D state={state} living={living} isActive={false} />);
    expect(detach).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('garden-3d-gl')).toBeNull();
    expect(mockEvents).toContain('gl-view-unmounted');

    await rerender(<GardenView3D state={state} living={living} isActive />);
    expect(await screen.findByTestId('garden-3d-gl')).toBeOnTheScreen();
    detach.mockRestore();
  });
});

describe('a still garden (a friend’s, the dry home) while its screen is not in front', () => {
  // iPhone 13 closure of 29 November 2026 (D57): the friend's page stays mounted in its tab's
  // stack when another tab is chosen, and its GL context (buffers, shadow map, programs) stayed
  // with it — the journal showed "GL context (still)" and never "GL released".
  it('removes its GL view and lets the context go; back in front, the GL view returns', async () => {
    const detach = jest.spyOn(GardenSurface.prototype, 'detach');
    loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
    const state = previewGardenState({ hizbCompleted: 24 });
    const { rerender } = await render(<GardenView3D state={state} isActive />);
    await fireEvent(screen.getByTestId('garden-3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 272 } },
    });
    await screen.findByTestId('garden-3d-gl');

    await rerender(<GardenView3D state={state} isActive={false} />);
    expect(detach).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('garden-3d-gl')).toBeNull();
    expect(mockEvents).toContain('gl-view-unmounted');

    await rerender(<GardenView3D state={state} isActive />);
    expect(await screen.findByTestId('garden-3d-gl')).toBeOnTheScreen();
    detach.mockRestore();
  });
});

describe('the GL view draws at 2 pixels per point at most (D52)', () => {
  async function glFrameOn(ratio: number) {
    const spy = jest.spyOn(PixelRatio, 'get').mockReturnValue(ratio);
    loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
    await render(<GardenView3D state={previewGardenState({ hizbCompleted: 24 })} />);
    await fireEvent(screen.getByTestId('garden-3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 272 } },
    });
    await screen.findByTestId('garden-3d-gl');
    const style = StyleSheet.flatten(screen.getByTestId('garden-3d-gl-frame').props.style);
    spy.mockRestore();
    return style;
  }

  it('on a 3x screen: a view two thirds as large, scaled up from its centre', async () => {
    const style = await glFrameOn(3);
    expect(style).toMatchObject({ position: 'absolute', width: '66.667%', height: '66.667%' });
    expect(style.top).toBe('16.667%');
    expect(style.left).toBe('16.667%');
    expect(style.transform).toEqual([{ scale: 1.5 }]);
  });

  it('on a 2x screen: the view as it is', async () => {
    const style = await glFrameOn(2);
    expect(style.transform).toBeUndefined();
    expect(style).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 });
  });
});
