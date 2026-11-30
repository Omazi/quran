import { createVerseIndex } from '../../recognition';
import { IMLAEI_SAMPLE } from '../../recognition/__fixtures__/imlaei-sample';
import { UTHMANI_SAMPLE } from '../../recognition/__fixtures__/uthmani-sample';
import {
  AUDIO_CHECK,
  audioCheckCandidates,
  decideByAudio,
  followUpCandidates,
  heldText,
  letterCount,
  minLettersFor,
  passageWords,
  wholeQuranText,
  type AudioCheckCandidate,
  type AudioCheckThresholds,
} from '../audio-check';
import { createQuranLetters, lettersOf } from '../quran-letters';
import type { HeldReading } from '../types';

const index = createVerseIndex(UTHMANI_SAMPLE);
const verseCount = (surah: number) => UTHMANI_SAMPLE.filter((v) => v.surah === surah).length;
const imlaei = ({ surah, verse }: { surah: number; verse: number }) =>
  IMLAEI_SAMPLE.find((v) => v.surah === surah && v.verse === verse)?.text;

const SURAH_112 = 'قُلْ هُوَ اللَّهُ أَحَدٌ اللَّهُ الصَّمَدُ لَمْ يَلِدْ وَلَمْ يُولَدْ';
/** 112 as an ordinary reader's free reading may come out: the search is not sure of it. */
const MISHEARD_112 = 'قَالُوا هُوَ اللَّهُ أَحَدٌ اللَّهُ الصَّمَدُ';

function reading(text: string, cost: number, extra: Partial<HeldReading> = {}): HeldReading {
  return { text, cost, letters: letterCount(text), freeLetters: 0, abandoned: false, ...extra };
}

function candidate(surah: number, from: number, to: number): AudioCheckCandidate {
  const ref = (verse: number) => ({ surah, verse, word: 1 });
  return {
    passage: { start: ref(from), end: ref(to), score: 0.5, confidence: 0.5 },
    first: { surah, verse: from },
    last: { surah, verse: to },
  };
}

describe('audioCheckCandidates', () => {
  it('proposes the passages the search ranks, a verse around each, none overlapping', () => {
    const candidates = audioCheckCandidates(index, MISHEARD_112.split(' '), verseCount);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.length).toBeLessThanOrEqual(AUDIO_CHECK.maxCandidates);
    const first = candidates[0]!;
    expect(first.first.surah).toBe(112);
    expect(first.first.verse).toBe(1);
    expect(first.last.verse).toBeLessThanOrEqual(4);
    for (const [i, a] of candidates.entries()) {
      for (const b of candidates.slice(i + 1)) {
        const apart =
          a.last.surah * 1000 + a.last.verse < b.first.surah * 1000 + b.first.verse ||
          b.last.surah * 1000 + b.last.verse < a.first.surah * 1000 + a.first.verse;
        expect(apart).toBe(true);
      }
    }
  });

  it('proposes nothing for too few words', () => {
    expect(audioCheckCandidates(index, ['قُلْ'], verseCount)).toEqual([]);
  });
});

describe('heldText', () => {
  it('writes the opening formulas, then one line per verse, in imla’i spelling', () => {
    const text = heldText(candidate(112, 1, 2), imlaei);
    const lines = text.split('\n');
    expect(lines.slice(0, AUDIO_CHECK.formulas.length)).toEqual(
      AUDIO_CHECK.formulas.map((f) => `formula ${f}`),
    );
    expect(lines.slice(AUDIO_CHECK.formulas.length)).toEqual([
      `112 1 ${imlaei({ surah: 112, verse: 1 })}`,
      `112 2 ${imlaei({ surah: 112, verse: 2 })}`,
    ]);
  });

  it('stops at the end of the surah', () => {
    const lines = heldText(candidate(112, 3, 9), imlaei).split('\n');
    expect(lines.filter((line) => line.startsWith('112 '))).toHaveLength(2);
  });
});

describe('letters', () => {
  it('counts Arabic letters only, as the native side does', () => {
    expect(letterCount('قُلْ هُوَ')).toBe(4);
    expect(minLettersFor('قُلْ هُوَ اللَّهُ أَحَدٌ')).toBe(Math.floor(11 * AUDIO_CHECK.minLetterShare));
  });

  it('leaves out the free words at the start of a reading', () => {
    expect(passageWords(reading('قَالُوا أَحَدٌ اللَّهُ', 3, { freeLetters: 5 }))).toEqual(['أَحَدٌ', 'اللَّهُ']);
  });
});

describe('decideByAudio', () => {
  const right = candidate(112, 1, 4);
  const other = candidate(113, 1, 5);

  it('names the cheap passage when every other one costs far more', () => {
    const decision = decideByAudio(
      index,
      [right, other],
      [reading(SURAH_112, 4), reading('قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', 80)],
      MISHEARD_112,
    );
    expect(decision.status).toBe('found');
    if (decision.status !== 'found') return;
    expect(decision.candidate).toBe(right);
    expect(decision.result.status).toBe('found');
    expect(decision.result.candidates[0]?.start).toMatchObject({ surah: 112, verse: 1 });
  });

  it('is unsure when another passage costs nearly as little', () => {
    const decision = decideByAudio(
      index,
      [right, other],
      [reading(SURAH_112, 4), reading('قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', 4 + AUDIO_CHECK.minLead - 1)],
      MISHEARD_112,
    );
    expect(decision.status).toBe('unsure');
  });

  it('is unsure when even the best reading had to be forced on the audio', () => {
    const heard = letterCount(MISHEARD_112);
    const tooMuch =
      AUDIO_CHECK.maxCostBase +
      Math.max(
        AUDIO_CHECK.maxCostPerLetter * heard,
        AUDIO_CHECK.maxCostPerPassageLetter * Math.min(heard, letterCount(SURAH_112)),
      );
    const decision = decideByAudio(index, [right], [reading(SURAH_112, tooMuch + 1)], MISHEARD_112);
    expect(decision.status).toBe('unsure');
  });

  it('counts a reading stopped early as far enough behind', () => {
    const decision = decideByAudio(
      index,
      [right, other],
      [reading(SURAH_112, 4), reading('', 44, { abandoned: true })],
      MISHEARD_112,
    );
    expect(decision.status).toBe('found');
  });

  it('is unsure when the words of the best reading are said in several places', () => {
    // "قُلْ أَعُوذُ بِرَبِّ" opens both 113 and 114: the reading cannot tell them apart.
    const decision = decideByAudio(index, [other], [reading('قُلْ أَعُوذُ بِرَبِّ', 1)], 'قُلْ أَعُوذُ بِرَبِّ');
    expect(decision.status).toBe('unsure');
  });

  it('is unsure when the reading names another place than its candidate', () => {
    const decision = decideByAudio(index, [other], [reading(SURAH_112, 1)], SURAH_112);
    expect(decision.status).toBe('unsure');
  });

  it('is unsure without readings for every candidate', () => {
    expect(decideByAudio(index, [right, other], [reading(SURAH_112, 1)], SURAH_112).status).toBe(
      'unsure',
    );
    expect(decideByAudio(index, [], [], SURAH_112).status).toBe('unsure');
  });
});

describe('decideByAudio with the letters of the Quran', () => {
  const letters = createQuranLetters(imlaei, verseCount, [
    ...new Set(IMLAEI_SAMPLE.map((v) => v.surah)),
  ]);
  const fatiha = candidate(1, 1, 3);

  it('names a passage too short for the word search when its letters are said nowhere else', () => {
    const words = 'رَبِّ الْعَالَمِينَ';
    const readings = [reading(words, 0)];
    // Two words: the word search wants three, so the letters decide.
    expect(decideByAudio(index, [fatiha], readings, words).status).toBe('unsure');
    const decision = decideByAudio(index, [fatiha], readings, words, AUDIO_CHECK, letters);
    expect(decision.status).toBe('found');
    if (decision.status !== 'found') return;
    expect(decision.result.status).toBe('found');
    expect(decision.result.candidates[0]).toMatchObject({
      start: { surah: 1, verse: 2 },
      end: { surah: 1, verse: 2 },
    });
  });

  it('skips an opening formula before the passage', () => {
    const words = 'أَعُوذُ بِاللَّهِ مِنَ الشَّيْطَانِ الرَّجِيمِ رَبِّ الْعَالَمِينَ';
    const readings = [reading(words, 0)];
    expect(decideByAudio(index, [fatiha], readings, words).status).toBe('unsure');
    const decision = decideByAudio(index, [fatiha], readings, words, AUDIO_CHECK, letters);
    expect(decision.status).toBe('found');
  });

  it('stays unsure when those letters are said in another place too', () => {
    // 1:1 ends with them, 1:3 is nothing else.
    const words = 'الرَّحْمَنِ الرَّحِيمِ';
    const decision = decideByAudio(
      index,
      [fatiha],
      [reading(words, 0)],
      words,
      AUDIO_CHECK,
      letters,
    );
    expect(decision.status).toBe('unsure');
  });

  it('stays unsure for too few letters, even said once', () => {
    const words = 'اللَّهُ الصَّمَدُ';
    expect(letters.placesOf('اللهالصمد')).toHaveLength(1);
    const decision = decideByAudio(
      index,
      [candidate(112, 1, 3)],
      [reading(words, 0)],
      words,
      AUDIO_CHECK,
      letters,
    );
    expect(decision.status).toBe('unsure');
  });
});

describe('decideByAudio, the cost allowed', () => {
  const right = candidate(112, 1, 4);

  it('allows more for a reading that holds more of the passage than was heard plainly', () => {
    // The free reading heard few letters plainly; the reading held to 112 explains 31 of them.
    const free = 'قَالُوا هُوَ اللَّهُ أَحَدٌ لَمْ يَلِدْ وَلَمْ يُولَدْ';
    const cost = AUDIO_CHECK.maxCostBase + AUDIO_CHECK.maxCostPerLetter * letterCount(free) + 5;
    const decision = decideByAudio(index, [right], [reading(SURAH_112, cost)], free);
    expect(cost).toBeLessThan(
      AUDIO_CHECK.maxCostBase + AUDIO_CHECK.maxCostPerPassageLetter * letterCount(free),
    );
    expect(decision.status).toBe('found');
  });

  it('allows no more than per letter heard for a reading shorter than what was heard', () => {
    const free = 'قَالُوا هُوَ اللَّهُ أَحَدٌ لَمْ يَلِدْ وَلَمْ يُولَدْ';
    const short = 'قُلْ هُوَ اللَّهُ أَحَدٌ';
    // Over the allowance per letter heard; under the one per letter of the passage of the
    // whole surah, which this short reading does not hold.
    const cost = AUDIO_CHECK.maxCostBase + AUDIO_CHECK.maxCostPerLetter * letterCount(free) + 1;
    expect(cost).toBeLessThan(
      AUDIO_CHECK.maxCostBase + AUDIO_CHECK.maxCostPerPassageLetter * letterCount(free),
    );
    expect(decideByAudio(index, [right], [reading(short, cost)], free).status).toBe('unsure');
  });
});

describe('the second chance', () => {
  it('holds a reading to the whole Quran: the formulas, then every verse', () => {
    const lines = wholeQuranText(imlaei, verseCount).split('\n');
    expect(lines[0]).toBe(`formula ${AUDIO_CHECK.formulas[0]}`);
    expect(lines).toContain(`112 4 ${imlaei({ surah: 112, verse: 4 })}`);
    expect(lines.filter((line) => line.startsWith('112 '))).toHaveLength(4);
  });

  it('proposes the passages of the whole-Quran reading not read already', () => {
    const fromWhole = reading(SURAH_112, 20);
    expect(followUpCandidates(index, fromWhole, [], verseCount)[0]?.first).toEqual({
      surah: 112,
      verse: 1,
    });
    expect(followUpCandidates(index, fromWhole, [candidate(112, 1, 4)], verseCount)).toEqual([]);
  });
});

describe('decideByAudio, the same words in several places', () => {
  const letters = createQuranLetters(imlaei, verseCount, [
    ...new Set(IMLAEI_SAMPLE.map((v) => v.surah)),
  ]);
  const EASE = 'إِنَّ مَعَ الْعُسْرِ يُسْرًا';
  const MERCY = 'الرَّحْمَنِ الرَّحِيمِ';
  /** Said six times in the sample's surah 55 (13, 16, 18, 21, 23, 25). */
  const FAVOURS = 'فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ';
  const FAVOURS_AT = [13, 16, 18, 21, 23, 25];

  it('lists every place where the cheap reading is said, when it is said in a few places', () => {
    const decision = decideByAudio(
      index,
      [candidate(55, 12, 14)],
      [reading(FAVOURS, 0)],
      FAVOURS,
      AUDIO_CHECK,
      letters,
    );
    expect(decision.status).toBe('tied');
    if (decision.status !== 'tied') return;
    expect(decision.result.status).toBe('ambiguous');
    expect(decision.result.tiedCount).toBe(FAVOURS_AT.length);
    expect(decision.result.candidates.map((c) => [c.start.verse, c.end.verse])).toEqual(
      FAVOURS_AT.map((verse) => [verse, verse]),
    );
  });

  it('lists them when other cheap readings are among those places', () => {
    const decision = decideByAudio(
      index,
      [candidate(55, 12, 14), candidate(55, 15, 17)],
      [reading(FAVOURS, 0), reading(FAVOURS, 1)],
      FAVOURS,
      AUDIO_CHECK,
      letters,
    );
    expect(decision.status).toBe('tied');
  });

  it('stays unsure when a reading nearly as cheap says something else', () => {
    const decision = decideByAudio(
      index,
      [candidate(55, 12, 14), candidate(112, 1, 4)],
      [reading(FAVOURS, 0), reading(SURAH_112, AUDIO_CHECK.minLead - 1)],
      FAVOURS,
      AUDIO_CHECK,
      letters,
    );
    expect(decision.status).toBe('unsure');
  });

  it('stays unsure when the places are more than the screen may list', () => {
    expect(letters.placesOf(lettersOf(FAVOURS))).toHaveLength(FAVOURS_AT.length);
    const decide = (tiedMaxPlaces: number) =>
      decideByAudio(
        index,
        [candidate(55, 12, 14)],
        [reading(FAVOURS, 0)],
        FAVOURS,
        { ...AUDIO_CHECK, tiedMaxPlaces },
        letters,
      ).status;
    expect(decide(FAVOURS_AT.length - 1)).toBe('unsure');
    expect(decide(FAVOURS_AT.length)).toBe('tied');
  });

  it('stays unsure when the cheapest reading had to be forced on the audio', () => {
    const decision = decideByAudio(
      index,
      [candidate(55, 12, 14)],
      [reading(FAVOURS, 500)],
      FAVOURS,
      AUDIO_CHECK,
      letters,
    );
    expect(decision.status).toBe('unsure');
  });

  it('stays unsure for too few letters', () => {
    const short = 'الْعُسْرِ يُسْرًا';
    const decision = decideByAudio(
      index,
      [candidate(94, 4, 6)],
      [reading(short, 0)],
      short,
      AUDIO_CHECK,
      letters,
    );
    expect(decision.status).toBe('unsure');
  });

  it('stays unsure for words of an opening formula', () => {
    // "الرحمن الرحيم" (1:1 and 1:3 in the sample) ends the basmala, said before any passage.
    expect(letters.placesOf(lettersOf(MERCY))).toHaveLength(2);
    const decision = decideByAudio(
      index,
      [candidate(1, 2, 4)],
      [reading(MERCY, 0)],
      MERCY,
      AUDIO_CHECK,
      letters,
    );
    expect(decision.status).toBe('unsure');
  });

  it('stays unsure without the letters of the Quran, or when the rule is off', () => {
    const decide = (thresholds: AudioCheckThresholds, withLetters: boolean) =>
      decideByAudio(
        index,
        [candidate(55, 12, 14)],
        [reading(FAVOURS, 0)],
        FAVOURS,
        thresholds,
        withLetters ? letters : undefined,
      ).status;
    expect(decide(AUDIO_CHECK, false)).toBe('unsure');
    expect(decide({ ...AUDIO_CHECK, tiedMaxPlaces: 0 }, true)).toBe('unsure');
  });

  it('stays unsure when the places are not where the cheap reading was held', () => {
    // A reading held to 112 cannot say 94's words: the places do not touch its candidate.
    const decision = decideByAudio(
      index,
      [candidate(112, 1, 4)],
      [reading(EASE, 0)],
      EASE,
      AUDIO_CHECK,
      letters,
    );
    expect(decision.status).toBe('unsure');
  });
});

describe('the audio check never names a passage forced on a few misheard words (D73)', () => {
  const right = candidate(112, 1, 4);
  const other = candidate(113, 1, 5);
  /** A free reading of 23 letters, too misheard to name anything (faraj-15's shape in the CI). */
  const MISHEARD = 'أَمْ لَا يَفْنَهُمْ خَلَقَّهُمْ لَكَ مَا';
  /** A short reading held to 112: 11 letters, four words that name 112:1 alone. */
  const SHORT_112 = 'قُلْ هُوَ اللَّهُ أَحَدٌ';
  const decideAt = (cost: number) =>
    decideByAudio(
      index,
      [right, other],
      [reading(SHORT_112, cost), reading('قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ', cost + 80)],
      MISHEARD,
    ).status;

  it('caps the cost of a reading at one per letter it holds, whatever the base allowance', () => {
    const letters = letterCount(SHORT_112);
    const heard = letterCount(MISHEARD);
    const allowedBefore =
      AUDIO_CHECK.maxCostBase +
      Math.max(
        AUDIO_CHECK.maxCostPerLetter * heard,
        AUDIO_CHECK.maxCostPerPassageLetter * Math.min(heard, letters),
      );
    // Under the allowances of D49 and D50 (what announced it before D73), over one per letter.
    const forced = allowedBefore - 1;
    expect(decideAt(forced)).toBe('unsure');
    expect(forced).toBeGreaterThan(AUDIO_CHECK.maxCostPerHeldLetter * letters);
  });

  it('still names a passage that costs one per letter it holds, or less', () => {
    const letters = letterCount(SHORT_112);
    expect(decideAt(AUDIO_CHECK.maxCostPerHeldLetter * letters)).toBe('found');
    expect(decideAt(AUDIO_CHECK.maxCostPerHeldLetter * letters + 0.5)).toBe('unsure');
    expect(decideAt(0)).toBe('found');
  });
});
