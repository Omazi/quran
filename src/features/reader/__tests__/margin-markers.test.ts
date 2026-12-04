import { quranStructure } from '@/data/quran';

import { lineMiddleAt, markersInParagraph, sajdaMarkersInParagraph } from '../margin-markers';

describe('markersInParagraph: the verses of a paragraph that open a quarter of hizb', () => {
  it('finds 12:77 on page 244 with the number of characters written before it', () => {
    const starts = quranStructure.divisionStartsOnPage(244);
    expect(starts.map((start) => start.mark)).toEqual(['quarter']);
    const verses = [
      { surah: 12, verse: 75, written: 'aaaa ۝ ' },
      { surah: 12, verse: 76, written: 'bbbbbb ۝ ' },
      { surah: 12, verse: 77, written: 'cc ۝ ' },
    ];
    expect(markersInParagraph(starts, verses)).toEqual([{ start: starts[0], offset: 16 }]);
  });

  it('finds nothing in a paragraph without a marker', () => {
    const starts = quranStructure.divisionStartsOnPage(244);
    expect(markersInParagraph(starts, [{ surah: 12, verse: 78, written: 'x' }])).toEqual([]);
  });
});

describe('lineMiddleAt: the line where a character falls', () => {
  const lines = [
    { text: 'abcde ', y: 0, height: 40 },
    { text: 'fgh ', y: 40, height: 40 },
  ];

  it('is the middle of the line that holds the character', () => {
    expect(lineMiddleAt(lines, 0)).toBe(20);
    expect(lineMiddleAt(lines, 5)).toBe(20);
    expect(lineMiddleAt(lines, 6)).toBe(60);
  });

  it('is null past the last line, and refuses a negative offset', () => {
    expect(lineMiddleAt(lines, 10)).toBeNull();
    expect(() => lineMiddleAt(lines, -1)).toThrow(RangeError);
  });
});

describe('sajdaMarkersInParagraph: the verses of prostration of a paragraph (D104)', () => {
  const sajdaVerse = { surah: 16, verse: 50 };

  it('places 16:50 at its sign ۩, the last sign of its text, not at the start of the verse', () => {
    const verses = [
      { surah: 16, verse: 49, written: 'aaa ۝ ' },
      { surah: 16, verse: 50, written: 'bb۩ ۝ ' },
    ];
    expect(sajdaMarkersInParagraph([sajdaVerse], verses)).toEqual([{ ref: sajdaVerse, offset: 8 }]);
  });

  it('falls back to the start of the verse when its sign is missing: the marker still shows', () => {
    const verses = [
      { surah: 16, verse: 49, written: 'aaa ۝ ' },
      { surah: 16, verse: 50, written: 'bb ۝ ' },
    ];
    expect(sajdaMarkersInParagraph([sajdaVerse], verses)).toEqual([{ ref: sajdaVerse, offset: 6 }]);
  });

  it('finds nothing when no verse of the paragraph is a verse of prostration', () => {
    const verses = [{ surah: 16, verse: 51, written: 'cc۩ ۝ ' }];
    expect(sajdaMarkersInParagraph([sajdaVerse], verses)).toEqual([]);
  });
});
