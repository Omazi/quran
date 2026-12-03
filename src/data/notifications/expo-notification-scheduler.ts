import {
  AndroidImportance,
  cancelScheduledNotificationAsync,
  dismissNotificationAsync,
  getAllScheduledNotificationsAsync,
  getPresentedNotificationsAsync,
  scheduleNotificationAsync,
  setNotificationCategoryAsync,
  setNotificationChannelAsync,
  setNotificationHandler,
  SchedulableTriggerInputTypes,
} from 'expo-notifications';

import { NOTIFICATION_CATEGORY_ACTIONS, type NotificationCategory } from '@/domain/reminders';

import type { NotificationScheduler } from './types';

/** The channel of the reminders on Android (the system lists notifications by channel). */
export const REMINDERS_CHANNEL_ID = 'reminders';

/**
 * The one thread of the reminders (iOS `threadIdentifier`): they stack in one group instead of
 * spreading over the list (D100, recommandation.md section 2, thread `lecture`).
 */
export const READING_THREAD_ID = 'reading';

let isHandlerSet = false;

/**
 * While the app is open the person is already where the reminder leads: it is not shown then.
 * The next opening plans again anyway.
 */
function stayQuietInTheForeground(): void {
  if (isHandlerSet) return;
  isHandlerSet = true;
  setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

/**
 * The notifications of the phone, through expo-notifications: local ones, delivered by the
 * system at a date, with no server. The date trigger is an absolute moment, which is why the app
 * plans again whenever it opens, so a change of time zone or of clock is taken into account.
 */
export const expoNotificationScheduler: NotificationScheduler = {
  prepare: async ({ channelName, hiddenPreview, actionTitles }) => {
    stayQuietInTheForeground();
    // Every reminder names a sourate (the page to resume, Al-Kahf): each category has the
    // hidden-preview text. Every action opens the app on its screen: an action that does not is
    // not received when the app is closed (Expo SDK 58, `opensAppToForeground`).
    const categories = Object.entries(NOTIFICATION_CATEGORY_ACTIONS) as [
      NotificationCategory,
      (typeof NOTIFICATION_CATEGORY_ACTIONS)[NotificationCategory],
    ][]; // `Object.entries` loses the key type of a record: these are its own keys.
    await Promise.all([
      // Idempotent: it updates the name. The importance of an existing channel cannot change.
      setNotificationChannelAsync(REMINDERS_CHANNEL_ID, {
        name: channelName,
        importance: AndroidImportance.DEFAULT,
      }),
      ...categories.map(([category, actions]) =>
        setNotificationCategoryAsync(
          category,
          actions.map((action) => ({
            identifier: action,
            buttonTitle: actionTitles[action],
            options: { opensAppToForeground: true },
          })),
          { previewPlaceholder: hiddenPreview },
        ),
      ),
    ]);
  },
  getPending: async () =>
    (await getAllScheduledNotificationsAsync()).map(({ identifier, content }) => {
      const signature: unknown = content.data?.signature;
      return { id: identifier, signature: typeof signature === 'string' ? signature : null };
    }),
  schedule: async ({ id, date, title, body, target, signature, level, category }) => {
    await scheduleNotificationAsync({
      identifier: id,
      content: {
        title,
        body,
        data: { target, signature },
        threadIdentifier: READING_THREAD_ID,
        // Only one reminder sounds a day; the others are passive. Never time-sensitive (D100).
        interruptionLevel: level,
        categoryIdentifier: category,
      },
      trigger: {
        type: SchedulableTriggerInputTypes.DATE,
        date,
        channelId: REMINDERS_CHANNEL_ID,
      },
    });
  },
  cancel: async (ids) => {
    await Promise.all(ids.map((id) => cancelScheduledNotificationAsync(id)));
  },
  getDelivered: async () =>
    (await getPresentedNotificationsAsync()).map(({ request }) => request.identifier),
  dismiss: async (ids) => {
    await Promise.all(ids.map((id) => dismissNotificationAsync(id)));
  },
};
