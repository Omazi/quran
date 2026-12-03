import type { VerseRef } from '../quran';

import {
  MAX_PASSES,
  MAX_TIMES_PER_VERSE,
  SAY_BACK_DEFAULT,
  SAY_BACK_SILENCE_FACTOR,
} from './config';
import { assertVerseExists, compareVerses, type VerseCounts } from './recording';

export type Passes = number | 'endless';

export interface RepeatSettings {
  readonly from: VerseRef;
  readonly to: VerseRef;
  readonly timesPerVerse: number;
  readonly passes: Passes;
  /** A silence after each listen to say the verse back; on when not given. */
  readonly sayBack?: boolean;
}

export interface RepeatPlan {
  readonly surah: number;
  readonly fromVerse: number;
  readonly toVerse: number;
  readonly timesPerVerse: number;
  readonly passes: Passes;
  readonly sayBack: boolean;
}

/**
 * One step of a repetition: a listen of a verse, or the silence after it ("À toi : redis le
 * verset"). `listen` counts the listens of this verse in this pass, from 1.
 */
export interface RepeatStep {
  readonly kind: 'listen' | 'sayBack';
  readonly verse: VerseRef;
  readonly listen: number;
  readonly listensOfVerse: number;
  readonly pass: number;
  readonly passes: Passes;
}

function assertWholeInRange(value: number, max: number, what: string): void {
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new RangeError(`Invalid ${what}: ${value} (expected a whole number from 1 to ${max})`);
  }
}

/** Checks the settings of the sheet "Répéter pour mémoriser" (rule 6). */
export function createRepeatPlan(settings: RepeatSettings, verseCountOf: VerseCounts): RepeatPlan {
  const { from, to, timesPerVerse, passes } = settings;
  assertVerseExists(from, verseCountOf);
  assertVerseExists(to, verseCountOf);
  if (from.surah !== to.surah) {
    throw new RangeError(`A repeated passage stays in one surah (${from.surah} and ${to.surah})`);
  }
  if (compareVerses(from, to) > 0) {
    throw new RangeError(`The passage starts at verse ${from.verse}, after its end ${to.verse}`);
  }
  assertWholeInRange(timesPerVerse, MAX_TIMES_PER_VERSE, 'times per verse');
  if (passes !== 'endless') assertWholeInRange(passes, MAX_PASSES, 'passes');
  return {
    surah: from.surah,
    fromVerse: from.verse,
    toVerse: to.verse,
    timesPerVerse,
    passes,
    sayBack: settings.sayBack ?? SAY_BACK_DEFAULT,
  };
}

export function firstRepeatStep(plan: RepeatPlan): RepeatStep {
  return {
    kind: 'listen',
    verse: { surah: plan.surah, verse: plan.fromVerse },
    listen: 1,
    listensOfVerse: plan.timesPerVerse,
    pass: 1,
    passes: plan.passes,
  };
}

/**
 * The step after `step`, or null when the plan is over. Steps are made one at a time, so a
 * passage repeated without end needs no list.
 */
export function nextRepeatStep(plan: RepeatPlan, step: RepeatStep): RepeatStep | null {
  if (step.kind === 'listen' && plan.sayBack) return { ...step, kind: 'sayBack' };
  if (step.listen < plan.timesPerVerse) return { ...step, kind: 'listen', listen: step.listen + 1 };
  if (step.verse.verse < plan.toVerse) {
    return {
      ...step,
      kind: 'listen',
      verse: { surah: plan.surah, verse: step.verse.verse + 1 },
      listen: 1,
    };
  }
  if (plan.passes === 'endless' || step.pass < plan.passes) {
    return { ...firstRepeatStep(plan), pass: step.pass + 1 };
  }
  return null;
}

/** "Un silence de la durée du verset, après chaque écoute." */
export function sayBackSilenceMs(listenLengthMs: number): number {
  if (!Number.isFinite(listenLengthMs) || listenLengthMs < 0) {
    throw new RangeError(`Invalid length of a listen: ${listenLengthMs} ms`);
  }
  return Math.round(listenLengthMs * SAY_BACK_SILENCE_FACTOR);
}

export interface RepeatSummary {
  readonly verseCount: number;
  readonly timesPerVerse: number;
  readonly passes: Passes;
  readonly totalListens: number | 'endless';
}

/** What the sentence under the sheet says: "Tu entendras 2 versets, 3 fois chacun…". */
export function summarizeRepeatPlan(plan: RepeatPlan): RepeatSummary {
  const verseCount = plan.toVerse - plan.fromVerse + 1;
  return {
    verseCount,
    timesPerVerse: plan.timesPerVerse,
    passes: plan.passes,
    totalListens:
      plan.passes === 'endless' ? 'endless' : verseCount * plan.timesPerVerse * plan.passes,
  };
}

/**
 * The time of the whole repetition, silences included; null when it never ends or when the
 * length of a verse is not known (no timings).
 */
export function estimateRepeatDurationMs(
  plan: RepeatPlan,
  verseLengthOf: (verse: VerseRef) => number | null,
): number | null {
  if (plan.passes === 'endless') return null;
  let onePassMs = 0;
  for (let verse = plan.fromVerse; verse <= plan.toVerse; verse += 1) {
    const lengthMs = verseLengthOf({ surah: plan.surah, verse });
    if (lengthMs === null) return null;
    const silenceMs = plan.sayBack ? sayBackSilenceMs(lengthMs) : 0;
    onePassMs += (lengthMs + silenceMs) * plan.timesPerVerse;
  }
  return onePassMs * plan.passes;
}
