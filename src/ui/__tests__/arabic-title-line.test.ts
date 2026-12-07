/**
 * The line of the Arabic titles (D122, D127).
 *
 * D122 gave the four Arabic titles the height of their font (1.758 em: `hhea` ascender 1124 and
 * descender 634 for 1000 units), because iOS cut the top of a title's first line (« اقرأ » read
 * « اقرا »). D123 and D125 then gave every text in Amiri Bold the room of its ink, above its first
 * line and under its last one, taken back as a negative margin: no letter is cut, whatever the
 * line. D127 goes back to the validated mockup's line (audit-az `kit.css`: 1.3, and 1.2 for the
 * large title: 40/52, 43/52, 35/46, 27/35), measured first: at that line two lines of a real title
 * never touch, at any useful width from 320 to 430 points and at every standard text size
 * (measured in D127 with the font, Pillow and libraqm, as tools/design-qa/font_band.py does). They
 * touch only at the accessibility sizes on narrow widths; there a title takes the font's line
 * again (`arabicTitleStyle`).
 */
import { amiriBoldInkMetrics, amiriBoldRoomStyle } from '../ink-centre';
import {
  ACCESSIBILITY_FONT_SCALE,
  AMIRI_BOLD_LINE_EM,
  arabicTitleStyle,
  arabicTitleStyles,
  fontFamily,
  type ArabicTitleStyleName,
} from '../tokens';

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

/** The validated mockup's lines (audit-az `kit.css` 100-101 and 177-178), in whole points. */
const MOCKUP: Record<ArabicTitleStyleName, readonly [number, number]> = {
  display: [40, 52],
  largeTitle: [43, 52],
  title1: [35, 46],
  title2: [27, 35],
};

describe('the line of the Arabic titles (D122, D127)', () => {
  it('measures Amiri Bold as the font file says: 1.758 em', () => {
    expect(fontFamily.quranTitle).toBe('Amiri_700Bold');
    expect(fontLineEm(AMIRI_BOLD)).toBeCloseTo(1.758, 3);
    expect(AMIRI_BOLD_LINE_EM).toBeGreaterThanOrEqual(fontLineEm(AMIRI_BOLD));
  });

  it.each(Object.entries(MOCKUP))(
    'gives the %s title the size and the line of the validated mockup',
    (name, [fontSize, lineHeight]) => {
      const style = arabicTitleStyles[name as ArabicTitleStyleName];
      expect(style.fontFamily).toBe(fontFamily.quranTitle);
      expect({ fontSize: style.fontSize, lineHeight: style.lineHeight }).toEqual({
        fontSize,
        lineHeight,
      });
      // The same line at every standard text size, up to xxxLarge (React Native: 1.353).
      expect(arabicTitleStyle(name as ArabicTitleStyleName, 1)).toEqual(style);
      expect(arabicTitleStyle(name as ArabicTitleStyleName, 1.353)).toEqual(style);
    },
  );

  it.each(Object.keys(MOCKUP))(
    'keeps every letter of the %s title inside its frame plus its room, on that line',
    (name) => {
      const { fontSize, lineHeight } = arabicTitleStyles[name as ArabicTitleStyleName];
      const box = fontLineEm(AMIRI_BOLD) * fontSize;
      // iOS keeps the bottom of the font's box on a shorter line; the web centres it.
      const baselines = [
        lineHeight - amiriBoldInkMetrics.descent * fontSize,
        (lineHeight - box) / 2 + amiriBoldInkMetrics.ascent * fontSize,
      ];
      const room = amiriBoldRoomStyle(fontSize, lineHeight, 1);
      for (const baseline of baselines) {
        expect(amiriBoldInkMetrics.inkTop * fontSize).toBeLessThan(baseline + room.paddingTop);
        expect(amiriBoldInkMetrics.inkBottom * fontSize).toBeLessThan(
          lineHeight - baseline + room.paddingBottom,
        );
      }
    },
  );

  it.each(Object.keys(MOCKUP))(
    'gives the %s title the font’s own line at the accessibility sizes, where two lines touched',
    (name) => {
      const style = arabicTitleStyles[name as ArabicTitleStyleName];
      const large = arabicTitleStyle(name as ArabicTitleStyleName, ACCESSIBILITY_FONT_SCALE);
      expect(large.fontSize).toBe(style.fontSize);
      expect(large.lineHeight).toBe(Math.ceil(style.fontSize * fontLineEm(AMIRI_BOLD)));
      // Whole points: iOS lays lines out on whole points, a fraction would round down.
      expect(Number.isInteger(large.lineHeight)).toBe(true);
    },
  );

  it('starts the accessibility sizes where React Native says AX1 is on iOS (1.786)', () => {
    // RCTAccessibilityManager.mm: xxxLarge 1.353, AccessibilityMedium 1.786.
    expect(ACCESSIBILITY_FONT_SCALE).toBe(1.786);
  });
});
