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
