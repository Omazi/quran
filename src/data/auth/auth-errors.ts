import type { AccountProblem } from '@/domain/account';

/**
 * A way to sign in or up did not work: the problem in the words of the screens, and the machine
 * code of the server for the logs (never a token, never what was typed).
 */
export class AccountAuthError extends Error {
  readonly problem: AccountProblem;
  /** The code of Supabase Auth (`invalid_credentials`, ...), of the native module, or ''. */
  readonly code: string;

  constructor(problem: AccountProblem, code: string, detail = '') {
    super(`${problem}${code === '' ? '' : ` (${code})`}${detail === '' ? '' : `: ${detail}`}`);
    this.name = 'AccountAuthError';
    this.problem = problem;
    this.code = code;
  }
}

/** The problem of anything thrown on the way: an `AccountAuthError`, or `unknown`. */
export function accountProblemOf(error: unknown): AccountProblem {
  return error instanceof AccountAuthError ? error.problem : 'unknown';
}

/**
 * The error codes of Supabase Auth (`error_code` of its answers; the list of
 * supabase/auth, internal/api/apierrors/errorcode.go, read on 28 November 2026) that the screens
 * say in their own words. Any other code is `unknown`.
 */
const PROBLEM_BY_CODE: Readonly<Record<string, AccountProblem>> = {
  invalid_credentials: 'wrong-credentials',
  email_exists: 'email-used',
  user_already_exists: 'email-used',
  weak_password: 'weak-password',
  same_password: 'same-password',
  email_address_invalid: 'email-invalid',
  email_address_not_authorized: 'email-invalid',
  otp_expired: 'link-expired',
  flow_state_expired: 'link-expired',
  flow_state_not_found: 'link-expired',
  over_request_rate_limit: 'rate-limited',
  over_email_send_rate_limit: 'rate-limited',
  provider_disabled: 'not-configured',
  email_provider_disabled: 'not-configured',
  manual_linking_disabled: 'not-configured',
  anonymous_provider_disabled: 'not-configured',
  oauth_provider_not_supported: 'not-configured',
  signup_disabled: 'not-configured',
};

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

/**
 * The problem of an answer of Supabase Auth that was not a success. Status 0 means no answer.
 * Older servers answer a wrong password with the OAuth shape (`error: "invalid_grant"`,
 * "Invalid login credentials") and no `error_code`; an ID token whose audience is not in the
 * dashboard's client IDs comes back the same way ("Unacceptable audience"), which means the
 * provider is not set up.
 */
export function accountErrorOfAnswer(
  status: number,
  payload: unknown,
  path: string,
): AccountAuthError {
  if (status === 0) return new AccountAuthError('offline', '', `${path}: no answer`);
  const code = isRecord(payload) ? text(payload.error_code) || text(payload.code) : '';
  const known = PROBLEM_BY_CODE[code];
  if (known !== undefined) return new AccountAuthError(known, code, `${path}: HTTP ${status}`);
  if (status === 429) return new AccountAuthError('rate-limited', code, `${path}: HTTP 429`);
  const description = isRecord(payload)
    ? `${text(payload.error_description)} ${text(payload.msg)} ${text(payload.message)}`.toLowerCase()
    : '';
  if (
    isRecord(payload) &&
    payload.error === 'invalid_grant' &&
    description.includes('credentials')
  ) {
    return new AccountAuthError('wrong-credentials', 'invalid_grant', `${path}: HTTP ${status}`);
  }
  if (description.includes('audience') || description.includes('provider is not enabled')) {
    return new AccountAuthError('not-configured', code, `${path}: HTTP ${status}`);
  }
  return new AccountAuthError('unknown', code, `${path}: HTTP ${status}`);
}
