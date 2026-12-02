import { createQuranStructure } from '../structure';
import {
  replaceAt,
  STRUCTURE,
  STRUCTURE_DATA,
  withStructureData,
} from '../test-support/quran-test-kit';
import { HALVES_PER_HIZB, QUARTER_COUNT, QUARTERS_PER_HIZB, type VerseRef } from '../types';
import { assertQuarterNumber } from '../validation';

const ref = (key: string): VerseRef => STRUCTURE.verseRef(key);

/**
 * Anchors read in a printed Medina mushaf (Hafs) and well known to readers: the first eight
 * quarters of hizb of Al-Baqarah. They do not come from the generated data.
 */
const KNOWN_QUARTER_STARTS: readonly [number, string][] = [
  [1, '1:1'],
  [2, '2:26'],
  [3, '2:44'],
  [4, '2:60'],
  [5, '2:75'],
  [6, '2:92'],
  [7, '2:106'],
  [8, '2:124'],
];

describe('Quarters — 240 quarters of hizb (rub al-hizb), 4 per hizb', () => {
  it('the shared constants say 240, 4 and 2', () => {
    expect([QUARTER_COUNT, QUARTERS_PER_HIZB, HALVES_PER_HIZB]).toEqual([240, 4, 2]);
    expect(STRUCTURE_DATA.quarterStarts).toHaveLength(240);
  });

  it.each(KNOWN_QUARTER_STARTS)('quarter %i starts at %s, as printed', (quarter, key) => {
    expect(STRUCTURE.quarterStart(quarter).verse).toEqual(ref(key));
  });

  it('every hizb starts with a quarter: hizb n is quarter 4n - 3', () => {
    for (let hizb = 1; hizb <= 60; hizb += 1) {
      const quarter = STRUCTURE.quarterStart((hizb - 1) * QUARTERS_PER_HIZB + 1);
      expect(STRUCTURE.hizbOfVerse(quarter.verse)).toBe(hizb);
      expect(STRUCTURE_DATA.hizbStarts[hizb - 1]).toBe(
        `${quarter.verse.surah}:${quarter.verse.verse}`,
      );
    }
  });

  it('the quarter starts are in reading order, without a repeat', () => {
    const keys = STRUCTURE_DATA.quarterStarts;
    const numbers = keys.map((key) => STRUCTURE.quarterOfVerse(ref(key)));
    expect(numbers).toEqual(Array.from({ length: 240 }, (_, index) => index + 1));
  });

  it('the quarter of Al-Hijr is at 15:49, where the mushaf prints ۞', () => {
    expect(STRUCTURE.quarterStart(106).verse).toEqual(ref('15:49'));
    expect(STRUCTURE.quarterOfVerse(ref('15:48')) + 1).toBe(STRUCTURE.quarterOfVerse(ref('15:49')));
  });
});

describe('Divisions of a verse — juz, hizb, quarter, quarter and half inside the hizb', () => {
  it('1:1 is in juz 1, hizb 1, quarter 1, first quarter and first half of its hizb', () => {
    expect(STRUCTURE.divisionsOfVerse(ref('1:1'))).toEqual({
      juz: 1,
      hizb: 1,
      quarter: 1,
      quarterInHizb: 1,
      halfInHizb: 1,
    });
  });

  it('a verse just before a quarter start is still in the previous quarter', () => {
    expect(STRUCTURE.divisionsOfVerse(ref('2:25'))).toMatchObject({ quarter: 1, quarterInHizb: 1 });
    expect(STRUCTURE.divisionsOfVerse(ref('2:26'))).toMatchObject({ quarter: 2, quarterInHizb: 2 });
  });

  it('the second half of a hizb starts with its third quarter', () => {
    expect(STRUCTURE.divisionsOfVerse(ref('2:43'))).toMatchObject({ halfInHizb: 1 });
    expect(STRUCTURE.divisionsOfVerse(ref('2:44'))).toMatchObject({
      quarterInHizb: 3,
      halfInHizb: 2,
    });
    expect(STRUCTURE.divisionsOfVerse(ref('2:74'))).toMatchObject({
      hizb: 1,
      quarterInHizb: 4,
      halfInHizb: 2,
    });
  });

  it('the last verse is in juz 30, hizb 60, quarter 240', () => {
    expect(STRUCTURE.divisionsOfVerse(ref('114:6'))).toEqual({
      juz: 30,
      hizb: 60,
      quarter: 240,
      quarterInHizb: 4,
      halfInHizb: 2,
    });
  });

  it('agrees with hizbOfVerse and juzOfVerse for every verse', () => {
    for (const info of STRUCTURE.surahs) {
      for (let verse = 1; verse <= info.verseCount; verse += 1) {
        const verseRef = { surah: info.surah, verse };
        const divisions = STRUCTURE.divisionsOfVerse(verseRef);
        expect(divisions.hizb).toBe(STRUCTURE.hizbOfVerse(verseRef));
        expect(divisions.juz).toBe(STRUCTURE.juzOfVerse(verseRef));
        expect(divisions.quarter).toBe(
          (divisions.hizb - 1) * QUARTERS_PER_HIZB + divisions.quarterInHizb,
        );
      }
    }
  });

  it.each([
    { surah: 0, verse: 1 },
    { surah: 1, verse: 8 },
    { surah: 1, verse: 0 },
    { surah: 2, verse: 1.5 },
  ])('a verse that does not exist (%p) is refused', (invalid) => {
    expect(() => STRUCTURE.divisionsOfVerse(invalid)).toThrow(RangeError);
    expect(() => STRUCTURE.quarterOfVerse(invalid)).toThrow(RangeError);
  });
});

describe('Divisions of a page — those of its first verse', () => {
  it('page 1 is in quarter 1; page 604 in quarter 240', () => {
    expect(STRUCTURE.divisionsOfPage(1)).toMatchObject({ quarter: 1, hizb: 1, juz: 1 });
    expect(STRUCTURE.divisionsOfPage(604)).toMatchObject({ quarter: 240, hizb: 60, juz: 30 });
  });

  it('agrees with hizbOfPage and juzOfPage on every page', () => {
    for (let page = 1; page <= 604; page += 1) {
      const divisions = STRUCTURE.divisionsOfPage(page);
      expect(divisions.hizb).toBe(STRUCTURE.hizbOfPage(page));
      expect(divisions.juz).toBe(STRUCTURE.juzOfPage(page));
    }
  });

  it.each([0, 605, 1.5, Number.NaN])('page %p does not exist', (page) => {
    expect(() => STRUCTURE.divisionsOfPage(page)).toThrow(RangeError);
    expect(() => STRUCTURE.divisionStartsOnPage(page)).toThrow(RangeError);
    expect(() => STRUCTURE.hizbProgressAfterPage(page)).toThrow(RangeError);
  });
});

describe('Division start — what the margin of the mushaf names: juz, hizb, ¼, ½, ¾', () => {
  it('quarter 1 starts juz 1 (a juz start is also a hizb start)', () => {
    expect(STRUCTURE.quarterStart(1)).toEqual({
      quarter: 1,
      verse: { surah: 1, verse: 1 },
      juz: 1,
      hizb: 1,
      quarterInHizb: 1,
      mark: 'juz',
    });
  });

  it('quarters 2, 3 and 4 of a hizb are marked ¼, ½ and ¾', () => {
    expect(STRUCTURE.quarterStart(2).mark).toBe('quarter');
    expect(STRUCTURE.quarterStart(3).mark).toBe('half');
    expect(STRUCTURE.quarterStart(4).mark).toBe('threeQuarters');
  });

  it('the first quarter of an even hizb is marked hizb, not juz', () => {
    expect(STRUCTURE.quarterStart(5)).toMatchObject({ hizb: 2, juz: 1, mark: 'hizb' });
    expect(STRUCTURE.quarterStart(9)).toMatchObject({ hizb: 3, juz: 2, mark: 'juz' });
  });

  it('the marks of the 240 quarters: 30 juz, 30 hizb, 60 of each other mark', () => {
    const marks = Array.from({ length: 240 }, (_, index) => STRUCTURE.quarterStart(index + 1).mark);
    const count = (mark: string): number => marks.filter((value) => value === mark).length;
    expect([
      count('juz'),
      count('hizb'),
      count('quarter'),
      count('half'),
      count('threeQuarters'),
    ]).toEqual([30, 30, 60, 60, 60]);
  });

  it.each([0, 241, -1, 2.5, Number.NaN])('quarter %p does not exist', (quarter) => {
    expect(() => STRUCTURE.quarterStart(quarter)).toThrow(RangeError);
    expect(() => assertQuarterNumber(quarter)).toThrow(RangeError);
  });
});

describe('Division starts on a page — the quarters whose first verse is on the page', () => {
  it('page 1 holds the start of juz 1 only', () => {
    expect(STRUCTURE.divisionStartsOnPage(1).map((start) => start.mark)).toEqual(['juz']);
  });

  it('page 2 holds no start', () => {
    expect(STRUCTURE.divisionStartsOnPage(2)).toEqual([]);
  });

  it('the page of 2:26 holds the start of quarter 2', () => {
    const page = STRUCTURE.pageOfVerse(ref('2:26'));
    expect(STRUCTURE.divisionStartsOnPage(page).map((start) => start.quarter)).toEqual([2]);
  });

  it('every quarter start is listed on exactly one page, in order', () => {
    const listed: number[] = [];
    for (let page = 1; page <= 604; page += 1) {
      for (const start of STRUCTURE.divisionStartsOnPage(page)) {
        expect(STRUCTURE.pageOfVerse(start.verse)).toBe(page);
        listed.push(start.quarter);
      }
    }
    expect(listed).toEqual(Array.from({ length: 240 }, (_, index) => index + 1));
  });
});

describe('Last passed mushaf marker — the margin marker a reader has passed at a position', () => {
  it('at 1:1 the reader has passed الجزء ١ (juz 1)', () => {
    expect(STRUCTURE.lastMarkerAtVerse(ref('1:1'))).toMatchObject({ mark: 'juz', juz: 1, hizb: 1 });
  });

  it('just before a quarter start, the marker is still the previous one', () => {
    expect(STRUCTURE.lastMarkerAtVerse(ref('2:25'))).toMatchObject({ mark: 'juz', quarter: 1 });
    expect(STRUCTURE.lastMarkerAtVerse(ref('2:26'))).toMatchObject({
      mark: 'quarter',
      hizb: 1,
      quarter: 2,
    });
  });

  it('gives ربع / نصف / ثلاثة أرباع الحزب with the number of the hizb they belong to', () => {
    expect(STRUCTURE.lastMarkerAtVerse(ref('2:50'))).toMatchObject({ mark: 'half', hizb: 1 });
    expect(STRUCTURE.lastMarkerAtVerse(ref('2:70'))).toMatchObject({
      mark: 'threeQuarters',
      hizb: 1,
    });
    expect(STRUCTURE.lastMarkerAtVerse(ref('2:80'))).toMatchObject({ mark: 'hizb', hizb: 2 });
  });

  it('a juz marker carries the juz number: الجزء ١٣ opens hizb 25', () => {
    expect(STRUCTURE.lastMarkerAtVerse(STRUCTURE.quarterStart(97).verse)).toMatchObject({
      mark: 'juz',
      juz: 13,
      hizb: 25,
    });
  });

  it('the last verse of the Quran has passed ثلاثة أرباع الحزب ٦٠', () => {
    expect(STRUCTURE.lastMarkerAtVerse(ref('114:6'))).toMatchObject({
      mark: 'threeQuarters',
      hizb: 60,
      quarter: 240,
    });
  });

  it('is the start of the quarter that holds the verse, for every verse', () => {
    for (const info of STRUCTURE.surahs) {
      for (let verse = 1; verse <= info.verseCount; verse += 1) {
        const verseRef = { surah: info.surah, verse };
        expect(STRUCTURE.lastMarkerAtVerse(verseRef)).toBe(
          STRUCTURE.quarterStart(STRUCTURE.quarterOfVerse(verseRef)),
        );
      }
    }
  });

  it('after a page, the marker is the last one passed by the end of the page', () => {
    for (const page of [1, 2, 3, 42, 293, 604]) {
      expect(STRUCTURE.lastMarkerAtPage(page)).toBe(
        STRUCTURE.lastMarkerAtVerse(STRUCTURE.lastVerseOfPage(page)),
      );
    }
    const pageOf226 = STRUCTURE.pageOfVerse(ref('2:26'));
    expect(STRUCTURE.lastMarkerAtPage(pageOf226)).toMatchObject({ mark: 'quarter', quarter: 2 });
  });

  it('a verse or a page that does not exist is refused', () => {
    expect(() => STRUCTURE.lastMarkerAtVerse({ surah: 1, verse: 8 })).toThrow(RangeError);
    expect(() => STRUCTURE.lastMarkerAtPage(605)).toThrow(RangeError);
    expect(() => STRUCTURE.lastMarkerAtPage(0)).toThrow(RangeError);
  });
});

describe('Next division start — the first quarter start after a verse', () => {
  it('after 1:1 comes quarter 2 at 2:26 (¼ of hizb 1)', () => {
    expect(STRUCTURE.nextDivisionStart(ref('1:1'))).toMatchObject({
      quarter: 2,
      verse: { surah: 2, verse: 26 },
      mark: 'quarter',
    });
  });

  it('from a quarter start, the next one is the following quarter, not itself', () => {
    expect(STRUCTURE.nextDivisionStart(ref('2:26'))?.quarter).toBe(3);
  });

  it('from the last verse of a hizb, the next start is the next hizb', () => {
    expect(STRUCTURE.nextDivisionStart(ref('2:74'))).toMatchObject({ quarter: 5, mark: 'hizb' });
  });

  it('inside the last quarter of the Quran there is no next start', () => {
    const lastStart = STRUCTURE.quarterStart(240).verse;
    expect(STRUCTURE.nextDivisionStart(lastStart)).toBeNull();
    expect(STRUCTURE.nextDivisionStart(ref('114:6'))).toBeNull();
  });

  it('a verse that does not exist is refused', () => {
    expect(() => STRUCTURE.nextDivisionStart({ surah: 115, verse: 1 })).toThrow(RangeError);
  });
});

describe('Progress inside the hizb — after reading up to and including a verse', () => {
  it('after 1:1, nothing of hizb 1 is complete', () => {
    expect(STRUCTURE.hizbProgressAfter(ref('1:1'))).toEqual({
      hizb: 1,
      quartersCompleted: 0,
      halvesCompleted: 0,
      hizbCompleted: false,
    });
  });

  it('the last verse of a quarter completes it', () => {
    expect(STRUCTURE.hizbProgressAfter(ref('2:25'))).toMatchObject({ quartersCompleted: 1 });
    expect(STRUCTURE.hizbProgressAfter(ref('2:26'))).toMatchObject({ quartersCompleted: 1 });
  });

  it('the last verse of the second quarter completes the first half', () => {
    expect(STRUCTURE.hizbProgressAfter(ref('2:42'))).toMatchObject({ halvesCompleted: 0 });
    expect(STRUCTURE.hizbProgressAfter(ref('2:43'))).toMatchObject({
      quartersCompleted: 2,
      halvesCompleted: 1,
    });
  });

  it('the last verse of a hizb completes it: 4 quarters, 2 halves', () => {
    expect(STRUCTURE.hizbProgressAfter(ref('2:74'))).toEqual({
      hizb: 1,
      quartersCompleted: 4,
      halvesCompleted: 2,
      hizbCompleted: true,
    });
    expect(STRUCTURE.hizbProgressAfter(ref('2:75'))).toMatchObject({
      hizb: 2,
      quartersCompleted: 0,
      hizbCompleted: false,
    });
  });

  it('the last verse of the Quran completes hizb 60', () => {
    expect(STRUCTURE.hizbProgressAfter(ref('114:6'))).toEqual({
      hizb: 60,
      quartersCompleted: 4,
      halvesCompleted: 2,
      hizbCompleted: true,
    });
  });

  it('after a page, the progress is the one after its last verse', () => {
    for (const page of [1, 2, 3, 42, 293, 603, 604]) {
      expect(STRUCTURE.hizbProgressAfterPage(page)).toEqual(
        STRUCTURE.hizbProgressAfter(STRUCTURE.lastVerseOfPage(page)),
      );
    }
    expect(STRUCTURE.hizbProgressAfterPage(604).hizbCompleted).toBe(true);
  });

  it('a verse that does not exist is refused', () => {
    expect(() => STRUCTURE.hizbProgressAfter({ surah: 1, verse: 8 })).toThrow(RangeError);
  });
});

describe('Structure data — the quarter list is checked, nothing is trusted', () => {
  it.each([
    ['239 quarters', { quarterStarts: STRUCTURE_DATA.quarterStarts.slice(0, 239) }],
    ['241 quarters', { quarterStarts: [...STRUCTURE_DATA.quarterStarts, '114:6'] }],
    ['quarter 1 not at 1:1', { quarterStarts: replaceAt(STRUCTURE_DATA.quarterStarts, 0, '1:2') }],
    [
      'two quarters out of order',
      { quarterStarts: replaceAt(STRUCTURE_DATA.quarterStarts, 1, '2:50') },
    ],
    ['a repeated quarter', { quarterStarts: replaceAt(STRUCTURE_DATA.quarterStarts, 2, '2:26') }],
    [
      'a quarter at a verse that does not exist',
      { quarterStarts: replaceAt(STRUCTURE_DATA.quarterStarts, 1, '1:8') },
    ],
    [
      'a hizb that does not start a quarter',
      { quarterStarts: replaceAt(STRUCTURE_DATA.quarterStarts, 4, '2:76') },
    ],
  ])('%s is refused', (_label, changes) => {
    expect(() => createQuranStructure(withStructureData(changes))).toThrow(RangeError);
  });

  it('a missing quarter list is refused', () => {
    const { quarterStarts: _ignored, ...withoutQuarters } = STRUCTURE_DATA;
    // Hand-made invalid data: the type says the list is there, the data does not have it.
    const invalid = withoutQuarters as unknown as typeof STRUCTURE_DATA;
    expect(() => createQuranStructure(invalid)).toThrow(RangeError);
  });
});
