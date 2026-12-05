/**
 * What the app has already shown, to say it once (« le reste se découvre dans l'appli », D114;
 * offering-help.md › Creating tips: people who have used a feature, or seen its tip, are not told
 * again). Kept on the device, so that it survives a restart.
 */
import { createMemoryStorage } from '@/data/storage/memory-storage';

import { createDiscoveryLog, DISCOVERIES, DISCOVERY_STORAGE_KEY } from '../discoveries';

describe('the log of what was shown', () => {
  it('has seen nothing at first', async () => {
    const log = createDiscoveryLog(createMemoryStorage());
    for (const name of DISCOVERIES) expect(await log.has(name)).toBe(false);
  });

  it('remembers what was shown, and only that', async () => {
    const log = createDiscoveryLog(createMemoryStorage());
    await log.mark('voice-bubble');
    expect(await log.has('voice-bubble')).toBe(true);
    expect(await log.has('reads-arabic-sheet')).toBe(false);
    expect(await log.has('recognition-intro')).toBe(false);
  });

  it('survives a restart: a new log on the same storage knows it', async () => {
    const storage = createMemoryStorage();
    await createDiscoveryLog(storage).mark('recognition-intro');
    const afterRestart = createDiscoveryLog(storage);
    expect(await afterRestart.has('recognition-intro')).toBe(true);
    expect(await afterRestart.has('voice-bubble')).toBe(false);
  });

  it('keeps every name when two are marked at the same time', async () => {
    const storage = createMemoryStorage();
    const log = createDiscoveryLog(storage);
    await Promise.all([log.mark('voice-bubble'), log.mark('reads-arabic-sheet')]);
    const afterRestart = createDiscoveryLog(storage);
    expect(await afterRestart.has('voice-bubble')).toBe(true);
    expect(await afterRestart.has('reads-arabic-sheet')).toBe(true);
  });

  it('marking twice changes nothing', async () => {
    const storage = createMemoryStorage();
    const log = createDiscoveryLog(storage);
    await log.mark('voice-bubble');
    const once = await storage.getItem(DISCOVERY_STORAGE_KEY);
    await log.mark('voice-bubble');
    expect(await storage.getItem(DISCOVERY_STORAGE_KEY)).toBe(once);
  });

  it('shows again, rather than crash, when what was kept cannot be read', async () => {
    const storage = createMemoryStorage();
    await storage.setItem(DISCOVERY_STORAGE_KEY, '{not json');
    const log = createDiscoveryLog(storage);
    expect(await log.has('voice-bubble')).toBe(false);
    await log.mark('voice-bubble');
    expect(await createDiscoveryLog(storage).has('voice-bubble')).toBe(true);
  });

  it('ignores a name it does not know, and keeps the ones it does', async () => {
    const storage = createMemoryStorage();
    await storage.setItem(DISCOVERY_STORAGE_KEY, JSON.stringify(['voice-bubble', 'unheard-of', 7]));
    const log = createDiscoveryLog(storage);
    expect(await log.has('voice-bubble')).toBe(true);
    expect(await log.has('reads-arabic-sheet')).toBe(false);
  });

  it('refuses a name that is not one of the discoveries', async () => {
    const log = createDiscoveryLog(createMemoryStorage());
    // @ts-expect-error the type refuses it too: the test checks the explicit error at run time.
    await expect(log.mark('nothing')).rejects.toThrow(RangeError);
  });

  it('still answers when the storage fails: nothing is remembered, nothing breaks', async () => {
    const broken = {
      getItem: () => Promise.reject(new Error('disk')),
      setItem: () => Promise.reject(new Error('disk')),
      removeItem: () => Promise.reject(new Error('disk')),
    };
    const log = createDiscoveryLog(broken);
    expect(await log.has('voice-bubble')).toBe(false);
    await expect(log.mark('voice-bubble')).resolves.toBeUndefined();
  });
});
