/**
 * The reminders as notifications: the plan of the reminders module, kept scheduled on the phone,
 * and what a tap on a notification opens. See docs/specs/reminders.md.
 */

export { AL_KAHF_PAGE } from './config';
export { hrefOfTarget, type NotificationHref } from './notification-routes';
export { buildReminderInput, buildReminderResume, type ReminderSource } from './reminder-input';
export {
  REMINDER_COPY_SOURCES,
  reminderText,
  type ReminderResume,
  type ReminderTextData,
} from './reminder-copy';
export { useNotificationTaps, type NotificationTapsDependencies } from './use-notification-taps';
export {
  momentOf,
  phoneClockOf,
  useReminderSync,
  type Clock,
  type ReminderSyncDependencies,
} from './use-reminder-sync';
export { buildWantedNotifications, notificationLabels, slotMoment } from './wanted-notifications';
export { formatReminderTime, nextNotification, whenItArrives } from './upcoming';
export {
  useUpcomingNotifications,
  type UpcomingNotifications,
  type UpcomingNotificationsDependencies,
} from './use-upcoming-notifications';
export {
  useNotificationSettings,
  type NextNotificationView,
  type NotificationSettingsActions,
  type NotificationSettingsDependencies,
  type NotificationSettingsModel,
} from './use-notification-settings';
export {
  NightScreen,
  NotificationsScreen,
  type NightScreenProps,
  type NotificationsScreenProps,
} from './notifications-screen';
export {
  NotificationScene,
  useNotificationSky,
  type NotificationSceneProps,
} from './notification-scene';
export {
  useNotificationAsk,
  type NotificationAskActions,
  type NotificationAskDependencies,
  type NotificationAskModel,
} from './use-notification-ask';
export { NotificationAskScreen, type NotificationAskScreenProps } from './notification-ask-screen';
