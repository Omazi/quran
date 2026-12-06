/**
 * D123: every text set in Amiri Bold (`fontFamily.quranTitle`) keeps all its letters on an iPhone.
 *
 * What React Native 0.88 does on iOS (read in its sources, D123): a `lineHeight` shorter than the
 * font's own line (`UIFont.lineHeight`, Amiri Bold: 1.758 em) gets no baseline offset
 * (`RCTApplyBaselineOffsetForRange` returns early), so TextKit keeps the bottom of the font's box
 * on the bottom of the line and the whole shortfall falls at the top; the text is drawn by its own
 * view, as large as the text's frame padding included (`RCTParagraphComponentView`,
 * `_textView.frame = self.bounds`), and nothing is drawn outside it. Measured on the simulator: the
 * madda of « آل عمران » in a row (20/30) stopped 17.33 points above the baseline, the model says
 * 17.32. A line at least as tall as the font is centred (web, Android, iOS alike).
 *
 * The rule pinned here: the Amiri Bold styles of the tokens are all known (a new one fails until it
 * is held to the rule), each is drawn by `AmiriBoldText`, whose ink room keeps the furthest ink of
 * every text the app sets in it inside the frame in both placements, and no other file sets the
 * font itself. The ink measures are checked against the font file and the texts by
 * tools/design-qa/test_design_qa.py.
 */
import { render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet, type TextStyle } from 'react-native';

import { AmiriBoldText } from '../components/amiri-bold-text';
import { AppText } from '../components/app-text';
import { amiriBoldInkMetrics, amiriBoldRoomStyle, inkMetrics } from '../ink-centre';
import * as tokens from '../tokens';

const { readFileSync, readdirSync, statSync } = jest.requireActual<{
  readFileSync: (path: string, encoding?: 'utf8') => Uint8Array & string;
  readdirSync: (path: string) => string[];
  statSync: (path: string) => { isDirectory: () => boolean };
}>('node:fs');
const { resolve, relative } = jest.requireActual<{
  resolve: (...segments: string[]) => string;
  relative: (from: string, to: string) => string;
}>('node:path');

const ROOT = resolve(expect.getState().testPath ?? '', '../../../..');
const AMIRI_BOLD = resolve(ROOT, 'node_modules/@expo-google-fonts/amiri/700Bold/Amiri_700Bold.ttf');

/** The font's own line, read from its `hhea` table: ascender above the baseline, descender below. */
function fontLine(): { ascent: number; descent: number } {
  const bytes = readFileSync(AMIRI_BOLD);
  const font = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tagAt = (at: number) =>
    String.fromCharCode(...Array.from({ length: 4 }, (_, k) => font.getUint8(at + k)));
  const offsetOf = (tag: string): number => {
    for (let i = 0; i < font.getUint16(4); i += 1) {
      if (tagAt(12 + i * 16) === tag) return font.getUint32(12 + i * 16 + 8);
    }
    throw new Error(`No ${tag} table`);
  };
  const unitsPerEm = font.getUint16(offsetOf('head') + 18);
  const hhea = offsetOf('hhea');
  return {
    ascent: font.getInt16(hhea + 4) / unitsPerEm,
    descent: -font.getInt16(hhea + 6) / unitsPerEm,
  };
}

/**
 * Every Amiri Bold style of the tokens, with the size and line of its validated mockup. The four
 * titles of D122 go through `AppText` and keep their own rule (arabic-title-line.test.ts).
 */
const AMIRI_BOLD_STYLES: Readonly<Record<string, readonly [number, number]>> = {
  'quranTextStyles.surahName': [28, 48],
  'quranTextStyles.reciterName': [19, 26],
  'quranTextStyles.reciterNameBar': [18, 24],
  'quranTextStyles.reciterNameHero': [24, 34],
  'quranTextStyles.reciterNameLarge': [30, 44],
  'readerShapes.arabicName.large': [28, 40],
  'readerShapes.arabicName.row': [20, 30],
  'shareCardShape.dua': [84, 104],
};
const D122_TITLES = ['display', 'largeTitle', 'title1', 'title2'].map(
  (name) => `arabicTitleStyles.${name}`,
);

/** The objects of the tokens set in Amiri Bold, by their path. */
function amiriBoldStylesOfTheTokens(): Map<string, { fontSize: number; lineHeight: number }> {
  const found = new Map<string, { fontSize: number; lineHeight: number }>();
  const visit = (value: unknown, path: string, depth: number) => {
    if (value === null || typeof value !== 'object' || depth > 4) return;
    const style = value as { fontFamily?: unknown; fontSize?: unknown; lineHeight?: unknown };
    if (style.fontFamily === tokens.fontFamily.quranTitle && typeof style.fontSize === 'number') {
      found.set(path, { fontSize: style.fontSize, lineHeight: Number(style.lineHeight) });
      return;
    }
    for (const [key, inner] of Object.entries(value)) visit(inner, `${path}.${key}`, depth + 1);
  };
  for (const [name, value] of Object.entries(tokens)) visit(value, name, 0);
  return found;
}

/**
 * Where the baseline of a text's first line falls under the top of its line, and of its last line
 * above the bottom, in both placements: `ios` keeps the bottom of the font's box in a line shorter
 * than the box, `centred` (web, Android, every line that holds the box) puts the box in its middle.
 */
function baselines(fontSize: number, lineHeight: number) {
  const { ascent, descent } = fontLine();
  const box = (ascent + descent) * fontSize;
  const centred = (lineHeight - box) / 2 + ascent * fontSize;
  return { ios: lineHeight >= box ? centred : lineHeight - descent * fontSize, centred };
}

/** How far the furthest ink of the texts goes outside a frame padded by `room`, in points. */
function inkOutside(
  fontSize: number,
  lineHeight: number,
  room: { paddingTop: number; paddingBottom: number },
): number {
  const { inkTop, inkBottom } = amiriBoldInkMetrics;
  return Math.max(
    ...Object.values(baselines(fontSize, lineHeight)).flatMap((baseline) => [
      inkTop * fontSize - (baseline + room.paddingTop),
      inkBottom * fontSize - (lineHeight - baseline + room.paddingBottom),
    ]),
  );
}

describe('the texts in Amiri Bold keep all their letters (D123)', () => {
  it('reads the line of Amiri Bold from the font file', () => {
    const { ascent, descent } = fontLine();
    expect(amiriBoldInkMetrics.ascent).toBeCloseTo(ascent, 3);
    expect(amiriBoldInkMetrics.descent).toBeCloseTo(descent, 3);
    // The texts of the app reach further than the 114 titles alone (the dua's shadda).
    expect(amiriBoldInkMetrics.inkTop).toBeGreaterThanOrEqual(inkMetrics.quranTitle.inkTop);
    expect(amiriBoldInkMetrics.inkBottom).toBeGreaterThanOrEqual(inkMetrics.quranTitle.inkBottom);
  });

  it('knows every Amiri Bold style of the tokens, at the size and line of its mockup', () => {
    const found = amiriBoldStylesOfTheTokens();
    expect([...found.keys()].sort()).toEqual(
      [...Object.keys(AMIRI_BOLD_STYLES), ...D122_TITLES].sort(),
    );
    for (const [path, [fontSize, lineHeight]] of Object.entries(AMIRI_BOLD_STYLES)) {
      expect({ path, ...found.get(path) }).toEqual({ path, fontSize, lineHeight });
    }
  });

  describe.each([1, 1.5, 2, 3])('at a text size factor of %s', (fontScale) => {
    it.each(Object.entries(AMIRI_BOLD_STYLES))(
      'keeps every letter of %s inside its frame, which takes no room',
      (_path, [fontSize, lineHeight]) => {
        const room = amiriBoldRoomStyle(fontSize, lineHeight, fontScale);
        const scale = Math.max(1, fontScale);
        expect(inkOutside(fontSize * scale, lineHeight * scale, room)).toBeLessThanOrEqual(-0.5);
        expect(room.marginTop).toBe(0 - room.paddingTop);
        expect(room.marginBottom).toBe(0 - room.paddingBottom);
      },
    );
  });

  it.each([18, 21, 22, 26, 40])(
    'keeps every letter of a text on the font’s own line (%s points, no line height)',
    (fontSize) => {
      const room = amiriBoldRoomStyle(fontSize, undefined, 1);
      const { ascent, descent } = fontLine();
      expect(inkOutside(fontSize, (ascent + descent) * fontSize, room)).toBeLessThanOrEqual(-0.5);
    },
  );

  it('draws a text with that room, its own margins kept, its frame where it was', async () => {
    const { fontScale } = Dimensions.get('window');
    await render(
      <AmiriBoldText
        testID="name"
        fontSize={19}
        lineHeight={26}
        style={{ marginTop: 10, textAlign: 'center' }}
      >
        عبد الباسط عبد الصمد
      </AmiriBoldText>,
    );
    const style = StyleSheet.flatten(screen.getByTestId('name').props.style) as TextStyle;
    const room = amiriBoldRoomStyle(19, 26, fontScale);
    expect(style).toMatchObject({
      fontFamily: tokens.fontFamily.quranTitle,
      fontSize: 19,
      lineHeight: 26,
      writingDirection: 'rtl',
      textAlign: 'center',
      paddingTop: room.paddingTop,
      paddingBottom: room.paddingBottom,
      marginTop: 10 - room.paddingTop,
      marginBottom: -room.paddingBottom,
    });
    expect(screen.getByTestId('name').props.accessibilityLanguage).toBe('ar');
  });

  describe.each([1, 1.5, 2, 3])('D125, at a text size factor of %s', (fontScale) => {
    it.each(D122_TITLES.map((path) => path.split('.')[1] as keyof typeof tokens.arabicTitleStyles))(
      'keeps every letter of the Arabic %s title inside its frame, on the line of D122',
      (name) => {
        const { fontSize, lineHeight } = tokens.arabicTitleStyles[name];
        const room = amiriBoldRoomStyle(fontSize, lineHeight, fontScale);
        const scale = Math.max(1, fontScale);
        expect(inkOutside(fontSize * scale, lineHeight * scale, room)).toBeLessThanOrEqual(-0.5);
        expect(room.marginTop).toBe(0 - room.paddingTop);
        expect(room.marginBottom).toBe(0 - room.paddingBottom);
      },
    );
  });

  it('measures the highest and the deepest Arabic line of the locale files (D125)', () => {
    // « اقرأ بصوتٍ مسموع » (onboarding:scenes.voice) and « أُرسل » go far above the font's box;
    // a verse in a notification title, below. tools/design-qa/test_design_qa.py measures them all.
    expect(amiriBoldInkMetrics.inkTop).toBeGreaterThanOrEqual(1.38);
    expect(amiriBoldInkMetrics.inkBottom).toBeGreaterThanOrEqual(0.778);
  });

  it('gives an Arabic title of AppText the room of its ink, its line and its margins kept (D125)', async () => {
    const { fontScale } = Dimensions.get('window');
    await render(
      <AppText testID="title" variant="title1" style={{ marginTop: 10 }}>
        لم يُحمَّل النموذج الصوتي
      </AppText>,
    );
    const style = StyleSheet.flatten(screen.getByTestId('title').props.style) as TextStyle;
    const { fontSize, lineHeight } = tokens.arabicTitleStyles.title1;
    const room = amiriBoldRoomStyle(fontSize, lineHeight, fontScale);
    expect(style).toMatchObject({
      fontFamily: tokens.fontFamily.quranTitle,
      fontSize,
      lineHeight,
      paddingTop: room.paddingTop,
      paddingBottom: room.paddingBottom,
      marginTop: 10 - room.paddingTop,
      marginBottom: 0 - room.paddingBottom,
    });
  });

  it('leaves a Latin title as it was: no room, no margin (D125)', async () => {
    await render(
      <AppText testID="title" variant="title1">
        Khatma terminée
      </AppText>,
    );
    const style = StyleSheet.flatten(screen.getByTestId('title').props.style) as TextStyle;
    expect(style.paddingTop).toBeUndefined();
    expect(style.marginTop).toBeUndefined();
  });

  it('lets no other file set Amiri Bold itself: it goes through AmiriBoldText', () => {
    const allowed = new Set([
      'src/ui/tokens.ts',
      'src/ui/fonts.ts',
      'src/ui/components/amiri-bold-text.tsx',
    ]);
    const direct = /fontFamily\.quranTitle|['"]Amiri_700Bold['"]/;
    const files = (directory: string): string[] =>
      readdirSync(directory).flatMap((name) => {
        const path = resolve(directory, name);
        if (statSync(path).isDirectory()) return name === '__tests__' ? [] : files(path);
        return /\.tsx?$/.test(name) ? [path] : [];
      });
    const offenders = files(resolve(ROOT, 'src'))
      .map((path) => relative(ROOT, path))
      .filter(
        (path) => !allowed.has(path) && direct.test(readFileSync(resolve(ROOT, path), 'utf8')),
      );
    expect(offenders).toEqual([]);
  });
});
