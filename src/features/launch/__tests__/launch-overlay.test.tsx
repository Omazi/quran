import { render, screen } from '@testing-library/react-native';
import { makeMutable } from 'react-native-reanimated';

import { launchPage } from '@/ui';
import { contrastRatio } from '@/ui/test-support/contrast';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { LaunchOverlay, type LaunchOverlayProps } from '../launch-overlay';
import { NEVER, launchPlan, type LaunchMotion } from '../launch-timeline';
import { pageLayout } from '../page-geometry';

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
    ['light', launchPage.paper.light],
    ['dark', launchPage.paper.dark],
  ] as const)(
    'is the flat paper of the native launch screen in the %s appearance before anything moves',
    async (scheme, paper) => {
      setDeviceConditions({ scheme });
      await render(<LaunchOverlay {...props(null)} />);
      expect(screen.queryByTestId('launch-mark', hidden)).toBeNull();
      const flat = overlay().children[0] as unknown as { props: { style?: unknown } };
      expect(styleOf(flat).backgroundColor).toBe(paper);
    },
  );

  it.each([
    ['light', launchPage.paper.light],
    ['dark', launchPage.paper.dark],
  ] as const)(
    'starts its first frame on that same paper in the %s appearance: no flash',
    async (scheme, paper) => {
      setDeviceConditions({ scheme });
      await render(<LaunchOverlay {...props('full')} />);
      expect(screen.getByTestId('launch-page', hidden)).toHaveStyle({ backgroundColor: paper });
    },
  );

  it('draws the page, the medallion, the name and its drop, and nothing that can be read', async () => {
    for (const motion of ['full', 'brief', 'reduced'] as const) {
      const { unmount } = await render(<LaunchOverlay {...props(motion)} />);
      expect(screen.getByTestId('launch-medallion', hidden)).toBeTruthy();
      expect(screen.getByTestId('launch-rule', hidden)).toBeTruthy();
      expect(screen.getByTestId('launch-mark', hidden)).toBeTruthy();
      expect(screen.getByTestId('launch-drop', hidden)).toBeTruthy();
      expect(screen.queryByText(/./)).toBeNull();
      await unmount();
    }
  });

  it('places the name 194 points wide at the heart of the medallion (the test window: 390 × 844)', async () => {
    setDeviceConditions();
    await render(<LaunchOverlay {...props('full')} />);
    const layout = pageLayout(390, 844);
    const box = screen.getByTestId('launch-mark', hidden).parent;
    expect(box).toHaveStyle({ left: layout.name.left, top: layout.name.top });
    expect(layout.name.side).toBeCloseTo(194 * (390 / 393), 6);
  });

  it('writes the name in the app’s ink: 13:1 on the paper, 15:1 on the warm black (the mockup)', () => {
    expect(contrastRatio(launchPage.ink.light, launchPage.paper.light)).toBeGreaterThanOrEqual(13);
    expect(contrastRatio(launchPage.ink.dark, launchPage.paper.dark)).toBeGreaterThanOrEqual(15);
    // Where the name sits: on the field of the medallion, a hair lighter than the page (the
    // mockup measured on the page; on its field at night it is 14.3:1, measured here).
    expect(contrastRatio(launchPage.ink.light, launchPage.field.light)).toBeGreaterThanOrEqual(13);
    expect(contrastRatio(launchPage.ink.dark, launchPage.field.dark)).toBeGreaterThanOrEqual(14);
  });

  it('shows nothing of the name or its drop at the first frame', async () => {
    await render(<LaunchOverlay {...props('full')} />);
    expect(screen.getByTestId('launch-drop', hidden)).toHaveStyle({ opacity: 0 });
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

  it('is the paper the overlay takes over, the warm black at night, so nothing flashes', () => {
    expect(splash.backgroundColor).toBe('#F4F0E6');
    expect(splash.dark.backgroundColor).toBe('#171512');
    expect(splash.backgroundColor).toBe(launchPage.paper.light);
    expect(splash.dark.backgroundColor).toBe(launchPage.paper.dark);
  });

  it('shows no picture: the page is drawn by the overlay, which must start from bare paper', () => {
    expect(splash).not.toHaveProperty('image');
    expect(splash.dark).not.toHaveProperty('image');
  });
});
