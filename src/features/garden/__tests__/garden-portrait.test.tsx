import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { closeHandles, getHandle, openHandles } from '@/features/screen-check/handles';
import type { GardenRest } from '@/features/screen-check/rest-watch';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { LEVEL_1_ART } from '../garden-art';
import { baseAsset, waterAsset } from '../garden-images';
import { GardenPortrait } from '../garden-portrait';
import { forgetGardenModel } from '../garden3d/use-garden-model';
import { stagePictureRect } from '../garden3d/stage-frame';
import { PORTRAIT } from '../portrait/config';
import { PORTRAIT_ASPECT_RATIO, portraitFrameFor, portraitScene } from '../portrait/portrait-state';
import { PortraitSurface } from '../portrait/portrait-surface';
import { pictureStep } from '../growth-pose';
import { showLanguage } from '../test-support/screen-conditions';

// The native image keeps none of its props under Jest: this stand-in keeps them.
jest.mock('expo-image', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return { Image: (props: object) => createElement('MockImage', props) };
});
// A GL view that never gives a context; or, when a test says so, one that throws as expo-gl's does
// in a browser without WebGL (« Browser does not support WebGL », seen on the web export).
const mockGl = { throws: false };
jest.mock('expo-gl', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    GLView: (props: { testID?: string }) => {
      if (mockGl.throws) throw new Error('Browser does not support WebGL');
      return createElement(View, { testID: props.testID });
    },
  };
});
jest.mock('../garden3d/load-garden-model', () => ({ loadGardenModelBytes: jest.fn() }));

const { loadGardenModelBytes } = jest.requireMock<{ loadGardenModelBytes: jest.Mock }>(
  '../garden3d/load-garden-model',
);

// The project compiles without Node's types: the two functions needed (as test-support/shipped-model).
const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string) => { buffer: ArrayBuffer; byteOffset: number; byteLength: number };
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

/** The baked garden that ships with the app. */
function shippedGardenBytes(): ArrayBuffer {
  const file = readFileSync(
    resolve(
      expect.getState().testPath ?? '',
      '../../../../../assets/models/garden/level-1/garden.glb',
    ),
  );
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
}

/** The portrait is hidden from VoiceOver: its parts are found among the hidden elements. */
const HIDDEN = { includeHiddenElements: true } as const;

const WEEK = { variant: 'fountain-courtyard', hizbDone: 24, hour: 10.5 } as const;

/** The pictures the portrait's still image draws now. */
function drawnImages() {
  return screen.getByTestId('garden-scene', HIDDEN).queryAll(({ type }) => type === 'MockImage');
}
const drawnAssets = () => drawnImages().map(({ props }) => props.source);

async function layOut(width = 393, height = 240) {
  await fireEvent(screen.getByTestId('garden-portrait', HIDDEN), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  });
}

beforeEach(async () => {
  forgetGardenModel();
  loadGardenModelBytes.mockReset();
  await showLanguage('fr');
});
afterEach(async () => {
  jest.useRealTimers();
  await resetDeviceConditions();
});

describe('without GL, and while the 3D garden loads', () => {
  it('shows the still picture of the same evening, never an empty frame', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    await render(<GardenPortrait {...WEEK} />);
    // Before any layout already.
    expect(drawnAssets()).toEqual([baseAsset('h24-f0'), waterAsset('h24-f0-w2')]);
    await layOut();
    expect(drawnAssets()).toEqual([baseAsset('h24-f0'), waterAsset('h24-f0-w2')]);
  });

  it('keeps the picture for good when the 3D garden cannot load', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    loadGardenModelBytes.mockRejectedValue(new Error('no model'));
    await render(<GardenPortrait {...WEEK} hizbDone={20} />);
    await layOut();
    await act(async () => undefined);
    expect(drawnAssets()).toEqual([baseAsset('h20-f0'), waterAsset('h20-f0-w2')]);
    expect(screen.queryByTestId('garden-portrait-gl', HIDDEN)).toBeNull();
  });

  it('keeps the picture when the GL view itself fails (a browser without WebGL)', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockGl.throws = true;
    loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
    try {
      await render(<GardenPortrait {...WEEK} glow={['fountain']} />);
      await layOut();
      await act(async () => undefined);
      expect(drawnAssets()).toEqual([baseAsset('h24-f0'), waterAsset('h24-f0-w2')]);
      expect(screen.queryByTestId('garden-portrait-gl', HIDDEN)).toBeNull();
    } finally {
      mockGl.throws = false;
    }
  });

  it('another evening is another picture, faded in over 0.15 s, with no walk through the days between', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    await render(<GardenPortrait {...WEEK} hizbDone={24} />);
    await screen.rerender(<GardenPortrait {...WEEK} hizbDone={19} />);
    const [base] = drawnImages();
    expect(base?.props.source).toBe(baseAsset('h19-f0'));
    expect(base?.props.transition).toEqual({ duration: PORTRAIT.fadeMs, effect: 'cross-dissolve' });
  });

  it('with Reduce Motion: the same fade, and nothing else moves', async () => {
    setDeviceConditions({ reducedMotion: true });
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    await render(<GardenPortrait {...WEEK} hizbDone={24} />);
    await screen.rerender(<GardenPortrait {...WEEK} hizbDone={19} />);
    const [base] = drawnImages();
    expect(base?.props.transition).toEqual({ duration: PORTRAIT.fadeMs, effect: 'cross-dissolve' });
  });

  it('the plant growing that evening takes its size at once: never a growth in motion', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    const scene = portraitScene(20, 2);
    await render(<GardenPortrait {...WEEK} hizbDone={20} pagesInHizb={2} />);
    await layOut();
    // The picture's own box, where the growing plant is laid.
    await fireEvent(screen.getByTestId('garden-scene', HIDDEN), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 220 } },
    });
    await screen.rerender(<GardenPortrait {...WEEK} hizbDone={20} pagesInHizb={6} />);
    const later = portraitScene(20, 6);
    expect(scene.growth?.growth).not.toBe(later.growth?.growth);
    // No timer has run: the size is already the new one.
    expect(screen.getByTestId('garden-growing-sprite', HIDDEN)).toHaveStyle({
      transform: [{ scale: pictureStep(later.growth?.growth ?? 0)?.scale }],
    });
  });

  it('says it has shown the image, once its fade is over', async () => {
    jest.useFakeTimers();
    const onShown = jest.fn();
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    await render(<GardenPortrait {...WEEK} onShown={onShown} />);
    await act(async () => jest.advanceTimersByTime(PORTRAIT.fadeMs));
    expect(onShown).toHaveBeenCalledTimes(1);
    await screen.rerender(<GardenPortrait {...WEEK} hizbDone={23} onShown={onShown} />);
    await act(async () => jest.advanceTimersByTime(PORTRAIT.fadeMs));
    expect(onShown).toHaveBeenCalledTimes(2);
  });
});

describe('for the check: it says when it can be photographed', () => {
  const rest = () => getHandle<GardenRest>('garden-portrait-rest');

  beforeEach(() => openHandles());
  afterEach(() => closeHandles());

  it('is not at rest while the 3D garden loads: its still picture is only standing in', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    await render(<GardenPortrait {...WEEK} />);
    await layOut();
    expect(rest()?.isAtRest()).toBe(false);
  });

  it('is at rest on its picture when the 3D garden cannot come', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    loadGardenModelBytes.mockRejectedValue(new Error('no model'));
    await render(<GardenPortrait {...WEEK} />);
    await layOut();
    await act(async () => undefined);
    expect(rest()?.isAtRest()).toBe(true);
  });

  it('waits for the 3D image to have faded in over the picture, and settles it on the screen', async () => {
    loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
    const atRest = jest.spyOn(PortraitSurface.prototype, 'isAtRest', 'get').mockReturnValue(true);
    const settle = jest.spyOn(PortraitSurface.prototype, 'settle').mockImplementation(() => {});
    await render(<GardenPortrait {...WEEK} />);
    await layOut();
    expect(await screen.findByTestId('garden-portrait-gl', HIDDEN)).toBeOnTheScreen();
    // Drawn, but the 3D image has not yet faded in over the picture.
    expect(rest()?.isAtRest()).toBe(false);
    rest()?.settle();
    expect(settle).toHaveBeenCalledTimes(1);
    atRest.mockRestore();
    settle.mockRestore();
  });

  it('takes its word back when it leaves the screen', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    const view = await render(<GardenPortrait {...WEEK} />);
    expect(rest()).toBeDefined();
    await view.unmount();
    expect(rest()).toBeUndefined();
  });
});

describe('its box', () => {
  const rootStyle = () =>
    StyleSheet.flatten(screen.getByTestId('garden-portrait', HIDDEN).props.style);

  it('takes its own proportions from the width it is given, when the screen gives no box', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    await render(<GardenPortrait {...WEEK} />);
    expect(rootStyle()).toMatchObject({ alignSelf: 'stretch', aspectRatio: PORTRAIT_ASPECT_RATIO });
  });

  // On the iPhone (simulator, 8 December 2026) the profile's island was a fifth too large, pushed
  // to one side and cut by the screen's edge: the screen gives the portrait a width and a height,
  // and the layout engine of the phone works the width out again from the height and the
  // proportions when it has all three. A browser does not: the web export showed nothing.
  it('keeps the width and height a screen gives it: its own proportions step aside', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    await render(<GardenPortrait {...WEEK} style={{ width: 402, height: 375 }} />);
    const style = rootStyle();
    expect(style).toMatchObject({ width: 402, height: 375 });
    expect(style.aspectRatio).toBeUndefined();
  });

  it('keeps its proportions beside a width alone, or a height alone', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    const view = await render(<GardenPortrait {...WEEK} style={{ width: 300 }} />);
    expect(rootStyle()).toMatchObject({ width: 300, aspectRatio: PORTRAIT_ASPECT_RATIO });
    await view.rerender(<GardenPortrait {...WEEK} style={{ height: 200 }} />);
    expect(rootStyle()).toMatchObject({ height: 200, aspectRatio: PORTRAIT_ASPECT_RATIO });
  });
});

describe('for VoiceOver', () => {
  it('is a decorative image: hidden, the screen carries the words', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    await render(<GardenPortrait {...WEEK} />);
    const root = screen.getByTestId('garden-portrait', HIDDEN);
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
  });
});

describe('with GL', () => {
  it('asks the 3D garden for the evening, its hour, its glows and its touched element', async () => {
    const request = jest.spyOn(PortraitSurface.prototype, 'request');
    loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
    await render(<GardenPortrait {...WEEK} glow={['fountain', 'springs']} />);
    await layOut();
    expect(await screen.findByTestId('garden-portrait-gl', HIDDEN)).toBeOnTheScreen();
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ stage: { count: 24, water: 2, foliage: 0 }, glow: [20, 24] }),
    );
    await screen.rerender(<GardenPortrait {...WEEK} glow={['fountain']} focus="fountain" />);
    expect(request).toHaveBeenLastCalledWith(
      expect.objectContaining({ hour: 10.5, glow: [20], focus: 20 }),
    );
    request.mockRestore();
  });

  it('lets its GL go while its screen is not in front, and takes it again when it comes back', async () => {
    const detach = jest.spyOn(PortraitSurface.prototype, 'detach');
    loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
    await render(<GardenPortrait {...WEEK} isActive />);
    await layOut();
    await screen.findByTestId('garden-portrait-gl', HIDDEN);
    await screen.rerender(<GardenPortrait {...WEEK} isActive={false} />);
    expect(detach).toHaveBeenCalled();
    expect(screen.queryByTestId('garden-portrait-gl', HIDDEN)).toBeNull();
    // The picture is what shows meanwhile.
    expect(drawnAssets()).toEqual([baseAsset('h24-f0'), waterAsset('h24-f0-w2')]);
    await screen.rerender(<GardenPortrait {...WEEK} isActive />);
    expect(await screen.findByTestId('garden-portrait-gl', HIDDEN)).toBeOnTheScreen();
    detach.mockRestore();
  });

  // A level garden's first art is a placeholder (the first garden's, `useGardenArt`): its pack
  // comes a moment later, with another model. On the simulator (8 December 2026, « Oasis ») the
  // portrait was then photographed empty: it still believed its 3D image was on the screen, hid
  // its picture, and told the check it was at rest, while the new GL view had drawn nothing yet.
  describe('when its garden changes under it (a placeholder gives way to its pack)', () => {
    const rest = () => getHandle<GardenRest>('garden-portrait-rest');
    const pictureShows = () => screen.queryByTestId('garden-scene', HIDDEN) !== null;

    beforeEach(() => openHandles());
    afterEach(() => closeHandles());

    it('lets the old GL go, shows the picture again and is not at rest until the new garden has drawn', async () => {
      const request = jest.spyOn(PortraitSurface.prototype, 'request');
      const detach = jest.spyOn(PortraitSurface.prototype, 'detach');
      // The surface's own word, as a context that has drawn would give it.
      const atRest = jest.spyOn(PortraitSurface.prototype, 'isAtRest', 'get').mockReturnValue(true);
      loadGardenModelBytes.mockResolvedValue(shippedGardenBytes());
      await render(<GardenPortrait {...WEEK} />);
      await layOut();
      await screen.findByTestId('garden-portrait-gl', HIDDEN);
      // The first frame is on the screen: the 3D image fades in, the picture goes.
      const surface = request.mock.instances[0] as unknown as {
        options: { onReady: () => void };
      };
      await act(async () => surface.options.onReady());
      await act(async () => new Promise((done) => setTimeout(done, PORTRAIT.fadeMs + 100)));
      expect(pictureShows()).toBe(false);
      expect(rest()?.isAtRest()).toBe(true);

      // The pack arrives: another garden, whose model is still being read.
      let give: (bytes: ArrayBuffer) => void = () => undefined;
      const pack = {
        ...LEVEL_1_ART,
        key: 'level-2-test',
        loadModel: () =>
          new Promise<ArrayBuffer>((resolve) => {
            give = resolve;
          }),
      };
      detach.mockClear();
      await screen.rerender(<GardenPortrait {...WEEK} art={pack} />);
      expect(screen.queryByTestId('garden-portrait-gl', HIDDEN)).toBeNull();
      expect(detach).toHaveBeenCalledTimes(1);
      expect(pictureShows()).toBe(true);
      expect(rest()?.isAtRest()).toBe(false);

      // Its model is read: a new GL view, which has drawn nothing yet. The picture stays.
      await act(async () => give(shippedGardenBytes()));
      expect(await screen.findByTestId('garden-portrait-gl', HIDDEN)).toBeOnTheScreen();
      expect(pictureShows()).toBe(true);
      expect(rest()?.isAtRest()).toBe(false);

      request.mockRestore();
      detach.mockRestore();
      atRest.mockRestore();
    });
  });

  it('lays the picture exactly where the 3D garden draws the island (no jump between them)', async () => {
    loadGardenModelBytes.mockReturnValue(new Promise(() => undefined));
    await render(<GardenPortrait {...WEEK} />);
    await layOut(393, 240);
    const view = { width: 393, height: 240 };
    const rect = stagePictureRect(view, portraitFrameFor(view));
    const box = StyleSheet.flatten(
      screen.getByTestId('garden-portrait-picture', HIDDEN).props.style,
    );
    expect(box).toMatchObject({
      left: rect.left,
      right: rect.left,
      top: rect.top,
      height: rect.height,
    });
  });
});
