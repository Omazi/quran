import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import {
  Easing,
  useFrameCallback,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { playFeedback } from '@/features/feedback';
import { isLaunchCovering, onLaunchUncovered } from '@/features/launch';
import { noteWorkletError } from '@/ui';

import { BASMALA_INK } from './basmala-ink';
import { STORY_MOTION } from './config';
import {
  FIRST_DROP,
  advanceFirstDrop,
  firstDropPlan,
  inkPlan,
  opensWithFirstDrop,
  type FirstDropPhase,
  type FirstDropPlan,
} from './first-drop';

/** The times of the writing: the same for every screen. */
const INK_PLAN = inkPlan(BASMALA_INK);
/** Until the screen is measured: the fall of an iPhone 13. The clock waits for the real one. */
const NOMINAL_FALL = 120;

/** The first drop, as the stage and the pages read it. */
export interface FirstDrop {
  /**
   * Whether this opening of the introduction has the moment at all (decided once, when it opens):
   * the first page then arrives by it, and not by the usual arrival of a first page.
   */
  readonly plays: boolean;
  readonly phase: FirstDropPhase;
  readonly plan: FirstDropPlan;
  /** The moment's clock, in milliseconds, on the UI thread. */
  readonly t: SharedValue<number>;
  /** 0, then 1 in 320 ms once the person touched the screen or turned the page: the dawn state. */
  readonly skip: SharedValue<number>;
  /** To call on any touch of the screen. */
  readonly onTouch: () => void;
}

export interface FirstDropInput {
  /** The page the introduction opens on. */
  readonly initialPage: number;
  /** The page shown now. */
  readonly pageIndex: number;
  /** How far the drop falls on this screen, in points, once the screen is measured. */
  readonly fall: number | null;
  readonly reducedMotion: boolean;
}

function playImpact(): void {
  playFeedback('first-drop');
}

function playWave(): void {
  playFeedback('first-drop-wave');
}

/**
 * Runs the first drop (first-drop.ts): decides once whether this opening has it, waits for the
 * launch's water to start leaving, counts the moment's time at every frame on the UI thread, plays
 * the sound and the haptic on the frame of the impact, and resolves into the dawn state as soon as
 * the person touches the screen or the page changes. Once over, it never plays again here: coming
 * back to the first page shows its dawn.
 */
export function useFirstDrop({
  initialPage,
  pageIndex,
  fall,
  reducedMotion,
}: FirstDropInput): FirstDrop {
  // Decided when the introduction opens, and never again: it stays true once the moment is over.
  const [opening] = useState(() =>
    opensWithFirstDrop({ initialPage, isLaunchCovering: isLaunchCovering() }),
  );
  const [phase, send] = useReducer(advanceFirstDrop, opening);
  const plays = opening !== 'absent';
  const plan = useMemo(
    () => firstDropPlan(INK_PLAN, fall ?? NOMINAL_FALL, reducedMotion),
    [fall, reducedMotion],
  );
  const t = useSharedValue(0);
  const skip = useSharedValue(plays ? 0 : 1);

  // The launch's water leaves: the moment starts on it.
  useEffect(() => {
    if (phase !== 'waiting') return undefined;
    if (!isLaunchCovering()) {
      send('uncovered');
      return undefined;
    }
    return onLaunchUncovered(() => send('uncovered'));
  }, [phase]);

  // Another page is shown (a swipe, or a step asked by VoiceOver): the moment resolves.
  useEffect(() => {
    if (pageIndex !== 0) send('page-left');
  }, [pageIndex]);

  useEffect(() => {
    if (phase !== 'resolving') return;
    skip.set(
      withTiming(1, {
        duration: FIRST_DROP.skipMs,
        easing: Easing.bezier(...STORY_MOTION.easeOutCurve),
      }),
    );
  }, [phase, skip]);

  const end = useCallback(() => send('ended'), []);
  const isRunning = (phase === 'playing' || phase === 'resolving') && fall !== null;
  const step = (timeSincePreviousFrame: number | null) => {
    'worklet';
    if (!isRunning) return;
    const before = t.get();
    // A frame that comes late (the app was busy) does not skip a part of the moment.
    const now = before + Math.min(50, timeSincePreviousFrame ?? 16);
    t.set(now);
    const resolved = skip.get();
    // The phone answers on the frame the drop lands (apple-design skill › Multimodal feedback:
    // harmony), and only if it did land: a moment resolved before the impact is silent.
    if (resolved === 0) {
      if (before < plan.impactAt && now >= plan.impactAt) scheduleOnRN(playImpact);
      const wave = plan.impactAt + FIRST_DROP.waveAfterMs;
      if (before < wave && now >= wave) scheduleOnRN(playWave);
    }
    if (now >= plan.endAt || resolved >= 1) scheduleOnRN(end);
  };
  const clock = useFrameCallback((frame) => {
    'worklet';
    // An error skips a frame of the moment, it never closes the app (D71).
    try {
      step(frame.timeSincePreviousFrame);
    } catch (error) {
      noteWorkletError('first drop', error);
    }
  }, false);
  // Nothing is computed per frame before the moment starts, nor once it is over.
  useEffect(() => {
    clock.setActive(isRunning);
  }, [clock, isRunning]);

  const onTouch = useCallback(() => send('touched'), []);
  return { plays, phase, plan, t, skip, onTouch };
}
