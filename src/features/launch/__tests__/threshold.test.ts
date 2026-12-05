/**
 * The threshold (D113): after « Créer mon jardin » (and the phone's alert), the end of « La goutte
 * d'encre » plays once more: the water rises from the button, the name appears, its drop falls,
 * and the ripple opens the water on the garden. 2.1 s; a touch skips it; Reduce Motion: a fade.
 */
import { act, renderHook } from '@testing-library/react-native';

import {
  askThreshold,
  isLaunchCovering,
  markLaunchPlayed,
  resetLaunchSession,
} from '../launch-session';
import {
  NEVER,
  SKIP_MS,
  THRESHOLD,
  launchFrame,
  launchMoments,
  launchPlan,
  launchStep,
  thresholdPlan,
} from '../launch-timeline';
import { END_SLACK_MS, useLaunch } from '../use-launch';

const full = thresholdPlan('full');
const reduced = thresholdPlan('reduced');

describe('the threshold’s timeline (mockup `planche-seuil-fr.jpg`)', () => {
  it('lasts the mockup’s 2.1 s: the water covers the screen, the drop lands, the water opens', () => {
    const moments = launchMoments(full, 0, NEVER);
    expect(moments.coveredAt).toBe(THRESHOLD.riseMs);
    expect(THRESHOLD.riseMs).toBeLessThanOrEqual(500);
    expect(moments.impactAt).toBeGreaterThan(moments.coveredAt);
    expect(moments.endAt).toBeGreaterThanOrEqual(2000);
    expect(moments.endAt).toBeLessThanOrEqual(2100);
  });

  it('raises the water from the button, then writes nothing: the name is already written', () => {
    expect(launchFrame(0, full, 0, NEVER).rise).toBe(0);
    const half = launchFrame(THRESHOLD.riseMs / 2, full, 0, NEVER).rise;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(1);
    const covered = launchFrame(THRESHOLD.riseMs, full, 0, NEVER);
    expect(covered.rise).toBe(1);
    expect(covered.strokes.every((stroke) => stroke === 1)).toBe(true);
    expect(covered.nibStroke).toBe(-1);
    // The name comes as the water rises, and its drop with it.
    expect(launchFrame(0, full, 0, NEVER).markOpacity).toBe(0);
    expect(covered.markOpacity).toBeGreaterThan(0.5);
    expect(covered.dropOpacity).toBeGreaterThan(0.5);
  });

  it('lets the drop fall onto the water, then opens the water from where it landed', () => {
    const { impactAt, endAt } = launchMoments(full, 0, NEVER);
    const falling = launchFrame(impactAt - 60, full, 0, NEVER);
    expect(falling.dropY).toBeGreaterThan(0);
    expect(launchFrame(impactAt, full, 0, NEVER).dropOpacity).toBe(0);
    expect(launchFrame(impactAt + 400, full, 0, NEVER).front).toBeGreaterThan(0);
    expect(launchFrame(endAt, full, 0, NEVER).overlayOpacity).toBe(0);
  });

  it('is skipped by a touch: the water opens in 0.32 s, never before it covers the screen', () => {
    const late = launchMoments(full, 0, 1000);
    expect(late.endAt).toBe(1000 + SKIP_MS);
    const early = launchMoments(full, 0, 100);
    expect(early.leavesAt).toBe(THRESHOLD.riseMs);
    expect(early.endAt).toBe(THRESHOLD.riseMs + SKIP_MS);
    expect(early.impactAt).toBe(NEVER);
  });

  it('with Reduce Motion is a fade: the water comes and goes, nothing rises or falls', () => {
    const moments = launchMoments(reduced, 0, NEVER);
    expect(moments.impactAt).toBe(NEVER);
    expect(moments.endAt).toBeLessThan(1000);
    const start = launchFrame(0, reduced, 0, NEVER);
    expect(start.rise).toBe(1);
    expect(start.overlayOpacity).toBe(0);
    expect(launchFrame(moments.coveredAt, reduced, 0, NEVER).overlayOpacity).toBe(1);
    expect(launchFrame(moments.endAt, reduced, 0, NEVER).overlayOpacity).toBe(0);
    expect(launchFrame(moments.coveredAt, reduced, 0, NEVER).dropY).toBe(0);
  });

  it('says when the water covers the screen, once', () => {
    expect(launchStep(440, 460, full, 0, NEVER).covered).toBe(true);
    expect(launchStep(460, 476, full, 0, NEVER).covered).toBe(false);
  });

  it('leaves the launch of every opening as it was: no rise, nothing to cover', () => {
    const launch = launchPlan('full');
    expect(launchFrame(0, launch, 0, NEVER).rise).toBe(1);
    expect(launchStep(0, 16, launch, 0, NEVER).covered).toBe(false);
  });
});

describe('the threshold, asked by the introduction', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    resetLaunchSession();
  });
  // The frame callback is registered on Reanimated's UI queue, which Jest runs on timers: run what
  // is still queued on the fake clock before handing back the real one. Dropped with the fake
  // clock, a registration never happened, and the unmount then unregistered a callback the queue
  // never had (« Cannot set properties of undefined (setting 'startTime') »).
  afterEach(async () => {
    await act(async () => {
      jest.runOnlyPendingTimers();
    });
    jest.useRealTimers();
  });

  async function launched(isSkipped = false) {
    // The launch of the opening has already played: the introduction was on screen.
    markLaunchPlayed();
    const hook = await renderHook(() =>
      useLaunch({
        isReady: true,
        opensOnIntroduction: true,
        hideSplash: jest.fn(),
        readReducedMotion: () => Promise.resolve(false),
        isSkipped,
      }),
    );
    expect(hook.result.current.isShown).toBe(false);
    return hook;
  }

  it('covers the screen, says so (the garden is put under it), then opens and is gone', async () => {
    const { result } = await launched();
    const covered = jest.fn();
    await act(async () => {
      askThreshold({ from: { x: 196, y: 780 }, onCovered: covered });
    });
    expect(result.current.isShown).toBe(true);
    expect(result.current.plan?.kind).toBe('threshold');
    expect(result.current.from).toEqual({ x: 196, y: 780 });
    await act(async () => {
      result.current.onLayout();
    });
    expect(isLaunchCovering()).toBe(true);
    await act(async () => {
      jest.advanceTimersByTime(THRESHOLD.riseMs + 1);
    });
    expect(covered).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(2100 + END_SLACK_MS);
    });
    expect(result.current.isShown).toBe(false);
    expect(covered).toHaveBeenCalledTimes(1);
  });

  it('in the screen check’s build, shows nothing and goes straight on', async () => {
    const { result } = await launched(true);
    const covered = jest.fn();
    await act(async () => {
      askThreshold({ from: null, onCovered: covered });
    });
    expect(covered).toHaveBeenCalledTimes(1);
    expect(result.current.isShown).toBe(false);
  });

  it('goes straight on when no launch listens (nothing to draw it)', () => {
    const covered = jest.fn();
    askThreshold({ from: null, onCovered: covered });
    expect(covered).toHaveBeenCalledTimes(1);
  });
});
