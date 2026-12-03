import { useState } from 'react';

import type { NotificationPermissions } from '@/data/notifications';
import type { GardenState } from '@/domain/garden';
import { getTranslator } from '@/i18n';
import { useAppStore } from '@/store';

import { formatReminderTime, momentOfTime, nextNotification, whenItArrives } from './upcoming';
import {
  useUpcomingNotifications,
  type UpcomingNotificationsDependencies,
} from './use-upcoming-notifications';
import type { NextNotificationView } from './use-notification-settings';

export interface NotificationAskModel {
  /** The reading reminder the person will get, word for word; null when none is planned. */
  readonly next: NextNotificationView | null;
  readonly garden: GardenState | null;
  /** What the reminder does: its time, its condition, and the calm that is on. */
  readonly text: string;
  /** True while the system's alert is shown: the buttons wait. */
  readonly isAsking: boolean;
  /** The moment the screen was opened: its sky when no reminder is planned. */
  readonly now: Date;
}

export interface NotificationAskActions {
  /** « Activer mon rappel »: the system's alert, then the garden, whatever the answer. */
  readonly enable: () => void;
  /** « Pas maintenant »: the garden, without the system's alert, kept for later. */
  readonly later: () => void;
}

export interface NotificationAskDependencies extends UpcomingNotificationsDependencies {
  readonly notifications: NotificationPermissions;
  /** Shows what comes after the screen: the garden. */
  readonly onDone: () => void;
}

/**
 * The screen before the system's alert (D100, renders/ask.png; privacy.md › Pre-alert screens):
 * the exact notification of tonight, what it does, then the alert only after « Activer mon
 * rappel ». « Pas maintenant » never shows it: iOS shows it once, it is kept for later.
 */
export function useNotificationAsk({
  notifications,
  onDone,
  ...upcomingDependencies
}: NotificationAskDependencies): { model: NotificationAskModel; actions: NotificationAskActions } {
  const upcoming = useUpcomingNotifications(upcomingDependencies);
  const reminders = useAppStore((state) => state.settings.reminders);
  const [isAsking, setAsking] = useState(false);
  const { language, now } = upcoming;
  const t = getTranslator(language, 'notifications');
  const next = nextNotification(upcoming.notifications, now, 'reading');
  const time = formatReminderTime(next?.date ?? momentOfTime(reminders.dailyTime), language);
  const hasNight = reminders.quietHours !== null;
  const quiet =
    hasNight && reminders.prayerQuietEnabled
      ? 'both'
      : hasNight
        ? 'night'
        : reminders.prayerQuietEnabled
          ? 'prayers'
          : null;
  const text = [t('ask.text', { time }), quiet === null ? null : t(`ask.quiet.${quiet}`)]
    .filter((part) => part !== null)
    .join(' ');

  return {
    model: {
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
      text,
      isAsking,
      now,
    },
    actions: {
      enable: () => {
        if (isAsking) return;
        setAsking(true);
        // Whatever the answer, and even if the system cannot ask, the garden opens: the settings
        // say later when the system blocks the reminders.
        notifications
          .request()
          .catch(() => undefined)
          .finally(onDone);
      },
      later: () => {
        if (!isAsking) onDone();
      },
    },
  };
}
