/**
 * « Verset du jour » (D80): one short, whole verse a day, in Arabic only (owner's decision of
 * 30 November 2026), drawn from a list the owner validates line by line
 * (/home/claude/gen/widgets/versets-du-jour.md at the time of D80). The list ships with the widget
 * as a JSON file (targets/widgets/verses-of-the-day.json), built here from the app's own data
 * (`assets/data/verses/uthmani.json`): no word is typed by hand.
 *
 * The draw (versets-du-jour.md, « Les règles du tirage »): the day's number in the year, from 1 on
 * 1 January, modulo the length of the list the size draws from. The small widget draws only among
 * the verses of 6 words or fewer, the medium among all (12 at most). The same verse for everyone
 * that day, with no network. The Swift side (targets/widgets/VerseWidget.swift) does the same
 * sum; `__tests__/verse-of-the-day.test.ts` fixes a table of dates the two must agree on.
 */
import { parseVerseKey, splitVerseWords, type QuranStructure } from '@/domain/quran';
import type { LocalDate } from '@/domain/shared/local-date';
import { quranDisplayText } from '@/ui';

import { VERSE_MAX_WORDS } from './config';
import { verseLink } from './widget-links';

/** Whether the owner has validated the list. Until then the file says so in its first field. */
export const VERSE_LIST_STATUS = 'à valider' as const;

/**
 * The provisional list: the 64 verses of versets-du-jour.md (30 November 2026), in its order.
 * The owner ticks each line; a verse he refuses is taken out here, and the file is built again
 * (`npm run widgets:build`).
 */
export const VERSE_OF_THE_DAY_KEYS: readonly string[] = [
  '1:2', '1:5', '1:6', '2:45', '2:152', '2:153', '2:163', '3:139', '3:200', '4:28', '7:199',
  '7:204', '10:62', '11:115', '13:28', '13:29', '15:9', '15:49', '15:99', '16:18', '16:128',
  '19:96', '20:2', '20:8', '21:107', '23:1', '23:118', '29:69', '33:3', '33:41', '33:42', '35:15',
  '42:19', '47:7', '49:10', '51:55', '51:56', '51:58', '54:17', '55:13', '55:60', '56:77', '67:1',
  '68:4', '73:8', '73:9', '87:1', '87:14', '87:17', '93:3', '93:4', '93:5', '93:11', '94:5',
  '94:8', '95:4', '96:1', '96:3', '97:3', '99:7', '108:1', '110:3', '112:1', '112:2',
]; // prettier-ignore

/**
 * U+06DE, the sign that opens a quarter of hizb in the mushaf (15:49, 35:15). It is in the data;
 * the widget does not show it (owner's decision of 30 November 2026): out of the mushaf's page it
 * marks nothing.
 */
export const RUB_EL_HIZB = '۞';

export type VerseFamily = keyof typeof VERSE_MAX_WORDS;

export interface WidgetVerse {
  readonly key: string;
  /** The verse as the Quran font draws it (`quranDisplayText`), without the sign ۞. */
  readonly text: string;
  /** Words separated by a space in the data's text. */
  readonly words: number;
  readonly page: number;
  /** Where a touch leads: the reader on this verse. */
  readonly link: string;
  /** « Ash-Sharh, verset 5 », in each language of the app. */
  readonly reference: Readonly<Record<'fr' | 'en' | 'ar', string>>;
  /** « Lire la page 597 », the medium widget's line, in each language (and for a woman). */
  readonly readPage: Readonly<Record<'fr' | 'en' | 'ar' | 'ar_female', string>>;
}

export interface WidgetVerseFile {
  readonly status: typeof VERSE_LIST_STATUS;
  readonly note: string;
  readonly verses: readonly WidgetVerse[];
}

/** The words of a verse of the data: what a space separates (`splitVerseWords`). */
export function verseWordCount(text: string): number {
  return splitVerseWords(text.replaceAll(RUB_EL_HIZB, '').trim()).length;
}

/** The text the widget gives the Quran font: the data's text, adjusted for the font only. */
export function widgetVerseText(text: string): string {
  return quranDisplayText(text.replaceAll(RUB_EL_HIZB, '').trim());
}

const STRAIGHT_APOSTROPHE = /'/g;

/** What builds the file: the app's data and its words. */
export interface VerseFileSources {
  /** The verse as the data layer gives it (the Uthmani script). */
  readonly textOf: (key: string) => string;
  readonly structure: Pick<QuranStructure, 'pageOfVerse' | 'surah'>;
  /** The `widgets` namespace in a language, with an optional i18next context. */
  readonly translate: (
    language: 'fr' | 'en' | 'ar',
    key: string,
    options: Record<string, unknown>,
  ) => string;
}

/** The list file of the widget, from the keys. Throws on a verse too long for the medium size. */
export function buildVerseFile(
  keys: readonly string[],
  { textOf, structure, translate }: VerseFileSources,
): WidgetVerseFile {
  const verses = keys.map((key): WidgetVerse => {
    const ref = parseVerseKey(key);
    const stored = textOf(key);
    const words = verseWordCount(stored);
    if (words > VERSE_MAX_WORDS.medium) {
      throw new RangeError(
        `${key} has ${words} words: a widget shows ${VERSE_MAX_WORDS.medium} at most`,
      );
    }
    const page = structure.pageOfVerse(ref);
    const surah = structure.surah(ref.surah);
    const latin = surah.nameTransliterated.replace(STRAIGHT_APOSTROPHE, '’');
    const reference = (language: 'fr' | 'en' | 'ar') =>
      translate(language, 'verse.reference', {
        surah: language === 'ar' ? surah.nameArabic : latin,
        ayah: ref.verse,
      });
    const readPage = (language: 'fr' | 'en' | 'ar', context?: 'female') =>
      translate(language, 'verse.readPage', { page, context });
    return {
      key: `${ref.surah}:${ref.verse}`,
      text: widgetVerseText(stored),
      words,
      page,
      link: verseLink(page, key),
      reference: { fr: reference('fr'), en: reference('en'), ar: reference('ar') },
      readPage: {
        fr: readPage('fr'),
        en: readPage('en'),
        ar: readPage('ar'),
        ar_female: readPage('ar', 'female'),
      },
    };
  });
  for (const family of ['small', 'medium'] as const) {
    if (versesFor(verses, family).length === 0) {
      throw new RangeError(`The list has no verse short enough for the ${family} widget`);
    }
  }
  return {
    status: VERSE_LIST_STATUS,
    note:
      'Liste provisoire du widget « Verset du jour » (D80) : le propriétaire la valide ligne par ligne. ' +
      'Construite par `npm run widgets:build` depuis assets/data/verses/uthmani.json ; ne pas modifier à la main.',
    verses,
  };
}

/** The verses a size draws from, in the list's order. */
export function versesFor(verses: readonly WidgetVerse[], family: VerseFamily): WidgetVerse[] {
  return verses.filter((verse) => verse.words <= VERSE_MAX_WORDS[family]);
}

/** The day's number in its year: 1 on 1 January, 365 or 366 on 31 December. */
export function dayOfYear(date: LocalDate): number {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return (Date.UTC(year, month - 1, day) - Date.UTC(year, 0, 1)) / 86_400_000 + 1;
}

/** The verse a size shows on a day. */
export function verseOfTheDay(
  verses: readonly WidgetVerse[],
  date: LocalDate,
  family: VerseFamily,
): WidgetVerse {
  const candidates = versesFor(verses, family);
  const verse = candidates[(dayOfYear(date) - 1) % candidates.length];
  if (verse === undefined) throw new RangeError(`No verse for the ${family} widget`);
  return verse;
}
