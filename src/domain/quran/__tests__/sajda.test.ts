import { isSajdaVerse, SAJDA_VERSES, sajdasOnPage } from '../sajda';
import { PAGE_COUNT, type VerseRef } from '../types';
import { STRUCTURE } from '../test-support/quran-test-kit';

/** The fifteen verses of prostration of the Medina mushaf in Hafs (the mushaf prints 15). */
const EXPECTED: readonly string[] = [
  '7:206',
  '13:15',
  '16:50',
  '17:109',
  '19:58',
  '22:18',
  '22:77',
  '25:60',
  '27:26',
  '32:15',
  '38:24',
  '41:38',
  '53:62',
  '84:21',
  '96:19',
];

const keyOf = (ref: VerseRef) => `${ref.surah}:${ref.verse}`;

describe('Sajda — the fifteen verses of prostration (Hafs, Medina mushaf)', () => {
  it('lists exactly the fifteen verses, in mushaf order', () => {
    expect(SAJDA_VERSES.map(keyOf)).toEqual(EXPECTED);
  });

  it('isSajdaVerse answers yes for each of the fifteen, and no for their neighbours', () => {
    for (const key of EXPECTED) {
      const [surah, verse] = key.split(':').map(Number) as [number, number];
      expect(isSajdaVerse(surah, verse)).toBe(true);
      expect(isSajdaVerse(surah, verse - 1)).toBe(false);
    }
    expect(isSajdaVerse(1, 1)).toBe(false);
  });

  it('isSajdaVerse refuses a number that is not a whole verse number', () => {
    expect(() => isSajdaVerse(7.5, 206)).toThrow(RangeError);
    expect(() => isSajdaVerse(7, Number.NaN)).toThrow(RangeError);
  });

  it('sajdasOnPage finds each verse of prostration on the page where the mushaf holds it', () => {
    const everyPage = Array.from({ length: PAGE_COUNT }, (_, index) =>
      sajdasOnPage(STRUCTURE, index + 1),
    );
    const found = everyPage.flat().map(keyOf);
    expect(found).toEqual(EXPECTED);
    everyPage.forEach((verses, index) => {
      for (const verse of verses) expect(STRUCTURE.pageOfVerse(verse)).toBe(index + 1);
    });
  });

  it('sajdasOnPage is empty on a page without a verse of prostration, and refuses a bad page', () => {
    expect(sajdasOnPage(STRUCTURE, 1)).toEqual([]);
    expect(() => sajdasOnPage(STRUCTURE, 0)).toThrow(RangeError);
    expect(() => sajdasOnPage(STRUCTURE, PAGE_COUNT + 1)).toThrow(RangeError);
  });
});
