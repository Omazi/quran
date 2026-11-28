import { AccountAuthError } from './auth-errors';
import { newNonce, sha256Hex } from './sha256';

/**
 * Sign in with Apple and with Google, on the phone, without a web page: the system's sheet gives
 * an ID token, which Supabase Auth turns into a session (`signInWithIdToken`). Each provider is
 * given its native module, so that the rules here are tested without a phone.
 *
 * Not tried on a phone yet: the Apple capability and the Google client IDs are steps of the owner
 * (docs/AUTH-SETUP.md). Until they are done, the provider answers `not-configured` and the screen
 * says so calmly; it never enters the app without an account.
 */

export interface ProviderCredential {
  readonly idToken: string;
  /** The raw nonce whose hash is in the token (Apple), given to Supabase to check it. */
  readonly nonce?: string;
  /** The first name the provider gave (Apple: only the first time), to fill in the profile. */
  readonly givenName: string | null;
}

export interface IdentityProvider {
  readonly method: 'apple' | 'google';
  /** Whether this build on this phone can offer it. No network. */
  isAvailable(): Promise<boolean>;
  /** Opens the provider's sheet. Rejects with an `AccountAuthError` (`cancelled` included). */
  signIn(): Promise<ProviderCredential>;
}

// --- Apple -------------------------------------------------------------------------------------

/** What the app uses of expo-apple-authentication (its v58 documentation, read on 28 Nov 2026). */
export interface AppleModule {
  isAvailableAsync(): Promise<boolean>;
  signInAsync(options: { requestedScopes?: number[]; nonce?: string }): Promise<{
    identityToken: string | null;
    fullName: { givenName: string | null } | null;
  }>;
  readonly AppleAuthenticationScope: { readonly FULL_NAME: number; readonly EMAIL: number };
}

/**
 * The codes of expo-apple-authentication that mean the capability is missing or the system cannot
 * offer it (the entitlement absent from the signed app comes back as an unknown authorization
 * error, 1000): the calm "not available yet", not an error to retry.
 */
const APPLE_NOT_CONFIGURED: ReadonlySet<string> = new Set([
  'ERR_REQUEST_UNKNOWN',
  'ERR_REQUEST_NOT_HANDLED',
  'ERR_INVALID_OPERATION',
  'ERR_REQUEST_NOT_INTERACTIVE',
]);

function codeOf(error: unknown): string {
  if (typeof error !== 'object' || error === null) return '';
  const { code } = error as { code?: unknown };
  return typeof code === 'string' || typeof code === 'number' ? String(code) : '';
}

export function createAppleProvider({
  platform,
  load,
}: {
  readonly platform: string;
  /** Loads the native module only when it is needed (it exists on iOS only). */
  readonly load: () => AppleModule;
}): IdentityProvider {
  async function isAvailable(): Promise<boolean> {
    if (platform !== 'ios') return false;
    try {
      return await load().isAvailableAsync();
    } catch {
      return false;
    }
  }
  return {
    method: 'apple',
    isAvailable,
    signIn: async () => {
      if (!(await isAvailable())) throw new AccountAuthError('not-configured', 'apple_unavailable');
      const apple = load();
      const nonce = newNonce();
      let credential: Awaited<ReturnType<AppleModule['signInAsync']>>;
      try {
        credential = await apple.signInAsync({
          requestedScopes: [
            apple.AppleAuthenticationScope.FULL_NAME,
            apple.AppleAuthenticationScope.EMAIL,
          ],
          // Apple puts this value in the token as it is; Supabase hashes the raw one to compare.
          nonce: sha256Hex(nonce),
        });
      } catch (error) {
        const code = codeOf(error);
        if (code === 'ERR_REQUEST_CANCELED') throw new AccountAuthError('cancelled', code);
        if (APPLE_NOT_CONFIGURED.has(code)) throw new AccountAuthError('not-configured', code);
        throw new AccountAuthError('unknown', code, 'apple sign-in');
      }
      if (credential.identityToken === null || credential.identityToken === '') {
        throw new AccountAuthError('unknown', 'apple_no_token');
      }
      return {
        idToken: credential.identityToken,
        nonce,
        givenName: credential.fullName?.givenName ?? null,
      };
    },
  };
}

// --- Google ------------------------------------------------------------------------------------

/** What the app uses of @react-native-google-signin/google-signin (v17 typings). */
export interface GoogleModule {
  readonly GoogleSignin: {
    configure(options: { webClientId?: string; iosClientId?: string }): void;
    hasPlayServices(options?: { showPlayServicesUpdateDialog?: boolean }): Promise<boolean>;
    signIn(): Promise<
      | {
          type: 'success';
          data: { idToken: string | null; user: { givenName: string | null } };
        }
      | { type: 'cancelled'; data: null }
    >;
  };
  readonly statusCodes: Readonly<Record<string, string>>;
}

export interface GoogleClientIds {
  readonly iosClientId: string;
  readonly webClientId: string;
}

/**
 * The client IDs of the build (app.config.js puts them in `extra.googleSignIn`), or null for a
 * missing one: the iOS one on iOS (its URL scheme exists only then), the web one on Android (the
 * audience of the token there).
 */
export function readGoogleClientIds(extra: unknown): GoogleClientIds {
  const value =
    typeof extra === 'object' && extra !== null
      ? (extra as { googleSignIn?: unknown }).googleSignIn
      : undefined;
  const saved =
    typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const read = (key: string) =>
    typeof saved[key] === 'string' ? (saved[key] as string).trim() : '';
  return { iosClientId: read('iosClientId'), webClientId: read('webClientId') };
}

/** A Google error code of Android's API (DEVELOPER_ERROR): the client is not set up for this app. */
const ANDROID_DEVELOPER_ERROR = '10';

export function createGoogleProvider({
  platform,
  clientIds,
  load,
}: {
  readonly platform: string;
  readonly clientIds: GoogleClientIds;
  readonly load: () => GoogleModule;
}): IdentityProvider {
  const isConfigured =
    (platform === 'ios' && clientIds.iosClientId !== '') ||
    (platform === 'android' && clientIds.webClientId !== '');
  let isConfiguredInModule = false;
  return {
    method: 'google',
    isAvailable: async () => isConfigured,
    signIn: async () => {
      if (!isConfigured) throw new AccountAuthError('not-configured', 'google_no_client_id');
      const { GoogleSignin, statusCodes } = load();
      try {
        if (!isConfiguredInModule) {
          GoogleSignin.configure({
            ...(clientIds.webClientId === '' ? {} : { webClientId: clientIds.webClientId }),
            ...(clientIds.iosClientId === '' ? {} : { iosClientId: clientIds.iosClientId }),
          });
          isConfiguredInModule = true;
        }
        if (platform === 'android') {
          await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
        }
        const response = await GoogleSignin.signIn();
        if (response.type !== 'success')
          throw new AccountAuthError('cancelled', 'google_cancelled');
        if (response.data.idToken === null || response.data.idToken === '') {
          throw new AccountAuthError('not-configured', 'google_no_token');
        }
        return { idToken: response.data.idToken, givenName: response.data.user.givenName };
      } catch (error) {
        if (error instanceof AccountAuthError) throw error;
        const code = codeOf(error);
        if (code === statusCodes.SIGN_IN_CANCELLED || code === statusCodes.IN_PROGRESS) {
          throw new AccountAuthError('cancelled', code);
        }
        if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE || code === ANDROID_DEVELOPER_ERROR) {
          throw new AccountAuthError('not-configured', code);
        }
        throw new AccountAuthError('unknown', code, 'google sign-in');
      }
    },
  };
}
