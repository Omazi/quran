import { createAccountService } from '../account-service';
import { createAnonymousAuth } from '../anonymous-auth';
import { AccountAuthError, accountProblemOf } from '../auth-errors';
import type { IdentityProvider } from '../identity-providers';
import { createMemorySessionStorage } from '../session-storage';
import { createSupabaseAuthApi } from '../supabase-auth-api';
import {
  ANON_ID,
  FAKE_CONFIG,
  OTHER_ID,
  PATHS,
  fakeAuthServer,
  json,
  offline,
  sessionBody,
  userBody,
} from '../test-support/fake-auth-server';

function provider(
  method: 'apple' | 'google',
  signIn: IdentityProvider['signIn'] = async () => ({
    idToken: `${method}.id.token`,
    nonce: method === 'apple' ? 'raw-nonce' : undefined,
    givenName: 'Omar',
  }),
): IdentityProvider {
  return { method, isAvailable: async () => true, signIn };
}

async function setup({ anonymous = true }: { anonymous?: boolean } = {}) {
  const server = fakeAuthServer();
  const device = createAnonymousAuth({
    config: FAKE_CONFIG,
    storage: createMemorySessionStorage(),
    fetch: server.request,
  });
  const api = createSupabaseAuthApi({ config: FAKE_CONFIG, fetch: server.request });
  const providers = { apple: provider('apple'), google: provider('google') };
  const service = createAccountService({ api, device, providers });
  if (anonymous) {
    server.answer(PATHS.anonymousSignup, json(200, sessionBody(0, { isAnonymous: true })));
    await device.ensure();
  }
  return { server, device, service, providers };
}

async function problemOf(work: Promise<unknown>) {
  try {
    await work;
  } catch (error) {
    return accountProblemOf(error);
  }
  throw new Error('expected a failure');
}

describe('Signing up with an e-mail keeps the phone’s account (no data lost)', () => {
  it('attaches the address and the password to the anonymous account, then refreshes', async () => {
    const { server, service, device } = await setup();
    server.answer(PATHS.userConfirm, json(200, userBody({ email: 'omar@exemple.com' })));
    server.answer(PATHS.refresh, json(200, sessionBody(1, { email: 'omar@exemple.com' })));
    expect(await service.signUpWithEmail('omar@exemple.com', 'jardin12')).toBe('signed-in');
    const [update] = server.callsTo(PATHS.userConfirm);
    expect(update?.headers.Authorization).toBe('Bearer access-0');
    expect(update?.body).toEqual({ email: 'omar@exemple.com', password: 'jardin12' });
    expect(server.callsTo(PATHS.anonymousSignup)).toHaveLength(1); // no second account
    expect(await device.current()).toMatchObject({ userId: ANON_ID, isAnonymous: false });
    expect(await service.current()).toEqual({
      kind: 'account',
      userId: ANON_ID,
      email: 'omar@exemple.com',
      provider: 'email',
    });
  });

  it('with "Confirm email" on, the account stays anonymous until the link is opened', async () => {
    const { server, service } = await setup();
    server.answer(
      PATHS.userConfirm,
      json(200, userBody({ isAnonymous: true, newEmail: 'omar@exemple.com' })),
    );
    server.answer(PATHS.refresh, json(200, sessionBody(1, { isAnonymous: true })));
    expect(await service.signUpWithEmail('omar@exemple.com', 'jardin12')).toBe(
      'confirmation-pending',
    );
  });

  it('an address that has an account is "email-used" (state 06), and nothing changes', async () => {
    const { server, service, device } = await setup();
    server.answer(PATHS.userConfirm, json(422, { error_code: 'email_exists' }));
    expect(await problemOf(service.signUpWithEmail('omar@exemple.com', 'jardin12'))).toBe(
      'email-used',
    );
    expect(await device.current()).toMatchObject({ userId: ANON_ID, isAnonymous: true });
  });

  it('a password the server finds weak is "weak-password" (state 07)', async () => {
    const { server, service } = await setup();
    server.answer(PATHS.userConfirm, json(422, { error_code: 'weak_password' }));
    expect(await problemOf(service.signUpWithEmail('omar@exemple.com', 'jardin12'))).toBe(
      'weak-password',
    );
  });

  it('without an anonymous account, signs up and adopts the session', async () => {
    const { server, service, device } = await setup({ anonymous: false });
    server.answer(
      PATHS.signup,
      json(200, sessionBody(2, { id: OTHER_ID, email: 'omar@exemple.com' })),
    );
    expect(await service.signUpWithEmail('omar@exemple.com', 'jardin12')).toBe('signed-in');
    expect(await device.getAccessToken()).toBe('access-2');
  });

  it('without an anonymous account and with "Confirm email" on, waits for the link', async () => {
    const { server, service } = await setup({ anonymous: false });
    server.answer(
      PATHS.signup,
      json(200, userBody({ id: OTHER_ID, email: 'o@e.co', confirmed: false })),
    );
    expect(await service.signUpWithEmail('o@e.co', 'jardin12')).toBe('confirmation-pending');
  });
});

describe('Signing in with an e-mail', () => {
  it('opens the account and gives its session to everyone (the sync included)', async () => {
    const { server, service, device } = await setup();
    const sync = device.syncSession();
    server.answer(PATHS.password, json(200, sessionBody(3, { id: OTHER_ID, email: 'o@e.co' })));
    await service.signInWithEmail('o@e.co', 'jardin12');
    expect(await sync.getAccount()).toBe(OTHER_ID);
    expect(await sync.getAccessToken()).toBe('access-3');
  });

  it('a wrong pair is "wrong-credentials" (state 10); no network is "offline" (state 11)', async () => {
    const { server, service } = await setup();
    server.answer(PATHS.password, json(400, { error_code: 'invalid_credentials' }), offline);
    expect(await problemOf(service.signInWithEmail('o@e.co', 'x'))).toBe('wrong-credentials');
    expect(await problemOf(service.signInWithEmail('o@e.co', 'x'))).toBe('offline');
  });
});

describe('Apple and Google attach to the phone’s account', () => {
  it('links the ID token to the anonymous account (same id, the provider’s first name)', async () => {
    const { server, service, device } = await setup();
    server.answer(
      PATHS.idToken,
      json(200, sessionBody(4, { provider: 'anonymous', email: 'o@icloud.com' })),
    );
    expect(await service.continueWith('apple')).toEqual({ givenName: 'Omar' });
    const [call] = server.callsTo(PATHS.idToken);
    expect(call?.body).toEqual({
      provider: 'apple',
      id_token: 'apple.id.token',
      nonce: 'raw-nonce',
      link_identity: true,
    });
    expect(call?.headers.Authorization).toBe('Bearer access-0');
    expect(await device.current()).toMatchObject({ userId: ANON_ID, isAnonymous: false });
  });

  it('an identity that already has its account: signs in to it instead', async () => {
    const { server, service, device } = await setup();
    server.answer(
      PATHS.idToken,
      json(422, { error_code: 'identity_already_exists' }),
      json(200, sessionBody(5, { id: OTHER_ID, provider: 'google' })),
    );
    await service.continueWith('google');
    const [link, signIn] = server.callsTo(PATHS.idToken);
    expect(link?.body).toMatchObject({ link_identity: true });
    expect(signIn?.body).toEqual({ provider: 'google', id_token: 'google.id.token' });
    expect(signIn?.headers.Authorization).toBeUndefined();
    expect(await device.current()).toMatchObject({ userId: OTHER_ID });
  });

  it('another refusal of the link is said, never turned into a second account', async () => {
    const { server, service } = await setup();
    server.answer(PATHS.idToken, json(400, { error_code: 'manual_linking_disabled' }));
    expect(await problemOf(service.continueWith('apple'))).toBe('not-configured');
    expect(server.callsTo(PATHS.idToken)).toHaveLength(1);
  });

  it('a provider that is not set up says so, and nothing is sent', async () => {
    const server = fakeAuthServer();
    const service = createAccountService({
      api: createSupabaseAuthApi({ config: FAKE_CONFIG, fetch: server.request }),
      device: createAnonymousAuth({
        config: FAKE_CONFIG,
        storage: createMemorySessionStorage(),
        fetch: server.request,
      }),
      providers: {
        apple: provider('apple'),
        google: provider('google', async () => {
          throw new AccountAuthError('not-configured', 'google_no_client_id');
        }),
      },
    });
    expect(await problemOf(service.continueWith('google'))).toBe('not-configured');
    expect(server.calls).toHaveLength(0);
  });

  it('closing the provider’s sheet is "cancelled"', async () => {
    const server = fakeAuthServer();
    const service = createAccountService({
      api: createSupabaseAuthApi({ config: FAKE_CONFIG, fetch: server.request }),
      device: createAnonymousAuth({
        config: FAKE_CONFIG,
        storage: createMemorySessionStorage(),
        fetch: server.request,
      }),
      providers: {
        apple: provider('apple', async () => {
          throw new AccountAuthError('cancelled', 'ERR_REQUEST_CANCELED');
        }),
        google: provider('google'),
      },
    });
    expect(await problemOf(service.continueWith('apple'))).toBe('cancelled');
    expect(server.calls).toHaveLength(0);
  });
});

describe('The forgotten password', () => {
  const RESET_LINK =
    'quranapp://reset-password#access_token=rec.tok&expires_in=3600&refresh_token=rec-r&token_type=bearer&type=recovery';

  it('asks for a link that opens the app on "Nouveau mot de passe"', async () => {
    const { server, service } = await setup();
    server.answer(PATHS.recover, json(200, {}));
    await service.sendPasswordReset('o@e.co');
    expect(server.callsTo(PATHS.recover)[0]?.body).toEqual({ email: 'o@e.co' });
  });

  it('the link opens the account and says for which address (state 15)', async () => {
    const { server, service, device } = await setup();
    server.answer(PATHS.user, json(200, userBody({ id: OTHER_ID, email: 'o@e.co' })));
    expect(await service.openAuthLink(RESET_LINK)).toEqual({ kind: 'recovery', email: 'o@e.co' });
    expect(await device.getAccessToken()).toBe('rec.tok');
  });

  it('then saves the new password with that session', async () => {
    const { server, service } = await setup();
    server.answer(PATHS.user, json(200, userBody({ id: OTHER_ID, email: 'o@e.co' })));
    await service.openAuthLink(RESET_LINK);
    server.answer(PATHS.user, json(200, userBody({ id: OTHER_ID, email: 'o@e.co' })));
    await service.setNewPassword('nouveau12');
    const last = server.callsTo(PATHS.user).at(-1);
    expect(last?.method).toBe('PUT');
    expect(last?.body).toEqual({ password: 'nouveau12' });
    expect(last?.headers.Authorization).toBe('Bearer rec.tok');
  });

  it('an expired link is said (state 16), and the phone keeps its account', async () => {
    const { service, device } = await setup();
    expect(
      await service.openAuthLink(
        'quranapp://reset-password#error=access_denied&error_code=otp_expired',
      ),
    ).toEqual({ kind: 'expired', path: 'reset-password' });
    expect(await device.current()).toMatchObject({ userId: ANON_ID });
  });

  it('a link whose token the server refuses is expired too', async () => {
    const { server, service } = await setup();
    server.answer(PATHS.user, json(401, { error_code: 'bad_jwt' }));
    expect(await service.openAuthLink(RESET_LINK)).toMatchObject({ kind: 'expired' });
  });

  it('other links of the app are left alone', async () => {
    const { service } = await setup();
    expect(await service.openAuthLink('quranapp://invite/ABCD2345')).toBeNull();
  });
});

describe('Signing out', () => {
  it('forgets the account on the phone', async () => {
    const { server, service } = await setup();
    server.answer(PATHS.logout, json(204, {}));
    await service.signOut();
    expect(await service.current()).toEqual({ kind: 'none' });
  });
});
