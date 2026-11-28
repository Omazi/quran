/**
 * The account of this phone with Supabase Auth: for now an anonymous account, made silently
 * (docs/AUTH-SETUP.md, "Connexion anonyme"), kept in the keychain, used by the Proches tab and
 * the sync. Nothing here is used while the `friendsAnonymous` flag is off.
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { readBuildEnvironment, readSupabaseConfig } from '@/data/sync';

import { createAccountService, type AccountService } from './account-service';
import { createAnonymousAuth, type AnonymousAuth } from './anonymous-auth';
import {
  createAppleProvider,
  createGoogleProvider,
  readGoogleClientIds,
  type AppleModule,
  type GoogleModule,
} from './identity-providers';
import { createSupabaseAuthApi } from './supabase-auth-api';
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
export {
  createAccountService,
  type AccountService,
  type AccountServiceOptions,
  type AccountState,
  type AuthLinkOutcome,
  type ProviderOutcome,
  type SignUpOutcome,
} from './account-service';
export { AccountAuthError, accountProblemOf } from './auth-errors';
export { AUTH_LINK_PATHS, authLinkUrl, parseAuthLink, type AuthLink } from './auth-link';
export {
  createAppleProvider,
  createGoogleProvider,
  readGoogleClientIds,
  type AppleModule,
  type GoogleClientIds,
  type GoogleModule,
  type IdentityProvider,
  type ProviderCredential,
} from './identity-providers';
export {
  createSupabaseAuthApi,
  type AuthUser,
  type SupabaseAuthApi,
  type TokenAnswer,
} from './supabase-auth-api';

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

let deviceAccount: AccountService | null | undefined;

/**
 * The account flow of this phone (docs/design/compte), over the same session as the Proches tab
 * and the sync: what it adopts, they use. Null where there is no account at all (no project, no
 * keychain: the web). The native modules of Apple and Google are loaded on the first tap only.
 */
export function deviceAccountService(): AccountService | null {
  if (deviceAccount === undefined) {
    const config = readSupabaseConfig(readBuildEnvironment());
    const device = deviceAnonymousAuth();
    deviceAccount =
      config === null || device === null
        ? null
        : createAccountService({
            api: createSupabaseAuthApi({ config }),
            device,
            providers: {
              apple: createAppleProvider({
                platform: Platform.OS,
                // `require` is untyped: AppleModule names the members used, as the module's v58
                // documentation gives them (tests: identity-providers.test.ts).
                // eslint-disable-next-line @typescript-eslint/no-require-imports
                load: () => require('expo-apple-authentication') as AppleModule,
              }),
              google: createGoogleProvider({
                platform: Platform.OS,
                clientIds: readGoogleClientIds(Constants.expoConfig?.extra),
                // Same: GoogleModule names the members used, after the v17 typings of the module.
                // eslint-disable-next-line @typescript-eslint/no-require-imports
                load: () => require('@react-native-google-signin/google-signin') as GoogleModule,
              }),
            },
          });
  }
  return deviceAccount;
}
