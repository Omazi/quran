/**
 * The verses of prostration (sajda) as the Medina mushaf in Hafs prints them: fifteen verses,
 * each marked with the sign ۩. Pure: the page of each verse comes from the structure's own
 * table, never from a second copy of it. The text of the Quran is never changed here; the
 * reader marks the verse in its margin (D104).
 */

import { assertPageNumber, assertSurahNumber } from './validation';
import type { QuranStructure } from './structure';
import type { VerseRef } from './types';

/** The sign ۩ (U+06E9) that the mushaf prints at the end of each verse of prostration. */
export const SAJDA_SIGN = '\u06E9';

/** The fifteen verses, in mushaf order. */
export const SAJDA_VERSES: readonly VerseRef[] = Object.freeze([
  { surah: 7, verse: 206 },
  { surah: 13, verse: 15 },
  { surah: 16, verse: 50 },
  { surah: 17, verse: 109 },
  { surah: 19, verse: 58 },
  { surah: 22, verse: 18 },
  { surah: 22, verse: 77 },
  { surah: 25, verse: 60 },
  { surah: 27, verse: 26 },
  { surah: 32, verse: 15 },
  { surah: 38, verse: 24 },
  { surah: 41, verse: 38 },
  { surah: 53, verse: 62 },
  { surah: 84, verse: 21 },
  { surah: 96, verse: 19 },
]);

const SAJDA_KEYS: ReadonlySet<string> = new Set(
  SAJDA_VERSES.map((ref) => `${ref.surah}:${ref.verse}`),
);

/** Whether `verse` of `surah` is one of the fifteen verses of prostration. */
export function isSajdaVerse(surah: number, verse: number): boolean {
  assertSurahNumber(surah);
  if (!Number.isInteger(verse) || verse < 1) {
    throw new RangeError(`Invalid verse number: ${verse}`);
  }
  return SAJDA_KEYS.has(`${surah}:${verse}`);
}

/** The verses of prostration whose verse lies on `page` (1..604), in mushaf order. */
export function sajdasOnPage(structure: QuranStructure, page: number): readonly VerseRef[] {
  assertPageNumber(page);
  return SAJDA_VERSES.filter((ref) => structure.pageOfVerse(ref) === page);
}
