/**
 * Optical centring of the Arabic fonts in their frames (owner, 27 November 2026: the surah's name
 * sat low in its cartouche). A line box is centred by its font's ascender and descender; the ink of
 * Arabic text is not centred in it: the marks above and below, and the depth of the letters, put
 * it lower or higher. The offset of the ink's centre from the line box's centre was MEASURED on the
 * rendered glyphs of the texts each font shows in the app (`tools/optical/measure-fonts.py`, result
 * in `tools/optical/measured.json`), in em; positive means the ink sits low.
 *
 * Measured in Chromium with the app's own font files. Not measured on an iPhone: CoreText centres
 * the line box from the same ascender and descender, so the offset should hold, but it is to check
 * on the device.
 */
export const ARABIC_INK_OFFSET_EM = Object.freeze({
  /** Amiri Bold, "سورة <name>" for the 114 surahs: mean 0.0446 em (from −0.106 to 0.219). */
  quranTitle: 0.0446,
  /**
   * Amiri Quran (D53), the 1,464 distinct words of Al-Fatiha and of the last 37 surahs as
   * `quranDisplayText` gives them: mean 0.2392 em (from −0.281 to 0.656 word by word, the marks
   * above or below): its tall box keeps room for waqf signs that float high, so the ink sits low.
   * A per-font offset cannot centre each word; a frame around a single word must leave room.
   *
   * Measured again on 28 November 2026: the first measures (0.0851 and −0.0003, the second with
   * the King Fahd font) were of Chromium's fallback font, the files having failed to load.
   */
  quran: 0.2392,
});

export type OpticalFont = keyof typeof ARABIC_INK_OFFSET_EM;

/**
 * The vertical move, in points, that puts the ink of a text in `font` at the centre of its line
 * box: a `translateY` for the text inside its frame. Throws a RangeError for a size that is not a
 * positive number.
 */
export function opticalShift(font: OpticalFont, fontSize: number): number {
  if (!Number.isFinite(fontSize) || fontSize <= 0) {
    throw new RangeError(`A font size is a positive number, got ${fontSize}`);
  }
  return -ARABIC_INK_OFFSET_EM[font] * fontSize;
}
