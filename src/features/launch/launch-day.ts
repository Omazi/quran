import type { LocalDate } from '@/domain/shared/local-date';
import type { KeyValueStorage } from '@/store';

import type { LaunchForm } from './launch-timeline';

/** The last day the full launch played, kept on the phone (never sent anywhere). */
export const LAUNCH_DAY_KEY = 'launch-full-day';

/**
 * The form of today's launch (D139, 4): the full one (1.7 s) at the first opening of the day, the
 * brief one (0.9 s) at the next. The day is written down as soon as the full one is chosen, without
 * waiting: the launch never waits for the storage to finish. With no storage, or one that fails,
 * the full one: better the whole page once too often than never.
 */
export async function formOfToday(
  storage: KeyValueStorage | null,
  today: LocalDate,
): Promise<LaunchForm> {
  if (storage === null) return 'full';
  let last: string | null = null;
  try {
    last = await storage.getItem(LAUNCH_DAY_KEY);
  } catch {
    return 'full';
  }
  if (last === today) return 'brief';
  storage.setItem(LAUNCH_DAY_KEY, today).catch(() => undefined);
  return 'full';
}
