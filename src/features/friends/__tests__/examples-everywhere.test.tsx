/**
 * Every example of the demonstration says it is one (D119). Without an account, the Proches tab
 * shows invented people: their gardens carried « Exemple », but Taghread's request, with its
 * « Accepter » and « Refuser », and the group « Famille » under « Ensemble » did not, so that they
 * read as a real person and a real group. Each now carries the same mark, seen and heard
 * (VoiceOver reads « Exemple » first), in the three languages; a real account shows none.
 */
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import {
  createDemoSocial,
  createDemoSocialData,
  DEMO_GROUP_ID,
  DEMO_USERS,
  type DemoSocial,
} from '@/data/social';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { deviceLocalDate } from '@/features/home';
import type { AppLanguage } from '@/i18n';

import { FriendRow } from '../friend-garden-rows';
import { AddFriendPage, FriendPage, FriendsHome, GroupPage } from '../friends-pages';
import type { FriendCard } from '../friends-model';
import { createSocialStore, type SocialStore } from '../social-store';
import { signedInDemoForTest, withStore } from '../test-support/demo';

jest.mock(
  'expo-camera',
  () =>
    jest.requireActual<typeof import('../test-support/camera')>('../test-support/camera')
      .fakeExpoCamera,
);

const NAVIGATION = {
  openFriend: jest.fn(),
  openGroup: jest.fn(),
  addFriend: jest.fn(),
  createGroup: jest.fn(),
  openScanner: jest.fn(),
};

const { taghread, mustapha } = DEMO_USERS;

async function showList(store: SocialStore) {
  await render(withStore(store, <FriendsHome {...NAVIGATION} />));
  await screen.findByTestId('friends-list');
}

interface Words {
  readonly language: AppLanguage;
  readonly mark: string;
  readonly request: string;
  readonly group: string;
  readonly groupTitle: string;
  readonly friend: string;
}

const LANGUAGES: readonly Words[] = [
  {
    language: 'fr',
    mark: 'Exemple',
    request: 'Exemple : Taghread, Veut devenir ton proche',
    group: 'Exemple : Famille, 3 membres',
    groupTitle: 'Exemple : Famille',
    friend: 'Exemple : Mostapha',
  },
  {
    language: 'en',
    mark: 'Example',
    request: 'Example: Taghread, Wants to be your friend',
    group: 'Example: Famille, 3 members',
    groupTitle: 'Example: Famille',
    friend: 'Example: Mostapha',
  },
  {
    language: 'ar',
    mark: 'مثال',
    request: 'مثال: Taghread، طلب للانضمام إلى أحبّتك',
    group: 'مثال: Famille، 3 أعضاء',
    groupTitle: 'مثال: Famille',
    friend: 'مثال: Mostapha',
  },
];

describe.each(LANGUAGES)('in the demonstration ($language)', (words) => {
  beforeEach(async () => {
    await showLanguage(words.language);
  });

  it('the request waiting for an answer is marked, and VoiceOver hears the mark first', async () => {
    const { store } = await signedInDemoForTest();
    await showList(store);
    const card = screen.getByTestId(`request-card-${taghread}`);
    expect(within(card).getByText(words.mark)).toBeOnTheScreen();
    expect(screen.getByTestId(`request-${taghread}`)).toHaveAccessibleName(words.request);
  });

  it('the group under « Ensemble » is marked, seen and heard', async () => {
    const { store } = await signedInDemoForTest();
    await showList(store);
    const row = screen.getByTestId(`group-${DEMO_GROUP_ID}`);
    expect(within(row).getByText(words.mark)).toBeOnTheScreen();
    expect(row).toHaveAccessibleName(words.group);
  });

  it('the page of the group says it is an example in its title', async () => {
    const { store } = await signedInDemoForTest();
    await render(withStore(store, <GroupPage groupId={DEMO_GROUP_ID} openPerson={jest.fn()} />));
    await screen.findByTestId('group');
    expect(screen.getByRole('header', { name: words.groupTitle })).toBeOnTheScreen();
  });

  it('the page of a friend says it is an example with the name', async () => {
    const { store } = await signedInDemoForTest();
    await render(withStore(store, <FriendPage userId={mustapha} goBack={jest.fn()} />));
    expect(await screen.findByLabelText(words.friend)).toBeOnTheScreen();
  });
});

describe('what « Accepter » and « Refuser » do on an example request', () => {
  beforeEach(async () => {
    await showLanguage('fr');
  });

  it('« Accepter » makes her an example friend, marked as the others; nothing else happens', async () => {
    const { store } = await signedInDemoForTest();
    await showList(store);
    await fireEvent.press(screen.getByTestId(`request-accept-${taghread}`));
    expect(await screen.findByTestId(`friend-card-${taghread}-example`)).toHaveTextContent(
      'Exemple',
    );
    expect(screen.queryByTestId(`request-card-${taghread}`)).toBeNull();
    expect(screen.getByLabelText(/^Exemple : Taghread/)).toBeOnTheScreen();
  });

  it('« Refuser » takes the example request away, and no garden of hers appears', async () => {
    const { store } = await signedInDemoForTest();
    await showList(store);
    await fireEvent.press(screen.getByTestId(`request-decline-${taghread}`));
    await screen.findByTestId('friends-list');
    expect(screen.queryByTestId(`request-card-${taghread}`)).toBeNull();
    expect(screen.queryByTestId(`friend-card-${taghread}`)).toBeNull();
  });
});

describe('with a real account', () => {
  const today = () => deviceLocalDate(new Date());

  async function realStore(): Promise<{ demo: DemoSocial; store: SocialStore }> {
    const demo = createDemoSocial({ today, initialData: createDemoSocialData(today()) });
    await demo.auth.signInWithApple();
    const store = createSocialStore(
      { isDemonstration: false, auth: demo.auth, repository: demo.repository },
      { providersReady: true },
    );
    return { demo, store };
  }

  it('a real request and a real group carry no mark', async () => {
    await showLanguage('fr');
    const { store } = await realStore();
    await showList(store);
    expect(
      within(screen.getByTestId(`request-card-${taghread}`)).queryByText('Exemple'),
    ).toBeNull();
    expect(screen.getByTestId(`request-${taghread}`)).toHaveAccessibleName(
      'Taghread, Veut devenir ton proche',
    );
    const row = screen.getByTestId(`group-${DEMO_GROUP_ID}`);
    expect(within(row).queryByText('Exemple')).toBeNull();
    expect(row).toHaveAccessibleName('Famille, 3 membres');
  });

  it('a real code keeps its promise, without a mark', async () => {
    await showLanguage('fr');
    const { store } = await realStore();
    await render(
      withStore(store, <AddFriendPage openFriend={jest.fn()} openScanner={jest.fn()} />),
    );
    expect(await screen.findByLabelText(/^Mon code, /)).toBeOnTheScreen();
    expect(screen.getByText(/Qui le tape devient ton proche/)).toBeOnTheScreen();
    expect(within(screen.getByTestId('add-my-code-title')).queryByText('Exemple')).toBeNull();
  });
});

describe('the compact row of an example friend (from seven friends)', () => {
  const card: FriendCard = {
    userId: 'demo-row',
    name: 'Sarah',
    gender: 'female',
    garden: null,
    hizbCompleted: null,
    water: null,
    streakDays: null,
  };
  const row = (isExample: boolean) => (
    <FriendRow
      card={card}
      isExample={isExample}
      onOpen={jest.fn()}
      gesture={{ sent: false, onPress: jest.fn() }}
      isFirst
      isLast
    />
  );

  it('shows the same mark as the cards, and is heard with it', async () => {
    await showLanguage('fr');
    await render(row(true));
    expect(screen.getByTestId('friend-example-demo-row')).toHaveTextContent('Exemple');
    expect(screen.getByTestId('friend-card-demo-row')).toHaveAccessibleName(/^Exemple : Sarah/);
  });

  it('shows no mark for a real friend', async () => {
    await showLanguage('fr');
    await render(row(false));
    expect(screen.queryByTestId('friend-example-demo-row')).toBeNull();
  });
});

describe('« Mon code » of the demonstration', () => {
  const DEMO_NOTE =
    'Démonstration : les codes ne relient pas encore deux téléphones, et rien ne quitte le tien.';

  it('is marked as an example, and does not promise that typing it adds a friend', async () => {
    await showLanguage('fr');
    const { store } = await signedInDemoForTest();
    await render(
      withStore(store, <AddFriendPage openFriend={jest.fn()} openScanner={jest.fn()} />),
    );
    const code = await screen.findByLabelText(/^Exemple : Mon code, /);
    expect(code).toBeOnTheScreen();
    expect(within(screen.getByTestId('add-my-code-title')).getByText('Exemple')).toBeOnTheScreen();
    expect(screen.getByText(DEMO_NOTE)).toBeOnTheScreen();
    expect(screen.queryByText(/Qui le tape devient ton proche/)).toBeNull();
  });
});
