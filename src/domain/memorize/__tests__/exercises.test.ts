import { isSameWordHeard, normalizeArabic } from '../../recognition';
import { MEMORIZE_CONFIG } from '../config';
import {
  buildContinuationExercise,
  buildGapExercise,
  buildWhichVerseExercise,
  judgeSpokenContinuation,
  spokenContinuationReached,
} from '../exercises';
import { createSeededRandom } from '../random';
import { surahText, surahWords, verseWords } from '../test-support/surahs';

const FATIHA = surahText(1);
const IKHLAS = surahText(112);
const RAHMAN = surahText(55);
const NAS_WORDS = surahWords(114);

function letters(word: string): number {
  return normalizeArabic(word).join('').length;
}

function sameText(first: readonly string[], second: readonly string[]): boolean {
  return normalizeArabic(first.join(' ')).join(' ') === normalizeArabic(second.join(' ')).join(' ');
}

describe('a gap to fill', () => {
  it('keeps the verse exactly as the data writes it, with one word to find', () => {
    const exercise = buildGapExercise(FATIHA, 5, createSeededRandom(1));
    expect(exercise.verse).toBe(5);
    expect(exercise.words).toEqual(verseWords(1, 5));
    expect(exercise.gapIndex).toBeGreaterThanOrEqual(0);
    expect(exercise.gapIndex).toBeLessThan(exercise.words.length);
  });

  it('offers the right word once among the choices, at the index it gives', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      for (let verse = 1; verse <= 7; verse += 1) {
        const exercise = buildGapExercise(FATIHA, verse, createSeededRandom(seed), NAS_WORDS);
        expect(exercise.choices).toHaveLength(MEMORIZE_CONFIG.choiceCount);
        const answer = exercise.words[exercise.gapIndex] ?? '';
        expect(exercise.choices[exercise.answer]).toBe(answer);
        const right = exercise.choices.filter((choice) => isSameWordHeard(choice, answer));
        expect(right).toHaveLength(1);
      }
    }
  });

  it('cuts the gap in a word of three letters or more when the verse has one', () => {
    for (let seed = 1; seed <= 30; seed += 1) {
      const exercise = buildGapExercise(FATIHA, 7, createSeededRandom(seed));
      expect(letters(exercise.words[exercise.gapIndex] ?? '')).toBeGreaterThanOrEqual(3);
    }
  });

  it('throws for a verse the surah does not have', () => {
    expect(() => buildGapExercise(FATIHA, 0, createSeededRandom(1))).toThrow(RangeError);
    expect(() => buildGapExercise(FATIHA, 8, createSeededRandom(1))).toThrow(RangeError);
  });
});

describe('the continuation of a verse', () => {
  it('shows the beginning of the verse and asks for the next words, as written', () => {
    const exercise = buildContinuationExercise(FATIHA, 7, createSeededRandom(1));
    expect(exercise).not.toBeNull();
    if (exercise === null) return;
    const words = verseWords(1, 7);
    expect(exercise.shown).toEqual(words.slice(0, exercise.shown.length));
    expect(exercise.rest).toEqual(
      words.slice(exercise.shown.length, exercise.shown.length + exercise.rest.length),
    );
  });

  it('asks for 2 to 4 words, fewer only when the verse has fewer left', () => {
    for (let verse = 1; verse <= RAHMAN.verses.length; verse += 1) {
      const exercise = buildContinuationExercise(RAHMAN, verse, createSeededRandom(verse));
      if (exercise === null) continue;
      const left = verseWords(55, verse).length - exercise.shown.length;
      expect(exercise.rest.length).toBeLessThanOrEqual(MEMORIZE_CONFIG.continuationMaxWords);
      expect(exercise.rest.length).toBe(Math.min(left, MEMORIZE_CONFIG.continuationMaxWords));
    }
    const long = buildContinuationExercise(FATIHA, 7, createSeededRandom(1));
    expect(long?.rest.length).toBeGreaterThanOrEqual(MEMORIZE_CONFIG.continuationMinWords);
    expect(long?.rest.length).toBeLessThanOrEqual(MEMORIZE_CONFIG.continuationMaxWords);
  });

  it('offers other choices of a length close to the answer, so its length does not give it away', () => {
    const exercise = buildContinuationExercise(surahText(2), 255, createSeededRandom(4));
    if (exercise === null) throw new Error('2:255 has many words');
    for (const choice of exercise.choices) {
      expect(Math.abs(choice.length - exercise.rest.length)).toBeLessThanOrEqual(1);
    }
  });

  it('offers the right rest once, the others being endings of other verses', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const exercise = buildContinuationExercise(FATIHA, 6, createSeededRandom(seed));
      if (exercise === null) throw new Error('6 has three words');
      expect(exercise.choices[exercise.answer]).toEqual(exercise.rest);
      expect(exercise.choices.filter((choice) => sameText(choice, exercise.rest))).toHaveLength(1);
      const allWords = surahWords(1);
      for (const choice of exercise.choices)
        for (const word of choice) expect(allWords).toContain(word);
    }
  });

  it('never offers twice the same ending, even in a surah of refrains (Ar-Rahman)', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const exercise = buildContinuationExercise(RAHMAN, 13, createSeededRandom(seed));
      if (exercise === null) throw new Error('55:13 has several words');
      const texts = exercise.choices.map((choice) => normalizeArabic(choice.join(' ')).join(' '));
      expect(new Set(texts).size).toBe(texts.length);
    }
  });

  it('offers fewer choices when the surah has fewer other endings, never fewer than two', () => {
    const exercise = buildContinuationExercise(IKHLAS, 3, createSeededRandom(2));
    expect(exercise?.choices.length).toBeGreaterThanOrEqual(2);
    expect(exercise?.choices.length).toBeLessThanOrEqual(MEMORIZE_CONFIG.choiceCount);
  });

  it('is null for a verse of one word, which has no continuation to give', () => {
    expect(buildContinuationExercise(RAHMAN, 1, createSeededRandom(1))).toBeNull();
  });
});

describe('the continuation said aloud', () => {
  const [shown, rest] = [verseWords(1, 7).slice(0, 3), verseWords(1, 7).slice(3)];

  it('is right when every word of the rest is heard, in order', () => {
    expect(judgeSpokenContinuation({ shown, rest }, normalizeArabic(rest.join(' ')))).toBe('right');
  });

  it('is still right when the reader first repeats the beginning shown', () => {
    const heard = normalizeArabic([...shown, ...rest].join(' '));
    expect(judgeSpokenContinuation({ shown, rest }, heard)).toBe('right');
  });

  it('is unsure, not wrong, while only a part of the rest is heard', () => {
    const heard = normalizeArabic(rest.slice(0, 2).join(' '));
    expect(judgeSpokenContinuation({ shown, rest }, heard)).toBe('unsure');
  });

  it('is unsure after a single clearly other word: the engine may have misheard', () => {
    expect(judgeSpokenContinuation({ shown, rest }, ['قال'])).toBe('unsure');
  });

  it('is wrong only when two clearly other words are heard and none of the rest', () => {
    const heard = normalizeArabic(verseWords(1, 5).join(' '));
    expect(judgeSpokenContinuation({ shown, rest }, heard)).toBe('wrong');
  });

  it('is unsure with nothing heard', () => {
    expect(judgeSpokenContinuation({ shown, rest }, [])).toBe('unsure');
  });

  describe('a wrong answer needs words of the Quran as evidence (D70, D78)', () => {
    const verse73 = { shown: verseWords(73, 1).slice(0, 1), rest: verseWords(73, 1).slice(1) };
    const quranWords = new Set(normalizeArabic(verseWords(1, 5).join(' ')));
    const isQuranWord = (word: string) => quranWords.has(normalizeArabic(word).join(' '));

    it('words the engine made up from what it misheard prove nothing: unsure, not wrong', () => {
      // Heard on the bench for « ٱلۡمُزَّمِّلُ » (alafasy 73:1, start of the audio clipped).
      expect(judgeSpokenContinuation(verse73, ['مُزًّى', 'مِنْهُ'], { isQuranWord })).toBe('unsure');
      // Heard for 83:1 on a telephone (faraj-210): « مِنْهُ قَرِّحِينَ ».
      expect(judgeSpokenContinuation(verse73, ['مِنْهُ', 'قَرِّحِينَ'], { isQuranWord })).toBe('unsure');
    });

    it('words of the Quran from another verse are still wrong', () => {
      const heard = normalizeArabic(verseWords(1, 5).join(' '));
      expect(judgeSpokenContinuation({ shown, rest }, heard, { isQuranWord })).toBe('wrong');
    });

    it('a word of the Quran under three letters proves nothing', () => {
      const short = (word: string) =>
        normalizeArabic(word).join('').length < 3 || isQuranWord(word);
      expect(judgeSpokenContinuation(verse73, ['لن', 'كم'], { isQuranWord: short })).toBe('unsure');
    });

    it('without the book of Quran words, every long enough word counts, as before', () => {
      expect(judgeSpokenContinuation(verse73, ['قَرِّحِينَ', 'صَحَائِفَ'])).toBe('wrong');
    });
  });
});

describe('which verse comes next', () => {
  it('asks for the verse after the one shown, among verses of the surah', () => {
    const exercise = buildWhichVerseExercise(FATIHA, 4, createSeededRandom(1));
    expect(exercise.after).toBe(3);
    expect(exercise.choices[exercise.answer]).toBe(4);
    expect(exercise.choices).toHaveLength(MEMORIZE_CONFIG.choiceCount);
    expect(new Set(exercise.choices).size).toBe(exercise.choices.length);
    for (const verse of exercise.choices) {
      expect(verse).toBeGreaterThanOrEqual(1);
      expect(verse).toBeLessThanOrEqual(7);
    }
  });

  it('asks for the opening verse when the verse is the first one', () => {
    const exercise = buildWhichVerseExercise(FATIHA, 1, createSeededRandom(1));
    expect(exercise.after).toBeNull();
    expect(exercise.choices[exercise.answer]).toBe(1);
  });

  it('never offers a verse whose text is the same as the answer (refrains)', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const exercise = buildWhichVerseExercise(RAHMAN, 13, createSeededRandom(seed));
      const texts = exercise.choices.map((verse) =>
        normalizeArabic(RAHMAN.verses[verse - 1] ?? '').join(' '),
      );
      expect(new Set(texts).size).toBe(texts.length);
    }
  });
});

describe('how far the continuation said aloud has come (the words leave the mist, D96)', () => {
  const [shown, rest] = [verseWords(1, 7).slice(0, 3), verseWords(1, 7).slice(3)];

  it('counts the words of the rest heard in order, and nothing before the first', () => {
    expect(spokenContinuationReached({ shown, rest }, [])).toBe(0);
    expect(
      spokenContinuationReached({ shown, rest }, normalizeArabic(rest.slice(0, 2).join(' '))),
    ).toBe(2);
  });

  it('skips the beginning said again, and a word out of order does not count', () => {
    const heard = normalizeArabic([...shown, rest[1] ?? '', rest[0] ?? ''].join(' '));
    expect(spokenContinuationReached({ shown, rest }, heard)).toBe(1);
  });

  it('reaches the whole rest exactly when the verdict is « right », never before', () => {
    const words = normalizeArabic(rest.join(' '));
    for (let count = 0; count <= words.length; count += 1) {
      const heard = words.slice(0, count);
      const reached = spokenContinuationReached({ shown, rest }, heard);
      expect(reached === rest.length).toBe(
        judgeSpokenContinuation({ shown, rest }, heard) === 'right',
      );
    }
  });
});
