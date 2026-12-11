import type { VerseRef } from '../quran';

import { TIMING_FILE_FORMAT, TIMING_SEGMENT_SIZE } from './config';
import type { ListeningItem } from './listening-queue';
import type { ReciterId } from './reciters';

/**
 * The time a run of words is said in the recording of its verse. Words count from 1, in the
 * spaces of the text quran-align was made on (Tanzil Uthmani); `lastWord` is included.
 */
export interface TimedWords {
  readonly firstWord: number;
  readonly lastWord: number;
  readonly startMs: number;
  readonly endMs: number;
}

/** One list per verse of the surah, in order; an empty list for a verse without timings. */
export interface SurahTimings {
  readonly reciterId: ReciterId;
  readonly surah: number;
  readonly verses: readonly (readonly TimedWords[])[];
}

export interface TimingFileExpectation {
  readonly reciterId: ReciterId;
  readonly surah: number;
  readonly verseCount: number;
}

function corrupted(what: string): Error {
  return new Error(
    `Corrupted recitation timings: ${what}. Regenerate them with tools/recitation-timings.`,
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWholeAtLeast(value: unknown, minimum: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum;
}

/**
 * Reads a compact verse: groups of four numbers, [first word, last word, gap since the end of
 * the run before (or since the start of the recording), length], all whole and in order.
 */
function readVerse(raw: unknown, verse: number): TimedWords[] {
  if (!Array.isArray(raw) || raw.length % TIMING_SEGMENT_SIZE !== 0) {
    throw corrupted(`verse ${verse} is not a list of groups of ${TIMING_SEGMENT_SIZE} numbers`);
  }
  const runs: TimedWords[] = [];
  let previousEndMs = 0;
  let previousLastWord = 0;
  for (let offset = 0; offset < raw.length; offset += TIMING_SEGMENT_SIZE) {
    const [firstWord, lastWord, gapMs, lengthMs] = raw.slice(offset, offset + TIMING_SEGMENT_SIZE);
    if (
      !isWholeAtLeast(firstWord, previousLastWord + 1) ||
      !isWholeAtLeast(lastWord, firstWord) ||
      !isWholeAtLeast(gapMs, 0) ||
      !isWholeAtLeast(lengthMs, 0)
    ) {
      throw corrupted(`verse ${verse} has a run out of order or not whole`);
    }
    const startMs = previousEndMs + gapMs;
    const endMs = startMs + lengthMs;
    runs.push({ firstWord, lastWord, startMs, endMs });
    previousEndMs = endMs;
    previousLastWord = lastWord;
  }
  return runs;
}

/** Checks a compact timing file of tools/recitation-timings (rule 7); never repairs it. */
export function parseSurahTimings(raw: unknown, expected: TimingFileExpectation): SurahTimings {
  if (!isRecord(raw)) throw corrupted('the file is not an object');
  if (raw.format !== TIMING_FILE_FORMAT) throw corrupted(`unknown format ${String(raw.format)}`);
  if (raw.reciter !== expected.reciterId) {
    throw corrupted(`the file is for ${String(raw.reciter)}, not ${expected.reciterId}`);
  }
  if (raw.surah !== expected.surah) {
    throw corrupted(`the file is for surah ${String(raw.surah)}, not ${expected.surah}`);
  }
  if (!Array.isArray(raw.verses) || raw.verses.length !== expected.verseCount) {
    throw corrupted(`surah ${expected.surah} does not have its ${expected.verseCount} verses`);
  }
  const verses = raw.verses.map((verse: unknown, index) => readVerse(verse, index + 1));
  return { reciterId: expected.reciterId, surah: expected.surah, verses };
}

/** The length of a timed verse: the end of its last run; null without timings. */
export function verseLengthMs(runs: readonly TimedWords[]): number | null {
  const last = runs[runs.length - 1];
  return last === undefined ? null : last.endMs;
}

/**
 * The words the timings name at one instant, counted in **their own text** (the Tanzil Uthmani
 * the aligners were run on, D145): `shownWordsOf` turns them into words of the text shown.
 */
export interface TimedWordsAt {
  /** The words said, from 1, both included. */
  readonly first: number;
  readonly last: number;
  /** Words the timings name in this verse: the last word of its last run. */
  readonly wordCount: number;
  /** Words right after the first that no run names (detached letters cut in two, D145). */
  readonly untimedAfterFirst: number;
}

/**
 * What the reader lights while a recording plays (rule 8). `verse` names the verse heard without
 * naming a word: this verse has no timings at all (D144), so the reader lights nothing there.
 */
export type FollowLight =
  | { readonly kind: 'none' }
  | { readonly kind: 'verse'; readonly verse: VerseRef }
  | { readonly kind: 'words'; readonly verse: VerseRef; readonly words: TimedWordsAt };

export interface FollowInput {
  readonly item: ListeningItem;
  /** The timings of the item's surah for this reciter, or null when there are none. */
  readonly timings: SurahTimings | null;
  /** Where the recording is, from its start. */
  readonly positionMs: number;
}

/** Words right after the first word that no run names: the detached letters cut in two (D145). */
function untimedAfterFirst(runs: readonly TimedWords[]): number {
  const [first, second] = runs;
  if (first === undefined || second === undefined) return 0;
  return second.firstWord - first.lastWord - 1;
}

/**
 * The word being recited: the last run that has started, held through the short gap before
 * the next and after the end. Before the first run of a verse, its first word: at the start of a
 * verse the light goes word by word too, never on the whole verse (owner's word of 11 December
 * 2026, D144). Only the verse, and no word, when this verse has no timings at all.
 *
 * The words are those of the timings' own text. What they mean on the text the reader shows is
 * `shownWordsOf` (./word-alignment.ts): the two do not always cut their words at the same place.
 */
export function followAt({ item, timings, positionMs }: FollowInput): FollowLight {
  if (!Number.isFinite(positionMs) || positionMs < 0) {
    throw new RangeError(`Invalid position: ${positionMs} ms`);
  }
  if (item.kind === 'basmala') return { kind: 'none' };

  const { verse } = item;
  const noWord: FollowLight = { kind: 'verse', verse };
  if (timings === null || timings.surah !== verse.surah) return noWord;
  const runs = timings.verses[verse.verse - 1] ?? [];
  const lastRun = runs[runs.length - 1];
  if (lastRun === undefined) return noWord;

  let current: TimedWords | null = null;
  for (const run of runs) {
    if (run.startMs > positionMs) break;
    current = run;
  }
  // Before the first run: the light waits on the first word of the verse (D144).
  current ??= runs[0] ?? null;
  if (current === null) return noWord;
  return {
    kind: 'words',
    verse,
    words: {
      first: current.firstWord,
      last: current.lastWord,
      wordCount: lastRun.lastWord,
      untimedAfterFirst: untimedAfterFirst(runs),
    },
  };
}
