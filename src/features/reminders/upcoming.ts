/**
 * The next notification as the app shows it before it arrives (D100): at the top of Réglages ›
 * Notifications and on the screen before the system's alert, word for word, with when it comes.
 */
import type { NotificationToSchedule } from '@/data/notifications';
import { getTranslator, type AppLanguage } from '@/i18n';

/** From this hour on, a time of the same day is « ce soir ». Judgment: the evening starts at 18:00. */
const EVENING_FROM_HOUR = 18;
const READING_SLOT = '.reading';

/** A time on the phone's clock as the language writes it: 20:30, 8:30 PM; Latin digits (D57). */
export function formatReminderTime(moment: Date, language: AppLanguage): string {
  const isTwelveHours = language === 'en';
  return new Intl.DateTimeFormat(`${language}-u-nu-latn`, {
    hour: isTwelveHours ? 'numeric' : '2-digit',
    minute: '2-digit',
    hourCycle: isTwelveHours ? 'h12' : 'h23',
  }).format(moment);
}

/** A time of day as a moment any day: only to write it (`formatReminderTime`). */
export function momentOfTime({ hour, minute }: { hour: number; minute: number }): Date {
  const moment = new Date(0);
  moment.setHours(hour, minute, 0, 0);
  return moment;
}

function dayNumber(moment: Date): number {
  return Date.UTC(moment.getFullYear(), moment.getMonth(), moment.getDate()) / 86_400_000;
}

/** The day of the week, as a sentence starts with it (« Vendredi »). */
function weekday(moment: Date, language: AppLanguage): string {
  // Western digits, as every formatter of the app (D129), though a weekday writes none.
  const name = new Intl.DateTimeFormat(`${language}-u-nu-latn`, { weekday: 'long' }).format(moment);
  return name.charAt(0).toLocaleUpperCase(language) + name.slice(1);
}

/** When a notification arrives, as a person says it: « Ce soir à 20:30 », « Demain à 20:30 ». */
export function whenItArrives(moment: Date, now: Date, language: AppLanguage): string {
  const t = getTranslator(language, 'notifications');
  const time = formatReminderTime(moment, language);
  const days = dayNumber(moment) - dayNumber(now);
  if (days === 0) {
    return t(moment.getHours() >= EVENING_FROM_HOUR ? 'when.tonight' : 'when.today', { time });
  }
  if (days === 1) return t('when.tomorrow', { time });
  return t('when.day', { day: weekday(moment, language), time });
}

/**
 * The first notification still to come, or null. `reading`: among the reading reminders only (the
 * screen before the alert shows the evening reminder, not the Friday one).
 */
export function nextNotification(
  notifications: readonly NotificationToSchedule[],
  now: Date,
  only: 'any' | 'reading' = 'any',
): NotificationToSchedule | null {
  return (
    notifications.find(
      (notification) =>
        notification.date.getTime() > now.getTime() &&
        (only === 'any' || notification.id.endsWith(READING_SLOT)),
    ) ?? null
  );
}
