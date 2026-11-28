/**
 * A fake Supabase project for the tests of src/data/auth: answers are queued per path (query
 * included), every call is recorded. Never used by the app.
 */
export const FAKE_CONFIG = {
  url: 'https://project.supabase.co',
  publicKey: 'sb_publishable_test_key_123456',
};

export const ANON_ID = '11111111-1111-4111-8111-111111111111';
export const OTHER_ID = '22222222-2222-4222-8222-222222222222';

export interface RecordedCall {
  readonly path: string;
  readonly method: string;
  readonly headers: Record<string, string>;
  readonly body: unknown;
}

type Answer = () => Response | Promise<Response>;

export function fakeAuthServer() {
  const calls: RecordedCall[] = [];
  const queue = new Map<string, Answer[]>();
  const answer = (path: string, ...answers: Answer[]) => {
    queue.set(path, [...(queue.get(path) ?? []), ...answers]);
  };
  const request = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).replace(FAKE_CONFIG.url, '');
    calls.push({
      path,
      method: init?.method ?? 'GET',
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
    });
    const next = queue.get(path)?.shift();
    if (next === undefined) throw new Error(`no answer queued for ${path}`);
    return next();
  }) as typeof fetch;
  const callsTo = (path: string) => calls.filter((call) => call.path === path);
  return { calls, callsTo, answer, request };
}

export const json =
  (status: number, body: unknown): Answer =>
  () =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const offline: Answer = () => Promise.reject(new TypeError('Network request failed'));

export interface FakeUser {
  readonly id?: string;
  readonly isAnonymous?: boolean;
  readonly email?: string | null;
  readonly provider?: string;
  readonly confirmed?: boolean;
  readonly newEmail?: string;
}

export function userBody({
  id = ANON_ID,
  isAnonymous = false,
  email = null,
  provider,
  confirmed = true,
  newEmail,
}: FakeUser = {}) {
  return {
    id,
    is_anonymous: isAnonymous,
    email: email ?? '',
    email_confirmed_at: email !== null && confirmed ? '2026-11-28T10:00:00Z' : null,
    ...(newEmail === undefined ? {} : { new_email: newEmail }),
    app_metadata: { provider: provider ?? (isAnonymous ? 'anonymous' : 'email') },
  };
}

export const sessionBody = (n: number, user: FakeUser = {}) => ({
  access_token: `access-${n}`,
  token_type: 'bearer',
  expires_in: 3600,
  refresh_token: `refresh-${n}`,
  user: userBody(user),
});

export const PATHS = {
  signup: '/auth/v1/signup?redirect_to=quranapp%3A%2F%2Faccount-confirmed',
  password: '/auth/v1/token?grant_type=password',
  idToken: '/auth/v1/token?grant_type=id_token',
  refresh: '/auth/v1/token?grant_type=refresh_token',
  user: '/auth/v1/user',
  userConfirm: '/auth/v1/user?redirect_to=quranapp%3A%2F%2Faccount-confirmed',
  recover: '/auth/v1/recover?redirect_to=quranapp%3A%2F%2Freset-password',
  logout: '/auth/v1/logout',
  anonymousSignup: '/auth/v1/signup',
} as const;
