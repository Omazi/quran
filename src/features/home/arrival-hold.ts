import { useCallback, useEffect, useRef, useState } from 'react';

import type { Arrival } from './arrival';
import { noteGardenMoment } from './garden-moment';

/**
 * The sheet of a finished hizb rises after the garden's moment (D111, « Le premier hizb
 * terminé »): back from the reader, the drop falls, the water touches the four ends, the stone
 * edges close; `afterMomentMs` after the camera is back, the sheet rises. A sheet over the garden
 * while its moment plays would hide the very thing it names.
 *
 * `withoutMomentMs`: how long it waits for a moment that may never start (the 3D garden could not
 * draw, nothing was left to grow); `reducedMs` with Reduce Motion, which plays no moment: the
 * water arrives in its short fade, then the sheet (the mockup's sequence).
 */
export const ARRIVAL_HOLD = { afterMomentMs: 300, withoutMomentMs: 3000, reducedMs: 1500 } as const;

/**
 * The arrival to show: the one given, held back while the garden's moment has not played when it
 * was earned behind another screen. An arrival that comes while the screen is in front shows at
 * once, as before.
 */
export function useArrivalAfterMoment(given: {
  readonly arrival: Arrival | null;
  readonly isFocused: boolean;
  readonly isMotionReduced: boolean;
}): {
  arrival: Arrival | null;
  /** The garden's moment starts or ends (`LivingHome`). */
  onGardenMoment: (isPlaying: boolean) => void;
} {
  const { arrival, isFocused, isMotionReduced } = given;
  // An arrival first seen while the screen is behind another is held until it is released.
  const [seen, setSeen] = useState({ arrival, isHeld: arrival !== null && !isFocused });
  const isHeld = seen.arrival === arrival ? seen.isHeld : arrival !== null && !isFocused;
  if (seen.arrival !== arrival) setSeen({ arrival, isHeld });
  // The held arrival that may show now: set by the waits below, never while rendering.
  const [released, setReleased] = useState<Arrival | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPlaying = useRef(false);
  const latest = useRef(arrival);
  const clear = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const releaseIn = useCallback(
    (ms: number) => {
      clear();
      timer.current = setTimeout(() => {
        timer.current = null;
        setReleased(latest.current);
      }, ms);
    },
    [clear],
  );
  const wasFocused = useRef(isFocused);
  useEffect(() => {
    latest.current = arrival;
    const cameBack = isFocused && !wasFocused.current;
    wasFocused.current = isFocused;
    if (arrival === null) {
      clear();
      return;
    }
    // Earned behind another screen: once back, after the garden's moment, or without one.
    if (isHeld && cameBack && !isPlaying.current) {
      releaseIn(isMotionReduced ? ARRIVAL_HOLD.reducedMs : ARRIVAL_HOLD.withoutMomentMs);
    }
  }, [arrival, isFocused, isHeld, isMotionReduced, clear, releaseIn]);
  useEffect(() => clear, [clear]);
  const onGardenMoment = useCallback(
    (playing: boolean) => {
      isPlaying.current = playing;
      // The invitation to create an account waits for the moment too (D118).
      noteGardenMoment(playing);
      if (latest.current === null) return;
      if (playing) clear();
      else releaseIn(ARRIVAL_HOLD.afterMomentMs);
    },
    [clear, releaseIn],
  );
  const isShown = arrival !== null && (!isHeld || released === arrival);
  return { arrival: isShown ? arrival : null, onGardenMoment };
}
