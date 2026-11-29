/**
 * What a heard word that is not the expected one proves (D70, measured on the follow bench).
 *
 * The owner's rule: a word read correctly is never shown as a mistake, and a real mistake (another
 * word said in its place) still is. A word the engine writes is not always a word the reader said:
 * - Whisper makes up words from a word it heard badly (a telephone, a quick or merged reading):
 *   « أَو وَّزَنُوهُمۡ » read « مَوْوَزَانٌ ». A word said in place of the right one is a word of the
 *   Quran; a made-up word is not (`createQuranWordBook`);
 * - it cuts words elsewhere than the text, or joins them (idgham, a quick reading):
 *   « إِيَّاكَ نَعۡبُدُ » read « إِيَّا كَنَا عَضُدُ », « مِنَ ٱلنَّاسِ » read « مِنَّاسِ »
 *   (`isMergedPair`, `isSplitWord`, `isExplainedByNeighbours`);
 * - it spells a word it heard well a little differently (`isCloseToWord`).
 */
import {
  isCloseEnough,
  isPartOfWord,
  toComparableWord,
  wordSimilarity,
  type ComparableWord,
} from './comparable-word';
import { RECOGNITION_CONFIG } from './config';
import { normalizeArabic } from './normalize';

const VOWEL_SIGNS = /[\u064B-\u065F\u0670]/g;
const HELD_LONG_VOWEL = /([اويى])\1{2,}/g;

/**
 * A heard word with a long vowel held (madd) written once (D70): Whisper writes a madd held for
 * four or six beats as the letter three times or more (« الضَّالِّييينَ », « نَسْتَعِيييينُ »), which no
 * word of the Quran has. Its vowel signs are left out; the comparisons drop them anyway.
 */
export function foldHeldVowels(word: string): string {
  const bare = word.replace(VOWEL_SIGNS, '');
  return HELD_LONG_VOWEL.test(bare) ? bare.replace(HELD_LONG_VOWEL, '$1') : word;
}

function single(word: string): ComparableWord | null {
  const words = normalizeArabic(word);
  return words.length === 1 ? toComparableWord(words[0]!) : null;
}

/**
 * A test of "is this one word of the Quran", from the normalised spelling of every word of the
 * Quran (`normalizeArabic`, both texts the app ships: the engine writes the simple one).
 */
export function createQuranWordBook(keys: Iterable<string>): (word: string) => boolean {
  const book = new Set(keys);
  return (word) => {
    const words = normalizeArabic(word);
    return words.length === 1 && book.has(words[0]!);
  };
}

/**
 * Near enough to the expected word to be the engine's spelling of it (D70): most of its letters
 * agree (`nearWordSimilarity`), or it is the beginning or the end of the word. Stricter than "not
 * clearly another word" (`isClearlyOtherWord`): « النَّاسِ » for ٱلرَّحۡمَٰنِ shares the article and
 * one letter, half of its letters, and is not the same word.
 */
export function isCloseToWord(heard: string, expected: string): boolean {
  const a = single(heard);
  const b = single(expected);
  if (a === null || b === null) return false;
  return wordSimilarity(a, b) >= RECOGNITION_CONFIG.nearWordSimilarity - 1e-9 || isPartOfWord(a, b);
}

/** Only the beginning or the end of `word` (the rest of a word the reading cut in two). */
export function isPieceOfWord(heard: string, word: string): boolean {
  const a = single(heard);
  const b = single(word);
  return a !== null && b !== null && isPartOfWord(a, b);
}

/** The ways two words said together are written as one: whole, or the article assimilated. */
function joinedSpellings(first: string, second: string): string[] {
  const spellings = [`${first}${second}`];
  // « مِنَ ٱلنَّاسِ » said « minan-nās »: the article's letters are not heard (its alif wasla is
  // normalised to ء, `normalizeArabic`).
  if (/^[ءا]ل/.test(second)) {
    spellings.push(`${first}${second.slice(2)}`, `${first}${second.slice(1)}`);
  }
  return spellings;
}

/** True when `heard` is the two expected words `first` and `second` said as one. */
export function isMergedPair(heard: string, first: string, second: string): boolean {
  const word = single(heard);
  const a = single(first);
  const b = single(second);
  if (word === null || a === null || b === null) return false;
  // The first word alone is not the two said as one.
  if (isCloseEnough(wordSimilarity(word, a)) || isCloseEnough(wordSimilarity(word, b))) {
    return false;
  }
  return joinedSpellings(a.key, b.key).some((joined) =>
    isCloseEnough(wordSimilarity(word, toComparableWord(joined))),
  );
}

/** True when the expected word was written as two heard words, `first` then `second`. */
export function isSplitWord(first: string, second: string, expected: string): boolean {
  const a = single(first);
  const b = single(second);
  const word = single(expected);
  if (a === null || b === null || word === null) return false;
  return joinedSpellings(a.key, b.key).some((joined) =>
    isCloseEnough(wordSimilarity(toComparableWord(joined), word)),
  );
}

/**
 * Fewest edits between `part` and any run of letters of `text` (approximate search, Sellers 1980):
 * how far `part` is from being a piece of `text`.
 */
function editsToPieceOf(part: string, text: string): number {
  let previous = new Array<number>(text.length + 1).fill(0);
  for (let i = 1; i <= part.length; i += 1) {
    const current = new Array<number>(text.length + 1);
    current[0] = i;
    for (let j = 1; j <= text.length; j += 1) {
      const cost = part[i - 1] === text[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j - 1]! + cost, previous[j]! + 1, current[j - 1]! + 1);
    }
    previous = current;
  }
  return Math.min(...previous);
}

/** A word as spelled when another follows it without a space: its final alif is dropped. */
function insideWord(key: string): string {
  return key.endsWith('ا') ? key.slice(0, -1) : key;
}

/**
 * True when the letters of `heard` are a piece of the words `around` said in a row: the reading
 * cut them elsewhere. Alone, a word of three letters must be an exact piece, a longer one may miss
 * one letter in three beyond the first; with the word heard before it (`previous`), the two
 * together may miss one letter in three of `heard`. Another word said in their place is not.
 */
export function isExplainedByNeighbours(
  heard: string,
  around: readonly string[],
  previous?: string,
): boolean {
  const word = single(heard);
  if (word === null || around.length === 0) return false;
  const letters = around
    .flatMap((each) => normalizeArabic(each))
    .map((each) => toComparableWord(each).accentKey)
    .join('');
  if (letters.length === 0) return false;
  const share = RECOGNITION_CONFIG.pieceEditShare;
  const length = word.accentKey.length;
  if (editsToPieceOf(word.accentKey, letters) <= Math.floor((length - 1) * share)) return true;
  const before = previous === undefined ? null : single(previous);
  if (before === null) return false;
  const joined = toComparableWord(`${insideWord(before.key)}${word.key}`).accentKey;
  return editsToPieceOf(joined, letters) <= Math.floor(length * share);
}

/**
 * True when two heard words together, `first` then `second`, are a piece of the words `around`
 * said in a row, give or take one letter in three of the two: one word the reading cut in two and
 * spelled badly (« اكْتَالُوا » read « اتَّقَى لُوا », « كَالُوهُمْ » read « كَانُوا هُمْ »).
 */
export function isPairExplainedByNeighbours(
  first: string,
  second: string,
  around: readonly string[],
): boolean {
  const a = single(first);
  const b = single(second);
  if (a === null || b === null || around.length === 0) return false;
  const letters = around
    .flatMap((each) => normalizeArabic(each))
    .map((each) => toComparableWord(each).accentKey)
    .join('');
  const joined = toComparableWord(`${insideWord(a.key)}${b.key}`).accentKey;
  return (
    editsToPieceOf(joined, letters) <= Math.floor(joined.length * RECOGNITION_CONFIG.pieceEditShare)
  );
}

/** Letters of a word as normalised: a word of fewer than three is too short to prove anything. */
export function letterCount(word: string): number {
  return normalizeArabic(word).join('').length;
}

/**
 * True when the words `words[from..to)` were just said before, word for word, among the
 * `lookBehind` words before `from`: a phrase the text says twice in a row (97:2-3 « لَيۡلَةُ
 * ٱلۡقَدۡرِ »). Whisper often writes such a phrase once: passing over it is the engine, not the
 * reader (D70).
 */
export function isRepeatedBefore(
  words: readonly string[],
  from: number,
  to: number,
  lookBehind: number,
): boolean {
  if (to <= from || from <= 0) return false;
  const keys = (start: number, end: number) =>
    words.slice(start, end).map((word) => normalizeArabic(word).join(' '));
  const run = keys(from, to).join('|');
  const before = keys(Math.max(0, from - lookBehind), from);
  const length = to - from;
  for (let start = 0; start + length <= before.length; start += 1) {
    if (before.slice(start, start + length).join('|') === run) return true;
  }
  return false;
}
