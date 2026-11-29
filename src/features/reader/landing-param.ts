import { quranStructure } from '@/data/quran';
import { parseVerseKey, type VerseRef } from '@/domain/quran';

/**
 * The verse named by the reader's `verse=18:10` (D56: "Lire depuis le verset 10"), when it exists
 * and lies on the page opened; null otherwise. A verse of another page would never be reached by
 * the list, so it is ignored rather than waited for.
 */
export function parseLandingParam(key: string | undefined, page: number): VerseRef | null {
  if (key === undefined) return null;
  try {
    const verse = parseVerseKey(key);
    return quranStructure.pageOfVerse(verse) === page ? verse : null;
  } catch {
    return null;
  }
}
