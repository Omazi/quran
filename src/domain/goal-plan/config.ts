import type { GoalKind, ReadingMoment, ReminderChoices } from './types';
import type { TimeOfDay } from '@/domain/reminders';

export const GOAL_KINDS: readonly GoalKind[] = Object.freeze([
  '1-month',
  '3-months',
  '1-year',
  'own-pace',
]);

/** Days of a fixed duration goal. A month is 30 days and a year 365: the plan is in whole days. */
export const GOAL_DURATION_DAYS = Object.freeze({
  '1-month': 30,
  '3-months': 90,
  '1-year': 365,
} as const);

/** The pace proposed for `own-pace` (the daily goal of a first launch, half a hizb). */
export const DEFAULT_OWN_PACE_PAGES = 5;

/** The expected-progress horizon of the plan: "in a month". */
export const PROGRESS_HORIZON_DAYS = 30;

export const READING_MOMENTS: readonly ReadingMoment[] = Object.freeze([
  'after-fajr',
  'midday',
  'evening',
  'before-sleep',
]);

/**
 * The fixed local time of each moment, until the app knows the prayer times (then `after-fajr`
 * follows Fajr; the others stay).
 */
export const READING_MOMENT_TIMES: Readonly<Record<ReadingMoment, TimeOfDay>> = Object.freeze({
  // Both ends of the day sit outside the night of the defaults, 22:00 to 07:00 (D100): a reminder
  // inside it would wait for its end.
  'after-fajr': Object.freeze({ hour: 7, minute: 0 }),
  midday: Object.freeze({ hour: 12, minute: 30 }),
  // After dinner (owner, 5 December 2026, D113): the hour of the validated notification mockups.
  evening: Object.freeze({ hour: 20, minute: 30 }),
  'before-sleep': Object.freeze({ hour: 21, minute: 30 }),
});

/**
 * The daily reminder (« Me le rappeler », D113), Friday Al-Kahf and the thirsty garden are on
 * unless the person switches them off.
 */
export const DEFAULT_REMINDERS_CHOICES: ReminderChoices = Object.freeze({
  daily: true,
  fridayKahf: true,
  thirstyGarden: true,
});
