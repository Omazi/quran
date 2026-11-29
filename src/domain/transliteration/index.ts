/**
 * Phonetics of the Quran (D58): our own rules turn the Uthmani text into Latin letters, one
 * Latin word for each Arabic word, in a French or an English spelling. Pure TypeScript; see
 * docs/specs/transliteration.md and ./README.md.
 */
export { READING_EXCEPTIONS } from './exceptions';
export type { ReadingException, ReviewStatus, SpecialReading } from './exceptions';
export {
  assertSpellingScheme,
  hardLetterSegments,
  HARD_LETTERS,
  SPELLING_SCHEMES,
} from './spelling';
export type { SpelledSegment, SpellingScheme } from './spelling';
export { transliterateVerse } from './transliterate';
export type { LatinWord } from './transliterate';
export type { SoundToWatch, WatchedLetter } from './word-details';
