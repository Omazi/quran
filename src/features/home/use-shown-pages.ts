import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { DROP_HOME_MOTION } from './config';
import type { HomeReadyModel } from './home-model';

/** The pages the dock and the title show: the day's, and those of the hizb that grows. */
export interface PagesShown {
  readonly today: number;
  readonly growing: number | null;
}

function pagesOf(model: HomeReadyModel): PagesShown {
  return { today: model.today.pagesRead, growing: model.growingPages?.read ?? null };
}

function samePages(a: PagesShown, b: PagesShown): boolean {
  return a.today === b.today && a.growing === b.growing;
}

/**
 * « La ligne avance » (planche-02, « La goutte rentre au jardin », D90): the page read in the
 * reader is counted while the home screen is behind it; back in front, the line of the day and the
 * words keep their old count until the drop lands on the plant, then move on. Without a drop
 * (nothing grew, Reduce Motion, the glide was stopped) they move on `withoutDropMs` after the screen
 * is in front again, so the change is seen rather than found done (feedback.md › Best practices:
 * status integrated where it is described). A lower count (a new day) and any change while the
 * screen is in front show at once.
 */
export function useShownPages(
  model: HomeReadyModel,
  isFocused: boolean,
): {
  shown: PagesShown;
  /** The drop landed, or the glide ended or was stopped: the count moves on now. */
  advance: () => void;
  /** The glide to the plant started: the count waits for the drop. */
  hold: () => void;
} {
  const actual = pagesOf(model);
  const [shown, setShown] = useState<PagesShown>(actual);
  const latest = useRef(actual);
  const { today, growing } = actual;
  // Before the effects below read it (layout effects run first).
  useLayoutEffect(() => {
    latest.current = { today, growing };
  }, [today, growing]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasFocused = useRef(isFocused);

  const clear = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);
  const advance = useCallback(() => {
    clear();
    setShown((was) => (samePages(was, latest.current) ? was : latest.current));
  }, [clear]);
  const hold = useCallback(() => clear(), [clear]);

  useEffect(() => {
    const cameBack = isFocused && !wasFocused.current;
    wasFocused.current = isFocused;
    // Behind the reader: the old count stays, to move on in front of the person.
    if (!isFocused) return;
    const now = latest.current;
    const isMore = now.today > shown.today || (now.growing ?? 0) > (shown.growing ?? 0);
    if (cameBack && isMore) {
      clear();
      timer.current = setTimeout(advance, DROP_HOME_MOTION.withoutDropMs);
      return;
    }
    if (timer.current === null && !samePages(now, shown)) setShown(now);
    // `shown` is read, not followed: a change of it never starts a timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFocused, today, growing, advance, clear]);

  useEffect(() => clear, [clear]);

  return { shown, advance, hold };
}
