/**
 * The exercises of the path, from the easiest to the hardest (docs/ROADMAP.md, "le prof"):
 * a word to put back in its gap, the continuation of a verse, the verse that comes next.
 *
 * Every text shown comes from the surah handed over, exactly as the data writes it: the
 * exercises cut, hide and shuffle words and verses, they never write any.
 */
import {
  RECOGNITION_CONFIG,
  isClearlyOtherWord,
  isOpeningFormulaWord,
  isSameWordHeard,
  normalizeArabic,
} from '../recognition';
import { splitVerseWords } from '../quran';
import { MEMORIZE_CONFIG } from './config';
import { pickDistractorWords } from './distractors';
import { shuffled } from './random';
import type { RandomSource, SurahText } from './types';

export interface GapExercise {
  readonly kind: 'gap';
  /** 1-based verse number. */
  readonly verse: number;
  /** The words of the verse, as the data writes them. */
  readonly words: readonly string[];
  /** Index, in `words`, of the word hidden. */
  readonly gapIndex: number;
  /** The hidden word and the distractors, shuffled. */
  readonly choices: readonly string[];
  /** Index of the hidden word in `choices`. */
  readonly answer: number;
}

export interface ContinuationExercise {
  readonly kind: 'continuation';
  readonly verse: number;
  /** The beginning of the verse, shown. */
  readonly shown: readonly string[];
  /** The rest of the verse, to give aloud or to choose. */
  readonly rest: readonly string[];
  /** The rest and the endings of other verses, shuffled. */
  readonly choices: readonly (readonly string[])[];
  readonly answer: number;
}

export interface WhichVerseExercise {
  readonly kind: 'which-verse';
  /** The verse to find. */
  readonly verse: number;
  /** The verse shown before the question, or null when the verse to find opens the surah. */
  readonly after: number | null;
  /** Verse numbers offered, shuffled. */
  readonly choices: readonly number[];
  readonly answer: number;
}

export type SpokenVerdict = 'right' | 'wrong' | 'unsure';

export interface SpokenJudgeOptions {
  /**
   * True when a heard word is one word of the Quran (`isQuranWord` of the data layer): only such a
   * word is evidence of a wrong answer (D78, the rule of the recital, D70). Without it, every word
   * is taken as one.
   */
  readonly isQuranWord?: (word: string) => boolean;
}

function wordsOfVerse(surah: SurahText, verse: number): string[] {
  if (!Number.isInteger(verse) || verse < 1 || verse > surah.verses.length) {
    throw new RangeError(`Surah ${surah.surah} has no verse ${verse}`);
  }
  return splitVerseWords(surah.verses[verse - 1] ?? '');
}

function letterCount(word: string): number {
  return normalizeArabic(word).join('').length;
}

/** The comparable text of words, to tell two equal texts apart from two different ones. */
function textKey(words: readonly string[]): string {
  return normalizeArabic(words.join(' ')).join(' ');
}

/** Index of an item placed at random among `others`, and the list it makes. */
function placeAmong<T>(item: T, others: readonly T[], random: RandomSource): [T[], number] {
  const at = Math.floor(random() * (others.length + 1));
  const choices = [...others.slice(0, at), item, ...others.slice(at)];
  return [choices, at];
}

/**
 * A word of the verse to put back among `choiceCount` choices. The distractors come from the
 * surah first, then from `elsewhere` (other words of the Quran, such as the next surahs).
 */
export function buildGapExercise(
  surah: SurahText,
  verse: number,
  random: RandomSource,
  elsewhere: readonly string[] = [],
): GapExercise {
  const words = wordsOfVerse(surah, verse);
  const indexes = words.map((_, index) => index);
  const fullWords = indexes.filter(
    (index) => letterCount(words[index] ?? '') >= MEMORIZE_CONFIG.minGapLetters,
  );
  const candidates = fullWords.length > 0 ? fullWords : indexes;
  const gapIndex = candidates[Math.floor(random() * candidates.length)] ?? 0;
  const answerWord = words[gapIndex] ?? '';
  const distractors = pickDistractorWords({
    answer: answerWord,
    sameSurah: surah.verses.flatMap((text) => splitVerseWords(text)),
    elsewhere,
    count: MEMORIZE_CONFIG.choiceCount - 1,
    random,
  });
  const [choices, answer] = placeAmong(answerWord, distractors, random);
  return { kind: 'gap', verse, words, gapIndex, choices, answer };
}

/** Where a verse is cut: half of it shown (rounded down), at least one word each side. */
function shownCount(wordCount: number): number {
  return Math.max(1, Math.floor(wordCount / 2));
}

/** The words asked after the beginning shown: up to `continuationMaxWords` of them. */
function nextWordsOf(words: readonly string[]): readonly string[] {
  const from = shownCount(words.length);
  return words.slice(from, from + MEMORIZE_CONFIG.continuationMaxWords);
}

/** What a continuation of another verse would ask: its next words, or the whole of a one-word verse. */
function endingOf(words: readonly string[]): readonly string[] {
  return words.length < 2 ? words : nextWordsOf(words);
}

/**
 * Picks up to `count` items, the closest in size first (`sizeOf` against `target`), at random
 * among items of the same closeness band, without two items of the same text.
 */
function pickClosest<T>(
  items: readonly T[],
  count: number,
  sizeOf: (item: T) => number,
  keyOf: (item: T) => string,
  target: number,
  random: RandomSource,
): T[] {
  const bands = new Map<number, T[]>();
  for (const item of shuffled(items, random)) {
    const band = Math.abs(sizeOf(item) - target);
    bands.set(band, [...(bands.get(band) ?? []), item]);
  }
  const picked: T[] = [];
  const seen = new Set<string>();
  for (const band of [...bands.keys()].sort((first, second) => first - second)) {
    for (const item of bands.get(band) ?? []) {
      const key = keyOf(item);
      if (seen.has(key) || picked.length >= count) continue;
      seen.add(key);
      picked.push(item);
    }
  }
  return picked;
}

/**
 * The beginning of a verse, and its next words to give (2 to 4): the other choices are the endings of the other
 * verses of the surah, never the same text as the rest. Null for a verse of one word.
 */
export function buildContinuationExercise(
  surah: SurahText,
  verse: number,
  random: RandomSource,
): ContinuationExercise | null {
  const words = wordsOfVerse(surah, verse);
  if (words.length < 2) return null;
  const shown = words.slice(0, shownCount(words.length));
  const rest = nextWordsOf(words);
  const restKey = textKey(rest);
  const endings = surah.verses
    .map((_, index) => endingOf(wordsOfVerse(surah, index + 1)))
    .filter((ending) => textKey(ending) !== restKey);
  const others = pickClosest(
    endings,
    MEMORIZE_CONFIG.choiceCount - 1,
    (ending) => ending.length,
    textKey,
    rest.length,
    random,
  );
  if (others.length === 0) return null;
  const [choices, answer] = placeAmong<readonly string[]>(rest, others, random);
  return { kind: 'continuation', verse, shown, rest, choices, answer };
}

/**
 * What the words said aloud tell about a continuation. "Right" as soon as every word of the
 * rest was heard in order (the beginning may be said again first). "Wrong" only on evidence:
 * at least `wrongWordsForMistake` words heard that are clearly none of the rest, words of the
 * Quran of at least `minEvidenceLetters` letters (D78), and not one word of the rest. Anything else is "unsure": the choices are offered instead of a verdict,
 * because a right answer refused is worse than a wrong one let through.
 */
export function judgeSpokenContinuation(
  verse: { readonly shown: readonly string[]; readonly rest: readonly string[] },
  heard: readonly string[],
  options: SpokenJudgeOptions = {},
): SpokenVerdict {
  const isQuranWord = options.isQuranWord ?? (() => true);
  const words = heard.filter((word) => normalizeArabic(word).length > 0);
  let found = 0;
  for (const word of words) {
    const expected = verse.rest[found];
    if (expected !== undefined && isSameWordHeard(word, expected)) found += 1;
  }
  if (found === verse.rest.length) return 'right';
  const isOfRest = (word: string) => verse.rest.some((expected) => isSameWordHeard(word, expected));
  if (words.some(isOfRest)) return 'unsure';
  const clearlyOther = words.filter(
    (word) =>
      !verse.shown.some((shownWord) => isSameWordHeard(word, shownWord)) &&
      !isOpeningFormulaWord(word) &&
      // The evidence of the recital (D70): the engine makes words up from what it hears badly,
      // and writes short words for a word cut off. Neither proves a wrong answer.
      letterCount(word) >= RECOGNITION_CONFIG.minEvidenceLetters &&
      isQuranWord(word) &&
      verse.rest.every((expected) => isClearlyOtherWord(word, expected)),
  );
  return clearlyOther.length >= MEMORIZE_CONFIG.wrongWordsForMistake ? 'wrong' : 'unsure';
}

/**
 * How many words of the rest have been heard so far, in order: the count `judgeSpokenContinuation`
 * reaches before its verdict, for the display only (the words leave the mist as they are said,
 * D96). It equals `rest.length` exactly when the verdict is "right". It judges nothing.
 */
export function spokenContinuationReached(
  verse: { readonly shown: readonly string[]; readonly rest: readonly string[] },
  heard: readonly string[],
): number {
  let found = 0;
  for (const word of heard) {
    if (normalizeArabic(word).length === 0) continue;
    const expected = verse.rest[found];
    if (expected !== undefined && isSameWordHeard(word, expected)) found += 1;
  }
  return found;
}

/**
 * The verse that comes after `verse - 1` (or the opening verse), among other verses of the surah
 * of a close length, never one with the same text as the answer, nor the verse shown.
 */
export function buildWhichVerseExercise(
  surah: SurahText,
  verse: number,
  random: RandomSource,
): WhichVerseExercise {
  const words = wordsOfVerse(surah, verse);
  const after = verse > 1 ? verse - 1 : null;
  const keyOf = (number: number) => textKey(wordsOfVerse(surah, number));
  const answerKey = keyOf(verse);
  const candidates = surah.verses
    .map((_, index) => index + 1)
    .filter((number) => number !== verse && number !== after && keyOf(number) !== answerKey);
  const others = pickClosest(
    candidates,
    MEMORIZE_CONFIG.choiceCount - 1,
    (number) => wordsOfVerse(surah, number).length,
    keyOf,
    words.length,
    random,
  );
  const [choices, answer] = placeAmong(verse, others, random);
  return { kind: 'which-verse', verse, after, choices, answer };
}
