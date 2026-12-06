import { deviceAnonymousAuth, type AnonymousAuth } from '@/data/auth';
import { createDemoSocial, createSupabaseSocial } from '@/data/social';
import {
  readBuildEnvironment,
  readSupabaseConfig,
  type SupabaseConfig,
  type SyncSession,
} from '@/data/sync';
import type { LocalDate } from '@/domain/shared/local-date';

import { isFriendsAnonymousEnabled } from './anonymous-flag';
import { latestOwnReadings } from './own-readings';
import type { SocialClient, SocialNotice } from './social-store';

/**
 * The name the profile of an anonymous account gets the first time: friends see it. There is no
 * screen to choose one yet; the owner decides how the person names themselves (a question in
 * docs/AUTH-SETUP.md).
 */
export const ANONYMOUS_PROFILE_NAME = 'Proche';

export interface AppAccountChoice {
  /** The `friendsAnonymous` flag. */
  readonly isAnonymousEnabled: boolean;
  /** The anonymous account of the phone, or null (no project, no keychain). */
  readonly auth: AnonymousAuth | null;
  readonly config: SupabaseConfig | null;
  readonly today: () => LocalDate;
}

/**
 * Where the Proches tab gets its friends: the Supabase project with the anonymous account when
 * the flag is on and the phone can keep an account; the demonstration otherwise.
 */
export function chooseSocialClient({
  isAnonymousEnabled,
  auth,
  config,
  today,
}: AppAccountChoice): SocialClient {
  if (isAnonymousEnabled && auth !== null && config !== null) {
    return createSupabaseSocial({
      config,
      auth,
      today,
      newProfileName: () => ANONYMOUS_PROFILE_NAME,
    });
  }
  return createDemoSocial({ today, ownReadings: latestOwnReadings });
}

/**
 * The account the sync uses: the session of the phone (docs/specs/sync.md § 7). With the flag
 * on, the anonymous account is made on the first sync, and once a person signs in or up (the
 * account flow, docs/design/compte) the same session carries the real account: the sync then
 * uses it, the account id unchanged after a link, the other account's after a sign-in. With the
 * flag off, only a real account syncs: no anonymous account is ever made silently.
 */
export function chooseSyncSession({
  isAnonymousEnabled,
  auth,
}: Pick<AppAccountChoice, 'isAnonymousEnabled' | 'auth'>): SyncSession | null {
  if (auth === null) return null;
  if (isAnonymousEnabled) return auth.syncSession();
  const realAccount = async () => {
    const session = await auth.current();
    return session !== null && !session.isAnonymous ? session : null;
  };
  return {
    getAccount: async () => (await realAccount())?.userId ?? null,
    getAccessToken: async () => (await realAccount())?.accessToken ?? null,
  };
}

/** The account of this phone for this build's Proches tab: null while the flag is off. */
function appAnonymousAuth(): AnonymousAuth | null {
  return isFriendsAnonymousEnabled() ? deviceAnonymousAuth() : null;
}

/**
 * The Proches tab's client for this build, and the notice to show when the build wanted real
 * friends (flag on) but the phone cannot have an account (no project, no keychain).
 */
export function appSocialClient(today: () => LocalDate): {
  client: SocialClient;
  notice: SocialNotice | null;
} {
  const isAnonymousEnabled = isFriendsAnonymousEnabled();
  const client = chooseSocialClient({
    isAnonymousEnabled,
    auth: appAnonymousAuth(),
    config: readSupabaseConfig(readBuildEnvironment()),
    today,
  });
  return { client, notice: isAnonymousEnabled && client.isDemonstration ? 'not-connected' : null };
}

/**
 * The account the sync of this build uses (`session` of src/app/_layout.tsx): the session of the
 * phone, anonymous (flag on) or real (after the account flow); none on a phone without keychain.
 */
export function appSyncSession(): SyncSession | null {
  return chooseSyncSession({
    isAnonymousEnabled: isFriendsAnonymousEnabled(),
    // The phone's session whatever the flag: a real account syncs even without anonymous ones.
    auth: deviceAnonymousAuth(),
  });
}
