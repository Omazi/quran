/**
 * The moments seen once in the life of a garden (D111, mockups validated by the owner on
 * 5 December 2026):
 *
 * - « La première eau »: back from the very first page, the drop fills the basin, with the sound
 *   of water and a light haptic on the frame it lands (apple-design § 13: image, sound and touch
 *   on the same frame, one cause), and the word « La première eau de ton jardin » on glass for
 *   two seconds. Every page after it keeps the validated moment (« Une goutte pour les canaux »).
 * - The first goal reached: « Rien de plus n'est demandé aujourd'hui » on glass, and a success in
 *   the hand, without a sound, as the line of the day turns to gold.
 *
 * Pure rules here; what was seen is kept on the device as a few characters.
 */

import type { GrowthMoment } from '@/features/garden';

import type { FeedbackEvent } from './feedback-events';

export const FIRST_MOMENTS = {
  storageKey: 'home-first-moments-seen',
  /**
   * The line of the day turns to gold this long after the drop lands (it first moves on, on its
   * spring: `DROP_HOME_MOTION.lineResponseMs` and a breath): the success is felt then, on the
   * frame the gold comes, not on the frame of the drop, which has its own touch.
   */
  goalAfterDropMs: 520,
} as const;

/** What the person has already seen. */
export interface FirstMomentsSeen {
  readonly water: boolean;
  readonly goal: boolean;
}

/** What the device kept as `text`; nothing seen when there is none or it is not ours. */
export function readFirstMoments(text: string | null): FirstMomentsSeen {
  const none: FirstMomentsSeen = { water: false, goal: false };
  if (text === null) return none;
  try {
    const value: unknown = JSON.parse(text);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return none;
    const { water, goal } = value as { water?: unknown; goal?: unknown };
    return { water: water === true, goal: goal === true };
  } catch {
    return none;
  }
}

export function writeFirstMoments(seen: FirstMomentsSeen): string {
  return JSON.stringify(seen);
}

/** Where the reading stands, for the first water. */
export interface FirstWaterReading {
  readonly hizbCompleted: number;
  /** The hizb whose element grows, or null when none does. */
  readonly growingHizb: number | null;
  /** Its pages as the screen still shows them (they wait for the drop), and as they are. */
  readonly shownRead: number | null;
  readonly read: number;
}

/**
 * Whether the first water is about to be seen: the first hizb has pages the screen has not shown
 * yet, it showed none, and the moment was never seen. `seen` null: the device has not answered
 * yet, nothing is claimed.
 */
export function isFirstWaterComing(
  reading: FirstWaterReading,
  seen: FirstMomentsSeen | null,
): boolean {
  if (seen === null || seen.water) return false;
  return (
    reading.hizbCompleted === 0 &&
    reading.growingHizb === 1 &&
    (reading.shownRead ?? 0) === 0 &&
    reading.read > 0
  );
}

/** Whether the day's goal has just been reached for the first time in the garden's life. */
export function isFirstGoalReached(
  day: { readonly before: number; readonly now: number; readonly goal: number },
  seen: FirstMomentsSeen | null,
): boolean {
  if (seen === null || seen.goal) return false;
  return day.goal > 0 && day.before < day.goal && day.now >= day.goal;
}

/**
 * What is heard and felt when the growth plays (one sound, one haptic, on the frame of the
 * impact): the sound of water when water arrives, the celebration when an element is finished,
 * the growth's own sound for a page.
 */
export function feedbackOfMoment(moment: GrowthMoment): FeedbackEvent {
  if (moment === 'first-water' || moment === 'water-return') return 'splash';
  return moment === 'hizb-done' ? 'celebrate' : 'grow';
}

/** A word shown on glass under the title after a moment. */
export type MomentWord = 'firstWater' | 'firstGoal' | 'element';

/**
 * The words on glass after a moment, in order, two seconds each: the first water, then the first
 * goal, each once in a life and in place of the drop's own word (« Une goutte pour les canaux »),
 * which every other page keeps.
 */
export function wordsAfterMoment(moment: {
  readonly isFirstWater: boolean;
  readonly isFirstGoal: boolean;
  readonly hasElement: boolean;
}): MomentWord[] {
  const words: MomentWord[] = [];
  if (moment.isFirstWater) words.push('firstWater');
  if (moment.isFirstGoal) words.push('firstGoal');
  if (words.length === 0 && moment.hasElement) words.push('element');
  return words;
}
