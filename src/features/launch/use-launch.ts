import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { playFeedback } from '@/features/feedback';
import { noteWorkletError } from '@/ui';

import {
  hasGardenDrawn,
  hasLaunchPlayed,
  markLaunchPlayed,
  onGardenDrawn,
  onThresholdAsked,
  setLaunchCovering,
  type ThresholdAsk,
} from './launch-session';
import {
  LAUNCH_SETTINGS,
  NEVER,
  REDUCED_TIMELINE,
  launchMoments,
  launchPlan,
  launchStep,
  thresholdPlan,
  type LaunchForm,
  type LaunchMotion,
  type LaunchPlan,
} from './launch-timeline';

/**
 * The longest the launch waits for the first frame of the 3D home garden once the app is ready.
 * The garden shows its still picture until that frame (garden-view-3d.tsx), so the wait is for
 * beauty, never for content: past it, the water opens on the picture.
 */
export const GARDEN_WAIT_MS = 2000;

/**
 * How late the overlay may be taken away after its last frame should have been drawn, when the
 * frames themselves did not say so (a frame callback that stopped: D71). Never sooner.
 */
export const END_SLACK_MS = 500;

/** A late frame does not skip a part of the launch (as the first drop's clock). */
const LONGEST_FRAME_MS = 50;

export interface UseLaunchOptions {
  /** The first screen can be shown: fonts loaded, settings read. */
  isReady: boolean;
  /**
   * Whether the app opens on the introduction (its first page then plays the first drop on the
   * same water, D61): the name is written, then fades without falling. Null until it is known.
   */
  opensOnIntroduction: boolean | null;
  /** Hides the native launch screen. Called once, when the overlay has taken its place. */
  hideSplash: () => void;
  /** Whether the device asks for reduced motion. Asked once, before anything moves. */
  readReducedMotion: () => Promise<boolean>;
  /** The overlay is never shown: the iOS check's pictures of each screen (docs/BUILD.md). */
  isSkipped?: boolean;
  /** The gesture played when motion is allowed (`LAUNCH_SETTINGS.form` unless a test says). */
  form?: LaunchForm;
  /** One soft impact when the drop lands (`LAUNCH_SETTINGS.haptic` unless a test says). */
  hasHaptic?: boolean;
}

/** The launch's clock and what it has been told, on the UI thread. */
export interface LaunchClock {
  /** Milliseconds since the overlay started to play. */
  readonly t: SharedValue<number>;
  /** When the first screen was ready to be revealed (`NEVER`: not yet). */
  readonly readyAt: SharedValue<number>;
  /** When the person touched the screen (`NEVER`: not yet). */
  readonly touchAt: SharedValue<number>;
}

export interface LaunchState {
  /** The overlay is on screen (mounted), from the first frame until nothing of it is left. */
  isShown: boolean;
  /** Null until the device has said whether motion is reduced: only the water is drawn. */
  plan: LaunchPlan | null;
  /** The water has started to open: the first screen answers the finger. */
  isLeaving: boolean;
  clock: LaunchClock;
  /** To call when the overlay has laid out its first frame. */
  onLayout: () => void;
  /** To call on any touch of the overlay: the launch resolves in 0.32 s once the app is ready. */
  onTouch: () => void;
  /** Where the threshold's water rises from (D113); null for the launch, or the screen's bottom. */
  from: ThresholdAsk['from'];
}

function playImpact(): void {
  playFeedback('launch-drop');
}

/**
 * Drives « La goutte d'encre » (launch-timeline.ts): takes over from the native launch screen
 * (same colour, nothing to see), counts the launch's time at every frame on the UI thread, tells
 * it when the first screen is ready (the app, then the first frame of the 3D home garden, within
 * `GARDEN_WAIT_MS`), plays the haptic on the frame the drop lands, resolves on a touch, and is
 * gone for the rest of the run. The drawing is `LaunchOverlay`'s.
 *
 * The frames say when the water opens and when the launch is over; a timer on this side says it
 * too, a little later, so that the overlay can never stay if the frames stop (D71).
 */
export function useLaunch({
  isReady,
  opensOnIntroduction,
  hideSplash,
  readReducedMotion,
  isSkipped = false,
  form = LAUNCH_SETTINGS.form,
  hasHaptic = LAUNCH_SETTINGS.haptic,
}: UseLaunchOptions): LaunchState {
  // Decided once: an overlay that is already gone must not come back when the layout renders.
  const [isShown, setIsShown] = useState(() => !isSkipped && !hasLaunchPlayed());
  // The threshold asked by the introduction (D113): the end of the launch, once more.
  const [threshold, setThreshold] = useState<ThresholdAsk | null>(null);
  const [isLaidOut, setIsLaidOut] = useState(false);
  const [motion, setMotion] = useState<LaunchMotion | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [gardenDrawn, setGardenDrawn] = useState(hasGardenDrawn);
  const [gardenWaitOver, setGardenWaitOver] = useState(false);
  // Changes each time the person touches the overlay: the timers are set again.
  const [told, setTold] = useState(0);
  const hasHiddenSplash = useRef(false);

  const t = useSharedValue(0);
  const readyAt = useSharedValue(NEVER);
  const touchAt = useSharedValue(NEVER);
  // 0: playing; 1: the water opens (said); 2: over (said).
  const said = useSharedValue(0);
  const clock = useMemo(() => ({ t, readyAt, touchAt }), [t, readyAt, touchAt]);

  const plan = useMemo(() => {
    if (threshold !== null) return thresholdPlan(motion ?? form);
    return motion === null ? null : launchPlan(motion);
  }, [motion, threshold, form]);

  // The introduction asks for the threshold: the clock starts again from the water's rise, the
  // app is ready, nobody has touched. In the check's build nothing is drawn: straight on.
  const coveredFor = useRef<ThresholdAsk | null>(null);
  const coverOnce = (ask: ThresholdAsk) => {
    if (coveredFor.current === ask) return;
    coveredFor.current = ask;
    ask.onCovered();
  };
  // The last resort of a threshold whose overlay never draws a frame nor lays out (D71): the
  // garden still comes, and the water still goes, a little later than they should.
  const thresholdFallbacks = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => thresholdFallbacks.current.forEach(clearTimeout), []);
  const motionRef = useRef(motion);
  useEffect(() => {
    motionRef.current = motion;
  }, [motion]);
  useEffect(
    () =>
      onThresholdAsked((ask) => {
        if (isSkipped) {
          ask.onCovered();
          return;
        }
        // Reduce Motion is known when the launch played; asked now when it did not (a reload).
        if (motionRef.current === null) {
          readReducedMotion().then(
            (reduced) => setMotion(reduced ? 'reduced' : form),
            () => setMotion(form),
          );
        }
        t.set(0);
        readyAt.set(0);
        touchAt.set(NEVER);
        said.set(0);
        setThreshold(ask);
        setIsLeaving(false);
        setIsShown(true);
        const moments = launchMoments(thresholdPlan(motionRef.current ?? form), 0, NEVER);
        thresholdFallbacks.current.forEach(clearTimeout);
        thresholdFallbacks.current = [
          setTimeout(() => coverOnce(ask), moments.coveredAt + END_SLACK_MS),
          setTimeout(() => finishRef.current(), moments.endAt + 2 * END_SLACK_MS),
        ];
      }),
    [isSkipped, t, readyAt, touchAt, said, readReducedMotion, form],
  );
  // The garden is put under the water once it covers the screen: told once per threshold.
  const covered = useCallback(() => {
    if (threshold !== null) coverOnce(threshold);
  }, [threshold]);

  const hideSplashOnce = useCallback(() => {
    if (hasHiddenSplash.current) return;
    hasHiddenSplash.current = true;
    hideSplash();
  }, [hideSplash]);

  // Reduce Motion is read once, before anything moves. A device that cannot tell is treated as
  // "motion allowed", as the rest of the app does (device-settings.ts).
  useEffect(() => {
    if (!isShown) return;
    let isCurrent = true;
    const allowed: LaunchMotion = form;
    readReducedMotion().then(
      (reduced) => {
        if (isCurrent) setMotion(reduced ? 'reduced' : allowed);
      },
      () => {
        if (isCurrent) setMotion(allowed);
      },
    );
    return () => {
      isCurrent = false;
    };
    // Asked once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onLayout = useCallback(() => {
    setIsLaidOut(true);
    hideSplashOnce();
  }, [hideSplashOnce]);

  // The native launch screen never outlives the app being ready, whatever happens to the overlay.
  useEffect(() => {
    if (isReady) hideSplashOnce();
  }, [isReady, hideSplashOnce]);

  // The 3D home garden draws its first frame: the water may open on it.
  useEffect(() => {
    if (!isShown || gardenDrawn) return undefined;
    return onGardenDrawn(() => setGardenDrawn(true));
  }, [isShown, gardenDrawn]);
  useEffect(() => {
    if (!isShown || !isReady) return undefined;
    const timer = setTimeout(() => setGardenWaitOver(true), GARDEN_WAIT_MS);
    return () => clearTimeout(timer);
  }, [isShown, isReady]);

  const canReveal =
    isReady &&
    opensOnIntroduction !== null &&
    (opensOnIntroduction || gardenDrawn || gardenWaitOver);

  // Told once: the first screen is there. On the introduction, the name is written and then
  // resolves without falling, as a touch would: its first page writes its own drop (D61).
  useEffect(() => {
    if (!isShown || plan === null || !canReveal || readyAt.get() < NEVER) return;
    const now = t.get();
    readyAt.set(now);
    if (opensOnIntroduction === true && touchAt.get() >= NEVER) {
      const resolveFrom =
        plan.motion === 'reduced'
          ? REDUCED_TIMELINE.fadeIn
          : plan.timeline.dropAt - plan.timeline.hangMs;
      touchAt.set(Math.max(now, resolveFrom));
    }
  }, [isShown, plan, canReveal, opensOnIntroduction, t, readyAt, touchAt]);

  const onTouch = useCallback(() => {
    if (touchAt.get() < NEVER) return;
    touchAt.set(t.get());
    setTold((count) => count + 1);
  }, [t, touchAt]);

  const leave = useCallback(() => setIsLeaving(true), []);
  const finish = useCallback(() => {
    markLaunchPlayed();
    setIsLeaving(true);
    setIsShown(false);
    setThreshold(null);
  }, []);
  const finishRef = useRef(finish);

  const isPlaying = isShown && isLaidOut && plan !== null;
  const step = (timeSincePreviousFrame: number | null) => {
    'worklet';
    if (plan === null || said.get() >= 2) return;
    const before = t.get();
    const now = before + Math.min(LONGEST_FRAME_MS, timeSincePreviousFrame ?? 16);
    t.set(now);
    const happened = launchStep(before, now, plan, readyAt.get(), touchAt.get());
    // The phone answers on the frame the drop lands (apple-design › Multimodal feedback), and
    // only if it did land: a launch resolved before the impact is silent.
    if (happened.landed && hasHaptic) scheduleOnRN(playImpact);
    if (happened.covered) scheduleOnRN(covered);
    if (happened.left && said.get() < 1) {
      said.set(1);
      scheduleOnRN(leave);
    }
    if (happened.ended) {
      said.set(2);
      scheduleOnRN(finish);
    }
  };
  const frames = useFrameCallback((frame) => {
    'worklet';
    // An error skips a frame of the launch, it never closes the app (D71).
    try {
      step(frame.timeSincePreviousFrame);
    } catch (error) {
      noteWorkletError('launch', error);
    }
  }, false);
  useEffect(() => {
    frames.setActive(isPlaying);
  }, [frames, isPlaying]);

  // The same moments on this side, a little later for the end: the overlay never stays. Declared
  // after the effect that tells the launch it is ready, so it reads what that one has just set.
  useEffect(() => {
    if (!isPlaying || plan === null || readyAt.get() >= NEVER) return undefined;
    const now = t.get();
    const moments = launchMoments(plan, readyAt.get(), touchAt.get());
    const leaving = setTimeout(leave, Math.max(0, moments.leavesAt - now));
    const ending = setTimeout(finish, Math.max(0, moments.endAt - now) + END_SLACK_MS);
    // The threshold's garden comes under the water even if the frames stop (D71).
    const covering =
      plan.kind === 'threshold' ? setTimeout(covered, Math.max(0, moments.coveredAt - now)) : null;
    return () => {
      clearTimeout(leaving);
      clearTimeout(ending);
      if (covering !== null) clearTimeout(covering);
    };
  }, [isPlaying, plan, canReveal, told, t, readyAt, touchAt, leave, finish, covered]);

  // The first screen is under the water until it starts to open: what must start on that water,
  // and not under it, waits for this (the first drop of the first launch, D61).
  useEffect(() => {
    setLaunchCovering(isShown && !isLeaving);
    return () => setLaunchCovering(false);
  }, [isShown, isLeaving]);

  return { isShown, plan, isLeaving, clock, onLayout, onTouch, from: threshold?.from ?? null };
}
