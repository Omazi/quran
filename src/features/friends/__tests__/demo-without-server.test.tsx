/**
 * "Ne cache rien", gracefully: where no real session or server can be had, the Proches tab shows
 * the demonstration friends with one calm line, never an error, an empty list or a sign-in screen
 * that pretends there is no account. This build shows its sign-in screen (`friendsSignIn`) and
 * keeps the account in the keychain (work/account): the cases below run with both, as the phone
 * does.
 *
 * The iOS check of 423da7a showed « Tes proches ne s'affichent pas » on Mostapha's page and « Tu
 * n'as pas encore de proches » on the list: the check's launch signed in "as the demonstration
 * does" on what had become the real client, so it saw the empty real account the sync had made.
 */

import { render, screen, waitFor } from '@testing-library/react-native';

import { createAnonymousAuth, createMemorySessionStorage, type SessionStorage } from '@/data/auth';
import { createDemoSocial, createSupabaseSocial, DEMO_USERS } from '@/data/social';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { deviceLocalDate } from '@/features/home';
import { ScreenCheckLauncher } from '@/features/screen-check/launcher';
import type { CheckLaunch } from '@/features/screen-check/parse';
import { renderWithStore } from '@/features/settings/test-support/render-with-store';

import { FriendPage, FriendsHome } from '../friends-pages';
import { createSocialStore, type SocialStore } from '../social-store';
import { withStore } from '../test-support/demo';

jest.mock('expo-router', () => ({
  Redirect: () => null,
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), back: jest.fn() }),
}));

const CONFIG = { url: 'https://project.supabase.co', publicKey: 'sb_publishable_test_key_123456' };
const ME = '11111111-1111-4111-8111-111111111111';
const today = () => deviceLocalDate(new Date());
const NOTICE = 'Pas encore relié au serveur : voici des proches de démonstration.';

const NAVIGATION = {
  openFriend: jest.fn(),
  openGroup: jest.fn(),
  addFriend: jest.fn(),
  createGroup: jest.fn(),
  openScanner: jest.fn(),
};

const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), { status });

const offline = () => {
  throw new TypeError('Network request failed');
};

/**
 * A project that answers: the anonymous sign-up and the refresh succeed, and the account has no
 * friend (the simulator of the iOS check, whose sync makes the account at launch).
 */
const answering = (input: RequestInfo | URL) => {
  const path = String(input).replace(CONFIG.url, '');
  if (path === '/auth/v1/signup' || path.startsWith('/auth/v1/token')) {
    return json(200, {
      access_token: 'access-1',
      refresh_token: 'refresh-1',
      expires_in: 3600,
      user: { id: ME, is_anonymous: true },
    });
  }
  if (path.startsWith('/rest/v1/profiles?select=id&')) return json(200, [{ id: ME }]);
  if (path === '/rest/v1/rpc/list_friends') return json(200, []);
  if (path.startsWith('/rest/v1/friendships?')) return json(200, []);
  if (path.startsWith('/rest/v1/groups?')) return json(200, []);
  if (path.startsWith('/rest/v1/rpc/create_invite')) {
    return json(200, [{ code: 'EMBETQZ5', expires_on: '2099-01-08' }]);
  }
  // A person of the demonstration is not a person of the project.
  return json(400, { code: '22P02', message: 'invalid input syntax for type uuid' });
};

/** The app's store on the real client, as this build makes it: sign-in shown, demo as fallback. */
function realStore(
  answer: (input: RequestInfo | URL) => Response,
  storage: SessionStorage = createMemorySessionStorage(),
) {
  const request = (async (input: RequestInfo | URL) => answer(input)) as typeof fetch;
  const auth = createAnonymousAuth({ config: CONFIG, storage, fetch: request });
  const client = createSupabaseSocial({
    config: CONFIG,
    auth,
    today,
    newProfileName: () => 'Proche',
    fetch: request,
  });
  const store = createSocialStore(client, {
    showsSignIn: true,
    fallback: () => createDemoSocial({ today }),
  });
  return { auth, store };
}

async function expectDemoFriends(store: SocialStore) {
  await render(withStore(store, <FriendsHome {...NAVIGATION} />));
  expect(await screen.findByTestId('friends-list')).toBeOnTheScreen();
  // Mostapha is also in the example week of the invitation (D114): the cards say who is a friend.
  expect(screen.getByTestId(`friend-card-${DEMO_USERS.mustapha}`)).toBeOnTheScreen();
  expect(screen.getByTestId(`friend-card-${DEMO_USERS.sarah}`)).toBeOnTheScreen();
  expect(screen.getByTestId(`request-${DEMO_USERS.taghread}`)).toBeOnTheScreen();
  expect(screen.getByTestId('friends-demo-note')).toHaveTextContent(NOTICE);
  expect(screen.queryByTestId('friends-failed')).toBeNull();
  expect(screen.queryByTestId('friends-empty')).toBeNull();
  expect(screen.queryByTestId('friends-sign-in')).toBeNull();
  expect(store.client.isDemonstration).toBe(true);
}

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('the screen check (-screenCheckSeed demo) shows the demonstration friends', () => {
  const launch = (screenName: CheckLaunch['screen']): CheckLaunch => ({
    screen: screenName,
    page: null,
    script: null,
    seedsDemo: true,
    seedsGardens: false,
    seedsDrought: false,
    seedHistory: null,
    autoSwipe: false,
    voiceProof: false,
  });

  async function launchCheck(store: SocialStore, screenName: CheckLaunch['screen']) {
    await showLanguage('fr');
    await renderWithStore(withStore(store, <ScreenCheckLauncher launch={launch(screenName)} />));
    await waitFor(() => expect(store.client.isDemonstration).toBe(true));
    await waitFor(async () => expect(await store.client.auth.getSession()).not.toBeNull());
  }

  it('the list, even when the sync already made a real (empty) account on the simulator', async () => {
    const { auth, store } = realStore(answering);
    await auth.ensure();
    await launchCheck(store, 'friends');
    await expectDemoFriends(store);
  });

  it("Mostapha's garden page, not « Tes proches ne s'affichent pas »", async () => {
    const { auth, store } = realStore(answering);
    await auth.ensure();
    await launchCheck(store, 'friend');
    await render(withStore(store, <FriendPage userId={DEMO_USERS.mustapha} goBack={jest.fn()} />));
    expect(await screen.findByTestId('friend')).toBeOnTheScreen();
    expect(screen.queryByTestId('friends-failed')).toBeNull();
  });
});

describe('a real account that cannot be read or made: the demonstration, one calm line', () => {
  it('the keychain cannot be read', async () => {
    await showLanguage('fr');
    const broken: SessionStorage = {
      read: () => Promise.reject(new Error('keychain unavailable')),
      write: () => Promise.reject(new Error('keychain unavailable')),
      clear: () => Promise.reject(new Error('keychain unavailable')),
    };
    const { store } = realStore(answering, broken);
    await expectDemoFriends(store);
  });

  it('an account is kept but there is no network to refresh it', async () => {
    await showLanguage('fr');
    const storage = createMemorySessionStorage();
    // The account made on an earlier launch, with network.
    await realStore(answering, storage).auth.ensure();
    const { store } = realStore(offline, storage);
    await expectDemoFriends(store);
  });

  it('the list cannot be read once signed in (no network): not an error', async () => {
    await showLanguage('fr');
    const { auth, store } = realStore((input) => {
      const path = String(input).replace(CONFIG.url, '');
      return path.startsWith('/auth/v1/') ? answering(input) : offline();
    });
    await auth.ensure();
    await expectDemoFriends(store);
  });
});

describe('a fresh install, before any account: the anonymous sign-in, or the demonstration', () => {
  const keychainThatCannotWrite: SessionStorage = {
    read: () => Promise.resolve(null),
    write: () => Promise.reject(new Error('keychain unavailable')),
    clear: () => Promise.resolve(),
  };
  // This build's sign-in screen has no « Continuer sans compte » any more (its ways open the
  // account flow): offline, a person would be left before buttons that all need the network.
  it.each([
    ['there is no network', offline, createMemorySessionStorage()],
    ['the keychain cannot keep the account', answering, keychainThatCannotWrite],
  ])('%s: the demonstration friends, not a sign-in screen', async (_case, answer, kept) => {
    await showLanguage('fr');
    const { store } = realStore(answer, kept);
    await expectDemoFriends(store);
  });

  it('with the network: the anonymous account of the phone, made once, and its own list', async () => {
    await showLanguage('fr');
    const { auth, store } = realStore(answering);
    await render(withStore(store, <FriendsHome {...NAVIGATION} />));
    expect(await screen.findByTestId('friends-list')).toBeOnTheScreen();
    expect(screen.queryByTestId('friends-demo-note')).toBeNull();
    expect(store.client.isDemonstration).toBe(false);
    expect((await auth.current())?.userId).toBe(ME);
  });
});

describe('the real path still works when a session exists', () => {
  it('a kept anonymous account shows its own list and code, no demonstration line', async () => {
    await showLanguage('fr');
    const { auth, store } = realStore(answering);
    await auth.ensure();
    await render(withStore(store, <FriendsHome {...NAVIGATION} />));
    expect(await screen.findByTestId('friends-list')).toBeOnTheScreen();
    // No friend yet: the invitation, with the example week (D114), not the old empty state.
    expect(screen.getByTestId('friends-invitation')).toBeOnTheScreen();
    expect(screen.queryByTestId('friends-demo-note')).toBeNull();
    expect(store.client.isDemonstration).toBe(false);
  });
});
