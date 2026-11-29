/**
 * How fast Whisper reads on this phone (docs/DECISIONS.md, D72): the time of each reading of the
 * voice, as the native call took it, summed up for the session. The iOS check's simulator takes
 * about 3.2 s per reading, the simulated iPhone of the benches 0.4 s (an estimate): the owner's
 * TestFlight tells the real figure, from the hidden diagnostics or the session journal. Numbers
 * only: no audio, no words, nothing sent.
 */

/**
 * The iOS check's yardstick (D63): one reading of 5 s of silence took this long on the CI's Mac
 * (run of 29 November 2026, D72). Any reading costs about the same there (3.1 to 3.4 s): the
 * encoder reads 30 s whatever the audio. A ratio of 0.1 means this phone reads ten times faster.
 */
export const CI_YARDSTICK_MS = 3198;

/** The readings kept for the summary: the latest ones, so that a long session stays small. */
export const READING_SPEED_KEPT = 200;

const MEDIAN = 0.5;
const P90 = 0.9;

export interface ReadingSpeed {
  /** Readings timed since the app started. */
  readonly readings: number;
  readonly medianMs: number;
  readonly p90Ms: number;
  /** The median divided by `CI_YARDSTICK_MS`. */
  readonly yardstickRatio: number;
}

export interface ReadingSpeedLog {
  /** One reading, in milliseconds. A value that is not a duration is ignored. */
  add(ms: number): void;
  /** Null before the first reading. */
  summary(): ReadingSpeed | null;
}

/** The value at `share` of the sorted values (the same rule as the benches). */
function quantile(sorted: readonly number[], share: number): number {
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(share * sorted.length) - 1));
  return sorted[index]!;
}

export function createReadingSpeedLog(): ReadingSpeedLog {
  let kept: number[] = [];
  let readings = 0;
  return {
    add(ms) {
      if (!Number.isFinite(ms) || ms < 0) return;
      readings += 1;
      kept.push(ms);
      if (kept.length > READING_SPEED_KEPT) kept = kept.slice(-READING_SPEED_KEPT);
    },
    summary() {
      if (kept.length === 0) return null;
      const sorted = [...kept].sort((a, b) => a - b);
      const medianMs = Math.round(quantile(sorted, MEDIAN));
      return {
        readings,
        medianMs,
        p90Ms: Math.round(quantile(sorted, P90)),
        yardstickRatio: medianMs / CI_YARDSTICK_MS,
      };
    },
  };
}

/** One line of the session journal. */
export function describeReadingSpeed(speed: ReadingSpeed): string {
  return (
    `voice speed: ${speed.readings} readings, median ${speed.medianMs} ms, ` +
    `p90 ${speed.p90Ms} ms, ${speed.yardstickRatio.toFixed(2)} x the CI yardstick`
  );
}

/**
 * A line in the session journal every this many readings: the journal keeps 30 lines (D52), and
 * the follow reads every 0.8 s; one in 20 readings is a line every 16 s or more of recitation.
 */
export const READING_SPEED_NOTE_EVERY = 20;

/**
 * What is told of each reading's time: the summary goes to the diagnostics at once (the hidden
 * settings show it), and in the session journal every `READING_SPEED_NOTE_EVERY` readings (it is
 * on the phone's disk, whatever ends the app).
 */
export function createReadingSpeedRecorder({
  record,
  note,
}: {
  readonly record: (update: { readonly readingSpeed: ReadingSpeed }) => void;
  readonly note: (label: string) => void;
}): (ms: number) => void {
  const log = createReadingSpeedLog();
  let told = 0;
  return (ms) => {
    log.add(ms);
    const speed = log.summary();
    // A time that is not a duration changed nothing.
    if (speed === null || speed.readings === told) return;
    told = speed.readings;
    record({ readingSpeed: speed });
    if (speed.readings % READING_SPEED_NOTE_EVERY === 0) note(describeReadingSpeed(speed));
  };
}
