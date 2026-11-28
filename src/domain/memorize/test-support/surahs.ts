/**
 * The Uthmani text of a surah, read from the app's own data (never typed by hand).
 */
import uthmani from '../../../../assets/data/verses/uthmani.json';
import { splitVerseWords } from '../../quran';
import type { SurahText } from '../types';

const VERSES = uthmani as unknown as Readonly<Record<string, readonly string[]>>;

export function surahText(surah: number): SurahText {
  const verses = VERSES[String(surah)];
  if (verses === undefined) throw new RangeError(`No surah ${surah} in the data`);
  return { surah, verses };
}

/** Every word of a surah, in order, as the data writes it. */
export function surahWords(surah: number): string[] {
  return surahText(surah).verses.flatMap((verse) => splitVerseWords(verse));
}

/** The words of one verse (1-based), as the data writes it. */
export function verseWords(surah: number, verse: number): string[] {
  const text = surahText(surah).verses[verse - 1];
  if (text === undefined) throw new RangeError(`No verse ${surah}:${verse}`);
  return splitVerseWords(text);
}
