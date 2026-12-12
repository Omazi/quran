/**
 * The measure of a sheet of the mushaf (D148, « la page reliée »): the width its lines of Quran
 * take between the rules of its jadwal, and whether they are justified. Pure: the window and the
 * sizes are parameters.
 */

import { readerShapes } from '@/ui';

import { READER_CONFIG } from './config';

const { mushaf } = readerShapes;

/** What the sheet keeps on each side of its text: its side, its margin, the rule, the air. */
const SIDE = mushaf.sheetSide + mushaf.sheetMargin + mushaf.jadwalRule + mushaf.jadwalTextInset;

/** The width of a line of Quran on a sheet, in a window this wide. */
export function sheetMeasure(windowWidth: number): number {
  return windowWidth - 2 * SIDE;
}

export interface JustifyInput {
  readonly windowWidth: number;
  /** The text size given to the text, the reader's « Aa » included, before Dynamic Type. */
  readonly textSize: number;
  /** The phone's text size, as a factor (`useWindowDimensions().fontScale`). */
  readonly fontScale: number;
}

/**
 * Whether the verses are justified, like a printed page: while a line holds at least
 * `READER_CONFIG.justifyMinEmPerLine` em at the size the text is really drawn. Fewer, and a
 * justified Arabic line without kashida opens holes between its words (seen on the web renders
 * at the largest step): the lines then end at the right edge, the start of Arabic. No tatweel is
 * ever added and no letter stretched to fill a line: the text is never changed (D148).
 */
export function isJustifiedAt({ windowWidth, textSize, fontScale }: JustifyInput): boolean {
  return sheetMeasure(windowWidth) / (textSize * fontScale) >= READER_CONFIG.justifyMinEmPerLine;
}
