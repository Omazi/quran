import { createQuranStructure } from '@/domain/quran';

import structureFile from '../../../../assets/data/structure.json';
import { readingPlace, surahFacts } from '../surah-facts';

const structure = createQuranStructure(structureFile);

describe('surahFacts: only what the mushaf data says', () => {
  it('gives Al-Kahf its names, place, verses and pages from structure.json', () => {
    expect(surahFacts(18, structure)).toEqual({
      surah: 18,
      nameArabic: 'الكهف',
      nameTransliterated: 'Al-Kahf',
      revelationPlace: 'meccan',
      verseCount: 110,
      firstPage: 293,
      lastPage: 304,
    });
  });

  it('gives a surah of one page the same first and last page (Al-Fatiha)', () => {
    const fatiha = surahFacts(1, structure);
    expect([fatiha.firstPage, fatiha.lastPage]).toEqual([1, 1]);
  });

  it('gives a Medinan surah its place (Al-Baqarah)', () => {
    expect(surahFacts(2, structure).revelationPlace).toBe('medinan');
  });

  it('ends on the last page of the mushaf for the last surah', () => {
    expect(surahFacts(114, structure).lastPage).toBe(604);
  });

  it.each([0, 115])('refuses surah %s', (surah) => {
    expect(() => surahFacts(surah, structure)).toThrow(RangeError);
  });
});

describe('readingPlace: where the reader opens for a verse', () => {
  it('opens the page of the verse and brings the verse to the reading line', () => {
    expect(readingPlace({ surah: 18, verse: 10 }, structure)).toEqual({
      page: 294,
      landingVerse: { surah: 18, verse: 10 },
    });
  });

  it('opens a page at its top when the verse starts the page', () => {
    const first = structure.firstVerseOfPage(294);
    expect(readingPlace(first, structure)).toEqual({ page: 294, landingVerse: null });
  });

  it('opens a surah that starts its page at the top: its title stays in view (Al-Ikhlas)', () => {
    // structure.json: page 604 starts at 112:1.
    expect(readingPlace({ surah: 112, verse: 1 }, structure)).toEqual({
      page: 604,
      landingVerse: null,
    });
  });

  it('brings verse 1 of a surah that starts mid-page to the reading line (Al-Kahf)', () => {
    // structure.json: page 293 starts at 17:105, Al-Kahf begins lower on that page.
    expect(readingPlace({ surah: 18, verse: 1 }, structure)).toEqual({
      page: 293,
      landingVerse: { surah: 18, verse: 1 },
    });
  });

  it('refuses a verse that does not exist', () => {
    expect(() => readingPlace({ surah: 18, verse: 111 }, structure)).toThrow();
  });
});
