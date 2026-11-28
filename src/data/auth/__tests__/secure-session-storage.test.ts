import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import {
  createAnonymousAuth,
  createSecureSessionStorage,
  deviceSessionStorage,
  SECURE_SESSION_KEY,
  SECURE_SESSION_SERVICE,
  sessionStorageForPlatform,
  type SessionStorage,
} from '@/data/auth';

/** The keychain of the phone, in memory: what was written, under which name and options. */
jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  const name = (key: string, options?: { keychainService?: string }) =>
    `${options?.keychainService ?? ''}/${key}`;
  return {
    AFTER_FIRST_UNLOCK: 0,
    WHEN_UNLOCKED: 5,
    __items: items,
    getItemAsync: jest.fn(async (key: string, options?: { keychainService?: string }) => {
      return items.get(name(key, options)) ?? null;
    }),
    setItemAsync: jest.fn(
      async (key: string, value: string, options?: { keychainService?: string }) => {
        items.set(name(key, options), value);
      },
    ),
    deleteItemAsync: jest.fn(async (key: string, options?: { keychainService?: string }) => {
      items.delete(name(key, options));
    }),
  };
});

const store = SecureStore as jest.Mocked<typeof SecureStore> & { __items: Map<string, string> };
const EXPECTED_OPTIONS = {
  keychainService: SECURE_SESSION_SERVICE,
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

beforeEach(() => {
  store.__items.clear();
  jest.clearAllMocks();
});

describe('the keychain that keeps the account of the phone', () => {
  it('reads nothing when nothing was kept', async () => {
    const storage = createSecureSessionStorage();
    await expect(storage.read()).resolves.toBeNull();
    expect(store.getItemAsync).toHaveBeenCalledWith(SECURE_SESSION_KEY, EXPECTED_OPTIONS);
  });

  it('writes, reads back and clears one text, under its own name', async () => {
    const storage = createSecureSessionStorage();
    await storage.write('{"version":1}');
    await expect(storage.read()).resolves.toBe('{"version":1}');
    await storage.clear();
    await expect(storage.read()).resolves.toBeNull();
    expect(store.__items.size).toBe(0);
  });

  it('asks for "after first unlock", so the sync also works with the phone locked', async () => {
    const storage = createSecureSessionStorage();
    await storage.write('x');
    await storage.clear();
    expect(store.setItemAsync).toHaveBeenCalledWith(SECURE_SESSION_KEY, 'x', EXPECTED_OPTIONS);
    expect(store.deleteItemAsync).toHaveBeenCalledWith(SECURE_SESSION_KEY, EXPECTED_OPTIONS);
    // Never the default (WHEN_UNLOCKED), never biometrics.
    for (const call of [
      ...store.getItemAsync.mock.calls,
      ...store.setItemAsync.mock.calls,
      ...store.deleteItemAsync.mock.calls,
    ]) {
      const options = call[call.length - 1] as SecureStore.SecureStoreOptions;
      expect(options.keychainAccessible).toBe(SecureStore.AFTER_FIRST_UNLOCK);
      expect(options.requireAuthentication).toBeUndefined();
    }
  });

  it('rejects when the keychain fails, so that no second account is made', async () => {
    store.getItemAsync.mockRejectedValueOnce(new Error('keychain locked'));
    store.setItemAsync.mockRejectedValueOnce(new Error('keychain full'));
    const storage = createSecureSessionStorage();
    await expect(storage.read()).rejects.toThrow();
    await expect(storage.write('x')).rejects.toThrow();
  });

  it('keeps the account across two launches of the app', async () => {
    const config = { url: 'https://project.supabase.co', publicKey: 'sb_publishable_test_key_123' };
    const user = '11111111-1111-4111-8111-111111111111';
    const answer = (refresh: string) =>
      new Response(
        JSON.stringify({
          access_token: `access-${refresh}`,
          expires_in: 3600,
          refresh_token: refresh,
          user: { id: user, is_anonymous: true },
        }),
        { status: 200 },
      );
    const paths: string[] = [];
    const request = (async (input: RequestInfo | URL) => {
      const path = String(input).replace(config.url, '');
      paths.push(path);
      return answer(path.endsWith('signup') ? 'first' : 'second');
    }) as typeof fetch;

    const launch = (storage: SessionStorage) =>
      createAnonymousAuth({ config, storage, fetch: request });
    expect((await launch(createSecureSessionStorage()).ensure()).userId).toBe(user);
    // A new launch: a new object in memory, the same keychain. No second account.
    expect((await launch(createSecureSessionStorage()).ensure()).userId).toBe(user);
    expect(paths).toEqual(['/auth/v1/signup', '/auth/v1/token?grant_type=refresh_token']);
    // Only the account id and the refresh token are in the keychain, never the access token.
    const kept = [...store.__items.values()].join('');
    expect(kept).toContain('second');
    expect(kept).not.toContain('access-');
  });
});

describe('the keychain of this build', () => {
  it('is the secure store on a phone', () => {
    expect(sessionStorageForPlatform('ios')).not.toBeNull();
    expect(sessionStorageForPlatform('android')).not.toBeNull();
  });

  it('is none on the web, which has no keychain: no account there', () => {
    expect(sessionStorageForPlatform('web')).toBeNull();
  });

  it('is the one of the platform the tests run as', () => {
    expect(deviceSessionStorage === null).toBe(Platform.OS === 'web');
  });
});
