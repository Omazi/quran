/**
 * The entrance's hook on the JavaScript side (D149): the native launch screen, the day's form,
 * Reduce Motion, when the screen at rest is there (the app, then where its garden rests: never the
 * 3D garden), the touch, the home's words, and the end. Under Jest's fake timers the frame clock
 * runs too, as do the timers that back the frames up (D71).
 */
import { act, renderHook } from '@testing-library/react-native';
import { createElement } from 'react';

import {
  hasLaunchPlayed,
  isEntranceShown,
  isLaunchCovering,
  launchArrival,
  publishLaunchLanding,
  resetLaunchSession,
  type LaunchLanding,
} from '../launch-session';
import { END_SLACK_MS, ENTRANCE, LANDING_WAIT_MS } from '../config';
import { useEntrance, type UseEntranceOptions } from '../use-entrance';

const LANDING: LaunchLanding = {
  picture: () => createElement('View'),
  pictureRect: { x: 0, y: 300, width: 393, height: 274 },
  basin: { x: 196, y: 430 },
  canals: [],
  horizonY: 226,
  sky: { top: '#6FA5D5', mid: '#8EB8DC', low: '#A9CAE3', bottom: '#A1C4E1' },
  ground: { far: '#B4D1E6', near: '#6CA1C2', isWater: true },
  night: 0,
};

async function setup(
  initial: { isReady: boolean; reducedMotion?: boolean; today?: 'full' | 'direct' },
  extra: Partial<UseEntranceOptions> = {},
) {
  const hideSplash = jest.fn();
  const readReducedMotion = jest.fn(() => Promise.resolve(initial.reducedMotion ?? false));
  const readTodaysForm = jest.fn(() => Promise.resolve(initial.today ?? 'full'));
  const hook = await renderHook(
    (props: { isReady: boolean }) =>
      useEntrance({ ...props, hideSplash, readReducedMotion, readTodaysForm, ...extra }),
    { initialProps: { isReady: initial.isReady } },
  );
  return { ...hook, hideSplash };
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

async function land(landing: LaunchLanding | null = LANDING) {
  await act(async () => {
    publishLaunchLanding(landing);
  });
}

// One fake clock for the whole file: the frame callbacks' loop is scheduled on the clock that was
// there when it started, and a clock replaced between tests would leave it waiting forever.
beforeAll(() => {
  jest.useFakeTimers();
});
afterAll(() => {
  jest.useRealTimers();
});
beforeEach(() => {
  resetLaunchSession();
});

describe('the first opening of the day', () => {
  it('covers the app from the first frame and hides the native screen once laid out', async () => {
    const { result, hideSplash } = await setup({ isReady: false });
    expect(result.current.isShown).toBe(true);
    expect(hideSplash).not.toHaveBeenCalled();
    await act(async () => result.current.onLayout());
    expect(hideSplash).toHaveBeenCalledTimes(1);
    expect(isLaunchCovering()).toBe(true);
    expect(launchArrival().phase).toBe('held');
  });

  it('does not come down before the garden at rest is there, then is over at 1.5 s', async () => {
    const { result, rerender } = await setup({ isReady: false });
    await act(async () => result.current.onLayout());
    await advance(1000);
    expect(result.current.isShown).toBe(true);
    expect(result.current.clock.readyAt.get()).toBeGreaterThan(1e8);
    await act(async () => rerender({ isReady: true }));
    await land();
    expect(result.current.clock.readyAt.get()).toBeLessThan(1e8);
    // The name waited at the hold: what is left of the timeline still plays whole.
    await advance(ENTRANCE.endAt - ENTRANCE.holdAt - 100);
    expect(result.current.isShown).toBe(true);
    await advance(100 + END_SLACK_MS + 50);
    expect(result.current.isShown).toBe(false);
    expect(hasLaunchPlayed()).toBe(true);
    expect(launchArrival().phase).toBe('none');
  });

  it('uses up the day’s descent only once it has been seen to its end (D150)', async () => {
    // The first launch restarts the app once for its writing direction: a descent cut by that
    // restart must play again, so the day is remembered at the end, never as the descent starts.
    const rememberTodaysForm = jest.fn();
    const { result, rerender } = await setup({ isReady: false }, { rememberTodaysForm });
    await act(async () => result.current.onLayout());
    await act(async () => rerender({ isReady: true }));
    await land();
    await advance(ENTRANCE.endAt - ENTRANCE.holdAt - 100);
    expect(rememberTodaysForm).not.toHaveBeenCalled();
    await advance(100 + END_SLACK_MS + 50);
    expect(result.current.isShown).toBe(false);
    expect(rememberTodaysForm).toHaveBeenCalledTimes(1);
  });

  it('never waits for the 3D garden: without a landing it comes down onto the sky alone', async () => {
    const { result } = await setup({ isReady: true });
    await act(async () => result.current.onLayout());
    await advance(LANDING_WAIT_MS + 20);
    expect(result.current.clock.readyAt.get()).toBeLessThan(1e8);
  });

  it('brings the home words and uncovers the home when they come', async () => {
    const { result } = await setup({ isReady: true });
    await land();
    await act(async () => result.current.onLayout());
    await advance(ENTRANCE.words.from + 40);
    expect(launchArrival().phase).toBe('back');
    expect(isLaunchCovering()).toBe(false);
  });

  it('leaves in 0.25 s after a touch', async () => {
    const { result } = await setup({ isReady: true });
    await land();
    await act(async () => result.current.onLayout());
    await advance(300);
    await act(async () => result.current.onTouch());
    await advance(ENTRANCE.touchMs + END_SLACK_MS + 50);
    expect(result.current.isShown).toBe(false);
  });

  it('says it is on the screen until nothing of it is left: the 3D garden waits for that', async () => {
    const { result } = await setup({ isReady: true });
    await land();
    await act(async () => result.current.onLayout());
    expect(isEntranceShown()).toBe(true);
    await advance(ENTRANCE.endAt - 100);
    expect(isEntranceShown()).toBe(true);
    await advance(100 + END_SLACK_MS + 50);
    expect(isEntranceShown()).toBe(false);
  });

  it('puts VoiceOver on the title of the screen it lands on, when VoiceOver is on', async () => {
    const focusTitle = jest.fn();
    const { result } = await setup(
      { isReady: true },
      { readScreenReader: () => Promise.resolve(true) },
    );
    await land({ ...LANDING, focusTitle });
    await act(async () => result.current.onLayout());
    await advance(ENTRANCE.endAt + END_SLACK_MS + 50);
    expect(result.current.isShown).toBe(false);
    expect(focusTitle).toHaveBeenCalledTimes(1);
  });
});

describe('the other openings of the day: straight to the home', () => {
  it('draws nothing and hides the native screen once the garden at rest is there', async () => {
    const { result, hideSplash } = await setup({ isReady: true, today: 'direct' });
    await advance(10);
    expect(result.current.isShown).toBe(false);
    expect(isEntranceShown()).toBe(false);
    expect(hideSplash).not.toHaveBeenCalled();
    await land();
    expect(hideSplash).toHaveBeenCalledTimes(1);
    expect(isLaunchCovering()).toBe(false);
    expect(launchArrival().phase).toBe('none');
  });

  it('does not keep the native screen if the landing never says it is there', async () => {
    const { hideSplash } = await setup({ isReady: true, today: 'direct' });
    await advance(LANDING_WAIT_MS + 20);
    expect(hideSplash).toHaveBeenCalledTimes(1);
  });
});

describe('Reduce Motion', () => {
  it('keeps the mist still over the home in place, the words there, then fades in 0.3 s', async () => {
    const { result } = await setup({ isReady: true, reducedMotion: true });
    await land();
    await act(async () => result.current.onLayout());
    expect(result.current.motion).toBe('reduced');
    expect(launchArrival().phase).toBe('none');
    await advance(ENTRANCE.reducedFadeMs + END_SLACK_MS + 50);
    expect(result.current.isShown).toBe(false);
  });
});

describe('the iOS check', () => {
  it('shows nothing in front of the screens it photographs, and hides the native screen', async () => {
    const { result, hideSplash } = await setup({ isReady: true }, { isSkipped: true });
    expect(result.current.isShown).toBe(false);
    expect(hideSplash).toHaveBeenCalledTimes(1);
  });

  it('holds the descent at the instant asked once the garden at rest is there, and never ends', async () => {
    const { result } = await setup({ isReady: true }, { heldAt: 'clouds' });
    await act(async () => result.current.onLayout());
    await advance(3000);
    expect(result.current.clock.t.get()).toBe(0);
    await land();
    await advance(3000);
    expect(result.current.clock.t.get()).toBe(720);
    expect(result.current.isShown).toBe(true);
  });
});
