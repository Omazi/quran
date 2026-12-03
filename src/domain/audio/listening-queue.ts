import type { VerseRef } from '../quran';

import { BASMALA_RECORDING, SURAHS_WITHOUT_BASMALA_BEFORE } from './config';
import { assertVerseExists, compareVerses, isSameVerse, type VerseCounts } from './recording';

/** One thing heard in turn: a verse, or the basmala that opens a surah (rule 4). */
export type ListeningItem =
  | { readonly kind: 'verse'; readonly verse: VerseRef; readonly recording: VerseRef }
  | { readonly kind: 'basmala'; readonly surah: number; readonly recording: VerseRef };

export function opensWithBasmala(surah: number): boolean {
  return !SURAHS_WITHOUT_BASMALA_BEFORE.includes(surah);
}

/**
 * The verses from `from` to `to`, both included, across surahs; the basmala before verse 1 of
 * each surah but Al-Fatiha and At-Tawba. The queue does not depend on the reciter: changing the
 * voice keeps the place.
 */
export function buildListeningQueue(
  from: VerseRef,
  to: VerseRef,
  verseCountOf: VerseCounts,
): readonly ListeningItem[] {
  assertVerseExists(from, verseCountOf);
  assertVerseExists(to, verseCountOf);
  if (compareVerses(from, to) > 0) {
    throw new RangeError(
      `The queue starts at ${from.surah}:${from.verse}, after its end ${to.surah}:${to.verse}`,
    );
  }

  const items: ListeningItem[] = [];
  for (let surah = from.surah; surah <= to.surah; surah += 1) {
    const firstVerse = surah === from.surah ? from.verse : 1;
    const lastVerse = surah === to.surah ? to.verse : verseCountOf(surah);
    if (firstVerse === 1 && opensWithBasmala(surah)) {
      items.push({ kind: 'basmala', surah, recording: BASMALA_RECORDING });
    }
    for (let verse = firstVerse; verse <= lastVerse; verse += 1) {
      const ref = { surah, verse };
      items.push({ kind: 'verse', verse: ref, recording: ref });
    }
  }
  return items;
}

function assertIndex(queue: readonly ListeningItem[], index: number): void {
  if (!Number.isSafeInteger(index) || index < 0 || index >= queue.length) {
    throw new RangeError(`No item ${index} in a queue of ${queue.length}`);
  }
}

/** Where listening from `verse` starts: on its basmala when it is verse 1 of a surah (rule 5). */
export function startIndexFor(queue: readonly ListeningItem[], verse: VerseRef): number {
  const index = queue.findIndex((item) => item.kind === 'verse' && isSameVerse(item.verse, verse));
  if (index === -1) throw new RangeError(`${verse.surah}:${verse.verse} is not in the queue`);
  const before = queue[index - 1];
  return before?.kind === 'basmala' ? index - 1 : index;
}

/** The next item, basmala included; null at the end. */
export function nextItemIndex(queue: readonly ListeningItem[], index: number): number | null {
  assertIndex(queue, index);
  return index + 1 < queue.length ? index + 1 : null;
}

/** The verse before the current item, skipping the basmala; null at the start. */
export function previousVerseIndex(queue: readonly ListeningItem[], index: number): number | null {
  assertIndex(queue, index);
  for (let candidate = index - 1; candidate >= 0; candidate -= 1) {
    if (queue[candidate]?.kind === 'verse') return candidate;
  }
  return null;
}
