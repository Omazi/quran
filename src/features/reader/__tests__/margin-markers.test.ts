import { quranStructure } from '@/data/quran';

import { lineMiddleAt, markersInParagraph } from '../margin-markers';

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
