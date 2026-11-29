import type { TFunction } from 'i18next';

import type { VerseRef } from '@/domain/quran';
import type {
  ContentLanguage,
  SourceReference,
  SurahFacts,
  UnderstandingEntry,
  UnderstandingTopic,
  VerseCountOf,
} from '@/domain/understanding';
import { scopeVerses } from '@/domain/understanding';

/** The apostrophe of the data (`Al-An'am`) and the typographic one French and English print. */
const STRAIGHT_APOSTROPHE = /'/g;
const TYPOGRAPHIC_APOSTROPHE = '’';

/** The language of the summaries for the interface's language; French, the reference, otherwise. */
export function contentLanguageOf(language: string): ContentLanguage {
  return language === 'ar' || language === 'en' ? language : 'fr';
}

/**
 * The surah's name as the screen writes it: the Arabic one in Arabic, the transliterated one
 * elsewhere with a typographic apostrophe (Al-An’am), as the found passage names it.
 */
export function surahNameIn(facts: SurahFacts, language: string): string {
  return language === 'ar'
    ? facts.nameArabic
    : facts.nameTransliterated.replace(STRAIGHT_APOSTROPHE, TYPOGRAPHIC_APOSTROPHE);
}

export interface FactWords {
  readonly key: 'place' | 'verses' | 'pages';
  readonly label: string;
  readonly value: string;
}

/** The three facts under the surah's name, all from the mushaf's data (D56). */
export function factWords(facts: SurahFacts, t: TFunction<'listening'>): readonly FactWords[] {
  const pages =
    facts.firstPage === facts.lastPage
      ? String(facts.firstPage)
      : t('understand.facts.pageRange', { first: facts.firstPage, last: facts.lastPage });
  return [
    {
      key: 'place',
      label: t('understand.facts.place'),
      value: t(`understand.facts.${facts.revelationPlace}`),
    },
    { key: 'verses', label: t('understand.facts.verses'), value: String(facts.verseCount) },
    { key: 'pages', label: t('understand.facts.pages'), value: pages },
  ];
}

/** "Pourquoi cette sourate est descendue", or "… ces versets …" for an entry on a range. */
export function topicTitle(
  topic: UnderstandingTopic,
  entry: UnderstandingEntry | null,
  t: TFunction<'listening'>,
): string {
  if (topic === 'story') return t('understand.titles.story');
  return entry !== null && entry.scope.verses !== 'whole-surah'
    ? t('understand.titles.revelationVerses')
    : t('understand.titles.revelationSurah');
}

/** "verset 23", "versets 9 à 26", or "Toute la sourate". */
export function scopeWords(
  entry: UnderstandingEntry,
  verseCountOf: VerseCountOf,
  t: TFunction<'listening'>,
): string {
  if (entry.scope.verses === 'whole-surah') return t('understand.wholeSurah');
  const { first, last } = scopeVerses(entry.scope, verseCountOf);
  return first === last
    ? t('understand.verseOne', { verse: first })
    : t('understand.verseRange', { first, last });
}

/** The first verse an entry is about: where "Lire ces versets" opens. */
export function firstVerseOf(entry: UnderstandingEntry): VerseRef {
  return {
    surah: entry.scope.surah,
    verse: entry.scope.verses === 'whole-surah' ? 1 : entry.scope.verses.first,
  };
}

/** One reference as it is printed under a summary: work, author, edition, volume, pages. */
export function referenceWords(reference: SourceReference, t: TFunction<'listening'>): string {
  const parts = [reference.work, reference.author, reference.edition];
  if (reference.volume !== null) parts.push(t('understand.volume', { volume: reference.volume }));
  parts.push(t('understand.pagesRef', { pages: reference.pages }));
  return parts.join(', ');
}

/** The day of a review in the interface's language, Western digits (deviation 25): "28 novembre 2026". */
export function reviewDateWords(date: string, language: string): string {
  // A day has no time zone: read and written in UTC so that no zone can shift it.
  return new Intl.DateTimeFormat(`${language}-u-nu-latn`, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}
