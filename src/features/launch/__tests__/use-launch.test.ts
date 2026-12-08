/**
 * The launch's hook on the JavaScript side: the native launch screen, Reduce Motion, when the first
 * screen is ready (the app, then the 3D home garden), the touch, and the end. Under Jest's fake
 * timers the frame clock runs too, as do the timers that back the frames up (D71): either takes the
 * overlay away at the moment launch-timeline.ts gives (tested there).
 */
import { act, renderHook } from '@testing-library/react-native';

import { closeHandles, getHandle, openHandles } from '@/features/screen-check/handles';

import {
  hasLaunchPlayed,
  isLaunchCovering,
  noteGardenDrawn,
  onLaunchUncovered,
  resetLaunchSession,
} from '../launch-session';
import {
  CHECK_INSTANTS_MS,
  NEVER,
  SKIP_MS,
  TIMELINES,
  launchMoments,
  launchPlan,
} from '../launch-timeline';
import {
  END_SLACK_MS,
  FORM_WAIT_MS,
  GARDEN_WAIT_MS,
  useLaunch,
  type UseLaunchOptions,
} from '../use-launch';

interface Props {
  isReady: boolean;
  opensOnIntroduction: boolean | null;
}

async function setup(
  initial: Props & { reducedMotion?: boolean; today?: 'full' | 'brief' },
  extra: Partial<UseLaunchOptions> = {},
) {
  const hideSplash = jest.fn();
  const readReducedMotion = jest.fn(() => Promise.resolve(initial.reducedMotion ?? false));
  const readTodaysForm = jest.fn(() => Promise.resolve(initial.today ?? 'full'));
  const hook = await renderHook(
    (props: Props) =>
      useLaunch({ ...props, hideSplash, readReducedMotion, readTodaysForm, ...extra }),
    {
      initialProps: {
        isReady: initial.isReady,
        opensOnIntroduction: initial.opensOnIntroduction,
      },
    },
  );
  return { ...hook, hideSplash, readReducedMotion };
}

async function layOut(result: { current: ReturnType<typeof useLaunch> }) {
  await act(async () => {
    result.current.onLayout();
  });
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  resetLaunchSession();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('the native launch screen and the overlay', () => {
  it('shows no overlay when it is skipped (the iOS check), and still hides the native screen', async () => {
    const { result, hideSplash } = await setup(
      { isReady: true, opensOnIntroduction: false },
      { isSkipped: true },
    );
    expect(result.current.isShown).toBe(false);
    expect(hideSplash).toHaveBeenCalledTimes(1);
  });

  it('shows the overlay at once and keeps the native launch screen until it is laid out, once', async () => {
    const { result, hideSplash } = await setup({ isReady: false, opensOnIntroduction: null });
    expect(result.current.isShown).toBe(true);
    expect(isLaunchCovering()).toBe(true);
    expect(hideSplash).not.toHaveBeenCalled();
    await layOut(result);
    await layOut(result);
    expect(hideSplash).toHaveBeenCalledTimes(1);
  });

  it('draws nothing but the water until the device has said whether motion is reduced', async () => {
    let answer: (value: boolean) => void = () => undefined;
    const { result } = await renderHook(() =>
      useLaunch({
        isReady: true,
        opensOnIntroduction: false,
        hideSplash: jest.fn(),
        readReducedMotion: () => new Promise<boolean>((resolve) => (answer = resolve)),
        readTodaysForm: () => Promise.resolve('full'),
      }),
    );
    expect(result.current.plan).toBeNull();
    await act(async () => {
      answer(true);
    });
    expect(result.current.plan?.motion).toBe('reduced');
  });

  it('plays the full version the first time of the day, and the brief one after (D139, 4)', async () => {
    const { result } = await setup({ isReady: false, opensOnIntroduction: null, today: 'full' });
    expect(result.current.plan?.motion).toBe('full');
    resetLaunchSession();
    const later = await setup({ isReady: false, opensOnIntroduction: null, today: 'brief' });
    expect(later.result.current.plan?.motion).toBe('brief');
  });

  it('keeps the day’s length with Reduce Motion: 0.9 s after the first opening', async () => {
    const { result } = await setup({
      isReady: false,
      opensOnIntroduction: null,
      reducedMotion: true,
      today: 'brief',
    });
    expect(result.current.plan?.motion).toBe('reduced');
    expect(result.current.plan?.form).toBe('brief');
  });

  it('plays one form at every opening when a switch says so', async () => {
    const { result } = await setup(
      { isReady: false, opensOnIntroduction: null, today: 'full' },
      { form: 'brief' },
    );
    expect(result.current.plan?.motion).toBe('brief');
  });

  it('plays the full version when the day cannot be read in time', async () => {
    const { result } = await setup(
      { isReady: false, opensOnIntroduction: null },
      { readTodaysForm: () => new Promise<'full' | 'brief'>(() => undefined) },
    );
    expect(result.current.plan).toBeNull();
    await advance(FORM_WAIT_MS);
    expect(result.current.plan?.motion).toBe('full');
  });
});

describe('the screen check’s pictures of the launch (CHECK BUILD ONLY)', () => {
  beforeEach(openHandles);
  afterEach(closeHandles);

  it.each(Object.entries(CHECK_INSTANTS_MS))(
    'holds the full launch at « %s » (%i ms) once the app and its garden are there, and says so',
    async (name, at) => {
      noteGardenDrawn();
      const { result, unmount } = await setup(
        { isReady: true, opensOnIntroduction: false, today: 'brief' },
        { heldAt: name as keyof typeof CHECK_INSTANTS_MS },
      );
      await layOut(result);
      expect(result.current.plan?.motion).toBe('full');
      const isHeld = () => getHandle<() => boolean>('launch-held')?.() ?? false;
      expect(isHeld()).toBe(false);
      await advance(at + 1000);
      expect(result.current.clock.t.get()).toBe(at);
      expect(isHeld()).toBe(true);
      await advance(20_000);
      expect(result.current.isShown).toBe(true);
      expect(result.current.clock.t.get()).toBe(at);
      // A held launch never ends by itself: its frames stop when it goes (the frame loop of the
      // UI runtime lets go of it on its next frame, under these fake timers).
      await unmount();
      await advance(100);
    },
  );

  it('holds it at an exact instant in milliseconds too (the web export’s pictures of the motion)', async () => {
    noteGardenDrawn();
    const { result, unmount } = await setup(
      { isReady: true, opensOnIntroduction: false },
      { heldAt: 800 },
    );
    await layOut(result);
    await advance(2000);
    expect(result.current.clock.t.get()).toBe(800);
    await unmount();
    await advance(100);
  });

  it('counts nothing before the app and its garden are there: the picture is the launch, never a wait', async () => {
    const { result } = await setup(
      { isReady: false, opensOnIntroduction: false },
      { heldAt: 'water' },
    );
    await layOut(result);
    await advance(5000);
    expect(result.current.clock.t.get()).toBe(0);
  });
});

describe('the first screen is ready', () => {
  it('waits for the first frame of the 3D home garden, not only for the app', async () => {
    const { result } = await setup({ isReady: true, opensOnIntroduction: false });
    await layOut(result);
    expect(result.current.clock.readyAt.get()).toBe(NEVER);
    await act(async () => {
      noteGardenDrawn();
    });
    expect(result.current.clock.readyAt.get()).toBe(0);
  });

  it('a garden already drawn (a reload) is not waited for', async () => {
    noteGardenDrawn();
    const { result } = await setup({ isReady: true, opensOnIntroduction: false });
    expect(result.current.clock.readyAt.get()).toBe(0);
  });

  it('never waits for the garden longer than its limit', async () => {
    const { result } = await setup({ isReady: true, opensOnIntroduction: false });
    await layOut(result);
    await advance(GARDEN_WAIT_MS - 1);
    expect(result.current.clock.readyAt.get()).toBe(NEVER);
    await advance(1);
    // Told at the launch's own time then (its frames run under Jest's timers too).
    expect(result.current.clock.readyAt.get()).toBeLessThanOrEqual(GARDEN_WAIT_MS + 50);
  });

  it('does not reveal anything while the app is not ready, however long', async () => {
    const { result } = await setup({ isReady: false, opensOnIntroduction: null });
    await layOut(result);
    await advance(20_000);
    expect(result.current.isShown).toBe(true);
    expect(result.current.isLeaving).toBe(false);
    expect(result.current.clock.readyAt.get()).toBe(NEVER);
  });

  it('on the introduction, writes the name and resolves it without the fall (its page has its own drop)', async () => {
    const { result } = await setup({ isReady: true, opensOnIntroduction: true });
    await layOut(result);
    const T = TIMELINES.full;
    expect(result.current.clock.readyAt.get()).toBe(0);
    expect(result.current.clock.touchAt.get()).toBe(T.dropAt - T.hangMs);
    const plan = launchPlan('full');
    expect(launchMoments(plan, 0, T.dropAt - T.hangMs).impactAt).toBe(NEVER);
  });
});

describe('leaving', () => {
  it('lets the first screen answer once the page opens, then is gone for the rest of the run', async () => {
    noteGardenDrawn();
    const uncovered = jest.fn();
    onLaunchUncovered(uncovered);
    const { result } = await setup({ isReady: true, opensOnIntroduction: false });
    await layOut(result);
    const { leavesAt, endAt } = launchMoments(launchPlan('full'), 0, NEVER);

    await advance(leavesAt - 1);
    expect(result.current.isLeaving).toBe(false);
    expect(uncovered).not.toHaveBeenCalled();
    await advance(1);
    expect(result.current.isLeaving).toBe(true);
    expect(isLaunchCovering()).toBe(false);
    expect(uncovered).toHaveBeenCalledTimes(1);

    await advance(endAt - leavesAt + END_SLACK_MS - 1);
    expect(result.current.isShown).toBe(true);
    await advance(1);
    expect(result.current.isShown).toBe(false);
    expect(hasLaunchPlayed()).toBe(true);

    // A root layout mounted again in the same run does not play it twice.
    const again = await setup({ isReady: true, opensOnIntroduction: false });
    expect(again.result.current.isShown).toBe(false);
  });

  it('a touch resolves it as soon as the app is ready', async () => {
    noteGardenDrawn();
    const { result } = await setup({ isReady: true, opensOnIntroduction: false });
    await layOut(result);
    await act(async () => {
      result.current.onTouch();
    });
    expect(result.current.clock.touchAt.get()).toBe(0);
    await advance(0);
    expect(result.current.isLeaving).toBe(true);
    await advance(SKIP_MS + END_SLACK_MS);
    expect(result.current.isShown).toBe(false);
  });

  it('a touch before the app is ready waits for it', async () => {
    const { result, rerender } = await setup({ isReady: false, opensOnIntroduction: null });
    await layOut(result);
    await act(async () => {
      result.current.onTouch();
    });
    await advance(5000);
    expect(result.current.isLeaving).toBe(false);
    await act(async () => {
      noteGardenDrawn();
    });
    await rerender({ isReady: true, opensOnIntroduction: false });
    await advance(0);
    expect(result.current.isLeaving).toBe(true);
  });

  it('with Reduce Motion, shows the page, then the home comes in a fade of 0.4 s (1.7 s in all)', async () => {
    noteGardenDrawn();
    const { result } = await setup({
      isReady: true,
      opensOnIntroduction: false,
      reducedMotion: true,
    });
    await layOut(result);
    expect(result.current.plan?.motion).toBe('reduced');
    await advance(1299);
    expect(result.current.isLeaving).toBe(false);
    await advance(1);
    expect(result.current.isLeaving).toBe(true);
    await advance(400 + END_SLACK_MS);
    expect(result.current.isShown).toBe(false);
  });
});
