import type { VerseRef } from '../quran';
import { isLocalDate } from '../shared/local-date';

import { UNDERSTANDING_CONFIG } from './config';
import type {
  ContentLanguage,
  EntryProblem,
  Understanding,
  UnderstandingEntry,
  UnderstandingScope,
  UnderstandingTopic,
} from './types';

/** The number of verses of a surah, from the mushaf's data. */
export type VerseCountOf = (surah: number) => number;

const isBlank = (text: string | null | undefined): boolean =>
  text === null || text === undefined || text.trim() === '';

const isWholeNumber = (value: number): boolean => Number.isInteger(value);

/** The verses a scope covers, both ends included. */
export function scopeVerses(
  scope: UnderstandingScope,
  verseCountOf: VerseCountOf,
): { first: number; last: number } {
  return scope.verses === 'whole-surah'
    ? { first: 1, last: verseCountOf(scope.surah) }
    : { first: scope.verses.first, last: scope.verses.last };
}

/**
 * Everything that keeps an entry out of the app, in the order the reviewers would fix it. A draft
 * (not reviewed) may be shipped in the file as long as its shape is right: it is never shown.
 */
export function entryProblems(
  entry: UnderstandingEntry,
  verseCountOf: VerseCountOf,
): readonly EntryProblem[] {
  const problems: EntryProblem[] = [];
  if (isBlank(entry.id)) problems.push('id-empty');

  const { surah } = entry.scope;
  const { firstSurah, lastSurah } = UNDERSTANDING_CONFIG;
  if (!isWholeNumber(surah) || surah < firstSurah || surah > lastSurah) {
    problems.push('surah-out-of-range');
  } else if (entry.scope.verses !== 'whole-surah') {
    const { first, last } = entry.scope.verses;
    const count = verseCountOf(surah);
    const inSurah = (verse: number) => isWholeNumber(verse) && verse >= 1 && verse <= count;
    if (!inSurah(first) || !inSurah(last)) problems.push('verses-out-of-range');
    else if (last < first) problems.push('verses-reversed');
  }

  if (entry.topic === 'story') {
    const titles = Object.values(entry.title ?? {});
    if (titles.length === 0 || titles.some(isBlank)) problems.push('title-missing');
  } else if (entry.title !== null) {
    problems.push('title-not-expected');
  }

  const summaries = Object.values(entry.summary);
  if (
    summaries.length === 0 ||
    summaries.some((paragraphs) => paragraphs.length === 0 || paragraphs.some(isBlank))
  ) {
    problems.push('summary-empty');
  }

  if (entry.references.length === 0) problems.push('references-missing');
  else if (
    entry.references.some(
      (reference) =>
        isBlank(reference.work) ||
        isBlank(reference.author) ||
        isBlank(reference.edition) ||
        isBlank(reference.pages),
    )
  ) {
    problems.push('reference-incomplete');
  }

  if (entry.reviewed) {
    if (isBlank(entry.reviewer)) problems.push('reviewer-missing');
    if (entry.reviewedOn === null || !isLocalDate(entry.reviewedOn)) {
      problems.push('review-date-invalid');
    }
  } else if (entry.reviewer !== null || entry.reviewedOn !== null) {
    problems.push('review-without-flag');
  }
  return problems;
}

/**
 * An entry is shown in a language only when it is reviewed, has no problem, and is written in that
 * language (its summary, and for a story its title). Anything else is "in review" on the screen.
 */
export function isShownIn(
  entry: UnderstandingEntry,
  language: ContentLanguage,
  verseCountOf: VerseCountOf,
): boolean {
  if (!entry.reviewed || entryProblems(entry, verseCountOf).length > 0) return false;
  if (entry.summary[language] === undefined) return false;
  if (entry.topic === 'story' && isBlank(entry.title?.[language])) return false;
  return true;
}

/**
 * The summary for a topic at a verse: among the entries shown in that language whose scope holds
 * the verse, the narrowest (verses before the whole surah); between two of the same width, the
 * first in the list. None: in review, which the screen says plainly, never with a made-up text.
 */
export function findUnderstanding(
  entries: readonly UnderstandingEntry[],
  topic: UnderstandingTopic,
  verse: VerseRef,
  language: ContentLanguage,
  verseCountOf: VerseCountOf,
): Understanding {
  let best: { entry: UnderstandingEntry; width: number } | null = null;
  for (const entry of entries) {
    if (entry.topic !== topic || entry.scope.surah !== verse.surah) continue;
    if (!isShownIn(entry, language, verseCountOf)) continue;
    const { first, last } = scopeVerses(entry.scope, verseCountOf);
    if (verse.verse < first || verse.verse > last) continue;
    const width = last - first;
    if (best === null || width < best.width) best = { entry, width };
  }
  return best === null ? { status: 'in-review' } : { status: 'ready', entry: best.entry };
}
