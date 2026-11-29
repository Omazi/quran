/**
 * The basmala (1:1) as the outlines of its glyphs in the Quran font, for the line written in gold
 * ink on the first page of the first launch (docs/DECISIONS.md, D61). The file is written by
 * `tools/quran-data/ink-paths.py` from the app's own verse and its own font (Amiri Quran, D53):
 * nothing is typed or redrawn, each outline is the font's. `__tests__/first-drop.test.ts` checks
 * that its text is the verse the data layer gives.
 *
 * Units: thousandths of an em, y down, the baseline at y = 0, x from the left of the line as the
 * font lays it (the end-of-verse ornament first, the first word last: Arabic reads from the right).
 */
import basmala from '../../../assets/data/ink/basmala.json';

/** Left, top, right, bottom. */
export type InkBox = readonly [number, number, number, number];

/** A sign written after the letters: a dot, a vowel sign, the ornament. */
export interface InkSign {
  /** The word it belongs to, in reading order. */
  readonly word: number;
  readonly d: string;
  readonly box: InkBox;
}

export interface InkWord {
  /** The skeleton of the word's letters, without dots or vowels: one outline. */
  readonly rasm: string;
  readonly rasmBox: InkBox;
  /** The whole word, signs included. */
  readonly box: InkBox;
}

export interface InkVerse {
  readonly surah: number;
  readonly verse: number;
  /** The verse as the data layer gives it: what a screen reader reads. */
  readonly text: string;
  readonly unitsPerEm: number;
  /** The width of the line as the font lays it. */
  readonly advance: number;
  /** Everything drawn. */
  readonly ink: InkBox;
  /** The words in reading order (the first is the rightmost). */
  readonly words: readonly InkWord[];
  /** The dots and the vowel signs, each list from right to left, as the hand writes them. */
  readonly dots: readonly InkSign[];
  readonly marks: readonly InkSign[];
  readonly ayah: { readonly d: string; readonly box: InkBox };
}

function boxOf(values: readonly number[]): InkBox {
  const [left, top, right, bottom] = values;
  if (left === undefined || top === undefined || right === undefined || bottom === undefined) {
    throw new RangeError('An ink box has four numbers.');
  }
  return [left, top, right, bottom];
}

export const BASMALA_INK: InkVerse = {
  surah: basmala.surah,
  verse: basmala.verse,
  text: basmala.text,
  unitsPerEm: basmala.unitsPerEm,
  advance: basmala.advance,
  ink: boxOf(basmala.ink),
  words: basmala.words.map((word) => ({
    rasm: word.rasm,
    rasmBox: boxOf(word.rasmBox),
    box: boxOf(word.box),
  })),
  dots: basmala.dots.map((dot) => ({ word: dot.word, d: dot.d, box: boxOf(dot.box) })),
  marks: basmala.marks.map((mark) => ({ word: mark.word, d: mark.d, box: boxOf(mark.box) })),
  ayah: { d: basmala.ayah.d, box: boxOf(basmala.ayah.box) },
};
