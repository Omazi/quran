/**
 * The memorial khatmas with no server (D59, the Proches pattern of D33): a khatma made on this
 * phone is kept in its storage and read back; the demonstration's live in memory only.
 */
import { createMemoryStorage } from '@/data/storage/memory-storage';
import { DEMO_MEMORIAL_ID } from '@/data/memorial';
import { takeJuz } from '@/domain/memorial';
import { parseLocalDate } from '@/domain/shared/local-date';

import { MEMORIAL_SCREEN_CONFIG } from '../config';
import { createMemorialStore, findKhatma, isDemoMemorial, newInviteCode } from '../memorial-store';

const TODAY = parseLocalDate('2026-11-28');
const SELF = { id: 'self-7', name: 'Omar' };

describe('the memorial store', () => {
  it('keeps a khatma made on this phone, and reads it back after a restart', async () => {
    const storage = createMemoryStorage();
    const store = createMemorialStore(storage);
    await store.load();
    const made = store.create({
      deceasedName: 'Fatima',
      gender: 'female',
      self: SELF,
      today: TODAY,
    });
    store.update(made.id, (khatma) => takeJuz(khatma, 3, SELF.id));
    await Promise.resolve();
    const again = createMemorialStore(storage);
    await again.load();
    const read = findKhatma(again.get(), made.id);
    expect(read?.deceased).toEqual({ name: 'Fatima', gender: 'female' });
    expect(read?.shares[4]?.readerId).toBe(SELF.id);
  });

  it('keeps several khatmas side by side, each with its own readers and parts (D110, Finitions)', async () => {
    const storage = createMemoryStorage();
    const store = createMemorialStore(storage);
    await store.load();
    const fatima = store.create({
      deceasedName: 'Fatima',
      gender: 'female',
      self: SELF,
      today: TODAY,
    });
    const ahmed = store.create({ deceasedName: 'Ahmed', gender: 'male', self: SELF, today: TODAY });
    expect(fatima.id).not.toBe(ahmed.id);
    expect(fatima.inviteCode).not.toBe(ahmed.inviteCode);
    store.update(ahmed.id, (khatma) => takeJuz(khatma, 3, SELF.id));
    await Promise.resolve();
    const again = createMemorialStore(storage);
    await again.load();
    expect(again.get().local.map((khatma) => khatma.deceased.name)).toEqual(['Fatima', 'Ahmed']);
    // A part taken in one is not taken in the other.
    expect(findKhatma(again.get(), fatima.id)?.shares[4]?.readerId).not.toBe(SELF.id);
    expect(findKhatma(again.get(), ahmed.id)?.shares[4]?.readerId).toBe(SELF.id);
  });

  it('shows the demonstration without writing it', async () => {
    const storage = createMemoryStorage();
    const store = createMemorialStore(storage);
    store.seedDemo(TODAY, SELF);
    expect(findKhatma(store.get(), DEMO_MEMORIAL_ID)).not.toBeNull();
    store.update(DEMO_MEMORIAL_ID, (khatma) => takeJuz(khatma, 17, SELF.id));
    expect(findKhatma(store.get(), DEMO_MEMORIAL_ID)?.shares[32]?.readerId).toBe(SELF.id);
    expect(await storage.getItem(MEMORIAL_SCREEN_CONFIG.storageKey)).toBeNull();
    expect(isDemoMemorial(DEMO_MEMORIAL_ID)).toBe(true);
  });

  it('keeps going when the storage is damaged', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const store = createMemorialStore(
      createMemoryStorage({ [MEMORIAL_SCREEN_CONFIG.storageKey]: 'not json' }),
    );
    await store.load();
    expect(store.get().local).toEqual([]);
    error.mockRestore();
  });

  it('refuses to change a khatma it does not have', () => {
    expect(() => createMemorialStore(null).update('nope', (khatma) => khatma)).toThrow(RangeError);
  });

  it('draws invitation codes from the alphabet without look-alikes', () => {
    expect(newInviteCode(() => 0)).toBe('AAAAAA');
    expect(newInviteCode(() => 0.999)).toBe('999999');
    expect(newInviteCode()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
  });
});
