/**
 * D122, point 1: on an iPhone the top of every large Arabic title was cut (the dots and the hamzas
 * of the first line: « اقرأ » read « اقرا »). Amiri Bold asks for 1.758 times its size in height
 * (its `hhea` table: ascender 1124, descender 634, for 1000 units), and the titles gave it 1.2 to
 * 1.3: iOS draws a line no taller than its line height and cuts what stands above it. The rule
 * pinned here: every Arabic title style is at least as tall as the font asks, read from the font
 * file itself, so that a new style or a new font cannot bring the cut back.
 */
import { AMIRI_BOLD_LINE_EM, arabicTitleStyles, fontFamily } from '../tokens';

const { readFileSync } = jest.requireActual<{
  readFileSync: (path: string) => Uint8Array;
}>('node:fs');
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

/** The font the Arabic titles are set in (`fontFamily.quranTitle`), as the app bundles it. */
const AMIRI_BOLD = resolve('node_modules/@expo-google-fonts/amiri/700Bold/Amiri_700Bold.ttf');

/** The height the font asks for one line, in em: `hhea` ascender plus descender plus gap. */
function fontLineEm(file: string): number {
  const bytes = readFileSync(file);
  const font = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tables = font.getUint16(4);
  const tagAt = (at: number) =>
    String.fromCharCode(...Array.from({ length: 4 }, (_, k) => font.getUint8(at + k)));
  const offsetOf = (tag: string): number => {
    for (let i = 0; i < tables; i += 1) {
      const entry = 12 + i * 16;
      if (tagAt(entry) === tag) return font.getUint32(entry + 8);
    }
    throw new Error(`No ${tag} table in ${file}`);
  };
  const unitsPerEm = font.getUint16(offsetOf('head') + 18);
  const hhea = offsetOf('hhea');
  const ascender = font.getInt16(hhea + 4);
  const descender = font.getInt16(hhea + 6);
  const lineGap = font.getInt16(hhea + 8);
  return (ascender - descender + lineGap) / unitsPerEm;
}

describe('the Arabic titles are never cut at the top (D122)', () => {
  it('measures Amiri Bold as the font file says: 1.758 em', () => {
    expect(fontFamily.quranTitle).toBe('Amiri_700Bold');
    expect(fontLineEm(AMIRI_BOLD)).toBeCloseTo(1.758, 3);
    expect(AMIRI_BOLD_LINE_EM).toBeGreaterThanOrEqual(fontLineEm(AMIRI_BOLD));
  });

  it.each(Object.entries(arabicTitleStyles))(
    'gives the %s title the height Amiri Bold asks for',
    (_name, style) => {
      expect(style.fontFamily).toBe(fontFamily.quranTitle);
      expect(style.lineHeight).toBeGreaterThanOrEqual(style.fontSize * fontLineEm(AMIRI_BOLD));
      // Whole points: iOS lays lines out on whole points, a fraction would round down.
      expect(Number.isInteger(style.lineHeight)).toBe(true);
    },
  );

  it('keeps the sizes of the titles (D106): only their line height grows', () => {
    expect(
      Object.fromEntries(Object.entries(arabicTitleStyles).map(([k, s]) => [k, s.fontSize])),
    ).toEqual({ display: 40, largeTitle: 43, title1: 35, title2: 27 });
  });
});
