import { render, screen } from '@testing-library/react-native';
import { makeMutable } from 'react-native-reanimated';

import { launchColors, launchInk } from '@/ui';
import { contrastRatio } from '@/ui/test-support/contrast';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { LaunchOverlay, type LaunchOverlayProps } from '../launch-overlay';
import { NEVER, launchPlan, type LaunchMotion } from '../launch-timeline';

const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string, encoding: 'utf8') => string;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

// The overlay is hidden from the accessibility tree: the queries must look at hidden elements.
const hidden = { includeHiddenElements: true } as const;
const overlay = () => screen.getByTestId('launch-overlay', hidden);

function props(motion: LaunchMotion | null, t = 0): LaunchOverlayProps {
  return {
    plan: motion === null ? null : launchPlan(motion),
    isLeaving: false,
    clock: { t: makeMutable(t), readyAt: makeMutable(0), touchAt: makeMutable(NEVER) },
    onLayout: jest.fn(),
    onTouch: jest.fn(),
  };
}

/** The flattened style of an element. */
function styleOf(element: { props: { style?: unknown } }): Record<string, unknown> {
  return Object.assign({}, ...([element.props.style].flat(Infinity) as object[]));
}

afterEach(resetDeviceConditions);

describe('LaunchOverlay', () => {
  it.each([
    ['light', launchColors.water.light],
    ['dark', launchColors.water.dark],
  ] as const)(
    'is the water of the native launch screen in the %s appearance before anything moves',
    async (scheme, water) => {
      setDeviceConditions({ scheme });
      await render(<LaunchOverlay {...props(null)} />);
      expect(screen.queryByTestId('launch-mark', hidden)).toBeNull();
      const flat = overlay().children[0] as unknown as { props: { style?: unknown } };
      expect(styleOf(flat).backgroundColor).toBe(water);
    },
  );

  it.each([
    ['light', launchColors.water.light],
    ['dark', launchColors.water.dark],
  ] as const)(
    'starts its first frame on that same water in the %s appearance: no flash',
    async (scheme, water) => {
      setDeviceConditions({ scheme });
      await render(<LaunchOverlay {...props('full')} />);
      expect(screen.getByTestId('launch-water', hidden)).toHaveStyle({ backgroundColor: water });
    },
  );

  it('draws the name, its drop of water, and nothing that can be read', async () => {
    for (const motion of ['full', 'brief', 'reduced'] as const) {
      const { unmount } = await render(<LaunchOverlay {...props(motion)} />);
      expect(screen.getByTestId('launch-mark', hidden)).toBeTruthy();
      expect(screen.getByTestId('launch-drop', hidden)).toBeTruthy();
      expect(screen.queryByText(/./)).toBeNull();
      await unmount();
    }
  });

  it('places the name 210 points wide, centred, at the mockup’s height (226 of 852 points)', async () => {
    // The test window is an iPhone 13's, 390 × 844 points.
    setDeviceConditions();
    await render(<LaunchOverlay {...props('full')} />);
    const box = screen.getByTestId('launch-mark', hidden).parent;
    expect(box).toHaveStyle({
      transform: [{ translateX: (390 - 210) / 2 }, { translateY: (844 * 226) / 852 }],
    });
    expect(launchInk.markWidth).toBe(210);
  });

  it('writes the name in the light gold of the validated mockup, readable on the water (D76, D61: 8.9:1)', () => {
    // The owner, 7 December 2026: « les couleurs de l'écran de lancement sont très moches ». The
    // name was written in the gold made for paper (#86590F): a dull brown on the deep water.
    expect(launchInk.ink.gold).toBe('#F3DCA2');
    for (const water of [launchColors.water.light, launchColors.water.dark]) {
      expect(contrastRatio(launchInk.ink.gold, water)).toBeGreaterThanOrEqual(8.9);
      expect(contrastRatio(launchInk.ink.white, water)).toBeGreaterThanOrEqual(8.9);
    }
  });

  it('shows the drop of water and the name at their first frame: nothing yet', async () => {
    await render(<LaunchOverlay {...props('full')} />);
    expect(screen.getByTestId('launch-drop', hidden)).toHaveStyle({ opacity: 0 });
    expect(screen.getByTestId('launch-mark', hidden)).toHaveStyle({ opacity: 1 });
  });

  it('is hidden from VoiceOver, says nothing, and keeps left and right in any language', async () => {
    await render(<LaunchOverlay {...props('full')} />);
    const root = overlay();
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(root.props.accessible).toBe(false);
    expect(styleOf(root).direction).toBe('ltr');
  });

  it('takes a touch while it covers, and lets touches through once the water opens', async () => {
    const covering = props('full');
    const { rerender } = await render(<LaunchOverlay {...covering} />);
    expect(overlay().props.pointerEvents).toBe('auto');
    overlay().props.onTouchStart();
    expect(covering.onTouch).toHaveBeenCalledTimes(1);
    await rerender(<LaunchOverlay {...covering} isLeaving />);
    expect(overlay().props.pointerEvents).toBe('none');
  });

  it('reports its first layout', async () => {
    const shown = props(null);
    await render(<LaunchOverlay {...shown} />);
    overlay().props.onLayout();
    expect(shown.onLayout).toHaveBeenCalledTimes(1);
  });
});

describe('the native launch screen', () => {
  const config = JSON.parse(
    readFileSync(resolve(expect.getState().testPath ?? '', '../../../../../app.json'), 'utf8'),
  ) as {
    expo: { plugins: [string, Record<string, unknown>][] };
  };
  const splash = config.expo.plugins.find(
    (plugin): plugin is [string, Record<string, unknown>] =>
      Array.isArray(plugin) && plugin[0] === 'expo-splash-screen',
  )?.[1] as {
    backgroundColor: string;
    dark: { backgroundColor: string };
  };

  it('is the colour the overlay takes over, in both appearances, so nothing flashes', () => {
    expect(splash.backgroundColor).toBe('#0B3C44');
    expect(splash.dark.backgroundColor).toBe('#072C33');
    expect(splash.backgroundColor).toBe(launchColors.water.light);
    expect(splash.dark.backgroundColor).toBe(launchColors.water.dark);
  });

  it('shows no picture: the name is written by the overlay, which must start from bare water', () => {
    expect(splash).not.toHaveProperty('image');
    expect(splash.dark).not.toHaveProperty('image');
  });
});
