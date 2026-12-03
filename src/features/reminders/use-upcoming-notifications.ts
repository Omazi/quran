import { useMemo } from 'react';

import { quranStructure } from '@/data/quran';
import type { NotificationToSchedule } from '@/data/notifications';
import type { GardenState } from '@/domain/garden';
import { buildHomeModelOrUnavailable } from '@/features/home';
import { getDisplayedLanguage, type AppLanguage } from '@/i18n';
import { useAppStore } from '@/store';

import { buildReminderInput, buildReminderResume } from './reminder-input';
import { momentOf, phoneClockOf, type Clock } from './use-reminder-sync';
import { buildWantedNotifications } from './wanted-notifications';

export interface UpcomingNotificationsDependencies {
  /** Defaults to the device clock. */
  readonly clock?: Clock;
  /** Defaults to the zone the system reports. */
  readonly getTimeZone?: () => string;
}

export interface UpcomingNotifications {
  /** Every notification the app keeps scheduled, earliest first: the very ones it schedules. */
  readonly notifications: readonly NotificationToSchedule[];
  /** The moment they were worked out at. */
  readonly now: Date;
  readonly language: AppLanguage;
  /** Today's garden, as the home screen shows it; null when it cannot be computed. */
  readonly garden: GardenState | null;
}

const systemClock: Clock = () => new Date();
const systemTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * The notifications the person will receive, built by the same code that schedules them
 * (`buildWantedNotifications`), so that what a screen shows is word for word what will arrive
 * (D100), and today's garden to show with them. Computed again when a setting, the reading or
 * the language changes. Nothing is scheduled here: `useReminderSync` does that.
 */
export function useUpcomingNotifications({
  clock = systemClock,
  getTimeZone = systemTimeZone,
}: UpcomingNotificationsDependencies = {}): UpcomingNotifications {
  const reminders = useAppStore((state) => state.settings.reminders);
  const dailyGoalPages = useAppStore((state) => state.settings.dailyGoalPages);
  const userSeed = useAppStore((state) => state.settings.userSeed);
  const pauses = useAppStore((state) => state.settings.pauses);
  const journal = useAppStore((state) => state.journal);
  const lastOpenedPage = useAppStore((state) => state.settings.lastOpenedPage);
  const savedLanguage = useAppStore((state) => state.settings.language);
  const gender = useAppStore((state) => state.settings.gender);

  return useMemo(() => {
    const now = clock();
    // The language shown, not the saved choice: "follow the phone" has no language of its own.
    // A new saved choice is what asks for new texts: it is read only to say so.
    void savedLanguage;
    const language = getDisplayedLanguage();
    const ranges = quranStructure.hizbPageRanges();
    const source = { journal, dailyGoalPages, userSeed, pauses, reminders, lastOpenedPage };
    const home = buildHomeModelOrUnavailable({
      journal,
      settings: { dailyGoalPages, userSeed, lastOpenedPage, pauses },
      today: momentOf(now).date,
      hizbPageRanges: ranges,
    });
    const garden = home.status === 'ready' ? home.garden : null;
    try {
      const input = buildReminderInput(
        source,
        momentOf(now),
        ranges,
        phoneClockOf(now, getTimeZone()),
      );
      const notifications = buildWantedNotifications(
        input,
        language,
        buildReminderResume(source, ranges),
        gender,
      );
      return { notifications, now, language, garden };
    } catch {
      // A journal that cannot be read: nothing to show, as nothing is scheduled from it.
      return { notifications: [], now, language, garden };
    }
  }, [
    reminders,
    dailyGoalPages,
    userSeed,
    pauses,
    journal,
    lastOpenedPage,
    savedLanguage,
    gender,
    clock,
    getTimeZone,
  ]);
}
