/**
 * Centring a line of Arabic by its ink, not by its box.
 *
 * A font keeps room above and below its letters for its marks, and Arabic fonts keep a lot of it:
 * Amiri's box is 1.76 times its size, Amiri Quran's 2.45 times (its waqf signs float high above
 * the words), and their letters do not sit in the middle of that box. A
 * title centred by its box therefore looks low in a frame (the defect the owner caught on the
 * surah header, 27 November 2026). `centredLine` gives the line height and the small lift that
 * put the band of the letters, from the top of alif-lam to the bowls of ra and waw, in the middle
 * of the line. The measures are read from the font files by `tools/design-qa/font_band.py`
 * (docs/design/POLISH-CHECKLIST.md); `__tests__/ink-centre.test.ts` checks them against the files.
 */

import { fontFamily } from './tokens';

/** The vertical measures of a font, in ems (multiples of the font size). */
export interface InkMetrics {
  /** What the layout engines take above and below the baseline for a line (table `hhea`). */
  readonly ascent: number;
  readonly descent: number;
  /** The band of letters without marks: its top above the baseline, its bottom below it. */
  readonly bandTop: number;
  readonly bandBottom: number;
  /** The furthest any text written in this font here goes above the baseline, and below it. */
  readonly inkTop: number;
  readonly inkBottom: number;
}

/**
 * The fonts of the Arabic text drawn inside a frame or on a pill, by the name of their token.
 * `quranTitle` (Amiri Bold): the band is the median of the 114 titles "سورة …" of the reader
 * (`font_band.py --surah-titles`), so that every title keeps the same baseline in its frame; the
 * ink goes up to the hamza of «سورة الأنعام» and down to the final mim of «سورة القلم».
 */
export const inkMetrics = {
  quranTitle: {
    ascent: 1.124,
    descent: 0.634,
    bandTop: 0.74,
    bandBottom: 0.292,
    inkTop: 1.005,
    inkBottom: 0.663,
  },
  /**
   * `quran` (Amiri Quran, D53): the band is that of «سورة ال», the letters without their marks
   * (`font_band.py`); the ink is the furthest of the 6236 verses as the font draws them
   * (`font_band.py --uthmani`): a waqf sign (2:13) above, the deep ya of «ٱمۡرِيِٕۭ» (52:21) below.
   * The waqf signs float up to 1.8 em: no line of words can hold them, so a word on a pill takes
   * `bandCentredLine`, and its highest signs may rise above the line.
   */
  quran: {
    ascent: 1.815,
    descent: 0.634,
    bandTop: 0.75,
    bandBottom: 0.282,
    inkTop: 1.815,
    inkBottom: 1.045,
  },
} as const satisfies Partial<Record<keyof typeof fontFamily, InkMetrics>>;

/**
 * The Quran font's measures for the basmala alone (1:1, as the font is given it): its lowest ink
 * is 0.755 em under the baseline (the kasra of «ٱلرَّحِيمِ»), where the deepest word of the whole
 * Quran goes to 1.045 em. A text that is always the basmala (the preview of the question
 * "Tu lis l'arabe ?") keeps the Latin as close as its own ink allows. Measured the way
 * `tools/design-qa/font_band.py --uthmani` measures a word: Pillow with libraqm, `display_text`.
 */
export const basmalaInkMetrics: InkMetrics = { ...inkMetrics.quran, inkBottom: 0.755 };

/**
 * Amiri Bold's measures for every Arabic text the app sets in it: through `AmiriBoldText` (D123:
 * the 114 names alone and as « سورة … », the reciters, « تقبّل الله منك ») and as a title of
 * `AppText` (D122), whose words may be any line of the Arabic locale files (D125). Two signs
 * stacked on an alif rise far above the font's box (1.124 em): « أُرسل » 1.339 em, and 1.38 em for
 * the highest line (`onboarding:scenes.voice`); a verse in a notification's title goes down to
 * 0.778 em (`notifications:kinds.dead.title`), past the final mim of « القلم » (0.663). The band
 * stays the titles' (`inkMetrics.quranTitle`): the frames that centre a title keep their measure.
 * `tools/design-qa/font_band.py --amiri-bold-texts` measures them; `test_design_qa.py` checks
 * that no line of the locale files goes further.
 */
export const amiriBoldInkMetrics: InkMetrics = {
  ...inkMetrics.quranTitle,
  inkTop: 1.38,
  inkBottom: 0.778,
};

export interface CentredLine {
  /** The line height to give the text, in points. */
  readonly lineHeight: number;
  /** The vertical translation to give it, in points; negative lifts the text. */
  readonly translateY: number;
}

/**
 * The line of a single-line text of `fontSize` points whose letters are to sit in the middle of
 * it, when the layout would give it `lineHeight` points.
 *
 * The line is never shorter than the font's own box. In a line that holds its font, iOS, Android
 * and the web all put the font's box in the middle of the line, so one lift is right everywhere;
 * in a shorter line iOS cuts the top of the box instead and the text sits high
 * (`RCTApplyBaselineOffsetForRange` leaves such a line alone).
 *
 * Nor is it shorter than the ink: with the band in the middle, the tallest and the deepest text of
 * the font stay inside the line. A frame that pads this line by a few points therefore never
 * touches a letter, at any text size: the line grows with Dynamic Type as the font does.
 */
export function centredLine(
  metrics: InkMetrics,
  fontSize: number,
  lineHeight: number,
): CentredLine {
  const bandMiddle = (metrics.bandTop - metrics.bandBottom) / 2;
  const inkAroundMiddle =
    2 * Math.max(metrics.inkTop - bandMiddle, metrics.inkBottom + bandMiddle) * fontSize;
  const line = bandCentredLine(metrics, fontSize, lineHeight);
  return {
    lineHeight: Math.max(line.lineHeight, Math.ceil(inkAroundMiddle)),
    translateY: line.translateY,
  };
}

/**
 * The same line, held to the font's box only: for words on a pill or in a row (the recited line,
 * the followed page), whose letters must sit in the middle of the pill while the line keeps the
 * height the layout gives it. The highest signs (the waqf signs, up to 1.8 em)
 * may rise above such a line; nothing clips them.
 */
export function bandCentredLine(
  metrics: InkMetrics,
  fontSize: number,
  lineHeight: number,
): CentredLine {
  const fontBox = (metrics.ascent + metrics.descent) * fontSize;
  const boxMiddle = (metrics.ascent - metrics.descent) / 2;
  const bandMiddle = (metrics.bandTop - metrics.bandBottom) / 2;
  return {
    lineHeight: Math.max(lineHeight, Math.ceil(fontBox)),
    translateY: (bandMiddle - boxMiddle) * fontSize,
  };
}

export interface InkLine extends CentredLine {
  /**
   * The height to give the text itself, equal to its line. A text with its own height is never
   * made shorter by the row that holds it.
   */
  readonly height: number;
}

/** A point of air on each side of the ink: antialiasing, and the rounding of a line to points. */
const INK_AIR = 1;

/**
 * The line of a single-line text of `fontSize` points that holds every glyph its font draws, its
 * letters in the middle: for a word or a line of the Quran set in a row or on a pill.
 *
 * Why a text needs it (owner's iPhone, 28 November 2026: the recited line of the first launch was
 * cut under its letters). The Quran font's line is taller than the rows it is set in: 57 points
 * at 23, in a row of 46. On the web the text simply overflows its row. On iOS and Android, a text
 * measured inside a row of a fixed height is given that height at most (React Native's
 * `TextLayoutManager` clamps the measure to its constraints), and a text view draws nothing
 * outside its own frame: the bottom of the line, with the tails of the letters, was not drawn.
 * And a line that only holds the font's box (`bandCentredLine`) still loses the deepest tails,
 * which go 0.41 em under that box.
 *
 * So the text takes this line AND this height (a text with its own height keeps it), and overflows
 * its row evenly; `translateY` then puts the letters in the middle of the row. The line is the
 * font's box plus, on both sides, what the ink goes past it: the box stays in the middle of the
 * line, on iOS, Android and the web alike. Such a text must not grow with Dynamic Type by itself
 * (`allowFontScaling={false}`, or a `fontSize` already multiplied by the scale): its height would
 * not follow.
 */
export function inkLine(metrics: InkMetrics, fontSize: number): InkLine {
  if (!Number.isFinite(fontSize) || fontSize <= 0) {
    throw new RangeError(`A font size is a positive number, got ${fontSize}`);
  }
  const fontBox = metrics.ascent + metrics.descent;
  const past = Math.max(0, metrics.inkTop - metrics.ascent, metrics.inkBottom - metrics.descent);
  const lineHeight = Math.ceil((fontBox + 2 * past) * fontSize) + 2 * INK_AIR;
  return {
    lineHeight,
    height: lineHeight,
    translateY: bandCentredLine(metrics, fontSize, lineHeight).translateY,
  };
}

/**
 * How far the ink of a text of several lines goes past its first and its last line, in points:
 * the room to give it as padding (taken back as a negative margin, so that nothing moves), since a
 * text view draws nothing outside its frame. `lineHeight` is the line the text is given; when it
 * is shorter than the font's box, iOS keeps the bottom of the box and cuts its top, the web and
 * Android keep its middle: the room covers both.
 */
export function inkRoom(
  metrics: InkMetrics,
  fontSize: number,
  lineHeight: number,
): { readonly top: number; readonly bottom: number } {
  if (!Number.isFinite(fontSize) || fontSize <= 0) {
    throw new RangeError(`A font size is a positive number, got ${fontSize}`);
  }
  const fontBox = (metrics.ascent + metrics.descent) * fontSize;
  // The baseline under the top of the line: the font's box in the middle of the line (everywhere
  // when the line holds it, on the web and Android otherwise), or its bottom on the line's (iOS).
  const centred = (lineHeight - fontBox) / 2 + metrics.ascent * fontSize;
  const bottomKept = lineHeight - metrics.descent * fontSize;
  const highest = Math.min(centred, lineHeight >= fontBox ? centred : bottomKept);
  const lowest = Math.max(centred, lineHeight >= fontBox ? centred : bottomKept);
  return {
    top: Math.max(0, Math.ceil(metrics.inkTop * fontSize - highest) + INK_AIR),
    bottom: Math.max(0, Math.ceil(metrics.inkBottom * fontSize - (lineHeight - lowest)) + INK_AIR),
  };
}

/**
 * `inkRoom` as the style of a text of one or several lines that keeps its place: padding for the
 * ink that goes past its first and last line, and the same taken back as a negative margin, so
 * the text's frame grows and nothing around it moves. For Quran text set in the flow (a verse, a
 * word of an exercise), whose line is the layout's and not the font's. `fontScale` is the
 * device's text size factor when the text follows Dynamic Type (`useWindowDimensions().fontScale`,
 * the largest any text style takes): the room grows with the letters.
 */
export function inkRoomStyle(
  metrics: InkMetrics,
  fontSize: number,
  lineHeight: number,
  fontScale = 1,
): {
  readonly paddingTop: number;
  readonly paddingBottom: number;
  readonly marginTop: number;
  readonly marginBottom: number;
} {
  const scale = Math.max(1, fontScale);
  const room = inkRoom(metrics, fontSize * scale, lineHeight * scale);
  // `+ 0`: never −0 for a text that needs no room.
  return {
    paddingTop: room.top,
    paddingBottom: room.bottom,
    marginTop: -room.top + 0,
    marginBottom: -room.bottom + 0,
  };
}

/**
 * The air kept between the lowest ink of a line of Arabic and the Latin line set under it, in
 * points (owner, 28 November 2026: the phonetic line of the question "Tu lis l'arabe ?" touched
 * the kasras of the basmala). Six points: one step of the 4-point grid and a half, enough to read
 * as a gap and not as two separate blocks.
 */
export const PHONETIC_GAP = 6;

/**
 * The margin to give to the line that follows a Quran text (the Latin under the Arabic) so that
 * its top sits `gap` points under the lowest ink of the Arabic. The text keeps its frame (its
 * `inkRoomStyle` padding is taken back as a negative margin), so the ink goes `inkRoom().bottom`
 * past that frame: the next line starts there, then the gap. The line is a conservative measure:
 * it holds the deepest tail of the whole font (`inkBottom`), not that of the words shown, so a
 * verse never collides, whatever it is.
 */
export function gapBelowInk(
  metrics: InkMetrics,
  fontSize: number,
  lineHeight: number,
  fontScale = 1,
  gap = PHONETIC_GAP,
): number {
  const scale = Math.max(1, fontScale);
  return inkRoom(metrics, fontSize * scale, lineHeight * scale).bottom + gap;
}

/**
 * How far iOS draws a text higher than the web does, in points, when its line is shorter than its
 * font's box: half the shortfall. iOS keeps the bottom of the box on the bottom of such a line, so
 * the whole shortfall falls at the top (React Native 0.88 adds no offset to such a line,
 * `RCTApplyBaselineOffsetForRange`); the web and Android keep the box in the middle of the line,
 * so the shortfall is shared. Zero for a line that holds the box: every platform centres it.
 */
export function iosShortLineRise(
  metrics: InkMetrics,
  fontSize: number,
  lineHeight: number,
): number {
  const fontBox = (metrics.ascent + metrics.descent) * fontSize;
  return Math.max(0, (fontBox - lineHeight) / 2);
}

/**
 * The room a text in Amiri Bold needs around its lines (D123), as a style: `inkRoomStyle` with
 * the ink of every Amiri Bold text of the app (`amiriBoldInkMetrics`). Its lines keep the height
 * of their mockup, and the frame takes no more room than before. Why: on iOS a line shorter than
 * the font (1.758 em) keeps the bottom of the font's box and loses the top, and a text view draws
 * nothing outside its frame; React Native 0.88 adds no offset to such a line
 * (`RCTApplyBaselineOffsetForRange`) and draws the text in a view as large as the text's frame,
 * padding included. Measured on the simulator: the madda of « آل عمران » in a row of 30 points
 * at 20 was cut 17.3 points above the baseline. `lineHeight` undefined: the font's own line.
 *
 * On iOS (`os` 'ios', D127) the text is also moved down by the height iOS draws it above the web
 * (`iosShortLineRise`: 2.6 points at 20/30, 4.6 at 28/40, 9.2 at 40/52), so that it sits where the
 * mockup puts it: that much more padding on top, the same taken back from the bottom margin. The
 * text's view (`RCTParagraphComponentView`) is as large as its frame and draws the text in the
 * frame minus its padding: the letters move with the padding, the frame grows downwards by as
 * much, so it still holds every letter, and nothing around the text moves. Not a transform: a
 * caller's own transform is kept as it is. The web and Android are left as they were.
 */
export function amiriBoldRoomStyle(
  fontSize: number,
  lineHeight: number | undefined,
  fontScale = 1,
  os?: string,
): ReturnType<typeof inkRoomStyle> {
  const fontLine = (amiriBoldInkMetrics.ascent + amiriBoldInkMetrics.descent) * fontSize;
  const line = lineHeight ?? fontLine;
  const room = inkRoomStyle(amiriBoldInkMetrics, fontSize, line, fontScale);
  if (os !== 'ios') return room;
  const scale = Math.max(1, fontScale);
  const rise = iosShortLineRise(amiriBoldInkMetrics, fontSize * scale, line * scale);
  return {
    ...room,
    paddingTop: room.paddingTop + rise,
    marginBottom: room.marginBottom - rise + 0,
  };
}
