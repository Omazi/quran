import * as SecureStore from 'expo-secure-store';

import type { SessionStorage } from './session-storage';

/** The name of the kept account in the keychain (docs/AUTH-SETUP.md, "Connexion anonyme"). */
export const SECURE_SESSION_KEY = 'supabase-anonymous-session';

/** The keychain service of the app's account: its own, so nothing else can overwrite it. */
export const SECURE_SESSION_SERVICE = 'jannatuk.auth';

/**
 * The same options on every call. `AFTER_FIRST_UNLOCK`: the account can be read once the phone
 * has been unlocked after starting, so the sync also works while the phone is locked again; the
 * entry is encrypted with the device, and follows the person to a new iPhone through an encrypted
 * backup (not a `THIS_DEVICE_ONLY` level: changing phone must keep the friends, D16). No
 * biometrics: the app reads it silently.
 */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: SECURE_SESSION_SERVICE,
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

/**
 * The keychain of the phone (iOS Keychain, Android Keystore through `expo-secure-store`), as
 * `docs/SECURITY.md` requires for session tokens. A failure is passed on as a rejection: the
 * anonymous account then reports `storage` and never makes a second account in its place.
 *
 * Not checked on a phone yet (Jest only, with the module imitated).
 *
 * The config plugin of expo-secure-store is not used on purpose: it would replace the Android
 * backup rules by its own, which keep only the shared preferences and would leave the progress
 * out of every backup (docs/specs/sync.md, 4), and it would add a Face ID text the app has no use
 * for. Without its rules the encrypted entry can travel in an Android backup without its key: the
 * module then answers null (it says so in its code), and the phone makes a new account.
 */
export function createSecureSessionStorage(): SessionStorage {
  return {
    read: () => SecureStore.getItemAsync(SECURE_SESSION_KEY, OPTIONS),
    write: (value) => SecureStore.setItemAsync(SECURE_SESSION_KEY, value, OPTIONS),
    clear: () => SecureStore.deleteItemAsync(SECURE_SESSION_KEY, OPTIONS),
  };
}
