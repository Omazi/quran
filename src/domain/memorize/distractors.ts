/**
 * Wrong words to offer next to the right one: plausible, but clearly wrong.
 *
 * They are only ever taken from the Quran text handed over (the surah itself first, then words
 * from elsewhere, such as the neighbouring surahs): nothing is made up. A distractor is never a
 * word the speech engine or the eye could take for the answer, so a right answer is never
 * refused (`isClearlyOtherWord`).
 */
import { isClearlyOtherWord, normalizeArabic } from '../recognition';
import { MEMORIZE_CONFIG } from './config';
import { shuffled } from './random';
import type { RandomSource } from './types';

export interface DistractorRequest {
  /** The right word, as the data writes it. */
  readonly answer: string;
  /** The words of the surah being learnt (the answer among them is fine). */
  readonly sameSurah: readonly string[];
  /** Other words of the Quran, used only when the surah has too few that fit. */
  readonly elsewhere?: readonly string[];
  readonly count: number;
  readonly random: RandomSource;
}

/** The comparable spelling of a word, or null for anything that is not exactly one word. */
function keyOf(word: string): string | null {
  const words = normalizeArabic(word);
  return words.length === 1 ? (words[0] ?? null) : null;
}

function hasArticle(key: string): boolean {
  // The normalised spelling writes the alif of the article as a hamza.
  return key.startsWith('ءل');
}

/**
 * `count` distractors for `answer`, in random order. Preference, from first to last: the same
 * surah before elsewhere; a close length before any length; the same form (with or without the
 * article) before the other. Throws a RangeError when the words handed over cannot give enough.
 */
export function pickDistractorWords(request: DistractorRequest): string[] {
  const { answer, sameSurah, elsewhere = [], count, random } = request;
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError(`A count of distractors is 1 or more, got ${count}`);
  }
  const answerKey = keyOf(answer);
  if (answerKey === null) throw new TypeError(`The answer must be one Arabic word: "${answer}"`);

  const tiers: string[][] = [[], [], [], [], [], [], [], []];
  const seen = new Set<string>([answerKey]);
  const pools: readonly (readonly string[])[] = [sameSurah, elsewhere];
  pools.forEach((pool, poolRank) => {
    for (const word of pool) {
      const key = keyOf(word);
      if (key === null || seen.has(key) || !isClearlyOtherWord(word, answer)) continue;
      seen.add(key);
      const isCloseLength =
        Math.abs(key.length - answerKey.length) <= MEMORIZE_CONFIG.distractorLetterTolerance;
      const isSameForm = hasArticle(key) === hasArticle(answerKey);
      // Close lengths of both pools come before any length: a word whose size gives the answer
      // away is not a real choice.
      const tier = (isCloseLength ? 0 : 4) + poolRank * 2 + (isSameForm ? 0 : 1);
      tiers[tier]?.push(word);
    }
  });

  const picked = tiers.flatMap((tier) => shuffled(tier, random)).slice(0, count);
  if (picked.length < count) {
    throw new RangeError(
      `Only ${picked.length} distractors for "${answer}" in the words handed over, ${count} asked`,
    );
  }
  return shuffled(picked, random);
}
