/**
 * The home's own words and the launch (D140, second round). The enluminated page opens on the
 * garden seen close, and the camera steps back to the home: nothing of the top or of the foot of
 * the home screen must be seen through the opening water (the validated mockup, `lancement3.js`,
 * k=3 and k=4: at 1.00 s the fountain alone in the paper, at 1.35 s the garden alone). They come
 * in a fade over the end of that step back.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import {
  Easing,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { easeOut, launchArrival, onLaunchArrival, type LaunchArrival } from '@/features/launch';
import { motion } from '@/ui';

import { LAUNCH_WORDS } from './config';

const ENTERING = Easing.bezier(...motion.curves.out);

/** How the launch wants the home to arrive, now; it changes a few times and never again. */
export function useLaunchArrival(): LaunchArrival {
  return useSyncExternalStore(onLaunchArrival, launchArrival, launchArrival);
}

/**
 * How much of the home's own words is shown: 0 while the page covers the screen, a fade in as the
 * camera settles, 1 at every other time (no launch, Reduce Motion, a launch already over). The
 * home multiplies its top, its veils and its dock by it.
 */
export function useLaunchWords(): SharedValue<number> {
  const arrival = useLaunchArrival();
  const shown = useSharedValue(arrival.phase === 'none' ? 1 : 0);
  const was = useRef(arrival.phase);
  useEffect(() => {
    const before = was.current;
    was.current = arrival.phase;
    if (arrival.phase === 'held') {
      shown.set(0);
      return;
    }
    if (arrival.phase === 'back') {
      const delay = arrival.ms * LAUNCH_WORDS.after;
      // CHECK BUILD ONLY: the launch is held at an instant, and so are its words.
      if (arrival.stopAt !== undefined) {
        const along = (arrival.stopAt * arrival.ms - delay) / LAUNCH_WORDS.ms;
        shown.set(easeOut(Math.min(1, Math.max(0, along))));
        return;
      }
      shown.set(withDelay(delay, withTiming(1, { duration: LAUNCH_WORDS.ms, easing: ENTERING })));
      return;
    }
    // The launch is over: the fade it started finishes by itself, nothing jumps to its place.
    if (before !== 'back') shown.set(1);
  }, [arrival, shown]);
  return shown;
}

/**
 * Whether the system tab bar steps aside with them: it is part of the foot of the home, and the
 * mockup shows none of it while the page is still there. It comes back with the last of the paper.
 */
export function useLaunchHidesTabBar(): boolean {
  return useLaunchArrival().phase !== 'none';
}
