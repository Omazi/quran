/**
 * D149: the descent at the first opening of the day, then straight to the home all that day.
 */
import { createMemoryStorage } from '@/data/storage/memory-storage';
import type { LocalDate } from '@/domain/shared/local-date';
import type { KeyValueStorage } from '@/store';

import { LAUNCH_DAY_KEY, formOfToday, rememberFullDay } from '../launch-day';

const monday = '2026-12-07' as LocalDate;
const tuesday = '2026-12-08' as LocalDate;

describe('the form of the launch for today', () => {
  it('is the full one the first time of the day, then the brief one all day once it was seen', async () => {
    const storage = createMemoryStorage();
    expect(await formOfToday(storage, monday)).toBe('full');
    await rememberFullDay(storage, monday);
    expect(await storage.getItem(LAUNCH_DAY_KEY)).toBe(monday);
    expect(await formOfToday(storage, monday)).toBe('direct');
    expect(await formOfToday(storage, monday)).toBe('direct');
  });

  it('is the full one again the next day', async () => {
    const storage = createMemoryStorage();
    await rememberFullDay(storage, monday);
    expect(await formOfToday(storage, tuesday)).toBe('full');
    await rememberFullDay(storage, tuesday);
    expect(await formOfToday(storage, tuesday)).toBe('direct');
  });

  it('stays the full one while it was not seen to its end: an app restarted during it (D150)', async () => {
    // The first launch restarts the app once for its writing direction (Arabic on a phone, every
    // first launch on the web): reading the day must not use it up.
    const storage = createMemoryStorage();
    expect(await formOfToday(storage, monday)).toBe('full');
    expect(await storage.getItem(LAUNCH_DAY_KEY)).toBeNull();
    expect(await formOfToday(storage, monday)).toBe('full');
  });

  it('is the full one when there is nothing to remember it with, or the storage fails', async () => {
    expect(await formOfToday(null, monday)).toBe('full');
    const broken: KeyValueStorage = {
      getItem: () => Promise.reject(new Error('no storage')),
      setItem: () => Promise.reject(new Error('no storage')),
      removeItem: () => Promise.resolve(),
    };
    expect(await formOfToday(broken, monday)).toBe('full');
  });

  it('does not wait for the day to be written down', async () => {
    let written = false;
    const slow: KeyValueStorage = {
      getItem: () => Promise.resolve(null),
      setItem: () => new Promise<void>(() => undefined),
      removeItem: () => Promise.resolve(),
    };
    const form = await formOfToday(slow, monday);
    await rememberFullDay(slow, monday);
    written = true;
    expect(form).toBe('full');
    expect(written).toBe(true);
  });
});
