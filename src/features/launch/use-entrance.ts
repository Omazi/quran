import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { localDateInTimeZone } from '@/domain/shared/local-date';
import { playFeedback } from '@/features/feedback';
import { publishHandle } from '@/features/screen-check/handles';
import type { KeyValueStorage } from '@/store';
import { noteWorkletError } from '@/ui';

import { END_SLACK_MS, ENTRANCE, FORM_WAIT_MS, LANDING_WAIT_MS, LONGEST_FRAME_MS } from './config';
import {
  CHECK_INSTANTS_MS,
  NEVER,
  entranceFrame,
  entranceMoments,
  entranceStep,
  type EntranceCheckInstant,
  type EntranceMotion,
} from './entrance-timeline';
import { formOfToday, rememberFullDay, type EntranceForm } from './launch-day';
import {
  hasLaunchPlayed,
  launchLanding,
  markLaunchPlayed,
  onLaunchLanding,
  setLaunchArrival,
  setEntranceShown,
  setLaunchCovering,
  type LaunchLanding,
} from './launch-session';

/**
 * The device's storage, loaded when the entrance first needs it rather than with the module: where
 * it does not exist (the tests), the day is not remembered and the descent plays.
 */
function deviceStorageOrNull(): KeyValueStorage | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return (require('@/data/storage') as typeof import('@/data/storage')).deviceStorage;
  } catch {
    return null;
  }
}

/** Today, in the phone's own time zone. */
function deviceToday() {
  return localDateInTimeZone(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
}

/** Today's form, remembered on the phone, in its own time zone. */
function readDeviceForm(): Promise<EntranceForm> {
  return formOfToday(deviceStorageOrNull(), deviceToday());
}

/** The full entrance was seen to its end today (D150: only then, never as it starts). */
function rememberDeviceFullDay(): void {
  void rememberFullDay(deviceStorageOrNull(), deviceToday());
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

export interface UseEntranceOptions {
  /** The first screen can be shown: fonts loaded, settings read. */
  isReady: boolean;
  /** Hides the native launch screen. Called once. */
  hideSplash: () => void;
  /** Whether the device asks for reduced motion. Asked once, before anything moves. */
  readReducedMotion: () => Promise<boolean>;
  /** Whether VoiceOver is on, asked at the end: its focus then goes to the screen's title. */
  readScreenReader?: () => Promise<boolean>;
  /** The overlay is never shown: the iOS check's pictures of each screen (docs/BUILD.md). */
  isSkipped?: boolean;
  /** Whether today's opening is the first (`full`) or not (`direct`); the phone's memory by default. */
  readTodaysForm?: () => Promise<EntranceForm>;
  /** Remembers that the full entrance was seen today; the app writes it on the phone. */
  rememberTodaysForm?: () => void;
  /**
   * CHECK BUILD ONLY: the descent is held at this instant (`CHECK_INSTANTS_MS`, or milliseconds) to
   * be photographed, once the app and its garden at rest are there; it never ends,
   * a touch does nothing, and it says so (`launch-held`, screen-check/handles.ts). Null in every
   * build a person uses.
   */
  heldAt?: EntranceCheckInstant | number | null;
  /** One soft impact when the drop touches the basin. */
  hasHaptic?: boolean;
}

/** The entrance's clock and what it has been told, on the UI thread. */
export interface EntranceClock {
  /** Milliseconds since the overlay started to play. */
  readonly t: SharedValue<number>;
  /** When the screen at rest was there to come down onto (`NEVER`: not yet). */
  readonly readyAt: SharedValue<number>;
  /** When the person touched the screen (`NEVER`: not yet). */
  readonly touchAt: SharedValue<number>;
}

export interface EntranceState {
  /** The overlay is on screen, from the first frame until nothing of it is left. */
  isShown: boolean;
  /** Null until the device has said whether motion is reduced: only the flat mist is drawn. */
  motion: EntranceMotion | null;
  /** The home's words have started to come: the home answers the finger. */
  isLeaving: boolean;
  clock: EntranceClock;
  /** Where the descent comes down to, once the screen at rest has said it. */
  landing: LaunchLanding | null;
  /** To call when the overlay has laid out its first frame. */
  onLayout: () => void;
  /** To call on any touch of the overlay: the entrance goes in 0.25 s once the app is ready. */
  onTouch: () => void;
}

function playImpact(): void {
  playFeedback('launch-drop');
}

function useLanding(): LaunchLanding | null {
  return useSyncExternalStore(onLaunchLanding, launchLanding, launchLanding);
}

/**
 * Drives « On descend dans le jardin » (D149, entrance-timeline.ts). At the first opening of the
 * day it takes over from the native launch screen (the same flat mist), counts its time at every
 * frame on the UI thread, tells it when the screen at rest is there (the app, then where its
 * garden rests: `publishLaunchLanding`, never the 3D garden), plays the haptic on the frame the
 * drop touches the basin, brings the home's words, goes on a touch, and is gone for the rest of
 * the run. At every other opening of that day: nothing, the home at once (the owner's answer of
 * 11 December 2026). Back from the background: nothing (one run of the app plays it once).
 *
 * The frames say when the words come and when it is over; timers on this side say it too, a
 * little later, so that the overlay can never stay if the frames stop (D71).
 */
export function useEntrance({
  isReady,
  hideSplash,
  readReducedMotion,
  readScreenReader = () => Promise.resolve(false),
  isSkipped = false,
  readTodaysForm = readDeviceForm,
  rememberTodaysForm = rememberDeviceFullDay,
  hasHaptic = true,
  heldAt = null,
}: UseEntranceOptions): EntranceState {
  const heldMs =
    heldAt === null ? null : typeof heldAt === 'number' ? heldAt : CHECK_INSTANTS_MS[heldAt];
  const [isShown, setIsShown] = useState(() => !isSkipped && !hasLaunchPlayed());
  const [form, setForm] = useState<EntranceForm | null>(null);
  const [motion, setMotion] = useState<EntranceMotion | null>(null);
  const [isLaidOut, setIsLaidOut] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const [landingWaitOver, setLandingWaitOver] = useState(false);
  const [told, setTold] = useState(0);
  const landing = useLanding();
  const hasHiddenSplash = useRef(false);

  const t = useSharedValue(0);
  const readyAt = useSharedValue(NEVER);
  const touchAt = useSharedValue(NEVER);
  // 0: playing; 1: the words come (said); 2: over (said).
  const said = useSharedValue(0);
  const clock = useMemo(() => ({ t, readyAt, touchAt }), [t, readyAt, touchAt]);

  const hideSplashOnce = useCallback(() => {
    if (hasHiddenSplash.current) return;
    hasHiddenSplash.current = true;
    hideSplash();
  }, [hideSplash]);

  // The day's form and Reduce Motion, read once, before anything moves. A device that cannot tell
  // is treated as "motion allowed", as the rest of the app does. The check's picture is of the
  // descent.
  const wasShown = useRef(isShown);
  useEffect(() => {
    if (!wasShown.current) return;
    let isCurrent = true;
    const reduced = readReducedMotion().catch(() => false);
    const todays: Promise<EntranceForm> =
      heldMs !== null
        ? Promise.resolve('full')
        : withinTime(readTodaysForm(), FORM_WAIT_MS, 'full');
    void Promise.all([reduced, todays]).then(([isReduced, chosen]) => {
      if (!isCurrent) return;
      setForm(chosen);
      if (chosen === 'direct') {
        setIsShown(false);
        markLaunchPlayed();
        return;
      }
      setMotion(isReduced ? 'reduced' : 'full');
    });
    return () => {
      isCurrent = false;
    };
    // Asked once per mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The screen at rest has a little time to say where its garden rests; past it, the descent
  // comes down onto the sky alone, and the home is shown at once.
  useEffect(() => {
    if (!isReady || landing !== null) return undefined;
    const timer = setTimeout(() => setLandingWaitOver(true), LANDING_WAIT_MS);
    return () => clearTimeout(timer);
  }, [isReady, landing]);

  const isAtRest = isReady && (landing !== null || landingWaitOver);
  // The check's picture waits for the garden at rest itself, never for the time to run out.
  const canReveal = heldMs === null ? isAtRest : isReady && landing !== null;

  // The native launch screen: under the overlay's first frame (the same mist), or straight onto
  // the home at rest; never past the app being ready without an overlay over it.
  useEffect(() => {
    if (isSkipped) {
      if (isReady) hideSplashOnce();
    } else if (!isShown) {
      if (isAtRest) hideSplashOnce();
    } else if (form !== null && (isLaidOut || isReady)) {
      hideSplashOnce();
    }
  }, [isSkipped, isReady, isShown, isAtRest, form, isLaidOut, hideSplashOnce]);

  const onLayout = useCallback(() => setIsLaidOut(true), []);

  useEffect(() => {
    if (!isShown || motion === null || !canReveal || readyAt.get() < NEVER) return;
    readyAt.set(heldMs !== null ? 0 : t.get());
  }, [isShown, motion, canReveal, readyAt, t, heldMs]);

  const onTouch = useCallback(() => {
    if (touchAt.get() < NEVER || heldMs !== null) return;
    touchAt.set(t.get());
    setTold((count) => count + 1);
  }, [t, touchAt, heldMs]);

  // The home's words: hidden under the mist, then coming in their fade.
  useEffect(() => {
    if (!isShown || motion !== 'full') return;
    if (!isLeaving) {
      setLaunchArrival({ phase: 'held' });
      return;
    }
    if (heldMs !== null) {
      setLaunchArrival({
        phase: 'back',
        ms: ENTRANCE.words.to - ENTRANCE.words.from,
        stopAt: entranceFrame(heldMs, 'full', 0, NEVER).words,
      });
      return;
    }
    const { wordsAt, endAt } = entranceMoments('full', readyAt.get(), touchAt.get());
    setLaunchArrival({ phase: 'back', ms: Math.max(0, endAt - Math.max(wordsAt, t.get())) });
  }, [isShown, motion, isLeaving, heldMs, readyAt, touchAt, t]);

  const leave = useCallback(() => setIsLeaving(true), []);
  const landingRef = useRef(landing);
  useEffect(() => {
    landingRef.current = landing;
  }, [landing]);
  // Said once: the frames and the timer behind them both call it.
  const hasFinished = useRef(false);
  const finish = useCallback(() => {
    if (hasFinished.current) return;
    hasFinished.current = true;
    markLaunchPlayed();
    // The day's descent is used up once it has been seen to its end, not as it starts (D150): the
    // first launch restarts the app once for its writing direction. Not for the check's holds.
    if (heldMs === null) rememberTodaysForm();
    setLaunchArrival({ phase: 'none' });
    setIsLeaving(true);
    setIsShown(false);
    // VoiceOver never heard the mist (hidden and silent): its focus goes to the screen's title.
    readScreenReader().then(
      (isOn) => {
        if (isOn) landingRef.current?.focusTitle?.();
      },
      () => undefined,
    );
  }, [readScreenReader, heldMs, rememberTodaysForm]);

  const isPlaying = isShown && isLaidOut && motion !== null;
  const step = (timeSincePreviousFrame: number | null) => {
    'worklet';
    if (motion === null || said.get() >= 2) return;
    const before = t.get();
    let now = before + Math.min(LONGEST_FRAME_MS, timeSincePreviousFrame ?? 16);
    if (heldMs !== null) {
      // Held for the check: the clock waits for the screen at rest, then stops at the instant.
      if (readyAt.get() >= NEVER) return;
      now = Math.min(heldMs, now);
      t.set(now);
      if (now >= ENTRANCE.words.from && said.get() < 1) {
        said.set(1);
        scheduleOnRN(leave);
      }
      return;
    }
    t.set(now);
    const happened = entranceStep(before, now, motion, readyAt.get(), touchAt.get());
    // The phone answers on the frame the drop touches (apple-design › Multimodal feedback), and
    // only if it did: an entrance sent away before is silent.
    if (happened.landed && hasHaptic) scheduleOnRN(playImpact);
    if (happened.words && said.get() < 1) {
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
    // An error skips a frame of the entrance, it never closes the app (D71).
    try {
      step(frame.timeSincePreviousFrame);
    } catch (error) {
      noteWorkletError('launch', error);
    }
  }, false);
  useEffect(() => {
    frames.setActive(isPlaying);
  }, [frames, isPlaying]);

  // The same moments on this side, a little later for the end: the overlay never stays.
  useEffect(() => {
    if (!isPlaying || motion === null || readyAt.get() >= NEVER || heldMs !== null) {
      return undefined;
    }
    const now = t.get();
    const moments = entranceMoments(motion, readyAt.get(), touchAt.get());
    const leaving = setTimeout(leave, Math.max(0, moments.wordsAt - now) + END_SLACK_MS);
    const ending = setTimeout(finish, Math.max(0, moments.endAt - now) + END_SLACK_MS);
    return () => {
      clearTimeout(leaving);
      clearTimeout(ending);
    };
  }, [isPlaying, motion, canReveal, told, t, readyAt, touchAt, leave, finish, heldMs]);

  // CHECK BUILD ONLY: says when the held instant is on the screen.
  useEffect(() => {
    if (heldMs === null) return undefined;
    return publishHandle('launch-held', () => readyAt.get() < NEVER && t.get() >= heldMs);
  }, [heldMs, readyAt, t]);

  // The home garden waits for the entrance to be gone before it starts its 3D.
  useEffect(() => {
    setEntranceShown(isShown && form !== 'direct');
  }, [isShown, form]);
  useEffect(() => () => setEntranceShown(false), []);

  // The first screen is under the mist until the words come: what must start on the screen, and
  // not under the mist, waits for this (the first moment of the first day, D150).
  useEffect(() => {
    setLaunchCovering(isShown && !isLeaving && form !== 'direct');
    return () => setLaunchCovering(false);
  }, [isShown, isLeaving, form]);

  return { isShown, motion, isLeaving, clock, landing, onLayout, onTouch };
}
