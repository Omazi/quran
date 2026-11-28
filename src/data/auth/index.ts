/**
 * The account of this phone with Supabase Auth: for now an anonymous account, made silently
 * (docs/AUTH-SETUP.md, "Connexion anonyme"), kept in the keychain, used by the Proches tab and
 * the sync. Nothing here is used while the `friendsAnonymous` flag is off.
 */
import { Platform } from 'react-native';

import { readBuildEnvironment, readSupabaseConfig } from '@/data/sync';

import { createAnonymousAuth, type AnonymousAuth } from './anonymous-auth';
import { createSecureSessionStorage } from './secure-session-storage';
import type { SessionStorage } from './session-storage';

export {
  AnonymousAuthError,
  createAnonymousAuth,
  type AnonymousAuth,
  type AnonymousAuthFailure,
  type AnonymousAuthOptions,
  type AnonymousSession,
} from './anonymous-auth';
export {
  createSecureSessionStorage,
  SECURE_SESSION_KEY,
  SECURE_SESSION_SERVICE,
} from './secure-session-storage';
export { createMemorySessionStorage, type SessionStorage } from './session-storage';

/**
 * Where a platform keeps the account: the keychain on a phone (`expo-secure-store`, as
 * `docs/SECURITY.md` requires), none elsewhere. The web has no keychain: the tokens are never
 * written in clear, so there is no account there (demonstration in the Proches tab, progress kept
 * on the device).
 */
export function sessionStorageForPlatform(os: string): SessionStorage | null {
  return os === 'ios' || os === 'android' ? createSecureSessionStorage() : null;
}

/** The keychain of this phone, or null when the platform has none. */
export const deviceSessionStorage: SessionStorage | null = sessionStorageForPlatform(Platform.OS);

let deviceAuth: AnonymousAuth | null | undefined;

/**
 * The account of this phone: one for the whole app (the Proches tab and the sync share it).
 * Null when the build has no Supabase project or the phone has no keychain to keep it in.
 */
export function deviceAnonymousAuth(): AnonymousAuth | null {
  if (deviceAuth === undefined) {
    const config = readSupabaseConfig(readBuildEnvironment());
    deviceAuth =
      config === null || deviceSessionStorage === null
        ? null
        : createAnonymousAuth({ config, storage: deviceSessionStorage });
  }
  return deviceAuth;
}
