import uthmani from '../../../../assets/data/verses/uthmani.json';

import type { VerseRef } from '@/domain/quran';

import { previousVerse, stepWord } from '../word-steps';

const verses: Readonly<Record<string, readonly string[]>> = uthmani;
const textOf = ({ surah, verse }: VerseRef): string => {
  const text = verses[String(surah)]?.[verse - 1];
  if (text === undefined) throw new RangeError(`No verse ${surah}:${verse}`);
  return text;
};

describe('the word before and after, in the sheet of a tapped word', () => {
  it('moves inside a verse', () => {
    expect(stepWord({ surah: 1, verse: 1, word: 1 }, 'next', textOf)).toEqual({
      surah: 1,
      verse: 1,
      word: 2,
    });
    expect(stepWord({ surah: 1, verse: 1, word: 1 }, 'previous', textOf)).toEqual({
      surah: 1,
      verse: 1,
      word: 0,
    });
  });

  it('goes on to the next verse, and back to the last word of the verse before', () => {
    expect(stepWord({ surah: 1, verse: 1, word: 3 }, 'next', textOf)).toEqual({
      surah: 1,
      verse: 2,
      word: 0,
    });
    expect(stepWord({ surah: 1, verse: 2, word: 0 }, 'previous', textOf)).toEqual({
      surah: 1,
      verse: 1,
      word: 3,
    });
  });

  it('crosses from one surah to the next and back', () => {
    expect(stepWord({ surah: 2, verse: 1, word: 0 }, 'previous', textOf)).toEqual({
      surah: 1,
      verse: 7,
      word: 8,
    });
    expect(previousVerse({ surah: 2, verse: 1 })).toEqual({ surah: 1, verse: 7 });
  });

  it('stops at the first and the last word of the Quran', () => {
    expect(stepWord({ surah: 1, verse: 1, word: 0 }, 'previous', textOf)).toBeNull();
    expect(stepWord({ surah: 114, verse: 6, word: 2 }, 'next', textOf)).toBeNull();
    expect(previousVerse({ surah: 1, verse: 1 })).toBeNull();
  });

  it('refuses a word that is not in its verse', () => {
    expect(() => stepWord({ surah: 1, verse: 1, word: 4 }, 'next', textOf)).toThrow(RangeError);
    expect(() => stepWord({ surah: 1, verse: 1, word: -1 }, 'next', textOf)).toThrow(RangeError);
  });
});
