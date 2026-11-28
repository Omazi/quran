import uthmani from '../../../../assets/data/verses/uthmani.json';
import { MEMORIZE_CONFIG, type SurahText } from '@/domain/memorize';
import { buildRound, roundScore } from '../rounds';

const VERSES = uthmani as unknown as Record<string, string[]>;
const surah = (n: number): SurahText => ({ surah: n, verses: VERSES[String(n)] ?? [] });

describe('a round of exercises', () => {
  it('gives one gap per verse, in order', () => {
    const round = buildRound('gaps', surah(1), 7, VERSES['2']?.slice(0, 5) ?? []);
    expect(round.map((exercise) => exercise.verse)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(round.every((exercise) => exercise.kind === 'gap')).toBe(true);
  });

  it('gives a continuation for every verse that has one', () => {
    const round = buildRound('continue', surah(1), 7, []);
    expect(round.length).toBe(7);
    for (const exercise of round) {
      if (exercise.kind !== 'continuation') throw new Error('continuation expected');
      expect(exercise.rest.length).toBeLessThanOrEqual(MEMORIZE_CONFIG.continuationMaxWords);
    }
  });

  it('asks which verse comes next from the second verse on, and which opens the surah first', () => {
    const round = buildRound('which-verse', surah(112), 3, []);
    expect(round.map((exercise) => exercise.verse)).toEqual([1, 2, 3, 4]);
  });

  it('is the same for the same seed, so a round can be reopened as it was', () => {
    expect(buildRound('gaps', surah(114), 9, [])).toEqual(buildRound('gaps', surah(114), 9, []));
  });

  it('has no exercises for the steps that are not rounds', () => {
    expect(buildRound('read', surah(1), 1, [])).toEqual([]);
    expect(buildRound('by-heart', surah(1), 1, [])).toEqual([]);
  });

  it('counts a right answer only when it was the first choice', () => {
    expect(roundScore([true, true, false, true])).toBe(0.75);
    expect(roundScore([])).toBe(0);
  });
});
