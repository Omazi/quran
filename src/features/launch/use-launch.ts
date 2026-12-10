import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { localDateInTimeZone } from '@/domain/shared/local-date';
import { playFeedback } from '@/features/feedback';
import { publishHandle } from '@/features/screen-check/handles';
import type { KeyValueStorage } from '@/store';
import { noteWorkletError } from '@/ui';

import { formOfToday } from './launch-day';
import { pageLayout } from './page-geometry';

import {
  hasGardenDrawn,
  hasLaunchPlayed,
  markLaunchPlayed,
  onGardenDrawn,
  onThresholdAsked,
  setLaunchArrival,
  setLaunchCovering,
  type ThresholdAsk,
} from './launch-session';
import {
  CHECK_INSTANTS_MS,
  LAUNCH_SETTINGS,
  NEVER,
  REDUCED_TIMELINES,
  launchMoments,
  launchPlan,
  launchStep,
  thresholdPlan,
  type LaunchCheckInstant,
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

/**
 * The longest the launch waits to know whether it is the day's first opening (D139, 4); past it,
 * the full version. The native launch screen's flat paper stays meanwhile: nothing jumps.
 */
export const FORM_WAIT_MS = 300;

/**
 * The device's storage, loaded when the launch first needs it rather than with the module: where
 * it does not exist (the tests), the day is not remembered and the full version plays.
 */
function deviceStorageOrNull(): KeyValueStorage | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@/data/storage') as typeof import('@/data/storage')).deviceStorage;
  } catch {
    return null;
  }
}

/** Today's form, remembered on the phone, in its own time zone. */
function readDeviceForm(): Promise<LaunchForm> {
  const today = localDateInTimeZone(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  return formOfToday(deviceStorageOrNull(), today);
}

/** `promise`, or `fallback` if it has not answered (or failed) within `ms`. */
function withinTime<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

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
  /**
   * Which version plays (`LAUNCH_SETTINGS.form` unless a test says): `daily`, the full one at the
   * first opening of the day and the brief one after (D139, 4); or one of them every time.
   */
  form?: LaunchForm | 'daily';
  /** Whether today's opening is the first (`full`) or not (`brief`); the phone's memory by default. */
  readTodaysForm?: () => Promise<LaunchForm>;
  /**
   * CHECK BUILD ONLY: the full launch is held at this instant (`CHECK_INSTANTS_MS`, or milliseconds) to be
   * photographed, once the app and its home garden are there; it never ends, a touch does nothing,
   * and it says so (`launch-held`, screen-check/handles.ts). Null in every build a person uses.
   */
  heldAt?: LaunchCheckInstant | number | null;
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
  readTodaysForm = readDeviceForm,
  hasHaptic = LAUNCH_SETTINGS.haptic,
  heldAt = null,
}: UseLaunchOptions): LaunchState {
  const heldMs =
    heldAt === null ? null : typeof heldAt === 'number' ? heldAt : CHECK_INSTANTS_MS[heldAt];
  // Decided once: an overlay that is already gone must not come back when the layout renders.
  const [isShown, setIsShown] = useState(() => !isSkipped && !hasLaunchPlayed());
  // The threshold asked by the introduction (D113): the end of the launch, once more.
  const [threshold, setThreshold] = useState<ThresholdAsk | null>(null);
  const [isLaidOut, setIsLaidOut] = useState(false);
  const [motion, setMotion] = useState<LaunchMotion | null>(null);
  const [dayForm, setDayForm] = useState<LaunchForm>('full');
  const [isLeaving, setIsLeaving] = useState(false);
  const [gardenDrawn, setGardenDrawn] = useState(hasGardenDrawn);
  const [gardenWaitOver, setGardenWaitOver] = useState(false);
  // Changes each time the person touches the overlay: the timers are set again.
  const [told, setTold] = useState(0);
  const hasHiddenSplash = useRef(false);

  // Where the drop falls on this screen: the garden puts its fountain there (D140).
  const screen = useWindowDimensions();

  const t = useSharedValue(0);
  const readyAt = useSharedValue(NEVER);
  const touchAt = useSharedValue(NEVER);
  // 0: playing; 1: the water opens (said); 2: over (said).
  const said = useSharedValue(0);
  const clock = useMemo(() => ({ t, readyAt, touchAt }), [t, readyAt, touchAt]);

  const plan = useMemo(() => {
    if (threshold !== null) return thresholdPlan(motion ?? 'full');
    return motion === null ? null : launchPlan(motion, dayForm);
  }, [motion, dayForm, threshold]);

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
            (reduced) => setMotion(reduced ? 'reduced' : 'full'),
            () => setMotion('full'),
          );
        }
        t.set(0);
        readyAt.set(0);
        touchAt.set(NEVER);
        said.set(0);
        setThreshold(ask);
        setIsLeaving(false);
        setIsShown(true);
        const moments = launchMoments(thresholdPlan(motionRef.current ?? 'full'), 0, NEVER);
        thresholdFallbacks.current.forEach(clearTimeout);
        thresholdFallbacks.current = [
          setTimeout(() => coverOnce(ask), moments.coveredAt + END_SLACK_MS),
          setTimeout(() => finishRef.current(), moments.endAt + 2 * END_SLACK_MS),
        ];
      }),
    [isSkipped, t, readyAt, touchAt, said, readReducedMotion],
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

  // Reduce Motion and the day's form are read once, before anything moves. A device that cannot
  // tell is treated as "motion allowed", as the rest of the app does (device-settings.ts). The
  // check's picture is always of the full version.
  useEffect(() => {
    if (!isShown) return;
    let isCurrent = true;
    const reducedMotion = readReducedMotion().catch(() => false);
    const todays: Promise<LaunchForm> =
      heldMs !== null
        ? Promise.resolve('full')
        : form !== 'daily'
          ? Promise.resolve(form)
          : withinTime(readTodaysForm(), FORM_WAIT_MS, 'full');
    void Promise.all([reducedMotion, todays]).then(([reduced, chosen]) => {
      if (!isCurrent) return;
      setDayForm(chosen);
      setMotion(reduced ? 'reduced' : chosen);
    });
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

  // The check's picture waits for the garden itself: the water opens onto it, not onto its picture.
  const canReveal =
    isReady &&
    opensOnIntroduction !== null &&
    (opensOnIntroduction || gardenDrawn || (gardenWaitOver && heldMs === null));

  // Told once: the first screen is there. On the introduction, the name is written and then
  // resolves without falling, as a touch would: its first page writes its own drop (D61).
  useEffect(() => {
    if (!isShown || plan === null || !canReveal || readyAt.get() < NEVER) return;
    // Held for the check: the clock has waited at 0 for the app, which is ready from the start.
    const now = heldMs !== null ? 0 : t.get();
    readyAt.set(now);
    if (opensOnIntroduction === true && touchAt.get() >= NEVER && heldMs === null) {
      const resolveFrom =
        plan.motion === 'reduced'
          ? REDUCED_TIMELINES[plan.form].fadeIn
          : plan.timeline.dropAt - plan.timeline.hangMs;
      touchAt.set(Math.max(now, resolveFrom));
    }
  }, [isShown, plan, canReveal, opensOnIntroduction, t, readyAt, touchAt, heldMs]);

  const onTouch = useCallback(() => {
    if (touchAt.get() < NEVER || heldMs !== null) return;
    touchAt.set(t.get());
    setTold((count) => count + 1);
  }, [t, touchAt, heldMs]);

  const leave = useCallback(() => setIsLeaving(true), []);
  // The camera of the home garden steps back from the fountain (D140, second round). Said once:
  // the frames and the timer behind them both call it. Held for the check's picture of the water
  // (`launch-water`, 1.0 s), the camera stays on the fountain: that picture is of that moment.
  const hasSteppedBack = useRef(false);
  const stepBack = useCallback(() => {
    if (plan === null || hasSteppedBack.current) return;
    const moments = launchMoments(plan, readyAt.get(), touchAt.get());
    if (moments.cameraAt >= NEVER) return;
    if (heldMs !== null && heldMs <= moments.cameraAt) return;
    hasSteppedBack.current = true;
    if (heldMs !== null) {
      // CHECK BUILD ONLY: the camera is held where the instant asked puts it, to be photographed.
      const stopAt = Math.min(1, Math.max(0, (heldMs - moments.cameraAt) / moments.cameraMs));
      setLaunchArrival({ phase: 'back', ms: moments.cameraMs, stopAt });
      return;
    }
    const left = Math.max(0, moments.endAt - t.get());
    setLaunchArrival({ phase: 'back', ms: Math.min(moments.cameraMs, left) });
  }, [plan, readyAt, touchAt, t, heldMs]);
  const stepBackRef = useRef(stepBack);
  useEffect(() => {
    stepBackRef.current = stepBack;
  }, [stepBack]);
  const finish = useCallback(() => {
    markLaunchPlayed();
    setLaunchArrival({ phase: 'none' });
    hasSteppedBack.current = false;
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
    let now = before + Math.min(LONGEST_FRAME_MS, timeSincePreviousFrame ?? 16);
    if (heldMs !== null) {
      // Held for the check: the clock waits for the app, then stops at the instant asked.
      if (readyAt.get() >= NEVER) return;
      now = Math.min(heldMs, now);
    }
    t.set(now);
    const happened = launchStep(before, now, plan, readyAt.get(), touchAt.get());
    // The phone answers on the frame the drop lands (apple-design › Multimodal feedback), and
    // only if it did land: a launch resolved before the impact is silent.
    if (happened.landed && hasHaptic) scheduleOnRN(playImpact);
    if (happened.covered) scheduleOnRN(covered);
    if (happened.camera) scheduleOnRN(stepBackRef.current);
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
    if (!isPlaying || plan === null || readyAt.get() >= NEVER || heldMs !== null) return undefined;
    const now = t.get();
    const moments = launchMoments(plan, readyAt.get(), touchAt.get());
    const leaving = setTimeout(leave, Math.max(0, moments.leavesAt - now));
    const ending = setTimeout(finish, Math.max(0, moments.endAt - now) + END_SLACK_MS);
    // The camera comes home even if the frames stop (D71).
    const stepping =
      moments.cameraAt >= NEVER ? null : setTimeout(stepBack, Math.max(0, moments.cameraAt - now));
    // The threshold's garden comes under the water even if the frames stop (D71).
    const covering =
      plan.kind === 'threshold' ? setTimeout(covered, Math.max(0, moments.coveredAt - now)) : null;
    return () => {
      clearTimeout(leaving);
      clearTimeout(ending);
      if (stepping !== null) clearTimeout(stepping);
      if (covering !== null) clearTimeout(covering);
    };
  }, [
    isPlaying,
    plan,
    canReveal,
    told,
    t,
    readyAt,
    touchAt,
    leave,
    finish,
    covered,
    stepBack,
    heldMs,
  ]);

  // CHECK BUILD ONLY: says when the held instant is on the screen (a no-op until the check opens
  // the handles, which only its build does).
  useEffect(() => {
    if (heldMs === null) return undefined;
    return publishHandle('launch-held', () => readyAt.get() < NEVER && t.get() >= heldMs);
  }, [heldMs, readyAt, t]);

  // The camera of the home garden waits close on the fountain while the enluminated page is still
  // on the screen, so that the water opens on it and not on the finished home (D140, second
  // round). Nothing with Reduce Motion (motion.md › Make motion optional). Said whatever the
  // first screen is: where there is no home garden to hear it (the introduction), nothing
  // listens, and the threshold (D113) asks again for its own.
  useEffect(() => {
    if (!isShown || plan === null || plan.motion === 'reduced') return;
    if (screen.width <= 0 || screen.height <= 0) return;
    const { impact } = pageLayout(screen.width, screen.height);
    setLaunchArrival({
      phase: 'held',
      at: { x: impact.x / screen.width, y: impact.y / screen.height },
    });
  }, [isShown, plan, screen.width, screen.height]);

  // The first screen is under the water until it starts to open: what must start on that water,
  // and not under it, waits for this (the first drop of the first launch, D61).
  useEffect(() => {
    setLaunchCovering(isShown && !isLeaving);
    return () => setLaunchCovering(false);
  }, [isShown, isLeaving]);

  return { isShown, plan, isLeaving, clock, onLayout, onTouch, from: threshold?.from ?? null };
}
