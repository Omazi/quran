import { AccountAuthError, accountErrorOfAnswer, accountProblemOf } from '../auth-errors';
import { createSupabaseAuthApi } from '../supabase-auth-api';
import {
  ANON_ID,
  FAKE_CONFIG,
  PATHS,
  fakeAuthServer,
  json,
  offline,
  sessionBody,
  userBody,
} from '../test-support/fake-auth-server';

const CONFIRM = 'quranapp://account-confirmed';
const RESET = 'quranapp://reset-password';

function setup() {
  const server = fakeAuthServer();
  const api = createSupabaseAuthApi({ config: FAKE_CONFIG, fetch: server.request });
  return { server, api };
}

async function problemOf(work: Promise<unknown>) {
  try {
    await work;
  } catch (error) {
    return accountProblemOf(error);
  }
  throw new Error('expected a failure');
}

describe('Supabase Auth errors, in the words of the screens', () => {
  it.each([
    [400, { error_code: 'invalid_credentials' }, 'wrong-credentials'],
    [
      400,
      { error: 'invalid_grant', error_description: 'Invalid login credentials' },
      'wrong-credentials',
    ],
    [422, { error_code: 'email_exists' }, 'email-used'],
    [422, { error_code: 'user_already_exists' }, 'email-used'],
    [422, { error_code: 'weak_password' }, 'weak-password'],
    [422, { error_code: 'same_password' }, 'same-password'],
    [400, { error_code: 'email_address_invalid' }, 'email-invalid'],
    [403, { error_code: 'otp_expired' }, 'link-expired'],
    [429, { error_code: 'over_email_send_rate_limit' }, 'rate-limited'],
    [429, {}, 'rate-limited'],
    [400, { error_code: 'provider_disabled' }, 'not-configured'],
    [400, { error_code: 'manual_linking_disabled' }, 'not-configured'],
    [
      400,
      { error: 'invalid request', error_description: 'Unacceptable audience in id_token' },
      'not-configured',
    ],
    [500, { error_code: 'unexpected_failure' }, 'unknown'],
    [502, null, 'unknown'],
  ])('HTTP %i %j is %s', (status, payload, problem) => {
    expect(accountErrorOfAnswer(status, payload, 'token').problem).toBe(problem);
  });

  it('no answer at all is "offline"', () => {
    expect(accountErrorOfAnswer(0, null, 'token').problem).toBe('offline');
  });

  it('keeps the code for the logs, never the body', () => {
    const error = accountErrorOfAnswer(
      400,
      { error_code: 'invalid_credentials', password: 'x' },
      'token',
    );
    expect(error.code).toBe('invalid_credentials');
    expect(error.message).not.toContain('password');
  });

  it('anything that is not an AccountAuthError is "unknown"', () => {
    expect(accountProblemOf(new Error('boom'))).toBe('unknown');
    expect(accountProblemOf(new AccountAuthError('offline', ''))).toBe('offline');
  });
});

describe('the REST calls of Supabase Auth', () => {
  it('signs up with the address, the password and where the confirmation link leads', async () => {
    const { server, api } = setup();
    server.answer(PATHS.signup, json(200, sessionBody(1, { email: 'omar@exemple.com' })));
    const { session, user } = await api.signUp('omar@exemple.com', 'jardin12', CONFIRM);
    expect(session?.accessToken).toBe('access-1');
    expect(user.email).toBe('omar@exemple.com');
    const [call] = server.calls;
    expect(call?.method).toBe('POST');
    expect(call?.body).toEqual({ email: 'omar@exemple.com', password: 'jardin12' });
    expect(call?.headers.apikey).toBe(FAKE_CONFIG.publicKey);
    expect(call?.headers.Authorization).toBeUndefined();
  });

  it('a sign-up waiting for its confirmation answers the user alone', async () => {
    const { server, api } = setup();
    server.answer(
      PATHS.signup,
      json(200, userBody({ email: 'omar@exemple.com', confirmed: false })),
    );
    const { session, user } = await api.signUp('omar@exemple.com', 'jardin12', CONFIRM);
    expect(session).toBeNull();
    expect(user.isEmailConfirmed).toBe(false);
  });

  it('signs in with a password', async () => {
    const { server, api } = setup();
    server.answer(PATHS.password, json(200, sessionBody(2, { email: 'omar@exemple.com' })));
    const answer = await api.signInWithPassword('omar@exemple.com', 'jardin12');
    expect(answer).toMatchObject({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
      expiresIn: 3600,
    });
    expect(answer.user).toMatchObject({ id: ANON_ID, isAnonymous: false, provider: 'email' });
  });

  it('a wrong password is "wrong-credentials"', async () => {
    const { server, api } = setup();
    server.answer(PATHS.password, json(400, { error_code: 'invalid_credentials' }));
    expect(await problemOf(api.signInWithPassword('omar@exemple.com', 'x'))).toBe(
      'wrong-credentials',
    );
  });

  it('no network is "offline"', async () => {
    const { server, api } = setup();
    server.answer(PATHS.password, offline);
    expect(await problemOf(api.signInWithPassword('omar@exemple.com', 'x'))).toBe('offline');
  });

  it('signs in with an ID token and its raw nonce, without a bearer', async () => {
    const { server, api } = setup();
    server.answer(PATHS.idToken, json(200, sessionBody(3, { provider: 'apple' })));
    await api.signInWithIdToken({ provider: 'apple', idToken: 'id.token.x', nonce: 'raw' });
    const [call] = server.calls;
    expect(call?.body).toEqual({ provider: 'apple', id_token: 'id.token.x', nonce: 'raw' });
    expect(call?.headers.Authorization).toBeUndefined();
  });

  it('links an ID token to the current account: link_identity and its bearer', async () => {
    const { server, api } = setup();
    server.answer(PATHS.idToken, json(200, sessionBody(4, { provider: 'anonymous' })));
    await api.signInWithIdToken({ provider: 'google', idToken: 'id.token.y', linkTo: 'access-0' });
    const [call] = server.calls;
    expect(call?.body).toEqual({ provider: 'google', id_token: 'id.token.y', link_identity: true });
    expect(call?.headers.Authorization).toBe('Bearer access-0');
  });

  it('changes the user with its bearer, the confirmation link in the query', async () => {
    const { server, api } = setup();
    server.answer(PATHS.userConfirm, json(200, userBody({ email: 'omar@exemple.com' })));
    await api.updateUser('access-0', { email: 'omar@exemple.com', password: 'jardin12' }, CONFIRM);
    const [call] = server.calls;
    expect(call?.method).toBe('PUT');
    expect(call?.headers.Authorization).toBe('Bearer access-0');
  });

  it('asks for the reset link, which opens the app', async () => {
    const { server, api } = setup();
    server.answer(PATHS.recover, json(200, {}));
    await api.recover('omar@exemple.com', RESET);
    expect(server.calls[0]?.body).toEqual({ email: 'omar@exemple.com' });
  });

  it('refuses an answer that is not a session', async () => {
    const { server, api } = setup();
    server.answer(PATHS.password, json(200, { access_token: 'x' }));
    expect(await problemOf(api.signInWithPassword('a@b.co', 'x'))).toBe('unknown');
  });
});
