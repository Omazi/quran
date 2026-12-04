/**
 * The Quran text as the Quran font draws it (D53). Pure, and for display only: the data layer's
 * text is never changed, searched or stored in this form (docs/ARCHITECTURE.md: "un ajustement
 * propre à une police se fait au rendu").
 *
 * The Uthmani text comes from the King Fahd Complex, which gives some code points the meaning its
 * own font draws, not their Unicode meaning (docs/DATA_SOURCES.md, "Caractères du texte
 * uthmani"). The app draws the text in Amiri Quran (SIL Open Font License), which follows Unicode.
 * Shown as stored, Amiri Quran would draw an inverted damma where the publisher prints an open
 * tanwin, have no glyph for the open tanwin with damma, and draw a small madda (a sign of length)
 * where the publisher draws the line over a word of prostration. Each tanwin and the imala of 11:41
 * is given here the code point with which Amiri Quran draws the publisher's sign; the line over a
 * word of prostration is left out (see `SAJDA_LINE`). Checked on renders of both fonts
 * (`tools/quran-data/__tests__/font-coverage.test.js` checks that every character shown has a
 * glyph): a person who reads the Quran must still confirm them on a phone.
 */

/** One code point of the stored text for one code point of the font: lengths and places stay. */
export const AMIRI_QURAN_SUBSTITUTIONS: Readonly<Record<string, string>> = Object.freeze({
  // Open (successive) tanwin with fatha, damma and kasra: 2,901, 1,807 and 1,935 times.
  '\u0657': '\u08F0',
  '\u065E': '\u08F1',
  '\u0656': '\u08F2',
  // The imala of 11:41 («مَجۡر۪ىٰهَا»), which the publisher draws as a filled dot below the ra
  // (its font's version 0.13 wrote it U+065C); Amiri Quran draws U+06EA as an empty lozenge.
  '\u06EA': '\u065C',
});

/**
 * The publisher's line over a word of prostration (26 words in 15 verses), written after the word.
 * Left out of the text shown: Amiri Quran draws it as a small madda, a sign of length; its
 * combining overline (U+0305, one after each letter) does join into one line, but 1.6 em above the
 * baseline, where on the reader's 2.15 em lines it reads as underlining the words of the line
 * above (web render of page 293, 17:107). The sign of prostration ۩ stays. Checked on the stored
 * text (D104): all fifteen verses of prostration carry ۩; of the fifteen verses that carry the
 * line, eleven also carry ۩, and four (16:49, 17:107, 27:25, 41:37) do not, because the line
 * there is over a word whose verse of prostration comes later.
 */
export const SAJDA_LINE = '\u06E4';
/** U+06DD ARABIC END OF AYAH: Amiri Quran draws its ornament around the digits that follow it. */
export const END_OF_AYAH = '\u06DD';

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const SUBSTITUTED = new RegExp(`[${Object.keys(AMIRI_QURAN_SUBSTITUTIONS).join('')}]`, 'gu');

/**
 * The text to give the Quran font for `text`, a verse or part of one exactly as the data layer
 * gives it (the Uthmani script). Words stay separated by the same single spaces.
 */
export function quranDisplayText(text: string): string {
  return text
    .replace(SUBSTITUTED, (sign) => AMIRI_QURAN_SUBSTITUTIONS[sign] ?? sign)
    .replaceAll(SAJDA_LINE, '');
}

/**
 * The mark that ends verse `verse` in the Quran font: the end-of-ayah sign, then the number in
 * Arabic-Indic digits, which Amiri Quran draws inside its ornament (the publisher prints it so).
 */
export function quranVerseMark(verse: number): string {
  if (!Number.isInteger(verse) || verse < 1) throw new RangeError(`Invalid verse number: ${verse}`);
  const digits = String(verse)
    .split('')
    .map((digit) => ARABIC_INDIC_DIGITS.charAt(Number(digit)))
    .join('');
  return END_OF_AYAH + digits;
}
