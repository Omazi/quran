/**
 * Public API of the reminders module. Everything else in this folder is private.
 * See README.md for the model and the decisions taken on the specification.
 */
export { planReminders } from './plan-reminders';
export { copyVariantIndex, readingGoalOn, type ReadingGoalOfDay } from './reminder-copy';
export {
  buildNotificationSlots,
  diffNotifications,
  isNotificationTarget,
  isReminderIdentifier,
  NOTIFICATION_CATEGORY_ACTIONS,
  notificationCategoryOf,
  notificationSignature,
  notificationTargetOf,
  remindersToDismiss,
  targetOfAction,
} from './notification-schedule';
export type {
  NotificationAction,
  NotificationCategory,
  NotificationDiff,
  NotificationLevel,
  NotificationRef,
  NotificationSlot,
  NotificationTarget,
} from './notification-schedule';
export { prayerQuietPeriods } from './prayer-quiet';
export { REMINDER_PRIORITY, REMINDERS_CONFIG } from './config';
export type {
  GardenReminderKind,
  LocalMoment,
  PrayerQuietClock,
  QuietHours,
  ReadingReminderKind,
  Reminder,
  ReminderGardenInput,
  ReminderKind,
  ReminderParams,
  ReminderPlan,
  ReminderSettings,
  RemindersInput,
  TimeOfDay,
} from './types';
