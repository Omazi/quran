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
import { Dimensions, Platform, StyleSheet, type TextStyle } from 'react-native';

import { AmiriBoldText } from '../components/amiri-bold-text';
import { AppText } from '../components/app-text';
import { amiriBoldInkMetrics, amiriBoldRoomStyle, inkMetrics } from '../ink-centre';
import { resetDeviceConditions, setDeviceConditions } from '../test-support/environment';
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
    const room = amiriBoldRoomStyle(19, 26, fontScale, Platform.OS);
    expect(style).toMatchObject({
      fontFamily: tokens.fontFamily.quranTitle,
      fontSize: 19,
      lineHeight: 26,
      writingDirection: 'rtl',
      textAlign: 'center',
      paddingTop: room.paddingTop,
      paddingBottom: room.paddingBottom,
      marginTop: 10 + room.marginTop,
      marginBottom: room.marginBottom,
    });
    expect(screen.getByTestId('name').props.accessibilityLanguage).toBe('ar');
  });

  describe.each([1, 1.5, 2, 3])('D125, at a text size factor of %s', (fontScale) => {
    it.each(D122_TITLES.map((path) => path.split('.')[1] as keyof typeof tokens.arabicTitleStyles))(
      'keeps every letter of the Arabic %s title inside its frame, on the line of the mockup (D127)',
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
    // Jest's window reports a text size factor of 2: an accessibility size (D127).
    const { fontSize, lineHeight } = tokens.arabicTitleStyle('title1', fontScale);
    const room = amiriBoldRoomStyle(fontSize, lineHeight, fontScale, Platform.OS);
    expect(style).toMatchObject({
      fontFamily: tokens.fontFamily.quranTitle,
      fontSize,
      lineHeight,
      paddingTop: room.paddingTop,
      paddingBottom: room.paddingBottom,
      marginTop: 10 + room.marginTop,
      marginBottom: room.marginBottom,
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

/**
 * D127: on an iPhone a text in Amiri Bold sits where the mockup (the web) puts it. iOS keeps the
 * bottom of the font's box on the bottom of a shorter line, so the whole shortfall falls at the
 * top and the text is drawn higher than on the web, which shares it: by half the shortfall. On
 * iOS only, the text is moved down by that much (more top padding), its frame keeps every letter,
 * and nothing around it moves (the bottom margin gives it back).
 */
describe('on an iPhone, a text in Amiri Bold sits where the mockup puts it (D127)', () => {
  afterEach(resetDeviceConditions);

  const STYLES: [string, number, number][] = [
    ...Object.entries(AMIRI_BOLD_STYLES).map(
      ([path, [size, line]]) => [path, size, line] as [string, number, number],
    ),
    ...Object.entries(tokens.arabicTitleStyles).map(
      ([name, style]) =>
        [`arabicTitleStyles.${name}`, style.fontSize, style.lineHeight] as [string, number, number],
    ),
  ];

  describe.each([1, 1.5, 2, 3])('at a text size factor of %s', (fontScale) => {
    it.each(STYLES)(
      'puts the baseline of %s where the web puts it, every letter inside the frame',
      (_path, fontSize, lineHeight) => {
        const scale = Math.max(1, fontScale);
        const size = fontSize * scale;
        const line = lineHeight * scale;
        const ios = amiriBoldRoomStyle(fontSize, lineHeight, fontScale, 'ios');
        const { ios: iosBaseline, centred } = baselines(size, line);
        // Where the line's top lands under the place the layout gives it.
        const contentTop = ios.marginTop + ios.paddingTop;
        expect(contentTop + iosBaseline).toBeCloseTo(centred, 5);
        // Nothing around it moves.
        expect(ios.marginTop + ios.paddingTop + ios.paddingBottom + ios.marginBottom).toBeCloseTo(
          0,
          9,
        );
        // Every letter inside the frame, top and bottom.
        const { inkTop, inkBottom } = amiriBoldInkMetrics;
        expect(inkTop * size).toBeLessThanOrEqual(ios.paddingTop + iosBaseline - 0.5);
        expect(inkBottom * size).toBeLessThanOrEqual(line - iosBaseline + ios.paddingBottom - 0.5);
      },
    );

    it.each(STYLES)('changes nothing for %s on the web or Android', (_path, fontSize, line) => {
      const neutral = amiriBoldRoomStyle(fontSize, line, fontScale);
      expect(amiriBoldRoomStyle(fontSize, line, fontScale, 'web')).toEqual(neutral);
      expect(amiriBoldRoomStyle(fontSize, line, fontScale, 'android')).toEqual(neutral);
    });
  });

  it.each([
    [20, 30, 2.58],
    [28, 40, 4.612],
    [40, 52, 9.16],
  ])('moves a text of %s/%s down by half the shortfall: %s points', (size, line, drop) => {
    const ios = amiriBoldRoomStyle(size, line, 1, 'ios');
    const web = amiriBoldRoomStyle(size, line, 1, 'web');
    expect(ios.paddingTop - web.paddingTop).toBeCloseTo(drop, 2);
    expect(ios.marginTop).toBe(web.marginTop);
    expect(ios.paddingBottom).toBe(web.paddingBottom);
    expect(ios.marginBottom - web.marginBottom).toBeCloseTo(-drop, 2);
  });

  it.each([18, 21, 26])(
    'leaves a text on the font’s own line where it is (%s points): iOS centres it',
    (size) => {
      expect(amiriBoldRoomStyle(size, undefined, 1, 'ios')).toEqual(
        amiriBoldRoomStyle(size, undefined, 1, 'web'),
      );
    },
  );

  it('draws a name lower on iOS, and as before on the web', async () => {
    const name = (
      <AmiriBoldText testID="name" fontSize={20} lineHeight={30} style={{ marginBottom: 4 }}>
        آل عمران
      </AmiriBoldText>
    );
    setDeviceConditions({ os: 'ios' });
    await render(name);
    const onIOS = StyleSheet.flatten(screen.getByTestId('name').props.style) as TextStyle;
    setDeviceConditions({ os: 'web' });
    await render(name);
    const onWeb = StyleSheet.flatten(screen.getByTestId('name').props.style) as TextStyle;
    const web = amiriBoldRoomStyle(20, 30, 1);
    expect(onWeb).toMatchObject({
      paddingTop: web.paddingTop,
      marginTop: web.marginTop,
      paddingBottom: web.paddingBottom,
      marginBottom: 4 + web.marginBottom,
    });
    expect(Number(onIOS.paddingTop) - Number(onWeb.paddingTop)).toBeCloseTo(2.58, 2);
    expect(onIOS.marginTop).toBe(onWeb.marginTop);
    expect(onIOS.paddingBottom).toBe(onWeb.paddingBottom);
    expect(Number(onIOS.marginBottom) - Number(onWeb.marginBottom)).toBeCloseTo(-2.58, 2);
  });

  it('draws an Arabic title of AppText lower on iOS, and as before on the web', async () => {
    const title = (
      <AppText testID="title" variant="largeTitle">
        اقرأ مع أهلك.
      </AppText>
    );
    const { fontSize, lineHeight } = tokens.arabicTitleStyles.largeTitle;
    setDeviceConditions({ os: 'ios' });
    await render(title);
    const onIOS = StyleSheet.flatten(screen.getByTestId('title').props.style) as TextStyle;
    setDeviceConditions({ os: 'web' });
    await render(title);
    const onWeb = StyleSheet.flatten(screen.getByTestId('title').props.style) as TextStyle;
    const drop = (amiriBoldInkMetrics.ascent + amiriBoldInkMetrics.descent) * fontSize - lineHeight;
    expect(onWeb.paddingTop).toBe(amiriBoldRoomStyle(fontSize, lineHeight, 1).paddingTop);
    expect(Number(onIOS.paddingTop) - Number(onWeb.paddingTop)).toBeCloseTo(drop / 2, 5);
    expect(Number(onIOS.marginBottom) - Number(onWeb.marginBottom)).toBeCloseTo(-drop / 2, 5);
  });
});

/**
 * D127: an Arabic title takes the font's line at the accessibility sizes, where two lines of a
 * title touched on narrow widths at the mockup's line (D127, measured).
 */
describe('an Arabic title at the accessibility sizes (D127)', () => {
  afterEach(resetDeviceConditions);

  it.each([
    [1, 'the mockup’s line'],
    [1.353, 'the mockup’s line'],
    [1.786, 'the font’s line'],
    [3.571, 'the font’s line'],
  ])('at a text size factor of %s, gives an Arabic title %s', async (fontScale) => {
    setDeviceConditions({ os: 'ios', fontScale });
    await render(
      <AppText testID="title" variant="title1">
        صفحة واحدة تكفي لتحيا من جديد.
      </AppText>,
    );
    const style = StyleSheet.flatten(screen.getByTestId('title').props.style) as TextStyle;
    const token = tokens.arabicTitleStyle('title1', fontScale);
    const room = amiriBoldRoomStyle(token.fontSize, token.lineHeight, fontScale, 'ios');
    expect(style).toMatchObject({
      lineHeight: fontScale < 1.786 ? 46 : 62,
      paddingTop: room.paddingTop,
      marginBottom: room.marginBottom,
    });
  });
});

/**
 * D127: no word alone on the last line of a title. The simulator wrote « An orange tree is /
 * growing » on the English home. React Native 0.88 passes `lineBreakStrategyIOS` to the
 * paragraph style of the text (`RCTAttributedTextUtils.mm`: `paragraphStyle.lineBreakStrategy`);
 * `push-out` is `NSLineBreakStrategyPushOut`, which pushes a word down rather than leave one
 * alone on the last line. iOS only: Android and the web ignore it.
 */
describe('a title keeps no word alone on its last line (D127)', () => {
  it.each(['display', 'largeTitle', 'title1', 'title2', 'displayTitle', 'memorialName'] as const)(
    'asks iOS to push words out for the %s style, in Latin and in Arabic',
    async (variant) => {
      await render(
        <>
          <AppText testID="latin" variant={variant}>
            An orange tree is growing
          </AppText>
          <AppText testID="arabic" variant={variant}>
            شجرة برتقال تنمو
          </AppText>
        </>,
      );
      expect(screen.getByTestId('latin').props.lineBreakStrategyIOS).toBe('push-out');
      expect(screen.getByTestId('arabic').props.lineBreakStrategyIOS).toBe('push-out');
    },
  );

  it.each(['title3', 'headline', 'body', 'footnote'] as const)(
    'leaves the %s style to the system’s standard breaking',
    async (variant) => {
      await render(
        <AppText testID="text" variant={variant}>
          An orange tree is growing
        </AppText>,
      );
      expect(screen.getByTestId('text').props.lineBreakStrategyIOS).toBeUndefined();
    },
  );
});
