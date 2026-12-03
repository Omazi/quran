import {
  REPEAT_CHOICES,
  createRepeatPlan,
  estimateRepeatDurationMs,
  firstRepeatStep,
  nextRepeatStep,
  sayBackSilenceMs,
  summarizeRepeatPlan,
  type RepeatPlan,
  type RepeatStep,
  type VerseCounts,
} from '..';

const verseCountOf: VerseCounts = (surah) => (surah === 12 ? 111 : 7);

function stepsOf(plan: RepeatPlan, limit = 1000): RepeatStep[] {
  const steps: RepeatStep[] = [];
  for (
    let step: RepeatStep | null = firstRepeatStep(plan);
    step !== null;
    step = nextRepeatStep(plan, step)
  ) {
    steps.push(step);
    if (steps.length >= limit) break;
  }
  return steps;
}

const label = (step: RepeatStep) =>
  `${step.kind === 'listen' ? 'listen' : 'say'} ${step.verse.verse} ` +
  `(${step.listen}/${step.listensOfVerse}, pass ${step.pass})`;

describe('rule 6 — repeat to memorize', () => {
  it('offers the choices of the mockup', () => {
    expect(REPEAT_CHOICES.timesPerVerse).toEqual([1, 3, 5, 10]);
    expect(REPEAT_CHOICES.passes).toEqual([1, 2, 3, 'endless']);
  });

  it('leaves time to say the verse back by default', () => {
    const plan = createRepeatPlan(
      { from: { surah: 12, verse: 80 }, to: { surah: 12, verse: 80 }, timesPerVerse: 1, passes: 1 },
      verseCountOf,
    );
    expect(plan.sayBack).toBe(true);
  });

  it('plays each verse N times in a row, in every pass of the passage', () => {
    const plan = createRepeatPlan(
      {
        from: { surah: 12, verse: 80 },
        to: { surah: 12, verse: 81 },
        timesPerVerse: 3,
        passes: 2,
        sayBack: false,
      },
      verseCountOf,
    );
    expect(stepsOf(plan).map(label)).toEqual([
      'listen 80 (1/3, pass 1)',
      'listen 80 (2/3, pass 1)',
      'listen 80 (3/3, pass 1)',
      'listen 81 (1/3, pass 1)',
      'listen 81 (2/3, pass 1)',
      'listen 81 (3/3, pass 1)',
      'listen 80 (1/3, pass 2)',
      'listen 80 (2/3, pass 2)',
      'listen 80 (3/3, pass 2)',
      'listen 81 (1/3, pass 2)',
      'listen 81 (2/3, pass 2)',
      'listen 81 (3/3, pass 2)',
    ]);
  });

  it('puts a silence to say it back after each listen', () => {
    const plan = createRepeatPlan(
      { from: { surah: 12, verse: 80 }, to: { surah: 12, verse: 80 }, timesPerVerse: 3, passes: 1 },
      verseCountOf,
    );
    expect(stepsOf(plan).map(label)).toEqual([
      'listen 80 (1/3, pass 1)',
      'say 80 (1/3, pass 1)',
      'listen 80 (2/3, pass 1)',
      'say 80 (2/3, pass 1)',
      'listen 80 (3/3, pass 1)',
      'say 80 (3/3, pass 1)',
    ]);
  });

  it('never ends when the passage is repeated without end', () => {
    const plan = createRepeatPlan(
      {
        from: { surah: 12, verse: 80 },
        to: { surah: 12, verse: 81 },
        timesPerVerse: 1,
        passes: 'endless',
        sayBack: false,
      },
      verseCountOf,
    );
    const steps = stepsOf(plan, 501);
    expect(steps).toHaveLength(501);
    expect(steps[500]).toMatchObject({ verse: { verse: 80 }, pass: 251, passes: 'endless' });
  });

  it('makes the silence as long as the listen', () => {
    expect(sayBackSilenceMs(6400)).toBe(6400);
    expect(sayBackSilenceMs(0)).toBe(0);
    expect(() => sayBackSilenceMs(-1)).toThrow(RangeError);
    expect(() => sayBackSilenceMs(Number.NaN)).toThrow(RangeError);
  });

  const twoVerses = {
    from: { surah: 12, verse: 80 },
    to: { surah: 12, verse: 81 },
    timesPerVerse: 3,
    passes: 2,
  } as const;

  it('sums up what will be heard', () => {
    const plan = createRepeatPlan(twoVerses, verseCountOf);
    expect(summarizeRepeatPlan(plan)).toEqual({
      verseCount: 2,
      timesPerVerse: 3,
      passes: 2,
      totalListens: 12,
    });
    const endless = createRepeatPlan({ ...twoVerses, passes: 'endless' }, verseCountOf);
    expect(summarizeRepeatPlan(endless).totalListens).toBe('endless');
  });

  it('estimates the time from the length of each verse, silences included', () => {
    const plan = createRepeatPlan(twoVerses, verseCountOf);
    const lengths: Record<number, number> = { 80: 30_000, 81: 20_000 };
    // (30 s + 20 s) × 3 listens × 2 passes × 2 (silence) = 600 s
    expect(estimateRepeatDurationMs(plan, (ref) => lengths[ref.verse] ?? null)).toBe(600_000);
    const quiet = createRepeatPlan({ ...twoVerses, sayBack: false }, verseCountOf);
    expect(estimateRepeatDurationMs(quiet, (ref) => lengths[ref.verse] ?? null)).toBe(300_000);
  });

  it('gives no estimate when a length is unknown or the passage never ends', () => {
    const plan = createRepeatPlan(twoVerses, verseCountOf);
    expect(estimateRepeatDurationMs(plan, (ref) => (ref.verse === 80 ? 1000 : null))).toBeNull();
    const endless = createRepeatPlan({ ...twoVerses, passes: 'endless' }, verseCountOf);
    expect(estimateRepeatDurationMs(endless, () => 1000)).toBeNull();
  });

  it('refuses a passage over two surahs, reversed, or with a verse that does not exist', () => {
    const base = { timesPerVerse: 1, passes: 1 } as const;
    expect(() =>
      createRepeatPlan(
        { ...base, from: { surah: 12, verse: 111 }, to: { surah: 13, verse: 1 } },
        verseCountOf,
      ),
    ).toThrow(RangeError);
    expect(() =>
      createRepeatPlan(
        { ...base, from: { surah: 12, verse: 81 }, to: { surah: 12, verse: 80 } },
        verseCountOf,
      ),
    ).toThrow(RangeError);
    expect(() =>
      createRepeatPlan(
        { ...base, from: { surah: 12, verse: 111 }, to: { surah: 12, verse: 112 } },
        verseCountOf,
      ),
    ).toThrow(RangeError);
  });

  it('refuses counts outside 1 to 10 for a verse and 1 to 3 for the passage', () => {
    const passage = { from: { surah: 12, verse: 80 }, to: { surah: 12, verse: 80 } };
    for (const timesPerVerse of [0, 11, 2.5, Number.NaN]) {
      expect(() =>
        createRepeatPlan({ ...passage, timesPerVerse, passes: 1 }, verseCountOf),
      ).toThrow(RangeError);
    }
    for (const passes of [0, 4, 1.5]) {
      expect(() =>
        createRepeatPlan({ ...passage, timesPerVerse: 1, passes }, verseCountOf),
      ).toThrow(RangeError);
    }
  });
});
