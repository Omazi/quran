import type { NotificationPermissions } from '@/data/notifications';
import type { GardenState } from '@/domain/garden';
import { useReminders, type RemindersModel } from '@/features/settings';
import type { ReminderSettings } from '@/store';
import { isolateLtr } from '@/ui';

import { formatReminderTime, momentOfTime, nextNotification, whenItArrives } from './upcoming';
import {
  useUpcomingNotifications,
  type UpcomingNotificationsDependencies,
} from './use-upcoming-notifications';

/** The next notification as the page shows it: its own words, and when it comes. */
export interface NextNotificationView {
  readonly title: string;
  readonly body: string;
  /** The corner of the notification: « 20:30 ». */
  readonly time: string;
  /** Above it: « Ce soir à 20:30 ». */
  readonly when: string;
  readonly moment: Date;
}

export interface NotificationSettingsModel {
  /** The reminders, and what the person must be told about the permission (`notice`). */
  readonly reminders: RemindersModel;
  /** Null while nothing is to come (every reminder off, the system blocks them). */
  readonly next: NextNotificationView | null;
  readonly garden: GardenState | null;
  /** The night as the row says it: « 22:00 – 07:00 », null when it is off. */
  readonly night: string | null;
}

export interface NotificationSettingsActions {
  readonly change: (change: Partial<ReminderSettings>) => void;
  readonly requestPermission: () => void;
  readonly openSystemSettings: () => void;
  readonly openNight: () => void;
}

export interface NotificationSettingsDependencies extends UpcomingNotificationsDependencies {
  readonly notifications: NotificationPermissions;
  readonly openSystemSettings: () => void;
  readonly openNight: () => void;
}

/**
 * Réglages › Notifications (D100, renders/settings.png): the reminders and their permission, the
 * calm, and at the top the next notification word for word. Switching a reminder on asks for the
 * permission in context, as the settings do (privacy.md › Requesting permission).
 */
export function useNotificationSettings({
  notifications,
  openSystemSettings,
  openNight,
  ...upcomingDependencies
}: NotificationSettingsDependencies): {
  model: NotificationSettingsModel;
  actions: NotificationSettingsActions;
} {
  const reminders = useReminders({ notifications, asks: 'on-enable' });
  const upcoming = useUpcomingNotifications(upcomingDependencies);
  const { language, now } = upcoming;
  const isBlocked = reminders.model.notice === 'denied';
  const next = isBlocked ? null : nextNotification(upcoming.notifications, now);
  const quiet = reminders.model.quietHours;
  return {
    model: {
      reminders: reminders.model,
      next:
        next === null
          ? null
          : {
              title: next.title,
              body: next.body,
              time: formatReminderTime(next.date, language),
              when: whenItArrives(next.date, now, language),
              moment: next.date,
            },
      garden: upcoming.garden,
      night:
        quiet === null
          ? null
          : isolateLtr(
              `${formatReminderTime(momentOfTime(quiet.from), language)} – ${formatReminderTime(momentOfTime(quiet.to), language)}`,
            ),
    },
    actions: {
      change: reminders.change,
      requestPermission: () => {
        void reminders.requestPermission();
      },
      openSystemSettings,
      openNight,
    },
  };
}
