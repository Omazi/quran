import {
  bandCentredLine,
  centredLine,
  inkLine,
  inkMetrics,
  inkRoom,
  inkRoomStyle,
  type InkMetrics,
} from '../ink-centre';

// The font files are read with Node's own modules, typed here: the project has no Node types.
interface FontBytes {
  readUInt16BE: (offset: number) => number;
  readUInt32BE: (offset: number) => number;
  readInt16BE: (offset: number) => number;
  toString: (encoding: 'latin1', start: number, end: number) => string;
}
const { readFileSync } = jest.requireActual<{ readFileSync: (path: string) => FontBytes }>(
  'node:fs',
);
const { resolve } = jest.requireActual<{ resolve: (...segments: string[]) => string }>('node:path');

const FONT_FILES = {
  quranTitle: 'node_modules/@expo-google-fonts/amiri/700Bold/Amiri_700Bold.ttf',
  quran: 'assets/fonts/AmiriQuran-Regular.ttf',
} as const;

/** The ascent and descent of a font file in ems, read from its `hhea` and `head` tables. */
function lineMetricsOf(file: string): { ascent: number; descent: number } {
  const font = readFileSync(resolve(expect.getState().testPath ?? '', '../../../..', file));
  const tables = new Map<string, number>();
  for (let index = 0; index < font.readUInt16BE(4); index += 1) {
    const record = 12 + index * 16;
    tables.set(font.toString('latin1', record, record + 4), font.readUInt32BE(record + 8));
  }
  const unitsPerEm = font.readUInt16BE((tables.get('head') ?? 0) + 18);
  const hhea = tables.get('hhea') ?? 0;
  return {
    ascent: font.readInt16BE(hhea + 4) / unitsPerEm,
    descent: -font.readInt16BE(hhea + 6) / unitsPerEm,
  };
}

/**
 * Where the middle of the band of letters lands in a line, from the top of the line: the model the
 * three platforms share once the line is at least as tall as the font (the font's own box, ascent
 * above the baseline and descent below, sits in the middle of the line).
 */
function bandMiddleInLine(metrics: InkMetrics, fontSize: number, lineHeight: number): number {
  const baseline = lineHeight / 2 + ((metrics.ascent - metrics.descent) / 2) * fontSize;
  return baseline - ((metrics.bandTop - metrics.bandBottom) / 2) * fontSize;
}

describe('the measures of the fonts of framed Arabic text', () => {
  it.each(Object.entries(FONT_FILES))(
    'keeps the ascent and descent of the font file of %s',
    (name, file) => {
      const measured = lineMetricsOf(file);
      const kept = inkMetrics[name as keyof typeof FONT_FILES];
      expect(kept.ascent).toBeCloseTo(measured.ascent, 3);
      expect(kept.descent).toBeCloseTo(measured.descent, 3);
    },
  );

  it('keeps a band of letters inside the font box', () => {
    for (const metrics of Object.values(inkMetrics)) {
      expect(metrics.bandTop).toBeGreaterThan(0);
      expect(metrics.bandTop).toBeLessThan(metrics.ascent);
      expect(metrics.bandBottom).toBeGreaterThan(0);
      expect(metrics.bandBottom).toBeLessThan(metrics.descent);
      // No text of the font is drawn shorter than its band.
      expect(metrics.inkTop).toBeGreaterThanOrEqual(metrics.bandTop);
      expect(metrics.inkBottom).toBeGreaterThanOrEqual(metrics.bandBottom);
    }
  });
});

describe('centredLine', () => {
  const title = inkMetrics.quranTitle;

  it.each([
    [23.8 * 1.2, 47.6],
    [28 * 1.2, 56],
    [33.6 * 1.2, 67.2],
    [46.2 * 1.2, 92.4],
  ])('puts the band of a %f-point title in the middle of its line', (fontSize, asked) => {
    const line = centredLine(title, fontSize, asked);
    expect(bandMiddleInLine(title, fontSize, line.lineHeight) + line.translateY).toBeCloseTo(
      line.lineHeight / 2,
      5,
    );
  });

  it('never gives a line shorter than the font: iOS only centres a line that holds its font', () => {
    // 33.6 points of Amiri are 59.1 points tall (ascent 1.124 + descent 0.634): a 56-point line
    // would be cut at the top on iOS and the title would sit high.
    const line = centredLine(title, 33.6, 56);
    expect(line.lineHeight).toBe(60);
    expect(line.lineHeight).toBeGreaterThanOrEqual((title.ascent + title.descent) * 33.6);
  });

  it.each([20, 28.56, 33.6, 55.44])(
    'holds the tallest and the deepest %f-point text inside the line',
    (fontSize) => {
      const line = centredLine(title, fontSize, 0);
      const baseline = bandMiddleInLine(title, fontSize, line.lineHeight) + line.translateY;
      const lowered = baseline + ((title.bandTop - title.bandBottom) / 2) * fontSize;
      // The hamza of «سورة الأنعام» above, the final mim of «سورة القلم» below.
      expect(lowered - title.inkTop * fontSize).toBeGreaterThanOrEqual(0);
      expect(line.lineHeight - lowered - title.inkBottom * fontSize).toBeGreaterThanOrEqual(0);
      // No taller than a point more than it must be.
      expect(line.lineHeight - 2 * (title.inkBottom + 0.224) * fontSize).toBeLessThan(1);
    },
  );

  it('keeps a line that is already tall enough', () => {
    expect(centredLine(title, 20, 48).lineHeight).toBe(48);
  });

  it('lifts the Amiri title by a fiftieth of its size: its letters sit low in their box', () => {
    const line = centredLine(title, 33.6, 56);
    expect(line.translateY).toBeCloseTo(-0.71, 2);
    expect(centredLine(title, 67.2, 112).translateY).toBeCloseTo(2 * line.translateY, 5);
  });
});

describe('bandCentredLine — a line of Quran words with its letters in the middle (D53)', () => {
  const quran = inkMetrics.quran;

  it('keeps the ascent and descent of Amiri Quran: 1.815 em above the baseline, 0.634 below', () => {
    expect(quran.ascent).toBe(1.815);
    expect(quran.descent).toBe(0.634);
  });

  it.each([
    [23, 46],
    [21.5, 46],
    [17, 36],
  ])('puts the band of a %f-point word in the middle of its line', (fontSize, asked) => {
    const line = bandCentredLine(quran, fontSize, asked);
    expect(bandMiddleInLine(quran, fontSize, line.lineHeight) + line.translateY).toBeCloseTo(
      line.lineHeight / 2,
      5,
    );
  });

  it('gives a line that holds the font box, and no more: the marks may rise above it', () => {
    // 23 points of Amiri Quran are 56.3 points tall: a 46-point line would be cut on iOS.
    const line = bandCentredLine(quran, 23, 46);
    expect(line.lineHeight).toBe(57);
    // Where centredLine would hold the highest waqf sign.
    expect(centredLine(quran, 23, 46).lineHeight).toBeGreaterThan(70);
  });

  it('keeps a line that is already tall enough', () => {
    expect(bandCentredLine(quran, 20, 56).lineHeight).toBe(56);
  });

  it('lifts Amiri Quran by more than a third of its size: its letters sit low in its tall box', () => {
    expect(bandCentredLine(quran, 23, 46).translateY).toBeCloseTo(-8.2, 1);
    expect(bandCentredLine(quran, 46, 92).translateY).toBeCloseTo(
      2 * bandCentredLine(quran, 23, 46).translateY,
      5,
    );
  });
});

describe('inkLine — a word of the Quran in a row: nothing of it is cut (owner’s iPhone, 28 November 2026)', () => {
  const quran = inkMetrics.quran;
  const SIZES = [16, 17, 18, 20, 22, 23, 24, 26, 31, 40];

  /**
   * Where the ink of the font can go in a text that is `height` points tall, on the three
   * platforms: the font's box sits in the middle of a line that holds it, the baseline `ascent`
   * under the box's top. A text view draws nothing outside its own frame.
   */
  function inkIn(lineHeight: number, fontSize: number) {
    const boxTop = (lineHeight - (quran.ascent + quran.descent) * fontSize) / 2;
    const baseline = boxTop + quran.ascent * fontSize;
    return {
      top: baseline - quran.inkTop * fontSize,
      bottom: baseline + quran.inkBottom * fontSize,
    };
  }

  it.each(SIZES)('at %i points the line is at least the height of the ink', (fontSize) => {
    const line = inkLine(quran, fontSize);
    expect(line.lineHeight).toBeGreaterThanOrEqual((quran.inkTop + quran.inkBottom) * fontSize);
    // It also holds the font's own box: only such a line is centred on iOS.
    expect(line.lineHeight).toBeGreaterThanOrEqual((quran.ascent + quran.descent) * fontSize);
  });

  it.each(SIZES)(
    'at %i points the highest and the deepest glyphs are inside the text',
    (fontSize) => {
      const line = inkLine(quran, fontSize);
      const ink = inkIn(line.lineHeight, fontSize);
      expect(ink.top).toBeGreaterThanOrEqual(1);
      expect(ink.bottom).toBeLessThanOrEqual(line.height - 1);
    },
  );

  it('gives the text its own height, equal to its line: a row cannot make it shorter', () => {
    const line = inkLine(quran, 23);
    expect(line.height).toBe(line.lineHeight);
    // The recited line of the first launch: 23 points in a row of 46.
    expect(line.height).toBeGreaterThan(46);
  });

  it('what was wrong: the line of the font’s box alone, clamped to a row of 46 points, cuts the tails', () => {
    // `bandCentredLine` gave 57 points at 23; the iPhone gave the text the row's 46 points, the
    // line starting at the text's top: 4 points of ink under the baseline, where a mim's tail
    // needs 17.
    const before = bandCentredLine(quran, 23, 46);
    expect(before.lineHeight).toBe(57);
    const baseline =
      (before.lineHeight - (quran.ascent + quran.descent) * 23) / 2 + quran.ascent * 23;
    expect(46 - baseline).toBeLessThan(5);
    // And even unclamped, the font's box alone loses the deepest tails.
    expect(inkIn(before.lineHeight, 23).bottom).toBeGreaterThan(before.lineHeight);
  });

  it('keeps the letters where `bandCentredLine` put them: in the middle of the line', () => {
    expect(inkLine(quran, 23).translateY).toBeCloseTo(bandCentredLine(quran, 23, 46).translateY);
  });

  it('refuses a size that is not a positive number', () => {
    expect(() => inkLine(quran, 0)).toThrow(RangeError);
    expect(() => inkLine(quran, Number.NaN)).toThrow(RangeError);
  });
});

describe('inkRoom — a verse in the flow: room for the signs over its first line and under its last', () => {
  const quran = inkMetrics.quran;

  it('a verse of 26 points on lines of 56: the signs go past the line, the room holds them', () => {
    const room = inkRoom(quran, 26, 56);
    // On iOS a line shorter than the font keeps the font's bottom: 16.5 points under the baseline
    // where the deepest ink needs 27.2; on the web the box is centred: 12.7 points.
    expect(room.bottom).toBeGreaterThanOrEqual(Math.ceil(quran.inkBottom * 26 - 12.7));
    // The highest signs (1.815 em): over the line by 7.7 points on iOS, 3.8 on the web.
    expect(room.top).toBeGreaterThanOrEqual(8);
    expect(room.top).toBeLessThan(12);
  });

  it('a line that holds the ink needs no room', () => {
    const line = inkLine(quran, 23);
    expect(inkRoom(quran, 23, line.lineHeight)).toEqual({ top: 0, bottom: 0 });
    expect(inkRoom(inkMetrics.quranTitle, 20, 60)).toEqual({ top: 0, bottom: 0 });
  });

  it('as a style, the room is taken back as a margin: nothing around the text moves', () => {
    const style = inkRoomStyle(quran, 26, 56);
    expect(style.marginTop).toBe(-style.paddingTop);
    expect(style.marginBottom).toBe(-style.paddingBottom);
    expect(style.paddingBottom).toBeGreaterThan(0);
  });

  it('grows with the text size of the device', () => {
    const plain = inkRoomStyle(quran, 26, 56, 1);
    const large = inkRoomStyle(quran, 26, 56, 2);
    expect(large.paddingBottom).toBeGreaterThan(plain.paddingBottom * 1.8);
    expect(large.paddingTop).toBeGreaterThan(plain.paddingTop * 1.8);
    // A scale under 1 keeps the room of the default size (more than enough).
    expect(inkRoomStyle(quran, 26, 56, 0.8)).toEqual(plain);
  });
});
