import { createMemoryStorage } from '@/data/storage/memory-storage';
import { stepScoresOf } from '@/domain/memorize';

import { MEMORIZE_SCREEN_CONFIG } from '../config';
import { createProgressStore } from '../progress-store';

describe('the stored progress of memorization', () => {
  it('keeps a best score and finds it again after a restart', async () => {
    const storage = createMemoryStorage();
    const first = createProgressStore(storage);
    await first.load();
    first.record(1, 'gaps', 0.9);
    await Promise.resolve();
    const again = createProgressStore(storage);
    await again.load();
    expect(stepScoresOf(again.get(), 1)).toEqual({ gaps: 0.9 });
  });

  it('tells the screens when a score changes, and not when it does not beat the best', async () => {
    const store = createProgressStore(createMemoryStorage());
    await store.load();
    const listener = jest.fn();
    store.subscribe(listener);
    store.record(112, 'read', 1);
    store.record(112, 'read', 0.5);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('starts empty from damaged storage, and still records', async () => {
    const storage = createMemoryStorage();
    await storage.setItem(MEMORIZE_SCREEN_CONFIG.storageKey, '{oops');
    const store = createProgressStore(storage);
    await store.load();
    store.record(1, 'read', 1);
    expect(stepScoresOf(store.get(), 1)).toEqual({ read: 1 });
  });

  it('works without any storage (this session only)', async () => {
    const store = createProgressStore(null);
    await store.load();
    store.record(1, 'read', 1);
    expect(stepScoresOf(store.get(), 1)).toEqual({ read: 1 });
  });
});
