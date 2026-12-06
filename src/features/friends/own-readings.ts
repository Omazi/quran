import { useMemo } from 'react';

import type { OwnReadings } from '@/data/social';
import { summarizeJournal } from '@/domain/khatm';
import { useOptionalAppStore } from '@/store';

const NONE: OwnReadings = new Map();
let latest: OwnReadings = NONE;

/**
 * The pages the person read for the first time, by day, as the demonstration last saw them: its
 * leaderboard runs outside React and asks for them at each reading (D121).
 */
export function latestOwnReadings(): OwnReadings {
  return latest;
}

/**
 * The person's pages read for the first time, by day, from the phone's journal (the same count as
 * the Profile's pages): « me » in the demonstration's group and in the example week, never an
 * invented number (review of 6 December 2026, bug 7). Without the app's store (a page rendered on
 * its own), none.
 */
export function useOwnReadings(): OwnReadings {
  const journal = useOptionalAppStore((state) => state.journal, null);
  const own = useMemo(
    () => (journal === null ? NONE : summarizeJournal(journal).newPagesByDay),
    [journal],
  );
  // Kept for the demonstration's leaderboard, which reads it when a group page asks.
  latest = own;
  return own;
}
