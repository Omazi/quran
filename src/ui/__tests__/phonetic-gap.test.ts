/**
 * Guard: the Latin line under a line of Arabic starts under the lowest ink of the Arabic, with
 * the gap (owner, 28 November 2026: the phonetics of the question "Tu lis l'arabe ?" sat on the
 * kasras of the basmala). The layout is modelled here from the font's measures, apart from the
 * helper under test: where the baseline falls in the line, where the lowest ink goes below it.
 */
import {
  PHONETIC_GAP,
  basmalaInkMetrics,
  gapBelowInk,
  inkMetrics,
  type InkMetrics,
} from '../ink-centre';

/** The lowest the ink of a one-line text goes, from the top of its line, on any platform. */
function lowestInk(metrics: InkMetrics, fontSize: number, lineHeight: number): number {
  const box = (metrics.ascent + metrics.descent) * fontSize;
  // The box in the middle of the line (web, Android, and iOS when the line holds the box)...
  const centred = (lineHeight - box) / 2 + metrics.ascent * fontSize;
  // ...or, on iOS in a line shorter than the box, the bottom of the box on the line's bottom.
  const bottomKept = lineHeight - metrics.descent * fontSize;
  const baseline = lineHeight >= box ? centred : Math.max(centred, bottomKept);
  return baseline + metrics.inkBottom * fontSize;
}

/** The line height of each size: the 1.9 of the question's basmala, the reader's 56/26, tight. */
const CASES = [
  { size: 20, lineHeight: 38 },
  { size: 26, lineHeight: 56 },
  { size: 28, lineHeight: 28 * 1.9 },
  { size: 34, lineHeight: 64 },
  { size: 44, lineHeight: 80 },
  { size: 56, lineHeight: 56 * 1.2 },
];

describe('the Latin under the Arabic', () => {
  describe.each([1, 1.5, 2])('at a text size factor of %s', (fontScale) => {
    it.each(CASES)(
      'starts a gap under the ink of the Arabic ($size / $lineHeight)',
      ({ size, lineHeight }) => {
        const frameBottom = lineHeight * fontScale;
        const latinTop = frameBottom + gapBelowInk(inkMetrics.quran, size, lineHeight, fontScale);
        const ink = lowestInk(inkMetrics.quran, size * fontScale, lineHeight * fontScale);
        expect(latinTop).toBeGreaterThanOrEqual(ink + PHONETIC_GAP);
        // A deliberate gap, not a hole: the line and a half of rounding at most past it.
        expect(latinTop).toBeLessThanOrEqual(ink + PHONETIC_GAP + 2);
      },
    );
  });

  it.each([20, 28, 34, 44])(
    'keeps the Latin under the basmala close to its own ink, a gap under it (%s)',
    (size) => {
      const lineHeight = size * 1.9;
      const latinTop = lineHeight + gapBelowInk(basmalaInkMetrics, size, lineHeight);
      const ink = lowestInk(basmalaInkMetrics, size, lineHeight);
      expect(latinTop).toBeGreaterThanOrEqual(ink + PHONETIC_GAP);
      expect(latinTop).toBeLessThanOrEqual(ink + PHONETIC_GAP + 2);
    },
  );

  it('would collide without it: the Latin right under the frame meets the ink', () => {
    const { size, lineHeight } = { size: 28, lineHeight: 28 * 1.9 };
    expect(lineHeight).toBeLessThan(lowestInk(inkMetrics.quran, size, lineHeight));
  });

  it('is a gap of six points, the one the owner asked for', () => {
    expect(PHONETIC_GAP).toBeGreaterThanOrEqual(6);
    expect(PHONETIC_GAP).toBeLessThanOrEqual(8);
  });
});
