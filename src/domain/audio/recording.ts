import { assertSurahNumber, type VerseRef } from '../quran';

import { FILE_NAME_DIGITS, RECORDING_EXTENSION } from './config';

/** The number of verses of a surah, given by the caller (`structure.surah(n).verseCount`). */
export type VerseCounts = (surah: number) => number;

/** Checks a verse reference without the structure: surah 1..114, verse a whole number ≥ 1. */
export function assertRecordingRef(ref: VerseRef): void {
  assertSurahNumber(ref.surah);
  if (!Number.isSafeInteger(ref.verse) || ref.verse < 1) {
    throw new RangeError(`Invalid verse: ${ref.verse} (expected a whole number, at least 1)`);
  }
}

/** Checks that the verse exists, with the verse counts of the caller. */
export function assertVerseExists(ref: VerseRef, verseCountOf: VerseCounts): void {
  assertRecordingRef(ref);
  const count = verseCountOf(ref.surah);
  if (ref.verse > count) {
    throw new RangeError(`Surah ${ref.surah} has ${count} verses, not ${ref.verse}`);
  }
}

/** The EveryAyah name of a verse recording: 018010.mp3 for 18:10 (rule 3). */
export function recordingFileName(ref: VerseRef): string {
  assertRecordingRef(ref);
  const pad = (value: number) => String(value).padStart(FILE_NAME_DIGITS, '0');
  return `${pad(ref.surah)}${pad(ref.verse)}${RECORDING_EXTENSION}`;
}

export function isSameVerse(a: VerseRef, b: VerseRef): boolean {
  return a.surah === b.surah && a.verse === b.verse;
}

/** Negative when `a` comes before `b` in the mushaf. */
export function compareVerses(a: VerseRef, b: VerseRef): number {
  return a.surah === b.surah ? a.verse - b.verse : a.surah - b.surah;
}
