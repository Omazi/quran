/**
 * The first drop on the screen and in its hook (docs/DECISIONS.md, D61): when it is there, what a
 * touch does, what Reduce Motion leaves out. Its timeline is first-drop.test.ts; the frame clock
 * does not run here, so the screen is seen at the first frame of the moment.
 */
import { act, fireEvent, renderHook, screen } from '@testing-library/react-native';

import type { NotificationPermissions } from '@/data/notifications';
import { quranRepository } from '@/data/quran';
import type { MushafPage } from '@/domain/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { resetLaunchSession } from '@/features/launch';
import { setLaunchCovering } from '@/features/launch/launch-session';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { BASMALA_INK } from '../basmala-ink';
import { OnboardingScreen } from '../onboarding-screen';
import { REPLAY } from '../pages';
import { useFirstDrop } from '../use-first-drop';
import { useOnboarding } from '../use-onboarding';

const TODAY = parseLocalDate('2026-11-25');
const WINDOW = { x: 0, y: 0, width: 390, height: 844 };
const hidden = { includeHiddenElements: true } as const;

let fatiha: MushafPage;
beforeAll(async () => {
  fatiha = await quranRepository.getPage(1);
});
afterEach(async () => {
  resetLaunchSession();
  await resetDeviceConditions();
});

function Flow({ page }: { page: number }) {
  const notifications: NotificationPermissions = {
    getStatus: async () => 'granted',
    request: async () => 'granted',
  };
  const { model, actions } = useOnboarding({
    // The eleven pages (Réglages › Revoir la présentation): this test walks them.
    introduction: REPLAY,
    notifications,
    onFinished: () => undefined,
    initialPageIndex: page,
    today: TODAY,
  });
  return <OnboardingScreen model={model} actions={actions} fatiha={fatiha} />;
}

async function open(page: number, completed = false) {
  await renderWithStore(<Flow page={page} />, { settings: { onboardingCompleted: completed } });
  await fireEvent(screen.getByTestId('onboarding'), 'layout', { nativeEvent: { layout: WINDOW } });
  await fireEvent(screen.getByTestId('onboarding-pager-pages'), 'layout', {
    nativeEvent: { layout: WINDOW },
  });
}

describe('the first page opens on the first drop', () => {
  it('starts in the night of the launch: its water over the sky, the earth and the words unseen', async () => {
    await open(0);
    expect(screen.getByTestId('first-drop-night', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('onboarding-garden', hidden)).toHaveStyle({ opacity: 0 });
    const title = screen.getByRole('header', { name: 'Une terre nue.' }).parent;
    expect(title).toHaveStyle({ opacity: 0 });
    expect(screen.getByTestId('onboarding-pager-indicator', hidden)).toHaveStyle({ opacity: 0 });
    // The camera is straight while the mirage is masked on the picture: no 3D transform.
    const garden = screen.getByTestId('onboarding-garden', hidden);
    const steps = ([garden.props.style].flat(Infinity) as { transform?: object[] }[]).flatMap(
      (style) => style?.transform ?? [],
    );
    expect(steps.some((step) => 'rotateY' in step || 'perspective' in step)).toBe(false);
  });

  it('writes the basmala as a drawing that carries the verse for screen readers, in Arabic', async () => {
    await open(0);
    const line = screen.getByTestId('first-drop-ink', hidden);
    expect(line).toHaveProp('accessible', true);
    expect(line).toHaveProp('accessibilityLabel', BASMALA_INK.text);
    expect(line).toHaveProp('accessibilityLanguage', 'ar');
    // Three dots, nineteen vowel signs, the ornament: each its own piece.
    expect(screen.getAllByTestId('first-drop-ink-dot', hidden)).toHaveLength(3);
    expect(screen.getAllByTestId('first-drop-ink-mark', hidden)).toHaveLength(19);
    expect(screen.getAllByTestId('first-drop-ink-ayah', hidden)).toHaveLength(1);
  });

  it('never cuts the line: no view between it and the screen clips, and its windows hold its whole height', async () => {
    await open(0);
    const line = screen.getByTestId('first-drop-ink', hidden);
    const style = Object.assign({}, ...([line.props.style].flat(Infinity) as object[])) as {
      height: number;
      width: number;
      top: number;
      overflow?: string;
    };
    // The box is the ink of the basmala at its size (1.24 em over the line, 0.75 under) and air.
    const size = 34;
    const ink = ((BASMALA_INK.ink[3] - BASMALA_INK.ink[1]) / BASMALA_INK.unitsPerEm) * size;
    expect(style.height).toBeGreaterThan(ink);
    expect(style.overflow).toBeUndefined();
    for (let node = line.parent; node !== null; node = node.parent) {
      const flat = Object.assign({}, ...([node.props.style].flat(Infinity) as object[])) as {
        overflow?: string;
      };
      expect(flat.overflow).not.toBe('hidden');
    }
  });

  it('holds the drop, the ring and the mirage while it plays', async () => {
    await open(0);
    expect(screen.getByTestId('first-drop-fall', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('first-drop-ring', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('first-drop-mirage', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('first-drop-plan', hidden)).toBeOnTheScreen();
  });

  it('plays again when the introduction is opened from Réglages › Présentation', async () => {
    await open(0, true);
    expect(screen.getByTestId('first-drop-night', hidden)).toBeOnTheScreen();
    expect(screen.getByTestId('first-drop-fall', hidden)).toBeOnTheScreen();
  });
});

describe('the bare earth of the first page, as the first day of the home draws it (D118)', () => {
  // The centre of the garden is the basin: the home has a ring of light there, where the first
  // drop will fall, and no sprout. The first page said the same with a green sprout in the middle.
  it('has the gold plan with its beds and the two rings of the basin, and no sprout', async () => {
    await open(0);
    expect(screen.getByTestId('first-drop-plan', hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId('first-drop-sprout', hidden)).toBeNull();
  });

  it('has no sprout either when one comes back to the first page (and in the eleven pages)', async () => {
    await open(1);
    await fireEvent(
      screen.getByTestId('onboarding-pager-indicator', hidden),
      'accessibilityAction',
      { nativeEvent: { actionName: 'decrement' } },
    );
    expect(screen.getByTestId('first-drop-plan', hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId('first-drop-sprout', hidden)).toBeNull();
  });

  it('has no sprout when the introduction is opened again from the settings', async () => {
    await open(0, true);
    expect(screen.getByTestId('first-drop-plan', hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId('first-drop-sprout', hidden)).toBeNull();
  });
});

describe('only on the first page the introduction opens on', () => {
  it.each([1, 3, 6])(
    'has no night, no drop and no mirage when it opens on page %i',
    async (page) => {
      await open(page);
      expect(screen.queryByTestId('first-drop-night', hidden)).toBeNull();
      expect(screen.queryByTestId('first-drop-fall', hidden)).toBeNull();
      expect(screen.queryByTestId('first-drop-mirage', hidden)).toBeNull();
    },
  );

  it('shows the first page in its dawn state when one comes back to it', async () => {
    await open(1);
    await fireEvent(
      screen.getByTestId('onboarding-pager-indicator', hidden),
      'accessibilityAction',
      {
        nativeEvent: { actionName: 'decrement' },
      },
    );
    // The basmala whole, the plan on the earth; nothing of the moment.
    expect(screen.getByTestId('first-drop-ink-whole', hidden)).toHaveStyle({ opacity: 1 });
    expect(screen.getByTestId('first-drop-plan', hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId('first-drop-night', hidden)).toBeNull();
    expect(screen.queryByTestId('first-drop-fall', hidden)).toBeNull();
  });
});

describe('with Reduce Motion', () => {
  it('has no drop, no ring, no mirage and no pen: the night crossfades into the dawn', async () => {
    setDeviceConditions({ reducedMotion: true });
    await open(0);
    await act(async () => {});
    expect(screen.getByTestId('first-drop-night', hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId('first-drop-fall', hidden)).toBeNull();
    expect(screen.queryByTestId('first-drop-ring', hidden)).toBeNull();
    expect(screen.queryByTestId('first-drop-mirage', hidden)).toBeNull();
    expect(screen.queryByTestId('first-drop-nib', hidden)).toBeNull();
    // The words do not rise: they only fade in.
    const title = screen.getByRole('header', { name: 'Une terre nue.' }).parent;
    expect(title).toHaveStyle({ transform: [{ translateY: 0 }] });
  });
});

describe('the moment, as its hook runs it', () => {
  const input = { initialPage: 0, pageIndex: 0, fall: 120, reducedMotion: false };

  it('waits under the launch’s water, and starts when the launch starts to leave', async () => {
    setLaunchCovering(true);
    const { result } = await renderHook(() => useFirstDrop(input));
    expect(result.current.phase).toBe('waiting');
    // A touch cannot reach the page under the launch; if one did, nothing would be skipped yet.
    await act(async () => result.current.onTouch());
    expect(result.current.phase).toBe('waiting');
    await act(async () => setLaunchCovering(false));
    expect(result.current.phase).toBe('playing');
    expect(result.current.plays).toBe(true);
  });

  it('plays at once with no launch in front of it (opened from the settings)', async () => {
    const { result } = await renderHook(() => useFirstDrop(input));
    expect(result.current.phase).toBe('playing');
  });

  it('resolves into the dawn at the first touch', async () => {
    const { result } = await renderHook(() => useFirstDrop(input));
    await act(async () => result.current.onTouch());
    expect(result.current.phase).toBe('resolving');
  });

  it('resolves when the page is turned without a touch (a step asked by VoiceOver)', async () => {
    const { result, rerender } = await renderHook(
      ({ pageIndex }: { pageIndex: number }) => useFirstDrop({ ...input, pageIndex }),
      { initialProps: { pageIndex: 0 } },
    );
    await act(async () => rerender({ pageIndex: 1 }));
    expect(result.current.phase).toBe('resolving');
    // Back on the first page: it does not start again.
    await act(async () => rerender({ pageIndex: 0 }));
    expect(result.current.phase).toBe('resolving');
  });

  it('is absent, in its dawn state, when the introduction opens on another page', async () => {
    const { result, rerender } = await renderHook(
      ({ pageIndex }: { pageIndex: number }) =>
        useFirstDrop({ ...input, initialPage: 3, pageIndex }),
      { initialProps: { pageIndex: 3 } },
    );
    expect(result.current.phase).toBe('absent');
    expect(result.current.plays).toBe(false);
    expect(result.current.skip.get()).toBe(1);
    await act(async () => rerender({ pageIndex: 0 }));
    expect(result.current.phase).toBe('absent');
  });

  it('takes the plan of Reduce Motion when the phone asks for it', async () => {
    const { result } = await renderHook(() => useFirstDrop({ ...input, reducedMotion: true }));
    expect(result.current.plan.reduced).toBe(true);
    expect(result.current.plan.dropAt).toBe(Number.POSITIVE_INFINITY);
  });
});
