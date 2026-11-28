import { createAnonymousAuth, createMemorySessionStorage } from '@/data/auth';

import {
  ANON_ID,
  FAKE_CONFIG,
  OTHER_ID,
  PATHS,
  fakeAuthServer,
  json,
  sessionBody,
} from '../test-support/fake-auth-server';

function setup(initial: string | null = null) {
  const storage = createMemorySessionStorage(initial);
  const server = fakeAuthServer();
  let now = 1_000_000;
  const auth = createAnonymousAuth({
    config: FAKE_CONFIG,
    storage,
    fetch: server.request,
    now: () => now,
  });
  return { auth, server, storage, advance: (ms: number) => (now += ms) };
}

const answerOf = (n: number, user: Parameters<typeof sessionBody>[1]) => {
  const body = sessionBody(n, user);
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresIn: body.expires_in,
    user: {
      id: body.user.id,
      email: body.user.email === '' ? null : body.user.email,
      isAnonymous: body.user.is_anonymous,
      provider: body.user.app_metadata.provider,
      isEmailConfirmed: true,
      pendingEmail: null,
    },
  };
};

describe('The session of the phone, anonymous then real (docs/design/compte)', () => {
  it('says whether the account is anonymous, and how it was made', async () => {
    const { auth, server } = setup();
    server.answer(PATHS.anonymousSignup, json(200, sessionBody(1, { isAnonymous: true })));
    const session = await auth.ensure();
    expect(session).toMatchObject({ userId: ANON_ID, isAnonymous: true, provider: 'anonymous' });
  });

  it('a session kept by an older version is read as the anonymous account it was', async () => {
    const { auth, server } = setup(
      JSON.stringify({ version: 1, userId: ANON_ID, refreshToken: 'refresh-0' }),
    );
    server.answer(PATHS.refresh, json(200, sessionBody(1, { isAnonymous: true })));
    expect(await auth.current()).toMatchObject({ userId: ANON_ID, isAnonymous: true });
  });

  it('adopts a real session: kept in the keychain, used by everyone at once', async () => {
    const { auth, storage } = setup();
    await auth.adopt(answerOf(5, { id: OTHER_ID, email: 'omar@exemple.com' }));
    expect(await auth.getAccessToken()).toBe('access-5');
    expect(await auth.current()).toMatchObject({
      userId: OTHER_ID,
      isAnonymous: false,
      provider: 'email',
      email: 'omar@exemple.com',
    });
    expect(JSON.parse((await storage.read()) ?? '{}')).toMatchObject({
      userId: OTHER_ID,
      refreshToken: 'refresh-5',
      isAnonymous: false,
    });
  });

  it('the sync session follows the adopted account (same object, new account)', async () => {
    const { auth, server } = setup();
    server.answer(PATHS.anonymousSignup, json(200, sessionBody(1, { isAnonymous: true })));
    const sync = auth.syncSession();
    expect(await sync.getAccount()).toBe(ANON_ID);
    await auth.adopt(answerOf(2, { id: OTHER_ID, email: 'omar@exemple.com' }));
    expect(await sync.getAccount()).toBe(OTHER_ID);
    expect(await sync.getAccessToken()).toBe('access-2');
  });

  it('refreshes at once on demand (the claims change after linking)', async () => {
    const { auth, server } = setup();
    server.answer(PATHS.anonymousSignup, json(200, sessionBody(1, { isAnonymous: true })));
    await auth.ensure();
    server.answer(PATHS.refresh, json(200, sessionBody(2, { email: 'omar@exemple.com' })));
    const session = await auth.refreshNow();
    expect(session).toMatchObject({
      userId: ANON_ID,
      isAnonymous: false,
      email: 'omar@exemple.com',
    });
    expect(server.callsTo(PATHS.refresh)[0]?.body).toEqual({ refresh_token: 'refresh-1' });
  });

  it('tells its listeners when the account changes, and stops when asked', async () => {
    const { auth, server } = setup();
    const heard: string[] = [];
    const stop = auth.subscribe(() => heard.push('changed'));
    await auth.adopt(answerOf(5, { id: OTHER_ID, email: 'omar@exemple.com' }));
    server.answer(PATHS.logout, json(204, {}));
    await auth.forget();
    expect(heard).toEqual(['changed', 'changed']);
    stop();
    await auth.adopt(answerOf(6, { id: OTHER_ID }));
    expect(heard).toHaveLength(2);
  });

  it('after a sign-out, the next sync makes a new anonymous account (the progress stays on the phone)', async () => {
    const { auth, server } = setup();
    await auth.adopt(answerOf(5, { id: OTHER_ID, email: 'omar@exemple.com' }));
    server.answer(PATHS.logout, json(204, {}));
    await auth.forget();
    expect(await auth.current()).toBeNull();
    server.answer(PATHS.anonymousSignup, json(200, sessionBody(7, { isAnonymous: true })));
    expect(await auth.ensure()).toMatchObject({ userId: ANON_ID, isAnonymous: true });
  });
});
