import { useTranslation } from 'react-i18next';

import type { QuranStructure, VerseRef } from '@/domain/quran';
import type {
  SurahFacts,
  Understanding,
  UnderstandingEntry,
  UnderstandingTopic,
} from '@/domain/understanding';

import { useUnderstanding } from './use-understanding';

export interface TopicModel {
  readonly topic: UnderstandingTopic;
  /** The verse the page was opened for: the passage found. */
  readonly verse: VerseRef;
  /** The mushaf page of that verse. */
  readonly page: number;
  readonly facts: SurahFacts;
  /** The reviewed summary in the interface's language, or "in review". */
  readonly understanding: Understanding;
  /** The number of verses of a surah, for the words of a scope. */
  readonly verseCountOf: (surah: number) => number;
}

/** The model of a topic's page (D56): what the screen shows, from the domain's rules. */
export function useTopicModel(
  topic: UnderstandingTopic,
  verse: VerseRef,
  entries: readonly UnderstandingEntry[],
  structure: Pick<QuranStructure, 'surah' | 'pageOfVerse'>,
): TopicModel {
  const { i18n } = useTranslation();
  const { facts, topics } = useUnderstanding(verse, entries, structure, i18n.language);
  return {
    topic,
    verse,
    page: structure.pageOfVerse(verse),
    facts,
    understanding: topics[topic],
    verseCountOf: (surah) => structure.surah(surah).verseCount,
  };
}
