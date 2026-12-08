/**
 * D139, 4: the full launch (1.7 s) at the first opening of the day, the brief one (0.9 s) after.
 */
import { createMemoryStorage } from '@/data/storage/memory-storage';
import type { LocalDate } from '@/domain/shared/local-date';
import type { KeyValueStorage } from '@/store';

import { LAUNCH_DAY_KEY, formOfToday } from '../launch-day';

const monday = '2026-12-07' as LocalDate;
const tuesday = '2026-12-08' as LocalDate;

describe('the form of the launch for today', () => {
  it('is the full one the first time of the day, then the brief one all day', async () => {
    const storage = createMemoryStorage();
    expect(await formOfToday(storage, monday)).toBe('full');
    expect(await storage.getItem(LAUNCH_DAY_KEY)).toBe(monday);
    expect(await formOfToday(storage, monday)).toBe('brief');
    expect(await formOfToday(storage, monday)).toBe('brief');
  });

  it('is the full one again the next day', async () => {
    const storage = createMemoryStorage();
    await formOfToday(storage, monday);
    expect(await formOfToday(storage, tuesday)).toBe('full');
    expect(await formOfToday(storage, tuesday)).toBe('brief');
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
    written = true;
    expect(form).toBe('full');
    expect(written).toBe(true);
  });
});
