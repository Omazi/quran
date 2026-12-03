import { PAGE_COUNT } from '@/domain/quran/types';

import { CHALLENGE_RULES } from './config';
import type { Rhythm, RhythmPlan } from './types';
import { assertWhole } from './validation';

/**
 * "About 5 pages a day each": what a challenge asks of each person, said before inviting. Over 20
 * pages a day the screen warns ("C'est beaucoup pour une lecture posée"); it never forbids.
 *
 * The warning is judged on the figure the person reads (rounded), not on a hidden decimal: "about
 * 20" never comes with a warning. Any number of days is accepted here, so that the line can
 * follow what the person types; the length of a challenge is a rule of its creation.
 */
export function estimateRhythm(plan: RhythmPlan): Rhythm {
  const pagesPerDay = pagesPerPersonPerDay(plan);
  const pagesPerPersonPerDayRounded = Math.max(1, Math.round(pagesPerDay));
  return {
    pagesPerPersonPerDay: pagesPerPersonPerDayRounded,
    isHeavy: pagesPerPersonPerDayRounded > CHALLENGE_RULES.heavyPagesPerPersonPerDay,
  };
}

function pagesPerPersonPerDay(plan: RhythmPlan): number {
  if (plan.kind === 'evening-surah') {
    // Everyone reads the whole surah every evening, whatever the days and the people.
    assertWhole(plan.surahPageCount, 1, PAGE_COUNT, 'The pages of a surah');
    return plan.surahPageCount;
  }
  assertWhole(plan.durationDays, 1, Number.MAX_SAFE_INTEGER, 'The days of a challenge');
  assertWhole(plan.readerCount, 1, Number.MAX_SAFE_INTEGER, 'The readers of a challenge');
  return PAGE_COUNT / plan.durationDays / plan.readerCount;
}
