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
  // Read only: the day is written once the full entrance has been seen to its end
  // (`rememberFullDay`). Written as it was read, an app restarted during the entrance (the first
  // launch restarts once for its writing direction) lost the day's descent (D150).
  return last === today ? 'direct' : 'full';
}

/** The full entrance was seen today: every other opening of the day goes straight to the home. */
export async function rememberFullDay(
  storage: KeyValueStorage | null,
  today: LocalDate,
): Promise<void> {
  // Never waited for: a storage that is slow or fails changes nothing on the screen.
  storage?.setItem(LAUNCH_DAY_KEY, today).catch(() => undefined);
}
