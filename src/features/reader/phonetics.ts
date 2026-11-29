/**
 * The phonetics in the reader (D58), the pure part: which spelling for which interface language,
 * the language VoiceOver reads it in, what the first-launch answer « Tu lis l'arabe ? » sets, and
 * a small memory of the verses already spelled.
 */

import type { VerseRef } from '@/domain/quran';
import { transliterateVerse, type LatinWord, type SpellingScheme } from '@/domain/transliteration';
import type { AppLanguage } from '@/i18n';
import type { PhoneticDisplay } from '@/store';

import { READER_CONFIG } from './config';

/**
 * The French spelling ("ou", "ch", â î oû) for the French interface, the English one (u, sh, ā ī
 * ū) for English and Arabic: an Arabic interface with the phonetics is someone who speaks Arabic
 * without reading it yet, and the English spelling is the international one (D58).
 */
export function spellingSchemeOf(language: AppLanguage): SpellingScheme {
  return language === 'fr' ? 'fr' : 'en';
}

/**
 * The language VoiceOver reads the Latin in: French for the French spelling (it says "ou" and
 * "ch" as written), English for the English one.
 */
export function speechLanguageOf(scheme: SpellingScheme): 'fr' | 'en' {
  return scheme;
}

/** The three answers of the first-launch question « Tu lis l'arabe ? ». */
export type ReadsArabicAnswer = 'yes' | 'a-little' | 'not-yet';

export const READS_ARABIC_ANSWERS: readonly ReadsArabicAnswer[] = ['yes', 'a-little', 'not-yet'];

export interface PhoneticChoice {
  readonly display: PhoneticDisplay;
  readonly wordTap: boolean;
}

/**
 * What each answer sets (owner, D58): "Oui", the Arabic alone; "Un peu", the Arabic, and a tap
 * on a word shows its phonetics; "Pas encore", the phonetics under each verse (a word can still be
 * tapped).
 */
export function choiceOfAnswer(answer: ReadsArabicAnswer): PhoneticChoice {
  switch (answer) {
    case 'yes':
      return { display: 'arabic', wordTap: false };
    case 'a-little':
      return { display: 'arabic', wordTap: true };
    case 'not-yet':
      return { display: 'arabic-phonetic', wordTap: true };
    default:
      throw new RangeError(`Unknown answer: ${String(answer)}`);
  }
}

/**
 * The answer the settings stand for, for the settings row and the question shown again: the
 * phonetics shown (under the verse or alone) is "Pas encore"; the Arabic with the tap "Un peu".
 */
export function answerOfChoice({ display, wordTap }: PhoneticChoice): ReadsArabicAnswer {
  if (display !== 'arabic') return 'not-yet';
  return wordTap ? 'a-little' : 'yes';
}

/** Whether the reader shows the Latin line, and whether it shows the Arabic. */
export function showsLatin(display: PhoneticDisplay): boolean {
  return display !== 'arabic';
}

export function showsArabic(display: PhoneticDisplay): boolean {
  return display !== 'phonetic';
}

/**
 * The Latin words of verses, kept for the verses drawn lately: a page draws again each time the
 * followed word moves, and the sheet of a tapped word asks for its verse again. Bounded
 * (`READER_CONFIG.phonetics.cacheVerses`), the oldest forgotten first, so the memory stays small
 * whatever the reading (D52's budget: a few hundred kilobytes at most).
 */
export function createLatinMemory(limit: number = READER_CONFIG.phonetics.cacheVerses) {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new RangeError(`The memory holds a whole number of verses from 1, received ${limit}.`);
  }
  const verses = new Map<string, readonly LatinWord[]>();
  return {
    wordsOf(ref: VerseRef, uthmaniText: string, scheme: SpellingScheme): readonly LatinWord[] {
      const key = `${scheme}:${ref.surah}:${ref.verse}`;
      const known = verses.get(key);
      if (known !== undefined) {
        // Seen again: it becomes the newest.
        verses.delete(key);
        verses.set(key, known);
        return known;
      }
      const words = transliterateVerse(uthmaniText, ref, scheme);
      verses.set(key, words);
      if (verses.size > limit) {
        const oldest = verses.keys().next().value;
        if (oldest !== undefined) verses.delete(oldest);
      }
      return words;
    },
    get size(): number {
      return verses.size;
    },
  };
}

export type LatinMemory = ReturnType<typeof createLatinMemory>;

/** The one memory of the app's reader. */
export const latinMemory: LatinMemory = createLatinMemory();
