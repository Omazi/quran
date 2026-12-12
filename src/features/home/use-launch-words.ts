/**
 * The home's own words and the entrance « On descend dans le jardin » (D149): nothing of the top
 * or of the foot of the home screen shows through the mist and the descent (the validated mockup,
 * gen/entree-v3/jardin: the words arrive from 1.22 s to 1.5 s, once the drop has touched the
 * fountain). They come in the fade the entrance gives, on the app's entering curve (animate skill
 * › Easing: entering is ease-out). With Reduce Motion they are there under the mist.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { Easing, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { launchArrival, onLaunchArrival, type LaunchArrival } from '@/features/launch';
import { motion } from '@/ui';

const ENTERING = Easing.bezier(...motion.curves.out);

/** How the entrance wants the home's words now; it changes a few times and never again. */
export function useLaunchArrival(): LaunchArrival {
  return useSyncExternalStore(onLaunchArrival, launchArrival, launchArrival);
}

/**
 * How much of the home's own words is shown: 0 while the entrance covers the screen, a fade in as
 * it ends, 1 at every other time (no entrance, Reduce Motion, an entrance already over). The home
 * multiplies its top, its veils and its dock by it.
 */
export function useLaunchWords(): SharedValue<number> {
  const arrival = useLaunchArrival();
  const shown = useSharedValue(arrival.phase === 'none' ? 1 : 0);
  useEffect(() => {
    if (arrival.phase === 'held') {
      shown.set(0);
      return;
    }
    if (arrival.phase === 'back') {
      // CHECK BUILD ONLY: the entrance is held at an instant, and so are its words.
      if (arrival.stopAt !== undefined) {
        shown.set(Math.min(1, Math.max(0, arrival.stopAt)));
        return;
      }
      shown.set(withTiming(1, { duration: arrival.ms, easing: ENTERING }));
      return;
    }
    // The entrance is over: a fade it started finishes by itself; otherwise the words are there.
    if (shown.get() === 0) shown.set(1);
  }, [arrival, shown]);
  return shown;
}

/**
 * Whether the system tab bar steps aside with them: it is part of the foot of the home, and the
 * mockup shows none of it while the mist is there. It comes back with the words.
 */
export function useLaunchHidesTabBar(): boolean {
  return useLaunchArrival().phase === 'held';
}
