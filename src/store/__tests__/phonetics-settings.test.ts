/**
 * The phonetics of the reader (D58): what the reader shows, whether a tap on a word opens its
 * phonetics, and the colour of the hard sounds. Kept on the device, synced with the account (the
 * latest choice wins), upgraded from a version 10 document.
 */
import { createMemoryStorage } from '@/data/storage';

import { loadAppStore } from '../app-store';
import { readStoredData, writeStoredData } from '../stored-data';
import { createTestAppStore } from '../test-support/test-store';
import type { PhoneticDisplay } from '../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

let clock = 10_000;

function load(storage = createMemoryStorage()) {
  return loadAppStore({
    storage,
    drawUserSeed: () => 5,
    onStorageError: jest.fn(),
    now: () => clock,
    newDeviceId: () => 'phone',
  });
}

describe('the phonetics settings', () => {
  it('show the Arabic only, keep the tap for the bars and colour the hard sounds at first', () => {
    const { settings } = createTestAppStore().getState();
    expect(settings).toMatchObject({
      phoneticDisplay: 'arabic',
      phoneticWordTap: false,
      phoneticColours: true,
    });
  });

  it.each<PhoneticDisplay>(['arabic', 'arabic-phonetic', 'phonetic'])(
    'remember the display "%s"',
    (display) => {
      const store = createTestAppStore();
      store.getState().setPhoneticDisplay(display);
      expect(store.getState().settings.phoneticDisplay).toBe(display);
    },
  );

  it('switch the word tap and the colours one at a time', () => {
    const store = createTestAppStore();
    store.getState().setPhoneticWordTap(true);
    store.getState().setPhoneticColours(false);
    expect(store.getState().settings).toMatchObject({
      phoneticWordTap: true,
      phoneticColours: false,
    });
  });

  it('change nothing, and write nothing, when set to what they already are', () => {
    const store = createTestAppStore();
    const before = store.getState().settings;
    store.getState().setPhoneticDisplay('arabic');
    store.getState().setPhoneticWordTap(false);
    store.getState().setPhoneticColours(true);
    expect(store.getState().settings).toBe(before);
  });

  it('refuse an unknown display and anything but true or false', () => {
    const store = createTestAppStore();
    expect(() => store.getState().setPhoneticDisplay('latin' as PhoneticDisplay)).toThrow(
      RangeError,
    );
    expect(() => store.getState().setPhoneticWordTap(1 as unknown as boolean)).toThrow(TypeError);
    expect(() => store.getState().setPhoneticColours('on' as unknown as boolean)).toThrow(
      TypeError,
    );
    expect(store.getState().settings.phoneticDisplay).toBe('arabic');
  });

  it('are written to the device and read back at the next launch', async () => {
    const storage = createMemoryStorage();
    const first = await load(storage);
    first.store.getState().setPhoneticDisplay('phonetic');
    first.store.getState().setPhoneticWordTap(true);
    await first.store.whenSaved();

    const second = await load(storage);
    expect(second.store.getState().settings).toMatchObject({
      phoneticDisplay: 'phonetic',
      phoneticWordTap: true,
    });
  });
});

describe('a document of version 10, from before the phonetics', () => {
  const written = (change: Record<string, unknown>) => {
    const { settings, journal } = createTestAppStore().getState();
    const { phoneticDisplay: _d, phoneticWordTap: _t, phoneticColours: _c, ...older } = settings;
    return JSON.stringify({
      version: 10,
      settings: { ...older, ...change },
      journal,
      timeSpent: {},
    });
  };

  it('is upgraded: Arabic only, the tap for the bars, colours on, nothing else changes', () => {
    const { settings } = createTestAppStore().getState();
    const reading = readStoredData(written({}));
    expect(reading.settings).toEqual(settings);
    expect(reading.wasUpgraded).toBe(true);
  });

  it('is discarded when a phonetics setting it holds is damaged', () => {
    expect(readStoredData(written({ phoneticDisplay: 'latin' }))).toMatchObject({
      settings: null,
      discarded: ['settings'],
    });
  });

  it('a current document with a damaged phonetics setting is discarded too', () => {
    const { settings, journal } = createTestAppStore().getState();
    const document = JSON.parse(writeStoredData({ settings, journal })) as Record<string, unknown>;
    const damaged = { ...document, settings: { ...settings, phoneticColours: 'yes' } };
    expect(readStoredData(JSON.stringify(damaged))).toMatchObject({ settings: null });
  });
});

describe('the phonetics settings follow the person to their other phones', () => {
  it('send the setting that changed', async () => {
    const { store } = await load();
    store.getState().syncStartAccount('user-1');
    clock += 1;
    store.getState().setPhoneticDisplay('arabic-phonetic');
    expect(store.getState().sync.outbox).toContainEqual(
      expect.objectContaining({
        kind: 'setting',
        key: 'phoneticDisplay',
        value: 'arabic-phonetic',
      }),
    );
  });

  it('take the latest choice, and refuse a value the store would refuse', async () => {
    const { store } = await load();
    store.getState().syncStartAccount('user-1');
    const receive = (key: string, value: string | boolean, at: number, cursor: number) =>
      store
        .getState()
        .syncReceive([{ kind: 'setting', key, value, at, device: 'tablet' }], cursor, clock);
    receive('phoneticDisplay', 'phonetic', 90_000, 1);
    expect(store.getState().settings.phoneticDisplay).toBe('phonetic');
    receive('phoneticDisplay', 'arabic', 60_000, 2);
    expect(store.getState().settings.phoneticDisplay).toBe('phonetic');
    receive('phoneticDisplay', 'latin', 95_000, 3);
    expect(store.getState().settings.phoneticDisplay).toBe('phonetic');
    receive('phoneticWordTap', true, 96_000, 4);
    expect(store.getState().settings.phoneticWordTap).toBe(true);
  });
});
