/**
 * `assets/recognition/quran-words.json` (D70): the normalised spelling of every word of the two texts the
 * app ships, the Uthmani and the simple (imla'i) one, sorted. Generated from them and checked here:
 *
 *   WRITE_QURAN_WORDS=1 npx jest src/data/quran/__tests__/quran-words
 */
import imlaei from '../../../../assets/data/verses/imlaei.json';
import words from '../../../../assets/recognition/quran-words.json';
import uthmani from '../../../../assets/data/verses/uthmani.json';
import { normalizeArabic } from '@/domain/recognition';

import { isQuranWord } from '../quran-words';

type Verses = Readonly<Record<string, readonly string[]>>;

function wordsOf(...texts: Verses[]): string[] {
  const keys = new Set<string>();
  for (const text of texts) {
    for (const verses of Object.values(text)) {
      for (const verse of verses) for (const key of normalizeArabic(verse)) keys.add(key);
    }
  }
  return [...keys].sort();
}

describe('the words of the Quran', () => {
  it('are every word of both texts, as normalizeArabic spells them', () => {
    const expected = wordsOf(uthmani as unknown as Verses, imlaei as unknown as Verses);
    if (process.env.WRITE_QURAN_WORDS === '1') {
      jest
        .requireActual<{ writeFileSync(p: string, d: string): void }>('fs')
        .writeFileSync('assets/recognition/quran-words.json', `${JSON.stringify(expected)}\n`);
    }
    expect(words).toEqual(expected);
  });

  it('tell a word of the Quran from one the engine made up', () => {
    expect(isQuranWord('فَسَبِّحْ')).toBe(true);
    expect(isQuranWord('وَزَنُوا')).toBe(true);
    expect(isQuranWord('مَوْوَزَانٌ')).toBe(false);
    expect(isQuranWord('يُدَكَّلُوا')).toBe(false);
  });
});
