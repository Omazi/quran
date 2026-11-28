import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Easing,
  cancelAnimation,
  runOnJS,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { useReducedMotion, type ActionButtonView } from '@/ui';

import { CURVES, HOME_TRANSITIONS, type Curve, type Rect } from './timeline';

/** Where a passage leads from the home garden. */
export type PassageKind = 'read' | 'recognize';

export interface Passage {
  readonly kind: PassageKind;
  /** The button it starts from, in points of the window. */
  readonly origin: Rect;
  /** Going out (the page rises), or coming back (it returns into the button). */
  readonly direction: 'out' | 'back';
  /** A crossfade instead of the shapes: Reduce Motion (motion.md › Make motion optional). */
  readonly isCrossfade: boolean;
}

export interface HomePassage {
  readonly passage: Passage | null;
  /** 0: the button; 1: the screen it opens. The overlay draws every frame from it. */
  readonly progress: SharedValue<number>;
  /**
   * Starts the passage from this button, then opens the screen once it is covered
   * (`afterPassage`). Without a button to start from, or if the button cannot be measured in
   * time, the screen opens the plain way (`plain`, with the system's animation).
   */
  readonly start: (
    kind: PassageKind,
    button: ActionButtonView | null,
    open: { readonly afterPassage: () => void; readonly plain: () => void },
  ) => void;
  /** A tap during the opening: it goes back into the button and nothing opens. */
  readonly interrupt: () => void;
}

/** How long a button may take to say where it is before the screen opens without the passage. */
const MEASURE_TIMEOUT_MS = 250;

function easingOf(curve: Curve) {
  return Easing.bezier(curve.x1, curve.y1, curve.x2, curve.y2);
}

const TIMING = {
  read: {
    out: {
      ms: HOME_TRANSITIONS.read.openMs,
      delay: HOME_TRANSITIONS.read.openDelayMs,
      curve: CURVES.drawer,
    },
    back: {
      ms: HOME_TRANSITIONS.read.closeMs,
      delay: HOME_TRANSITIONS.read.closeDelayMs,
      curve: CURVES.drawer,
    },
  },
  recognize: {
    out: { ms: HOME_TRANSITIONS.recognize.growMs, delay: 0, curve: CURVES.easeInOut },
    back: {
      ms: HOME_TRANSITIONS.recognize.returnMs,
      delay: HOME_TRANSITIONS.recognize.closeDelayMs,
      curve: CURVES.easeInOut,
    },
  },
} as const;

/**
 * The passages from the home garden (maquette-wow toReader and toListen, validated on 27 November
 * 2026), as a shared element: the home screen draws the button growing into the next screen over
 * itself, then opens that screen without the system's own animation (its first frame is the same
 * picture), and plays it backwards when the person comes back. Everything moves on the UI thread
 * (Reanimated); a tap during the opening sends it back from where it is (animate skill,
 * "interruptible"; motion.md › Let people cancel motion); with Reduce Motion it is a crossfade.
 */
export function useHomePassage(isFocused: boolean): HomePassage {
  const isMotionReduced = useReducedMotion();
  const progress = useSharedValue(0);
  const [passage, setPassage] = useState<Passage | null>(null);
  const hasLeft = useRef(false);

  const finish = useCallback(() => setPassage(null), []);
  const run = useCallback(
    (next: Passage, to: 0 | 1, onDone?: () => void) => {
      const timing = TIMING[next.kind][next.direction];
      const duration = next.isCrossfade ? HOME_TRANSITIONS.crossfadeMs : timing.ms;
      const animation = withTiming(
        to,
        { duration, easing: next.isCrossfade ? Easing.linear : easingOf(timing.curve) },
        (finished) => {
          if (finished === true && onDone !== undefined) runOnJS(onDone)();
        },
      );
      progress.set(next.isCrossfade ? animation : withDelay(timing.delay, animation));
    },
    [progress],
  );

  const start = useCallback(
    (
      kind: PassageKind,
      button: ActionButtonView | null,
      open: { readonly afterPassage: () => void; readonly plain: () => void },
    ) => {
      if (button === null) {
        open.plain();
        return;
      }
      let isAnswered = false;
      // A view that is not on screen never answers: the screen then opens the plain way.
      const fallback = setTimeout(() => {
        isAnswered = true;
        open.plain();
      }, MEASURE_TIMEOUT_MS);
      button.measureInWindow((left: number, top: number, width: number, height: number) => {
        if (isAnswered) return;
        isAnswered = true;
        clearTimeout(fallback);
        const next: Passage = {
          kind,
          origin: { left, top, width, height },
          direction: 'out',
          isCrossfade: isMotionReduced,
        };
        cancelAnimation(progress);
        progress.set(0);
        setPassage(next);
        run(next, 1, () => {
          hasLeft.current = true;
          open.afterPassage();
        });
      });
    },
    [isMotionReduced, progress, run],
  );

  const interrupt = useCallback(() => {
    if (passage === null || passage.direction !== 'out' || hasLeft.current) return;
    const back: Passage = { ...passage, direction: 'back' };
    setPassage(back);
    run(back, 0, finish);
  }, [finish, passage, run]);

  // Back on the home screen: the screen that was opened goes back into its button.
  useEffect(() => {
    if (!isFocused || !hasLeft.current || passage === null) return;
    hasLeft.current = false;
    const back: Passage = { ...passage, direction: 'back', isCrossfade: isMotionReduced };
    setPassage(back);
    progress.set(1);
    run(back, 0, finish);
  }, [finish, isFocused, isMotionReduced, passage, progress, run]);

  return { passage, progress, start, interrupt };
}
