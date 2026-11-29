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
function endOfGiven(keys: readonly string[], given: readonly string[]): number | null {
  if (given.length === 0) return 0;
  // One row of the classic table per word given, keeping only the last: lengths of the longest
  // common subsequence of all the given words and the first j words of the pass.
  let row = new Array<number>(keys.length + 1).fill(0);
  for (const word of given) {
    const nextRow = new Array<number>(keys.length + 1).fill(0);
    for (let j = 1; j <= keys.length; j += 1) {
      nextRow[j] = keys[j - 1] === word ? row[j - 1]! + 1 : Math.max(row[j]!, nextRow[j - 1]!);
    }
    row = nextRow;
  }
  const best = row[keys.length]!;
  if (best === 0) return null;
  return row.indexOf(best);
}

export function createTranscriptStabilizer(): TranscriptStabilizer {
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
