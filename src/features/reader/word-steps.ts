/**
 * "Mot d'avant", "Mot suivant" in the sheet of a tapped word (D58): the word before or after, in
 * the next or previous verse when the verse ends, never past either end of the Quran.
 */

import { quranStructure } from '@/data/quran';
import { splitVerseWords, type VerseRef } from '@/domain/quran';

import { nextVerse } from './follow-model';
import type { WordRef } from './phonetic-blocks';

/** The verse before this one, or null before the first verse of the Quran. */
export function previousVerse({ surah, verse }: VerseRef): VerseRef | null {
  if (verse > 1) return { surah, verse: verse - 1 };
  if (surah === 1) return null;
  return { surah: surah - 1, verse: quranStructure.surah(surah - 1).verseCount };
}

/**
 * The word one step away, in the Uthmani words (the words the phonetics follow), or null at the
 * end of the Quran. Throws a `RangeError` for a word that is not in its verse.
 */
export function stepWord(
  from: WordRef,
  step: 'previous' | 'next',
  uthmaniTextOf: (ref: VerseRef) => string,
): WordRef | null {
  const count = splitVerseWords(uthmaniTextOf(from)).length;
  if (!Number.isInteger(from.word) || from.word < 0 || from.word >= count) {
    throw new RangeError(`No word ${from.word} in ${from.surah}:${from.verse}`);
  }
  if (step === 'next') {
    if (from.word < count - 1) return { ...from, word: from.word + 1 };
    const verse = nextVerse(from);
    return verse === null ? null : { ...verse, word: 0 };
  }
  if (from.word > 0) return { ...from, word: from.word - 1 };
  const verse = previousVerse(from);
  if (verse === null) return null;
  return { ...verse, word: splitVerseWords(uthmaniTextOf(verse)).length - 1 };
}
