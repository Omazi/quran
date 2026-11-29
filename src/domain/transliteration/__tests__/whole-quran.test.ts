import { splitVerseWords } from '../../quran';
import { SPELLING_SCHEMES, transliterateVerse } from '..';
import { everyVerse } from '../test-support/uthmani';

/** Words of the Uthmani text (assets/data, version 0.18 of the Complexe). */
const QURAN_WORDS = 77_430;
const QURAN_VERSES = 6_236;

/** What a Latin word may hold: plain letters, the vowels and dotted letters of the two spellings,
 * ‘ and ’, a hyphen, a space (between letter names). No capital, no Arabic, no internal symbol. */
const LATIN_WORD = /^[a-zâêîûāēīūḍḥṣṭẓ‘’ -]+$/;

describe('rule: one Latin word for each Arabic word, over the whole Quran', () => {
  const verses = everyVerse();

  it('reads every verse of the text', () => {
    expect(verses).toHaveLength(QURAN_VERSES);
  });

  it.each(SPELLING_SCHEMES)(
    'gives %s exactly as many words as the Arabic, verse by verse',
    (scheme) => {
      let arabicWords = 0;
      let latinWords = 0;
      const mismatches: string[] = [];
      const badWords: string[] = [];
      for (const { text, ref } of verses) {
        const arabic = splitVerseWords(text);
        const latin = transliterateVerse(text, ref, scheme);
        arabicWords += arabic.length;
        latinWords += latin.length;
        if (latin.length !== arabic.length) mismatches.push(`${ref.surah}:${ref.verse}`);
        latin.forEach((word, index) => {
          const isClean =
            LATIN_WORD.test(word.text) && !word.text.startsWith(' ') && !word.text.endsWith(' ');
          if (!isClean) badWords.push(`${ref.surah}:${ref.verse}#${index} "${word.text}"`);
        });
      }
      expect(mismatches).toEqual([]);
      expect(badWords).toEqual([]);
      expect(arabicWords).toBe(QURAN_WORDS);
      expect(latinWords).toBe(QURAN_WORDS);
    },
  );
});
