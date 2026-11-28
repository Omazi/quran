import { MEMORIZE_CONFIG } from '../config';
import { MEMORIZE_STEPS, openSteps, scoreOf } from '../path';

const { passScore } = MEMORIZE_CONFIG;

describe('the path of a surah', () => {
  it('has five steps, from reading to reciting by heart', () => {
    expect(MEMORIZE_STEPS).toEqual(['read', 'gaps', 'continue', 'which-verse', 'by-heart']);
  });

  it('opens with the first step only', () => {
    expect(openSteps({})).toEqual(['read']);
  });

  it('opens the next step once a step reaches the pass score', () => {
    expect(openSteps({ read: 1 })).toEqual(['read', 'gaps']);
    expect(openSteps({ read: 1, gaps: passScore })).toEqual(['read', 'gaps', 'continue']);
  });

  it('keeps the next step closed under the pass score', () => {
    expect(openSteps({ read: 1, gaps: passScore - 0.01 })).toEqual(['read', 'gaps']);
  });

  it('never opens a step past a closed one, whatever its own score', () => {
    expect(openSteps({ read: 1, 'which-verse': 1 })).toEqual(['read', 'gaps']);
  });

  it('opens every step once all are passed', () => {
    const all = { read: 1, gaps: 1, continue: 1, 'which-verse': 1, 'by-heart': 1 };
    expect(openSteps(all)).toEqual(MEMORIZE_STEPS);
  });
});

describe('the score of an exercise round', () => {
  it('is the share of right answers', () => {
    expect(scoreOf(3, 4)).toBe(0.75);
    expect(scoreOf(0, 4)).toBe(0);
  });

  it('throws for an empty round or impossible counts', () => {
    expect(() => scoreOf(0, 0)).toThrow(RangeError);
    expect(() => scoreOf(5, 4)).toThrow(RangeError);
    expect(() => scoreOf(-1, 4)).toThrow(RangeError);
  });
});
