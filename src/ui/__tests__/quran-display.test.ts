import {
  AMIRI_QURAN_SUBSTITUTIONS,
  END_OF_AYAH,
  quranDisplayText,
  quranVerseMark,
  SAJDA_LINE,
} from '../quran-display';

const hex = (text: string) => [...text].map((c) => c.codePointAt(0)?.toString(16).padStart(4, '0'));

describe('quranDisplayText — the signs of the stored text, as Amiri Quran draws them (D52)', () => {
  it('leaves a text without any of these signs exactly as it is', () => {
    const basmala = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
    expect(quranDisplayText(basmala)).toBe(basmala);
    expect(quranDisplayText('')).toBe('');
  });

  it('draws the three open tanwin of the publisher with the open tanwin of Unicode', () => {
    // U+0657, U+065E, U+0656 carry the open tanwin in the King Fahd text (docs/DATA_SOURCES.md).
    expect(quranDisplayText('هُدٗى')).toBe('هُدࣰى');
    expect(quranDisplayText('رَءُوفٞ')).toBe('رَءُوفࣱ');
    expect(quranDisplayText('بَعۡضٖ')).toBe('بَعۡضࣲ');
  });

  it('draws the imala of 11:41 as the filled dot below that the publisher prints', () => {
    expect(hex(quranDisplayText('مَجۡر۪ىٰهَا'))).toEqual(hex('مَجۡرٜىٰهَا'));
  });

  it('changes one character for one character: the same length, the same places', () => {
    const verse = 'إِنَّ ٱللَّهَ بِٱلنَّاسِ لَرَءُوفٞ رَّحِيمٞ';
    const shown = quranDisplayText(verse);
    expect(shown).toHaveLength(verse.length);
    expect(shown.split(' ')).toHaveLength(verse.split(' ').length);
  });

  it('keeps the regular tanwin, which Amiri Quran draws as the publisher does', () => {
    expect(quranDisplayText('عَلِيمًا رَحِيمٌ بِعَذَابٍ')).toBe('عَلِيمًا رَحِيمٌ بِعَذَابٍ');
  });

  it('leaves out the line over a word of prostration, which Amiri Quran would draw on the line above', () => {
    // 13:15 «يَسۡجُدُۤ». Amiri Quran draws U+06E4 as a small madda (a sign of length), and its
    // overline (U+0305) floats 1.6 em high, where it reads as underlining the words of the line
    // above (web render of page 293, 17:107). Nothing is better than a sign on the wrong words.
    expect(quranDisplayText('يَسۡجُدُۤ')).toBe('يَسۡجُدُ');
    expect(quranDisplayText('يَسۡجُدُونَۤ۩')).toBe('يَسۡجُدُونَ۩');
    expect(quranDisplayText('وَلِلَّهِۤ يَسۡجُدُ')).not.toContain(SAJDA_LINE);
  });

  it('keeps the sign of prostration ۩, which Amiri Quran draws', () => {
    expect(quranDisplayText('ٱلۡأٓصَالِ۩')).toBe('ٱلۡأٓصَالِ۩');
  });

  it('only substitutes code points that the stored text uses with the publisher’s meaning', () => {
    expect(Object.keys(AMIRI_QURAN_SUBSTITUTIONS).sort()).toEqual(['ٖ', 'ٗ', 'ٞ', '۪'].sort());
  });
});

describe('quranVerseMark — the ornate number that ends a verse', () => {
  it('puts the end-of-ayah sign before the Arabic-Indic number: Amiri Quran draws it around them', () => {
    expect(quranVerseMark(7)).toBe(`${END_OF_AYAH}٧`);
    expect(quranVerseMark(286)).toBe(`${END_OF_AYAH}٢٨٦`);
    expect(END_OF_AYAH).toBe('۝');
  });

  it.each([0, -1, 1.5, Number.NaN])('refuses %p, which is not a verse number', (verse) => {
    expect(() => quranVerseMark(verse)).toThrow(RangeError);
  });
});
