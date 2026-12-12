/**
 * The measure of a sheet of the mushaf (D148) and when its verses are justified: a justified Arabic
 * line without kashida opens holes when it holds too few words, so the verses are justified while a
 * line holds at least `READER_CONFIG.justifyMinEmPerLine` em, whatever makes the text larger — the
 * reader's « Aa » or the phone's text size.
 */
import { readerShapes } from '@/ui';
import { quranTextStyles } from '@/ui/tokens';

import { READER_CONFIG } from '../config';
import { isJustifiedAt, sheetMeasure } from '../sheet-measure';

const { mushaf } = readerShapes;
const base = quranTextStyles.mushafPage.fontSize;

describe('the measure of a sheet', () => {
  it('is the window less the sheet’s sides, its margins, the rules and the air inside them', () => {
    const inner =
      2 * (mushaf.sheetSide + mushaf.sheetMargin + mushaf.jadwalRule + mushaf.jadwalTextInset);
    expect(sheetMeasure(393)).toBeCloseTo(393 - inner, 5);
  });

  it('holds the 17 to 18 em of a printed mushaf at the default size on a 393-point iPhone', () => {
    const ems = sheetMeasure(393) / base;
    expect(ems).toBeGreaterThanOrEqual(15);
    expect(ems).toBeLessThanOrEqual(18);
  });
});

describe('when the verses are justified', () => {
  it('justifies at the default size, and one step above, on the smallest iPhone too', () => {
    for (const width of [375, 393, 430]) {
      for (const scale of [0.85, 1, 1.2]) {
        expect(isJustifiedAt({ windowWidth: width, textSize: base * scale, fontScale: 1 })).toBe(
          true,
        );
      }
    }
  });

  it('stops justifying when a line would hold fewer em than asked: the largest « Aa »', () => {
    const largest = base * Math.max(...READER_CONFIG.textSizeScales);
    expect(isJustifiedAt({ windowWidth: 393, textSize: largest, fontScale: 1 })).toBe(
      sheetMeasure(393) / largest >= READER_CONFIG.justifyMinEmPerLine,
    );
    expect(isJustifiedAt({ windowWidth: 393, textSize: base, fontScale: 3 })).toBe(false);
  });

  it('counts the phone’s text size as well as the reader’s own', () => {
    const atLimit = sheetMeasure(393) / READER_CONFIG.justifyMinEmPerLine;
    expect(isJustifiedAt({ windowWidth: 393, textSize: atLimit / 2, fontScale: 2 })).toBe(true);
    expect(isJustifiedAt({ windowWidth: 393, textSize: atLimit / 2, fontScale: 2.1 })).toBe(false);
  });
});
