import { CHALLENGE_RULES, estimateRhythm } from '../index';

describe('the estimated rhythm', () => {
  it('says about 5 pages a day each for four readers over 30 days (the validated example)', () => {
    const rhythm = estimateRhythm({ kind: 'group-khatma', durationDays: 30, readerCount: 4 });
    expect(rhythm.pagesPerPersonPerDay).toBe(5);
    expect(rhythm.isHeavy).toBe(false);
  });

  it('shares the 604 pages of the mushaf between the readers and the days', () => {
    expect(
      estimateRhythm({ kind: 'group-khatma', durationDays: 10, readerCount: 3 })
        .pagesPerPersonPerDay,
    ).toBe(20);
  });

  it('never says "about 0 pages": at least one page a day', () => {
    const rhythm = estimateRhythm({ kind: 'group-khatma', durationDays: 40, readerCount: 30 });
    expect(rhythm.pagesPerPersonPerDay).toBe(1);
  });

  it('does not warn at 20 pages a day each, and warns beyond (it warns, never forbids)', () => {
    const atTheLimit = estimateRhythm({ kind: 'group-khatma', durationDays: 10, readerCount: 3 });
    expect(atTheLimit.pagesPerPersonPerDay).toBe(CHALLENGE_RULES.heavyPagesPerPersonPerDay);
    expect(atTheLimit.isHeavy).toBe(false);
    const beyond = estimateRhythm({ kind: 'group-khatma', durationDays: 7, readerCount: 4 });
    expect(beyond.pagesPerPersonPerDay).toBe(22);
    expect(beyond.isHeavy).toBe(true);
  });

  it('warns on the figure the person reads, not on a hidden decimal', () => {
    // 604 / (10 x 3) = 20.13: shown as 20, so no warning.
    expect(estimateRhythm({ kind: 'group-khatma', durationDays: 10, readerCount: 3 }).isHeavy).toBe(
      false,
    );
  });

  it('counts the pages of the surah for an evening surah, whatever the days and the people', () => {
    expect(estimateRhythm({ kind: 'evening-surah', surahPageCount: 3 })).toEqual({
      pagesPerPersonPerDay: 3,
      isHeavy: false,
    });
    expect(estimateRhythm({ kind: 'evening-surah', surahPageCount: 49 }).isHeavy).toBe(true);
  });

  it.each([0, -3, 1.5, Number.NaN])('refuses %p days', (durationDays) => {
    expect(() => estimateRhythm({ kind: 'group-khatma', durationDays, readerCount: 2 })).toThrow(
      RangeError,
    );
  });

  it.each([0, -1, 2.5, Number.NaN])('refuses %p readers', (readerCount) => {
    expect(() => estimateRhythm({ kind: 'group-khatma', durationDays: 30, readerCount })).toThrow(
      RangeError,
    );
  });

  it.each([0, -1, 605, 1.5])('refuses a surah of %p pages', (surahPageCount) => {
    expect(() => estimateRhythm({ kind: 'evening-surah', surahPageCount })).toThrow(RangeError);
  });
});
