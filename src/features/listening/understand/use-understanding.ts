import { useMemo } from 'react';

import type { QuranStructure, VerseRef } from '@/domain/quran';
import {
  findUnderstanding,
  surahFacts,
  type SurahFacts,
  type Understanding,
  type UnderstandingEntry,
  type UnderstandingTopic,
} from '@/domain/understanding';

import { contentLanguageOf } from './understand-words';

export type UnderstandingStructure = Pick<QuranStructure, 'surah' | 'pageOfVerse'>;

export interface UnderstandingModel {
  readonly facts: SurahFacts;
  /** For each topic, the reviewed summary in the interface's language, or "in review". */
  readonly topics: Readonly<Record<UnderstandingTopic, Understanding>>;
}

/** The facts of a verse's surah and, for each topic, what may be shown (D56). Pure. */
export function understandingOf(
  verse: VerseRef,
  entries: readonly UnderstandingEntry[],
  structure: UnderstandingStructure,
  language: string,
): UnderstandingModel {
  const content = contentLanguageOf(language);
  const verseCountOf = (surah: number) => structure.surah(surah).verseCount;
  return {
    facts: surahFacts(verse.surah, structure),
    topics: {
      revelation: findUnderstanding(entries, 'revelation', verse, content, verseCountOf),
      story: findUnderstanding(entries, 'story', verse, content, verseCountOf),
    },
  };
}

/** `understandingOf`, kept while the verse, the entries and the language stay the same. */
export function useUnderstanding(
  verse: VerseRef,
  entries: readonly UnderstandingEntry[],
  structure: UnderstandingStructure,
  language: string,
): UnderstandingModel {
  return useMemo(
    () => understandingOf(verse, entries, structure, language),
    // A new object for the same verse changes nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [verse.surah, verse.verse, entries, structure, language],
  );
}
