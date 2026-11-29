import { assertSurahNumber, type QuranStructure, type VerseRef } from '../quran';

import type { ReadingPlace, SurahFacts } from './types';

/**
 * The facts the screen shows for a surah, every one read from the mushaf's data (structure.json):
 * its names, where it came down, its verses, the pages it runs over. Nothing else: the meaning of
 * its name and its place in the order of revelation have no reviewed source in the app yet (D56).
 */
export function surahFacts(
  surah: number,
  structure: Pick<QuranStructure, 'surah' | 'pageOfVerse'>,
): SurahFacts {
  assertSurahNumber(surah);
  const info = structure.surah(surah);
  return {
    surah,
    nameArabic: info.nameArabic,
    nameTransliterated: info.nameTransliterated,
    revelationPlace: info.revelationPlace,
    verseCount: info.verseCount,
    firstPage: structure.pageOfVerse({ surah, verse: 1 }),
    lastPage: structure.pageOfVerse({ surah, verse: info.verseCount }),
  };
}

/**
 * Where the reader opens for a verse: the page that holds it; the verse is brought to the reading
 * line unless it starts the page, which then opens at its top (a surah that starts a page keeps
 * its title in view).
 */
export function readingPlace(
  verse: VerseRef,
  structure: Pick<QuranStructure, 'pageOfVerse' | 'firstVerseOfPage'>,
): ReadingPlace {
  const page = structure.pageOfVerse(verse);
  const first = structure.firstVerseOfPage(page);
  const startsPage = first.surah === verse.surah && first.verse === verse.verse;
  return { page, landingVerse: startsPage ? null : { surah: verse.surah, verse: verse.verse } };
}
