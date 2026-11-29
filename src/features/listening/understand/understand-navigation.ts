import { router, type Href } from 'expo-router';
import { useCallback } from 'react';

import { quranStructure } from '@/data/quran';
import { formatVerseKey, type VerseRef } from '@/domain/quran';
import {
  readingPlace,
  UNDERSTANDING_TOPICS,
  type ReadingPlace,
  type UnderstandingTopic,
} from '@/domain/understanding';

/**
 * The reader at a place: its page, and `?verse=` when a verse is brought to the reading line
 * (D56). Typed routes cannot know a query built at run time, hence the cast.
 */
export function readingPlaceHref(place: ReadingPlace): Href {
  const base = `/reader/${place.page}`;
  return (
    place.landingVerse === null ? base : `${base}?verse=${formatVerseKey(place.landingVerse)}`
  ) as Href;
}

/** The page of a topic for a verse: `/understand/story?surah=18&verse=10`. */
export function topicHref(topic: UnderstandingTopic, verse: VerseRef): Href {
  return `/understand/${topic}?surah=${verse.surah}&verse=${verse.verse}` as Href;
}

/** The topic named by the address, or null for any other word. */
export function parseTopicParam(value: string | undefined): UnderstandingTopic | null {
  return UNDERSTANDING_TOPICS.find((topic) => topic === value) ?? null;
}

/** The verse named by `surah=18&verse=10`, or null when it does not exist. */
export function parseVerseParams(
  surah: string | undefined,
  verse: string | undefined,
): VerseRef | null {
  const ref = { surah: Number(surah), verse: Number(verse) };
  try {
    quranStructure.assertVerse(ref);
    return ref;
  } catch {
    return null;
  }
}

export interface UnderstandNavigation {
  /** Opens the reader on a verse: at its page, the verse at the reading line. */
  readonly readFrom: (verse: VerseRef) => void;
  /** Opens the page of a topic for a verse. */
  readonly openTopic: (topic: UnderstandingTopic, verse: VerseRef) => void;
  /** Opens the notices and the sources of the data. */
  readonly openSources: () => void;
  /** Back where the person came from: the passage found. */
  readonly back: () => void;
}

/** Where "Comprendre ce passage" leads (D56). */
export function useUnderstandNavigation(): UnderstandNavigation {
  const readFrom = useCallback(
    (verse: VerseRef) => router.push(readingPlaceHref(readingPlace(verse, quranStructure))),
    [],
  );
  const openTopic = useCallback(
    (topic: UnderstandingTopic, verse: VerseRef) => router.push(topicHref(topic, verse)),
    [],
  );
  const openSources = useCallback(() => router.push('/licences'), []);
  const back = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
  return { readFrom, openTopic, openSources, back };
}
