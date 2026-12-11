import type { WordDifference } from '@/domain/audio';
import { formatVerseKey, type VerseRef } from '@/domain/quran';
import type { ReaderScript } from '@/store';

import { SIMPLE_SPLIT_WORDS, UTHMANI_JOINED_WORDS } from './timed-words.generated';

/** How a verse is cut by the timings' text and by the text shown (rule 8, D145). */
export interface VerseWordCuts {
  /**
   * Words the timings' text has in this verse beyond the Uthmani text of the app: 1 in the three
   * verses where ours writes two of their words as one (15:7, 27:20, 36:22), 0 everywhere else.
   */
  readonly timedBeyondUthmani: number;
  /** Where the text shown cuts a word otherwise than the timings, or null when it does not. */
  readonly difference: WordDifference | null;
}

/**
 * Where the text shown and the timings part ways in this verse. The table is generated from the
 * three texts of the app (./timed-words.generated.ts); what to do with it is `shownWordsOf`.
 */
export function verseWordCuts(ref: VerseRef, script: ReaderScript): VerseWordCuts {
  const key = formatVerseKey(ref);
  const joined = UTHMANI_JOINED_WORDS[key];
  if (joined !== undefined) {
    // There the simple spelling cuts the word as the timings do: only the Uthmani shown differs.
    const difference: WordDifference | null =
      script === 'uthmani' ? { kind: 'joined', word: joined } : null;
    return { timedBeyondUthmani: 1, difference };
  }
  const split = SIMPLE_SPLIT_WORDS[key];
  if (split !== undefined && script === 'imlaei') {
    return { timedBeyondUthmani: 0, difference: { kind: 'split', word: split } };
  }
  return { timedBeyondUthmani: 0, difference: null };
}

/**
 * Where the text the reader shows cuts a word otherwise than the **Uthmani text of the app** — the
 * text the microphone is followed on (D64, rule 8, D147) — or null when both cut it alike.
 *
 * The Uthmani shown is that very text, so nothing ever differs there. In the simple spelling, 61
 * verses write one of its words as two: the 58 the timings' text also cuts in two
 * (`SIMPLE_SPLIT_WORDS`), and the 3 where our Uthmani is the one that joins two words of that text
 * (`UTHMANI_JOINED_WORDS`, 15:7, 27:20 and 36:22) — there the simple spelling cuts them as the
 * timings do, so from the Uthmani shown it is a word written as two all the same.
 */
export function shownWordCut(ref: VerseRef, script: ReaderScript): WordDifference | null {
  if (script === 'uthmani') return null;
  const key = formatVerseKey(ref);
  const word = UTHMANI_JOINED_WORDS[key] ?? SIMPLE_SPLIT_WORDS[key];
  return word === undefined ? null : { kind: 'split', word };
}
