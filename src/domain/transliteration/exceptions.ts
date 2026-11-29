/**
 * The words of Hafs that the general rules do not say, or say only by chance: the special
 * readings learnt by heart, one by one (docs/specs/transliteration.md, "Table des exceptions").
 *
 * Every entry is **to be reviewed** by the owner's qualified person (D58): written from our own
 * knowledge, not checked against a source. An entry names its word twice, by position and by its
 * exact Arabic, and the tests check both against the text: a table that drifts from the text
 * fails instead of spelling the wrong word.
 */
import type { Phoneme } from './phonemes';

/** What is special in a word, for the sheet of a tapped word ("Son à soigner"). */
export type SpecialReading =
  /** The long a said towards ê (imala): "majrēhā", 11:41. */
  | 'imala'
  /** The lips rounded on the merged n, without a sound (ishmam): "ta’mannā", 12:11. */
  | 'ishmam'
  /** The second hamza softened, between a hamza and an alif (tas-hil): 41:44. */
  | 'tashil'
  /** A short stop without breath (sakt). */
  | 'sakt'
  /** A ṣād read as a sīn (the small sīn above it). */
  | 'sad-read-as-sin'
  /** A ṣād that may be read as a sīn too; the ṣād is the more common. */
  | 'sad-or-sin'
  /** An n the letters do not write (the small noon): "nunjī", 21:88. */
  | 'small-noon'
  /** The small yeh said with its fatha, before the name of Allah: "ātāniya llāh", 27:36. */
  | 'open-yeh'
  /** Hafs reads the word two ways; the mushaf writes the more common one. */
  | 'two-readings';

export type ReviewStatus = 'to-review' | 'reviewed';

export interface ReadingException {
  readonly surah: number;
  readonly verse: number;
  /** Position of the word in its verse, from 0 (words split at their single spaces). */
  readonly word: number;
  /** The word exactly as the Uthmani text writes it. */
  readonly arabic: string;
  /**
   * The sounds of the word, as said in its place (before the next word, or in pause at the end
   * of the verse). Null when the general rules already say it right: the entry is then only
   * there to explain the word, and to have it reviewed.
   */
  readonly sounds: readonly Phoneme[] | null;
  readonly reading: SpecialReading;
  readonly status: ReviewStatus;
}

export const READING_EXCEPTIONS: readonly ReadingException[] = Object.freeze([
  {
    surah: 2,
    verse: 245,
    word: 13,
    arabic: 'وَيَبۡصُۜطُ',
    sounds: ['w', 'a', 'y', 'a', 'b', 's', 'u', 'T', 'u'],
    reading: 'sad-read-as-sin',
    status: 'to-review',
  },
  {
    surah: 7,
    verse: 69,
    word: 21,
    arabic: 'بَصۜۡطَةٗۖ',
    sounds: ['b', 'a', 's', 'T', 'a', 't', 'a', 'n'],
    reading: 'sad-read-as-sin',
    status: 'to-review',
  },
  {
    surah: 11,
    verse: 41,
    word: 5,
    arabic: 'مَجۡر۪ىٰهَا',
    sounds: ['m', 'a', 'j', 'r', 'Ê', 'h', 'A'],
    reading: 'imala',
    status: 'to-review',
  },
  {
    surah: 12,
    verse: 11,
    word: 5,
    arabic: 'تَأۡمَ۬نَّا',
    sounds: null,
    reading: 'ishmam',
    status: 'to-review',
  },
  {
    surah: 18,
    verse: 1,
    word: 10,
    arabic: 'عِوَجَاۜ',
    sounds: null,
    reading: 'sakt',
    status: 'to-review',
  },
  {
    surah: 21,
    verse: 88,
    word: 6,
    arabic: 'نُـۨجِي',
    sounds: null,
    reading: 'small-noon',
    status: 'to-review',
  },
  {
    surah: 27,
    verse: 36,
    word: 7,
    arabic: 'ءَاتَىٰنِۦَ',
    sounds: ["'", 'A', 't', 'A', 'n', 'i', 'y', 'a'],
    reading: 'open-yeh',
    status: 'to-review',
  },
  {
    surah: 30,
    verse: 54,
    word: 4,
    arabic: 'ضَعۡفٖ',
    sounds: null,
    reading: 'two-readings',
    status: 'to-review',
  },
  {
    surah: 30,
    verse: 54,
    word: 9,
    arabic: 'ضَعۡفٖ',
    sounds: null,
    reading: 'two-readings',
    status: 'to-review',
  },
  {
    surah: 30,
    verse: 54,
    word: 16,
    arabic: 'ضَعۡفٗا',
    sounds: null,
    reading: 'two-readings',
    status: 'to-review',
  },
  {
    surah: 36,
    verse: 52,
    word: 5,
    arabic: 'مَّرۡقَدِنَاۜۗ',
    sounds: null,
    reading: 'sakt',
    status: 'to-review',
  },
  {
    surah: 41,
    verse: 44,
    word: 8,
    arabic: 'ءَا۬عۡجَمِيّٞ',
    sounds: ["'", 'a', '-', 'a', 'E', 'j', 'a', 'm', 'i', 'y', 'y', 'u', 'n'],
    reading: 'tashil',
    status: 'to-review',
  },
  {
    surah: 52,
    verse: 37,
    word: 6,
    arabic: 'ٱلۡمُصَۜيۡطِرُونَ',
    sounds: null,
    reading: 'sad-or-sin',
    status: 'to-review',
  },
  {
    surah: 69,
    verse: 28,
    word: 3,
    arabic: 'مَالِيَهۡۜ',
    sounds: null,
    reading: 'sakt',
    status: 'to-review',
  },
  {
    surah: 75,
    verse: 27,
    word: 1,
    arabic: 'مَنۡۜ',
    sounds: null,
    reading: 'sakt',
    status: 'to-review',
  },
  {
    surah: 83,
    verse: 14,
    word: 1,
    arabic: 'بَلۡۜ',
    sounds: null,
    reading: 'sakt',
    status: 'to-review',
  },
] satisfies ReadingException[]);

/** The exceptions of one verse, by word position. */
export function exceptionsOfVerse(
  surah: number,
  verse: number,
): ReadonlyMap<number, ReadingException> {
  const found = new Map<number, ReadingException>();
  for (const entry of READING_EXCEPTIONS) {
    if (entry.surah === surah && entry.verse === verse) found.set(entry.word, entry);
  }
  return found;
}
