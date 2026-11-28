import type { SupabaseConfig } from '@/data/sync';

import { accountErrorOfAnswer, AccountAuthError } from './auth-errors';

/**
 * The calls of Supabase Auth the account needs, through its REST API with `fetch` (no library,
 * like the anonymous account and the sync). Paths, bodies and answers follow the source of
 * supabase/auth read on 28 November 2026 (internal/api: signup.go, token.go, token_oidc.go,
 * user.go, recover.go, verify.go) and the documentation of Supabase; NOT VERIFIED against the
 * real project.
 *
 * - `POST /signup` {email, password} → a session, or only the user while the address waits for
 *   its confirmation ("Confirm email" on in the dashboard).
 * - `POST /token?grant_type=password` {email, password} → a session.
 * - `POST /token?grant_type=id_token` {provider, id_token, nonce, link_identity} → a session.
 *   With `link_identity: true` and the bearer of the current account, the identity is attached
 *   to that account (the same user id) instead of opening another one.
 * - `PUT /user` {email?, password?} with the bearer → the user (no new tokens).
 * - `POST /recover` {email} → nothing; the link of the e-mail opens `redirect_to`.
 * - `GET /user` with the bearer → the user.
 *
 * `redirect_to` goes in the query string, where the server reads it.
 */

/** The account as Supabase Auth describes it (only what the app reads). */
export interface AuthUser {
  readonly id: string;
  readonly email: string | null;
  readonly isAnonymous: boolean;
  /** The first way the account was made: `anonymous`, `email`, `apple`, `google`. */
  readonly provider: string;
  /** The address is confirmed (or there is none to confirm). */
  readonly isEmailConfirmed: boolean;
  /** An address waiting for its confirmation (`new_email`), or null. */
  readonly pendingEmail: string | null;
}

/** A session answered by the server: what the phone keeps, and who it is. */
export interface TokenAnswer {
  readonly accessToken: string;
  readonly refreshToken: string;
  /** Seconds. */
  readonly expiresIn: number;
  readonly user: AuthUser;
}

export interface IdTokenGrant {
  readonly provider: 'apple' | 'google';
  readonly idToken: string;
  /** The raw nonce whose hash the provider put in the token, when there is one. */
  readonly nonce?: string;
  /** The access token of the account to attach the identity to (linking), or none. */
  readonly linkTo?: string;
}

export interface SupabaseAuthApi {
  signUp(
    email: string,
    password: string,
    redirectTo: string,
  ): Promise<{
    readonly session: TokenAnswer | null;
    readonly user: AuthUser;
  }>;
  signInWithPassword(email: string, password: string): Promise<TokenAnswer>;
  signInWithIdToken(grant: IdTokenGrant): Promise<TokenAnswer>;
  updateUser(
    accessToken: string,
    changes: { readonly email?: string; readonly password?: string },
    redirectTo?: string,
  ): Promise<AuthUser>;
  recover(email: string, redirectTo: string): Promise<void>;
  getUser(accessToken: string): Promise<AuthUser>;
}

export interface SupabaseAuthApiOptions {
  readonly config: SupabaseConfig;
  readonly fetch?: typeof fetch;
  readonly timeoutMs?: number;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9._~+/=-]{1,4096}$/;

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionalText(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

/** The user of an answer, or null when the answer is not one. */
export function parseAuthUser(value: unknown): AuthUser | null {
  if (!isRecord(value) || typeof value.id !== 'string' || !UUID_PATTERN.test(value.id)) {
    return null;
  }
  const email = optionalText(value.email);
  const appMetadata = isRecord(value.app_metadata) ? value.app_metadata : {};
  const isAnonymous = value.is_anonymous === true;
  const provider = optionalText(appMetadata.provider) ?? (isAnonymous ? 'anonymous' : 'email');
  return {
    id: value.id,
    email,
    isAnonymous,
    provider,
    isEmailConfirmed: email === null || optionalText(value.email_confirmed_at) !== null,
    pendingEmail: optionalText(value.new_email),
  };
}

/** A session of an answer, or null when the answer is not one. */
export function parseTokenAnswer(value: unknown): TokenAnswer | null {
  if (!isRecord(value)) return null;
  const { access_token: accessToken, refresh_token: refreshToken, expires_in: expiresIn } = value;
  const user = parseAuthUser(value.user);
  if (user === null) return null;
  if (typeof accessToken !== 'string' || !TOKEN_PATTERN.test(accessToken)) return null;
  if (typeof refreshToken !== 'string' || !TOKEN_PATTERN.test(refreshToken)) return null;
  if (typeof expiresIn !== 'number' || !(expiresIn > 0)) return null;
  return { accessToken, refreshToken, expiresIn, user };
}

function withRedirect(path: string, redirectTo: string | undefined): string {
  if (redirectTo === undefined) return path;
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}redirect_to=${encodeURIComponent(redirectTo)}`;
}

export function createSupabaseAuthApi({
  config,
  fetch: request = fetch,
  timeoutMs = 15_000,
}: SupabaseAuthApiOptions): SupabaseAuthApi {
  async function call(
    method: 'GET' | 'POST' | 'PUT',
    path: string,
    body?: unknown,
    token?: string,
  ): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const headers: Record<string, string> = {
      apikey: config.publicKey,
      Accept: 'application/json',
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token !== undefined) headers.Authorization = `Bearer ${token}`;
    const name = path.split('?')[0] ?? path;
    let response: Response;
    try {
      response = await request(`${config.url}/auth/v1/${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw accountErrorOfAnswer(0, null, name);
    } finally {
      clearTimeout(timer);
    }
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) throw accountErrorOfAnswer(response.status, payload, name);
    return payload;
  }

  function session(payload: unknown, path: string): TokenAnswer {
    const answer = parseTokenAnswer(payload);
    if (answer === null) throw new AccountAuthError('unknown', '', `${path}: unexpected answer`);
    return answer;
  }

  function user(payload: unknown, path: string): AuthUser {
    const answer = parseAuthUser(payload);
    if (answer === null) throw new AccountAuthError('unknown', '', `${path}: unexpected answer`);
    return answer;
  }

  return {
    signUp: async (email, password, redirectTo) => {
      const payload = await call('POST', withRedirect('signup', redirectTo), { email, password });
      const answer = parseTokenAnswer(payload);
      if (answer !== null) return { session: answer, user: answer.user };
      // "Confirm email" on: the user alone (in older servers, under `user`).
      const alone =
        parseAuthUser(payload) ?? parseAuthUser(isRecord(payload) ? payload.user : null);
      if (alone === null) throw new AccountAuthError('unknown', '', 'signup: unexpected answer');
      return { session: null, user: alone };
    },
    signInWithPassword: async (email, password) =>
      session(await call('POST', 'token?grant_type=password', { email, password }), 'token'),
    signInWithIdToken: async ({ provider, idToken, nonce, linkTo }) =>
      session(
        await call(
          'POST',
          'token?grant_type=id_token',
          {
            provider,
            id_token: idToken,
            ...(nonce === undefined ? {} : { nonce }),
            ...(linkTo === undefined ? {} : { link_identity: true }),
          },
          linkTo,
        ),
        'token',
      ),
    updateUser: async (accessToken, changes, redirectTo) =>
      user(await call('PUT', withRedirect('user', redirectTo), changes, accessToken), 'user'),
    recover: async (email, redirectTo) => {
      await call('POST', withRedirect('recover', redirectTo), { email });
    },
    getUser: async (accessToken) => user(await call('GET', 'user', undefined, accessToken), 'user'),
  };
}
