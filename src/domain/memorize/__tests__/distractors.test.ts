import { isClearlyOtherWord, isSameWordHeard, normalizeArabic } from '../../recognition';
import { pickDistractorWords } from '../distractors';
import { createSeededRandom } from '../random';
import { surahWords, verseWords } from '../test-support/surahs';

const FATIHA = surahWords(1);
const IKHLAS = surahWords(112);
const NAS = surahWords(114);

/** The normalised spelling writes the article ءل (alif becomes hamza). */
function hasArticle(word: string): boolean {
  return normalizeArabic(word)[0]?.startsWith('ءل') ?? false;
}

function letters(word: string): number {
  return normalizeArabic(word).join('').length;
}

describe('distractor words for a gap', () => {
  it('gives the number of words asked for', () => {
    const answer = verseWords(1, 5)[1] ?? '';
    const words = pickDistractorWords({
      answer,
      sameSurah: FATIHA,
      count: 3,
      random: createSeededRandom(1),
    });
    expect(words).toHaveLength(3);
  });

  it('only gives words clearly other than the answer, so a right answer is never refused', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      for (const answer of FATIHA) {
        const words = pickDistractorWords({
          answer,
          sameSurah: FATIHA,
          elsewhere: NAS,
          count: 3,
          random: createSeededRandom(seed),
        });
        for (const word of words) {
          expect(isSameWordHeard(word, answer)).toBe(false);
          expect(isClearlyOtherWord(word, answer)).toBe(true);
        }
      }
    }
  });

  it('never gives the same word twice, even when the surah repeats it', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const words = pickDistractorWords({
        answer: verseWords(1, 2)[0] ?? '',
        sameSurah: FATIHA,
        count: 3,
        random: createSeededRandom(seed),
      });
      const keys = words.map((word) => normalizeArabic(word).join(''));
      expect(new Set(keys).size).toBe(words.length);
    }
  });

  it('only gives words of the Quran text it was handed, exactly as written', () => {
    const words = pickDistractorWords({
      answer: IKHLAS[0] ?? '',
      sameSurah: IKHLAS,
      elsewhere: NAS,
      count: 3,
      random: createSeededRandom(7),
    });
    for (const word of words) expect([...IKHLAS, ...NAS]).toContain(word);
  });

  it('takes the words of the same surah first', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const words = pickDistractorWords({
        answer: verseWords(1, 6)[2] ?? '',
        sameSurah: FATIHA,
        elsewhere: NAS,
        count: 3,
        random: createSeededRandom(seed),
      });
      for (const word of words) expect(FATIHA).toContain(word);
    }
  });

  it('goes elsewhere, at a close length, before taking words of the surah of any length', () => {
    // The first verse of Al-Ikhlas alone has two words of a length close to ٱلصَّمَدُ.
    const answer = verseWords(112, 2)[1] ?? '';
    const words = pickDistractorWords({
      answer,
      sameSurah: [...verseWords(112, 1), answer],
      elsewhere: NAS,
      count: 3,
      random: createSeededRandom(3),
    });
    expect(words.filter((word) => NAS.includes(word))).toHaveLength(1);
    for (const word of words)
      expect(Math.abs(letters(word) - letters(answer))).toBeLessThanOrEqual(2);
  });

  it('prefers words of a length close to the answer', () => {
    const answer = verseWords(1, 6)[2] ?? ''; // ٱلۡمُسۡتَقِيمَ, a long word
    for (let seed = 1; seed <= 20; seed += 1) {
      const words = pickDistractorWords({
        answer,
        sameSurah: FATIHA,
        count: 3,
        random: createSeededRandom(seed),
      });
      for (const word of words)
        expect(Math.abs(letters(word) - letters(answer))).toBeLessThanOrEqual(2);
    }
  });

  it('prefers words of the same form: with the article when the answer has it', () => {
    const answer = verseWords(1, 2)[3] ?? ''; // ٱلۡعَٰلَمِينَ
    for (let seed = 1; seed <= 20; seed += 1) {
      const words = pickDistractorWords({
        answer,
        sameSurah: FATIHA,
        count: 3,
        random: createSeededRandom(seed),
      });
      for (const word of words) expect(hasArticle(word)).toBe(true);
    }
  });

  it('gives the same words for the same random source, and varies with it', () => {
    const request = { answer: FATIHA[1] ?? '', sameSurah: FATIHA, count: 3 };
    const first = pickDistractorWords({ ...request, random: createSeededRandom(42) });
    const again = pickDistractorWords({ ...request, random: createSeededRandom(42) });
    expect(again).toEqual(first);
    const picks = new Set<string>();
    for (let seed = 1; seed <= 20; seed += 1) {
      picks.add(pickDistractorWords({ ...request, random: createSeededRandom(seed) }).join(' '));
    }
    expect(picks.size).toBeGreaterThan(1);
  });

  it('throws when the words handed over cannot give enough distractors', () => {
    expect(() =>
      pickDistractorWords({
        answer: IKHLAS[0] ?? '',
        sameSurah: IKHLAS.slice(0, 2),
        count: 3,
        random: createSeededRandom(1),
      }),
    ).toThrow(RangeError);
  });

  it('throws for a count under one', () => {
    expect(() =>
      pickDistractorWords({
        answer: FATIHA[0] ?? '',
        sameSurah: FATIHA,
        count: 0,
        random: Math.random,
      }),
    ).toThrow(RangeError);
  });
});
