/**
 * Where the markers of the mushaf's margin fall on a page of the reader (D95): the line of the
 * paragraph where the verse that opens a quarter of hizb begins. Pure: the screen gives the lines
 * the text system laid out.
 */

import type { DivisionStart } from '@/domain/quran';

/** A verse of a paragraph, as it is written there: its text as shown, then its mark. */
export interface ParagraphVerse {
  readonly surah: number;
  readonly verse: number;
  /** Everything the paragraph writes for the verse, its mark and the space after it included. */
  readonly written: string;
}

/** A line of a laid-out paragraph (React Native's `onTextLayout` lines). */
export interface LaidOutLine {
  readonly text: string;
  readonly y: number;
  readonly height: number;
}

/** The marker starts of the page whose verse is in the paragraph, with its character offset. */
export function markersInParagraph(
  starts: readonly DivisionStart[],
  verses: readonly ParagraphVerse[],
): readonly { readonly start: DivisionStart; readonly offset: number }[] {
  const found: { start: DivisionStart; offset: number }[] = [];
  let offset = 0;
  for (const verse of verses) {
    const start = starts.find(
      (candidate) => candidate.verse.surah === verse.surah && candidate.verse.verse === verse.verse,
    );
    if (start !== undefined) found.push({ start, offset });
    offset += verse.written.length;
  }
  return found;
}

/**
 * The vertical middle of the line holding the character at `offset`, or null when the lines do
 * not reach it (a layout that does not match the text: no marker rather than a wrong one).
 */
export function lineMiddleAt(lines: readonly LaidOutLine[], offset: number): number | null {
  if (!Number.isInteger(offset) || offset < 0) {
    throw new RangeError(`Invalid character offset: ${offset}`);
  }
  let end = 0;
  for (const line of lines) {
    end += line.text.length;
    if (offset < end) return line.y + line.height / 2;
  }
  return null;
}
