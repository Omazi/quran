import {
  EMPTY_PROGRESS,
  parseProgress,
  recordStepScore,
  serializeProgress,
  stepScoresOf,
} from '../progress';

describe('the progress of memorization', () => {
  it('starts empty: no surah has a score', () => {
    expect(stepScoresOf(EMPTY_PROGRESS, 1)).toEqual({});
  });

  it('keeps the best score of each step of each surah', () => {
    let progress = recordStepScore(EMPTY_PROGRESS, 1, 'gaps', 0.6);
    progress = recordStepScore(progress, 1, 'gaps', 0.9);
    progress = recordStepScore(progress, 1, 'gaps', 0.7);
    progress = recordStepScore(progress, 112, 'read', 1);
    expect(stepScoresOf(progress, 1)).toEqual({ gaps: 0.9 });
    expect(stepScoresOf(progress, 112)).toEqual({ read: 1 });
  });

  it('never changes the progress it is given', () => {
    const before = recordStepScore(EMPTY_PROGRESS, 1, 'read', 1);
    recordStepScore(before, 1, 'gaps', 1);
    expect(stepScoresOf(before, 1)).toEqual({ read: 1 });
  });

  it('refuses a surah or a score that cannot be', () => {
    expect(() => recordStepScore(EMPTY_PROGRESS, 0, 'read', 1)).toThrow(RangeError);
    expect(() => recordStepScore(EMPTY_PROGRESS, 115, 'read', 1)).toThrow(RangeError);
    expect(() => recordStepScore(EMPTY_PROGRESS, 1, 'read', 1.2)).toThrow(RangeError);
    expect(() => recordStepScore(EMPTY_PROGRESS, 1, 'read', Number.NaN)).toThrow(RangeError);
  });

  it('comes back the same from its stored text', () => {
    const progress = recordStepScore(
      recordStepScore(EMPTY_PROGRESS, 1, 'read', 1),
      1,
      'gaps',
      0.85,
    );
    expect(parseProgress(serializeProgress(progress))).toEqual(progress);
  });

  it('reads a damaged or foreign text as empty, keeping only what is valid', () => {
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS);
    expect(parseProgress('not json')).toEqual(EMPTY_PROGRESS);
    expect(parseProgress('[1,2]')).toEqual(EMPTY_PROGRESS);
    const mixed = JSON.stringify({
      version: 1,
      surahs: { '1': { read: 1, gaps: 7, foo: 0.5 }, x: { read: 1 } },
    });
    expect(stepScoresOf(parseProgress(mixed), 1)).toEqual({ read: 1 });
  });
});
