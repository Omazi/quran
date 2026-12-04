import type { TimeOfDay } from '@/domain/reminders';

import type { RemindersModel } from './reminders';

/**
 * Judgment, as the notifications page's « ce soir » (`upcoming.ts`): the evening starts at 18:00;
 * before noon it is the morning, between the two the day.
 */
const MORNING_UNTIL_HOUR = 12;
const EVENING_FROM_HOUR = 18;

export type RemindersSummaryKey =
  | 'notifications.summary.morning'
  | 'notifications.summary.day'
  | 'notifications.summary.evening'
  | 'notifications.summary.friday'
  | 'notifications.summary.none'
  | 'notifications.summary.blocked';

export interface RemindersSummary {
  /** The words of the settings namespace that say it. */
  readonly key: RemindersSummaryKey;
  /** The time they give, if any. */
  readonly time: TimeOfDay | null;
}

/**
 * The value of the « Notifications » row of the settings (D110; audit A to Z: « Notifications :
 * Chaque soir à 20:30 »): what the reminders will do, in a few words, so that the row says its
 * state without being opened (lists-and-tables.md › Content: succinct text). The phone that
 * blocks them comes first: nothing will come, whatever is switched on.
 */
export function remindersSummary(model: RemindersModel): RemindersSummary {
  if (model.notice === 'none-enabled') return { key: 'notifications.summary.none', time: null };
  if (model.notice === 'denied') return { key: 'notifications.summary.blocked', time: null };
  if (model.dailyEnabled || model.thirstyGardenEnabled) {
    const time = model.dailyTime;
    const key =
      time.hour < MORNING_UNTIL_HOUR
        ? 'notifications.summary.morning'
        : time.hour >= EVENING_FROM_HOUR
          ? 'notifications.summary.evening'
          : 'notifications.summary.day';
    return { key, time };
  }
  if (model.fridayKahfEnabled)
    return { key: 'notifications.summary.friday', time: model.fridayTime };
  return { key: 'notifications.summary.none', time: null };
}
