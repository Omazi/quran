import type { LocalDate } from '@/domain/shared/local-date';
import type { KeyValueStorage } from '@/store';

/** The last day the entrance played, kept on the phone (never sent anywhere). */
export const LAUNCH_DAY_KEY = 'launch-full-day';

/**
 * The entrance of today (D149, the owner's answer of 11 December 2026): the descent at the first
 * opening of the day (`full`), then « directement l'accueil » (`direct`) at every other opening
 * of that day. The day is written down as soon as the descent is chosen, without waiting: the
 * entrance never waits for the storage to finish. With no storage, or one that fails, the descent:
 * better once too often than never.
 */
export type EntranceForm = 'full' | 'direct';

export async function formOfToday(
  storage: KeyValueStorage | null,
  today: LocalDate,
): Promise<EntranceForm> {
  if (storage === null) return 'full';
  let last: string | null = null;
  try {
    last = await storage.getItem(LAUNCH_DAY_KEY);
  } catch {
    return 'full';
  }
  if (last === today) return 'direct';
  storage.setItem(LAUNCH_DAY_KEY, today).catch(() => undefined);
  return 'full';
}
