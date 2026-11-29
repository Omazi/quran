import {
  CI_YARDSTICK_MS,
  READING_SPEED_KEPT,
  READING_SPEED_NOTE_EVERY,
  createReadingSpeedLog,
  createReadingSpeedRecorder,
  describeReadingSpeed,
} from '../reading-speed';

describe('the speed of Whisper on this phone (D72)', () => {
  it('says nothing before a reading', () => {
    expect(createReadingSpeedLog().summary()).toBeNull();
  });

  it('gives the median and the 90th percentile of the readings, in whole milliseconds', () => {
    const log = createReadingSpeedLog();
    for (const ms of [500, 300, 400, 900, 450, 410, 420, 430, 440, 1200]) log.add(ms);
    expect(log.summary()).toEqual({
      readings: 10,
      medianMs: 430,
      p90Ms: 900,
      yardstickRatio: expect.closeTo(430 / CI_YARDSTICK_MS, 5) as number,
    });
  });

  it('compares the median with the iOS check’s yardstick: the same as the CI Mac is 1', () => {
    const log = createReadingSpeedLog();
    log.add(CI_YARDSTICK_MS);
    expect(log.summary()?.yardstickRatio).toBe(1);
  });

  it('keeps only the latest readings, so that a long session stays small', () => {
    const log = createReadingSpeedLog();
    for (let i = 0; i < READING_SPEED_KEPT; i += 1) log.add(5000);
    for (let i = 0; i < READING_SPEED_KEPT; i += 1) log.add(400);
    expect(log.summary()).toMatchObject({ readings: 2 * READING_SPEED_KEPT, medianMs: 400 });
  });

  it('ignores a time that is not a duration (negative, not a number)', () => {
    const log = createReadingSpeedLog();
    log.add(-5);
    log.add(Number.NaN);
    log.add(Number.POSITIVE_INFINITY);
    expect(log.summary()).toBeNull();
    log.add(0);
    expect(log.summary()).toMatchObject({ readings: 1, medianMs: 0 });
  });

  it('is written in one line for the session journal, numbers only', () => {
    expect(
      describeReadingSpeed({ readings: 37, medianMs: 480, p90Ms: 620, yardstickRatio: 0.150094 }),
    ).toBe('voice speed: 37 readings, median 480 ms, p90 620 ms, 0.15 x the CI yardstick');
  });
});

describe('the speed recorded for the owner (D72)', () => {
  it('puts the summary in the diagnostics after each reading', () => {
    const recorded: unknown[] = [];
    const recordTime = createReadingSpeedRecorder({
      record: (update) => recorded.push(update.readingSpeed),
      note: () => undefined,
    });
    recordTime(400);
    recordTime(600);
    expect(recorded).toEqual([
      expect.objectContaining({ readings: 1, medianMs: 400 }),
      expect.objectContaining({ readings: 2, medianMs: 400, p90Ms: 600 }),
    ]);
  });

  it('writes one line in the session journal every few readings, not at each', () => {
    const notes: string[] = [];
    const recordTime = createReadingSpeedRecorder({
      record: () => undefined,
      note: (label) => notes.push(label),
    });
    for (let i = 0; i < 2 * READING_SPEED_NOTE_EVERY + 1; i += 1) recordTime(500);
    expect(notes).toHaveLength(2);
    expect(notes[0]).toBe(
      `voice speed: ${READING_SPEED_NOTE_EVERY} readings, median 500 ms, p90 500 ms, 0.16 x the CI yardstick`,
    );
  });
});

describe('a time that is not a duration (D72)', () => {
  it('tells the diagnostics and the journal nothing new', () => {
    const recorded: unknown[] = [];
    const notes: string[] = [];
    const recordTime = createReadingSpeedRecorder({
      record: (update) => recorded.push(update),
      note: (label) => notes.push(label),
    });
    for (let i = 0; i < READING_SPEED_NOTE_EVERY; i += 1) recordTime(500);
    recordTime(Number.NaN);
    recordTime(-1);
    expect(recorded).toHaveLength(READING_SPEED_NOTE_EVERY);
    expect(notes).toHaveLength(1);
  });
});
