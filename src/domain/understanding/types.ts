import type { RevelationPlace, VerseRef } from '../quran';

/**
 * The two things "Comprendre ce passage" can tell beside the verses (D56): why the surah or the
 * verses came down (asbab an-nuzul), and the story the passage belongs to.
 */
export type UnderstandingTopic = 'revelation' | 'story';

export const UNDERSTANDING_TOPICS: readonly UnderstandingTopic[] = ['revelation', 'story'];

/** The languages a summary is written in: those of the interface. */
export type ContentLanguage = 'fr' | 'en' | 'ar';

export const CONTENT_LANGUAGES: readonly ContentLanguage[] = ['fr', 'en', 'ar'];

/** What an entry is about: a whole surah, or a range of its verses (both ends included). */
export type UnderstandingScope =
  | { readonly surah: number; readonly verses: 'whole-surah' }
  | { readonly surah: number; readonly verses: { readonly first: number; readonly last: number } };

/**
 * Where a summary comes from, exactly: the classical work, its author, the printed edition
 * (publisher, place, year, editor), the volume when there is one, and the page or pages.
 */
export interface SourceReference {
  readonly work: string;
  readonly author: string;
  readonly edition: string;
  readonly volume: string | null;
  readonly pages: string;
}

/**
 * One summary written by the team from classical Arabic sources, with its exact references, and
 * reviewed by a qualified person before it is shown. See `src/data/understanding/CONTRIBUTING.md`.
 */
export interface UnderstandingEntry {
  /** Stable and unique: `revelation-18`, `story-18-9-26`. */
  readonly id: string;
  readonly topic: UnderstandingTopic;
  readonly scope: UnderstandingScope;
  /** The story's name ("Les gens de la caverne"); null for a reason of revelation. */
  readonly title: Partial<Readonly<Record<ContentLanguage, string>>> | null;
  /** The summary, paragraph by paragraph, in each language written so far. */
  readonly summary: Partial<Readonly<Record<ContentLanguage, readonly string[]>>>;
  readonly references: readonly SourceReference[];
  /** True only once the qualified person has read this entry, in every language it has. */
  readonly reviewed: boolean;
  /** The qualified person's name, as it should be shown; null until reviewed. */
  readonly reviewer: string | null;
  /** The day of the review, `YYYY-MM-DD`; null until reviewed. */
  readonly reviewedOn: string | null;
}

/** What is wrong with an entry; an entry with no problem may be shipped. */
export type EntryProblem =
  | 'id-empty'
  | 'surah-out-of-range'
  | 'verses-out-of-range'
  | 'verses-reversed'
  | 'title-missing'
  | 'title-not-expected'
  | 'summary-empty'
  | 'references-missing'
  | 'reference-incomplete'
  | 'reviewer-missing'
  | 'review-date-invalid'
  | 'review-without-flag';

/** The answer for a topic at a verse: a summary that may be shown, or none reviewed yet. */
export type Understanding =
  | { readonly status: 'ready'; readonly entry: UnderstandingEntry }
  | { readonly status: 'in-review' };

/** The facts of a surah the screen shows, all from the mushaf's own data. */
export interface SurahFacts {
  readonly surah: number;
  readonly nameArabic: string;
  readonly nameTransliterated: string;
  readonly revelationPlace: RevelationPlace;
  readonly verseCount: number;
  /** The mushaf pages it runs over, both ends included. */
  readonly firstPage: number;
  readonly lastPage: number;
}

/**
 * Where the reader opens for a verse: its page, and the verse to bring to the reading line, or
 * null when the verse starts its page (the page opens at its top, its title in view).
 */
export interface ReadingPlace {
  readonly page: number;
  readonly landingVerse: VerseRef | null;
}
