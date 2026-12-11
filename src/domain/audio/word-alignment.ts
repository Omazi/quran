/**
 * Where a word of the timings falls in the text the reader shows (rule 8, D145).
 *
 * The timings count the words of the **Tanzil Uthmani** text: quran-align and QuranLab were both
 * run on it (assets/recitation-timings/NOTICE.txt and NOTICE-quranlab.txt). The reader shows
 * another text — the Hafs data of the King Fahd Complex, in the Uthmani script or in the simple
 * spelling — and the texts do not always cut their words at the same place:
 *
 * - the **simple spelling** writes one word of the timings as two in 58 verses (« أَولَمۡ » written
 *   « أَو لَم ») : the pool of light then covers both words;
 * - the **Uthmani shown** writes two words of the timings as one in three verses (15:7, 27:20 and
 *   36:22: « لَّوۡمَا » for « لَو ما ») : both words of the timings light that one word;
 * - in six verses that open with detached letters (10:1 to 15:1), the timings of some voices cut
 *   the letters themselves into two or three words and leave all but the first without a run:
 *   those words light the opening word of the verse.
 *
 * Where a word of one text splits or joins is data, read from the two texts
 * (src/data/audio/timed-words.generated.ts); it is never guessed here. Any other shape lights
 * nothing at all (`null`): the light never falls one word beside the word said.
 */

/** A run of words of the text shown, from 1, both included. */
export interface ShownWords {
  readonly first: number;
  readonly last: number;
}

/** How the text shown cuts one word of the timings differently (D145). */
export type WordDifference =
  /** The text shown writes the word `word` of the timings as two words. */
  | { readonly kind: 'split'; readonly word: number }
  /** The text shown writes the words `word` and `word` + 1 of the timings as one. */
  | { readonly kind: 'joined'; readonly word: number };

/** What is known of one verse: how each text counts its words, and where they part ways. */
export interface WordAlignment {
  /** Words of the verse as the reader shows it (`splitVerseWords` of the script shown). */
  readonly shownWordCount: number;
  /** Words of the verse in the timings' own text (the Tanzil Uthmani they were run on). */
  readonly timedTextWordCount: number;
  /** Words the timings name in this verse: the last word of its last run. */
  readonly timedWordCount: number;
  /** Words right after the first that no run names (the detached letters cut in two, above). */
  readonly untimedAfterFirst: number;
  /** Where the text shown cuts a word otherwise than the timings, or null when it does not. */
  readonly difference: WordDifference | null;
}

function assertCount(value: number, what: string, least: number): void {
  if (!Number.isSafeInteger(value) || value < least) {
    throw new RangeError(`Invalid ${what}: ${value}`);
  }
}

/** The word of the timings, once the words they make of the detached letters are set aside. */
function tanzilWord(timedWord: number, lettersCut: number): number {
  return Math.max(1, timedWord - lettersCut);
}

/** Where one word of the timings falls in the text shown. */
function wordsOf(word: number, difference: WordDifference | null): ShownWords {
  const alone = { first: word, last: word };
  if (difference === null) return alone;
  const { kind, word: cut } = difference;
  // Before the word they cut differently, both texts count alike.
  if (word < cut) return alone;
  if (kind === 'split') {
    // That word is two words shown; every word after it has moved one place further.
    if (word === cut) return { first: cut, last: cut + 1 };
    return { first: word + 1, last: word + 1 };
  }
  // Two words of the timings are one word shown; every word after them has moved one place back.
  if (word <= cut + 1) return { first: cut, last: cut };
  return { first: word - 1, last: word - 1 };
}

/**
 * The words to light for the words `first`..`last` of the timings, or **null** when the timings
 * cannot be read on the text shown: the reader then lights nothing at all (rule 8).
 *
 * Throws a RangeError on a verse or a run that cannot be (a count below one, a run out of order):
 * that is a mistake of the caller, not a shape of the data.
 */
export function shownWordsOf(
  alignment: WordAlignment,
  first: number,
  last: number,
): ShownWords | null {
  const { shownWordCount, timedTextWordCount, timedWordCount, untimedAfterFirst, difference } =
    alignment;
  assertCount(shownWordCount, 'number of words shown', 1);
  assertCount(timedTextWordCount, 'number of words of the timings’ text', 1);
  assertCount(timedWordCount, 'number of words the timings name', 1);
  assertCount(untimedAfterFirst, 'number of words left without a run', 0);
  assertCount(first, 'first word said', 1);
  assertCount(last, 'last word said', first);

  // One word more shown where the text shown splits a word of the timings, one less where it
  // joins two of them: any other count is a verse the table does not explain.
  const shownByDifference = difference === null ? 0 : difference.kind === 'split' ? 1 : -1;
  if (shownWordCount !== timedTextWordCount + shownByDifference) return null;
  if (difference !== null) {
    const highest = difference.kind === 'joined' ? timedTextWordCount - 1 : timedTextWordCount;
    if (difference.word < 1 || difference.word > highest) return null;
  }

  // What the timings count beyond their own text: the detached letters they cut, nothing else.
  // They may also stop short of the last word of a verse (a run the build left out): that word
  // simply keeps the light of the run before it.
  const lettersCut = Math.max(0, timedWordCount - timedTextWordCount);
  if (lettersCut > 0 && lettersCut !== untimedAfterFirst) return null;
  if (last > timedWordCount) return null;

  const shown = {
    first: wordsOf(tanzilWord(first, lettersCut), difference).first,
    last: wordsOf(tanzilWord(last, lettersCut), difference).last,
  };
  if (shown.first < 1 || shown.last > shownWordCount || shown.first > shown.last) return null;
  return shown;
}
