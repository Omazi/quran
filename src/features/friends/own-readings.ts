import { useEffect, useMemo } from 'react';

import type { OwnReadings } from '@/data/social';
import type { ReadingJournal } from '@/domain/khatm';
import type { LocalDate } from '@/domain/shared/local-date';
import { useOptionalAppStore } from '@/store';

const NONE: OwnReadings = new Map();

/**
 * Pages read for the first time, by day: one entry of the journal is one page read for the first
 * time in its khatma, on its day (the count of `summarizeJournal`, the Profile's pages).
 */
export function newPagesByDayOf(journal: ReadingJournal): OwnReadings {
  const byDay = new Map<LocalDate, number>();
  for (const entry of journal) byDay.set(entry.date, (byDay.get(entry.date) ?? 0) + 1);
  return byDay;
}
let latest: OwnReadings = NONE;

/**
 * The pages the person read for the first time, by day, as the demonstration last saw them: its
 * leaderboard runs outside React and asks for them at each reading (D121).
 */
export function latestOwnReadings(): OwnReadings {
  return latest;
}

function rememberOwnReadings(own: OwnReadings): void {
  latest = own;
}

/**
 * The person's pages read for the first time, by day, from the phone's journal (the same count as
 * the Profile's pages): « me » in the demonstration's group and in the example week, never an
 * invented number (review of 6 December 2026, bug 7). Without the app's store (a page rendered on
 * its own), none.
 */
export function useOwnReadings(): OwnReadings {
  const journal = useOptionalAppStore((state) => state.journal, null);
  const own = useMemo(() => (journal === null ? NONE : newPagesByDayOf(journal)), [journal]);
  // Kept for the demonstration's leaderboard, which reads it when a group page asks: declared
  // before the page's own reading, this runs first.
  useEffect(() => {
    rememberOwnReadings(own);
  }, [own]);
  return own;
}
