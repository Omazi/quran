/**
 * From what Whisper writes to the words a `SpeechEngine` gives: words cleaned of what is not
 * Arabic, and only words that will not change any more (the interface's promise: "a word given
 * once is final").
 *
 * Whisper is not a streaming recogniser: the engine transcribes the phrase heard so far again and
 * again while it grows, and each pass may revise its last words. A word is given once two passes
 * in a row agree on it ("local agreement", as in Macháček et al., "Turning Whisper into Real-Time
 * Transcription System", 2023), and every word left is given when the phrase closes.
 */
import { normalizeArabic } from '@/domain/recognition';

import { SPEECH_ENGINE_CONFIG } from './config';

/** Sound labels Whisper may write between brackets: « [Music] », « (applause) ». */
const LABELS = /\[[^\]]*\]|\([^)]*\)/g;
/** Anything that is not in an Arabic block of Unicode. */
const NOT_ARABIC = /[^؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]/g;
/** Arabic punctuation: comma, semicolon, question mark, full stop. */
const ARABIC_PUNCTUATION = /[،؛؟۔]/g;

function keyOf(word: string): string {
  return normalizeArabic(word).join(' ');
}

/** The Arabic words of a transcription, in order, with their vowels as Whisper wrote them. */
export function whisperWords(text: string): string[] {
  const words: string[] = [];
  let repeated = 0;
  for (const token of text.replace(LABELS, ' ').split(/\s+/)) {
    const word = token.replace(NOT_ARABIC, '').replace(ARABIC_PUNCTUATION, '');
    if (word === '' || keyOf(word) === '') continue;
    const previous = words[words.length - 1];
    repeated = previous !== undefined && keyOf(previous) === keyOf(word) ? repeated + 1 : 1;
    if (repeated <= SPEECH_ENGINE_CONFIG.maxRepeatedWord) words.push(word);
  }
  return words;
}

export interface TranscriptStabilizer {
  /** A new pass over the phrase; returns the words that became final, in order. */
  update(words: readonly string[]): string[];
  /** The phrase is over: returns every word of this last pass not given yet, then starts afresh. */
  close(words: readonly string[]): string[];
  /** The words of the latest pass not given yet (shown, not final: the next pass may change them). */
  unconfirmed(): string[];
}

/**
 * Where the words already given end in a new pass: right after the first place where as many of
 * them as possible are found in order (their longest common subsequence). Null when none is there.
 *
 * Whisper reads the whole phrase again at each pass, and often leaves its beginning out of a long
 * phrase, or spells a word differently (D68, measured: as-Sudais's basmala dropped after three
 * passes). Counted by position, the words given then pointed at the wrong words of the new pass.
 */
/**
 * True when `whole` is `first` and `second` written as one word, the letter where they meet
 * written once if the speaker merged it (« من ناس » / « مناس », for مِنَ النَّاسِ said quickly).
 */
function isJoined(first: string, second: string, whole: string): boolean {
  // Inside a word, the normalised spelling drops the alif (« يا أيها » / « يءيها »): compared
  // without it.
  const [a, b, w] = [first, second, whole].map((key) => key.replace(/ا/g, ''));
  if (!a || !b) return false;
  if (w === `${a}${b}`) return true;
  return a.at(-1) === b[0] && w === `${a}${b.slice(1)}`;
}

function endOfGiven(keys: readonly string[], given: readonly string[]): number | null {
  if (given.length === 0) return 0;
  // Rows of the classic table, one per word given: row[j] is the longest common subsequence of
  // the given words so far and the first j words of the pass. A word cut in two by one reading
  // and not the other (« مناس » / « من ناس », « ياأيها » / « يا أيها ») counts as one match.
  const width = keys.length + 1;
  let older = new Array<number>(width).fill(0);
  let row = new Array<number>(width).fill(0);
  given.forEach((word, i) => {
    const nextRow = new Array<number>(width).fill(0);
    for (let j = 1; j <= keys.length; j += 1) {
      let best = Math.max(row[j]!, nextRow[j - 1]!);
      if (keys[j - 1] === word) best = Math.max(best, row[j - 1]! + 1);
      if (j >= 2 && isJoined(keys[j - 2]!, keys[j - 1]!, word))
        best = Math.max(best, row[j - 2]! + 1);
      if (i >= 1 && isJoined(given[i - 1]!, word, keys[j - 1]!))
        best = Math.max(best, older[j - 1]! + 1);
      nextRow[j] = best;
    }
    older = row;
    row = nextRow;
  });
  const best = row[keys.length]!;
  if (best === 0) return null;
  return row.indexOf(best);
}

export interface TranscriptStabilizerOptions {
  /**
   * The last word of a reading is given only once a newer reading heard a word after it, or the
   * phrase closed (D79, following a recitation). A reciter holding a vowel (madd, tartil) gives two
   * readings that end on the same unfinished word: they agree on Whisper's guess of its end
   * (« النار » for « ٱلنَّاسِ » still held), which is no proof. Default: false (the passage search
   * keeps the plain rule of two readings).
   */
  readonly lastWordWaitsForMore?: boolean;
}

export function createTranscriptStabilizer({
  lastWordWaitsForMore = false,
}: TranscriptStabilizerOptions = {}): TranscriptStabilizer {
  /** Words of the current phrase already given, as comparison keys. */
  let given: string[] = [];
  /** The words of the previous pass after those given, as comparison keys. */
  let previous: string[] = [];
  let pending: string[] = [];

  return {
    update(words) {
      const keys = words.map(keyOf);
      // When the words given are not in this pass at all, Whisper read only a later part of the
      // phrase: its words are compared from its start.
      const start = endOfGiven(keys, given) ?? 0;
      const rest = keys.slice(start);
      let agreed = 0;
      while (
        agreed < rest.length &&
        agreed < previous.length &&
        rest[agreed] === previous[agreed]
      ) {
        agreed += 1;
      }
      // The word this reading ends on may still be under way (D79): it waits for a word after it.
      if (lastWordWaitsForMore && agreed > 0 && agreed === rest.length) agreed -= 1;
      const final = words.slice(start, start + agreed);
      given = [...given, ...rest.slice(0, agreed)];
      previous = rest.slice(agreed);
      pending = words.slice(start + agreed);
      return final;
    },
    close(words) {
      const keys = words.map(keyOf);
      const final = words.slice(endOfGiven(keys, given) ?? 0);
      given = [];
      previous = [];
      pending = [];
      return final;
    },
    unconfirmed: () => [...pending],
  };
}
