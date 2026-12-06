import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

/** What the hook needs of `AppState`; tests give their own. */
export interface AppStateSource {
  readonly currentState: string | null | undefined;
  addEventListener: (
    type: 'change',
    listener: (state: AppStateStatus) => void,
  ) => { remove: () => void };
}

export interface Opening {
  /** At the start of this opening, at least one page had already been counted. */
  readonly hasGarden: boolean;
  /** The app is in front: not in the background, not passing through an alert. */
  readonly isForeground: boolean;
}

/**
 * In front unless known not to be: the very first answer of the system can be `unknown`, and a
 * screen that is drawn is, in fact, in front.
 */
function isInFront(state: string | null | undefined): boolean {
  return state !== 'background' && state !== 'inactive';
}

/**
 * The opening of the app that the invitation to create an account reads (D118). An opening is a
 * new launch, or a return to the foreground after the app was in the background. It is not the
 * reader coming back to the home, a change of tab, or the short `inactive` state of a system
 * alert or of the control centre.
 *
 * Whether a page had been counted is read at the start of the opening and kept for all of it: a
 * page counted during an opening makes the next opening one with a garden to keep, never the
 * current one.
 */
export function useOpening(hasReadAPage: boolean, source: AppStateSource = AppState): Opening {
  const [hasGarden, setHasGarden] = useState(hasReadAPage);
  const [isForeground, setForeground] = useState(isInFront(source.currentState));
  const latest = useRef(hasReadAPage);
  useEffect(() => {
    latest.current = hasReadAPage;
  }, [hasReadAPage]);

  useEffect(() => {
    // A launch that happens in the background starts its opening when it comes forward.
    let hasBeenInBackground = source.currentState === 'background';
    const subscription = source.addEventListener('change', (state) => {
      if (state === 'background') hasBeenInBackground = true;
      if (state === 'active' && hasBeenInBackground) {
        hasBeenInBackground = false;
        setHasGarden(latest.current);
      }
      setForeground(state === 'active');
    });
    return () => subscription.remove();
  }, [source]);

  return { hasGarden, isForeground };
}
