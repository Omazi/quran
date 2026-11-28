import type { AccountProblem } from '@/domain/account';

/**
 * The links of Supabase's e-mails, once they have opened the app (docs/design/compte, states 15
 * and 16). The server checks the link, then sends the phone to `redirect_to` with the session in
 * the fragment (`#access_token=…&refresh_token=…&expires_in=…&type=recovery`), or the reason in
 * the fragment (`#error=access_denied&error_code=otp_expired&error_description=…`) (supabase/auth,
 * internal/api/verify.go, read on 28 November 2026: the implicit flow, the one the REST calls of
 * the app ask for).
 */
export const AUTH_LINK_PATHS = {
  /** "Mot de passe oublié": the link opens "Nouveau mot de passe". */
  resetPassword: 'reset-password',
  /** "Confirm email" on in the dashboard: the link of the sign-up confirms the address. */
  accountConfirmed: 'account-confirmed',
} as const;

export const AUTH_LINK_SCHEME = 'quranapp';

export function authLinkUrl(path: (typeof AUTH_LINK_PATHS)[keyof typeof AUTH_LINK_PATHS]): string {
  return `${AUTH_LINK_SCHEME}://${path}`;
}

export type AuthLink =
  | {
      readonly kind: 'session';
      readonly path: string;
      /** `recovery` for a reset link; `signup`, `email_change`, … for a confirmation. */
      readonly type: string;
      readonly accessToken: string;
      readonly refreshToken: string;
      readonly expiresIn: number;
    }
  | { readonly kind: 'refused'; readonly path: string; readonly problem: AccountProblem };

const TOKEN_PATTERN = /^[A-Za-z0-9._~+/=-]{1,4096}$/;
const KNOWN_PATHS: ReadonlySet<string> = new Set(Object.values(AUTH_LINK_PATHS));

function paramsOf(text: string): URLSearchParams {
  return new URLSearchParams(text);
}

/**
 * The link of an e-mail of Supabase, or null when the URL is not one (any other link of the app,
 * an invitation code, a URL of another scheme). Expired, used or refused links all become
 * `link-expired`: the screen says one thing, "Ce lien a expiré", and offers a new one.
 */
export function parseAuthLink(url: string): AuthLink | null {
  const prefix = `${AUTH_LINK_SCHEME}://`;
  if (typeof url !== 'string' || !url.startsWith(prefix)) return null;
  const rest = url.slice(prefix.length);
  const hashAt = rest.indexOf('#');
  const beforeHash = hashAt < 0 ? rest : rest.slice(0, hashAt);
  const fragment = hashAt < 0 ? '' : rest.slice(hashAt + 1);
  const queryAt = beforeHash.indexOf('?');
  const path = (queryAt < 0 ? beforeHash : beforeHash.slice(0, queryAt)).replace(/^\/+|\/+$/g, '');
  if (!KNOWN_PATHS.has(path)) return null;
  const query = paramsOf(queryAt < 0 ? '' : beforeHash.slice(queryAt + 1));
  const hash = paramsOf(fragment);
  const read = (name: string) => hash.get(name) ?? query.get(name);

  if (read('error') !== null || read('error_code') !== null) {
    return { kind: 'refused', path, problem: 'link-expired' };
  }
  const accessToken = read('access_token');
  const refreshToken = read('refresh_token');
  const expiresIn = Number(read('expires_in'));
  if (
    accessToken === null ||
    refreshToken === null ||
    !TOKEN_PATTERN.test(accessToken) ||
    !TOKEN_PATTERN.test(refreshToken) ||
    !(expiresIn > 0)
  ) {
    // A PKCE `?code=` or a damaged link: nothing the app can open.
    return { kind: 'refused', path, problem: 'link-expired' };
  }
  return {
    kind: 'session',
    path,
    type: read('type') ?? '',
    accessToken,
    refreshToken,
    expiresIn,
  };
}
