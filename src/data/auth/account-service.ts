import { AccountAuthError } from './auth-errors';
import { AUTH_LINK_PATHS, authLinkUrl, parseAuthLink } from './auth-link';
import type { AnonymousAuth, AnonymousSession } from './anonymous-auth';
import type { IdentityProvider } from './identity-providers';
import type { SupabaseAuthApi } from './supabase-auth-api';

/**
 * The account flow's ways in (docs/design/compte), over the session of the phone. The rule that
 * keeps everything (README, "Notes pour la construction"; docs/AUTH-SETUP.md, "attacher Apple,
 * Google ou un e-mail sans rien perdre"): while the phone holds its anonymous account, a new
 * identity is ATTACHED to it (same account id: same friends, same progress) instead of opening a
 * second account. Only when the identity already belongs to another account does the phone sign
 * in to that one (the progress follows through the sync; the anonymous account's friends stay
 * with it, as AUTH-SETUP says).
 */

/** Who the phone is signed in as, for the screens. */
export type AccountState =
  | { readonly kind: 'none' }
  | { readonly kind: 'anonymous'; readonly userId: string }
  | {
      readonly kind: 'account';
      readonly userId: string;
      readonly email: string | null;
      readonly provider: string;
    };

/** After "Créer mon compte": in, or waiting for the confirmation of the address. */
export type SignUpOutcome = 'signed-in' | 'confirmation-pending';

export interface ProviderOutcome {
  /** The first name the provider gave, to fill in the profile step, or null. */
  readonly givenName: string | null;
}

/** What the link of an e-mail opened. */
export type AuthLinkOutcome =
  | { readonly kind: 'recovery'; readonly email: string | null }
  | { readonly kind: 'confirmed' }
  | { readonly kind: 'expired'; readonly path: string };

export interface AccountService {
  current(): Promise<AccountState>;
  signUpWithEmail(email: string, password: string): Promise<SignUpOutcome>;
  signInWithEmail(email: string, password: string): Promise<void>;
  continueWith(method: 'apple' | 'google'): Promise<ProviderOutcome>;
  /** Whether a way can be offered on this phone (Apple: iOS with the capability). */
  isAvailable(method: 'apple' | 'google'): Promise<boolean>;
  sendPasswordReset(email: string): Promise<void>;
  /** The link of an e-mail, or null when the URL is not one of them. */
  openAuthLink(url: string): Promise<AuthLinkOutcome | null>;
  setNewPassword(password: string): Promise<void>;
  signOut(): Promise<void>;
}

export interface AccountServiceOptions {
  readonly api: SupabaseAuthApi;
  readonly device: AnonymousAuth;
  readonly providers: Readonly<Record<'apple' | 'google', IdentityProvider>>;
}

/** The answers of a link that mean "this identity has its own account already". */
const BELONGS_TO_ANOTHER_ACCOUNT: ReadonlySet<string> = new Set([
  'identity_already_exists',
  'email_exists',
  'user_already_exists',
]);

const CONFIRM_REDIRECT = authLinkUrl(AUTH_LINK_PATHS.accountConfirmed);
const RESET_REDIRECT = authLinkUrl(AUTH_LINK_PATHS.resetPassword);

function stateOf(session: AnonymousSession | null): AccountState {
  if (session === null) return { kind: 'none' };
  if (session.isAnonymous) return { kind: 'anonymous', userId: session.userId };
  return {
    kind: 'account',
    userId: session.userId,
    email: session.email,
    provider: session.provider,
  };
}

export function createAccountService({
  api,
  device,
  providers,
}: AccountServiceOptions): AccountService {
  /** The anonymous account to attach to, or null (none, or already a real account). */
  async function anonymousSession(): Promise<AnonymousSession | null> {
    // A session that cannot be read (no network) is not attached to: the sign-in itself will
    // say "offline" in its own words.
    const session = await device.current().catch(() => null);
    return session !== null && session.isAnonymous ? session : null;
  }

  async function requireSession(): Promise<AnonymousSession> {
    const session = await device.current();
    if (session === null) throw new AccountAuthError('unknown', 'no_session');
    return session;
  }

  return {
    current: async () => stateOf(await device.current().catch(() => null)),

    signUpWithEmail: async (email, password) => {
      const anonymous = await anonymousSession();
      if (anonymous !== null) {
        // The address and the password join the phone's account (Supabase allows both at once for
        // an anonymous user). The answer is the user only: a new token says what changed.
        await api.updateUser(anonymous.accessToken, { email, password }, CONFIRM_REDIRECT);
        const refreshed = await device.refreshNow();
        return refreshed !== null && !refreshed.isAnonymous ? 'signed-in' : 'confirmation-pending';
      }
      const { session } = await api.signUp(email, password, CONFIRM_REDIRECT);
      if (session === null) return 'confirmation-pending';
      await device.adopt(session);
      return 'signed-in';
    },

    signInWithEmail: async (email, password) => {
      await device.adopt(await api.signInWithPassword(email, password));
    },

    isAvailable: (method) => providers[method].isAvailable(),

    continueWith: async (method) => {
      const credential = await providers[method].signIn();
      const grant = { provider: method, idToken: credential.idToken, nonce: credential.nonce };
      const anonymous = await anonymousSession();
      if (anonymous !== null) {
        try {
          await device.adopt(
            await api.signInWithIdToken({ ...grant, linkTo: anonymous.accessToken }),
          );
          return { givenName: credential.givenName };
        } catch (error) {
          if (!(error instanceof AccountAuthError) || !BELONGS_TO_ANOTHER_ACCOUNT.has(error.code)) {
            throw error;
          }
          // This Apple or Google already has its account: sign in to it.
        }
      }
      await device.adopt(await api.signInWithIdToken(grant));
      return { givenName: credential.givenName };
    },

    sendPasswordReset: (email) => api.recover(email, RESET_REDIRECT),

    openAuthLink: async (url) => {
      const link = parseAuthLink(url);
      if (link === null) return null;
      if (link.kind === 'refused') return { kind: 'expired', path: link.path };
      let user;
      try {
        user = await api.getUser(link.accessToken);
      } catch (error) {
        // The token of the link was refused: as good as expired. No network: say it.
        if (error instanceof AccountAuthError && error.problem === 'offline') throw error;
        return { kind: 'expired', path: link.path };
      }
      await device.adopt({
        accessToken: link.accessToken,
        refreshToken: link.refreshToken,
        expiresIn: link.expiresIn,
        user,
      });
      return link.type === 'recovery'
        ? { kind: 'recovery', email: user.email }
        : { kind: 'confirmed' };
    },

    setNewPassword: async (password) => {
      const session = await requireSession();
      await api.updateUser(session.accessToken, { password });
    },

    signOut: () => device.forget(),
  };
}
