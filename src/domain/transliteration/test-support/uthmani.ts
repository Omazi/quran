import uthmani from '../../../../assets/data/verses/uthmani.json';

import type { VerseRef } from '../../quran';

/** Test data only: the Uthmani text as the app ships it, by surah ("1" to "114"). */
export const UTHMANI: Readonly<Record<string, readonly string[]>> = uthmani;

/** The text of a verse ("2:255"); fails loudly when it is not there. */
export function uthmaniVerse(key: string): { text: string; ref: VerseRef } {
  const [surah, verse] = key.split(':').map(Number);
  const text = UTHMANI[String(surah)]?.[(verse ?? 0) - 1];
  if (surah === undefined || verse === undefined || text === undefined) {
    throw new Error(`Verse ${key} is not in the Uthmani text`);
  }
  return { text, ref: { surah, verse } };
}

/** Every verse of the Quran, in order. */
export function everyVerse(): { text: string; ref: VerseRef }[] {
  const verses: { text: string; ref: VerseRef }[] = [];
  for (let surah = 1; surah <= 114; surah += 1) {
    (UTHMANI[String(surah)] ?? []).forEach((text, index) => {
      verses.push({ text, ref: { surah, verse: index + 1 } });
    });
  }
  return verses;
}
