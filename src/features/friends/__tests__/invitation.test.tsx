/**
 * « Lis avec tes proches. » (D114; mockup `decouverte-proches`): while the person has no real
 * friend, the Proches tab invites instead of titling itself: the sentence, the two QR buttons, and
 * an example week of a group, marked « Exemple ». With a real friend, the tab is what it was.
 */
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { createDemoSocial, createDemoSocialData, DEMO_USERS } from '@/data/social';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { deviceLocalDate } from '@/features/home';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  touchTargetHeight,
} from '@/ui/test-support/environment';

import { FriendsHome } from '../friends-pages';
import { createSocialStore, type SocialStore } from '../social-store';
import { signedInDemoForTest, withStore } from '../test-support/demo';

jest.mock(
  'expo-camera',
  () =>
    jest.requireActual<typeof import('../test-support/camera')>('../test-support/camera')
      .fakeExpoCamera,
);

afterEach(resetDeviceConditions);

const NAVIGATION = {
  openFriend: jest.fn(),
  openGroup: jest.fn(),
  addFriend: jest.fn(),
  createGroup: jest.fn(),
  openScanner: jest.fn(),
};

const today = () => deviceLocalDate(new Date());

/** The demonstration's data on a client that says it is real (what a connected account is). */
async function realStore(withFriends: boolean): Promise<SocialStore> {
  const data = createDemoSocialData(today());
  const demo = createDemoSocial({
    today,
    initialData: withFriends ? data : { ...data, friendships: [], groups: [], groupMembers: [] },
  });
  await demo.auth.signInWithApple();
  return createSocialStore(
    { isDemonstration: false, auth: demo.auth, repository: demo.repository },
    { providersReady: true },
  );
}

async function show(store: SocialStore) {
  await render(withStore(store, <FriendsHome {...NAVIGATION} />));
  await screen.findByTestId('friends-list');
}

const SENTENCE =
  'Vos jardins côte à côte. Encouragez-vous, créez un groupe, et voyez chaque semaine qui a lu le plus.';

describe('with no real friend: the tab invites', () => {
  it('in the demonstration, whose friends are examples: the title is the invitation, with its sentence', async () => {
    await showLanguage('fr');
    const { store } = await signedInDemoForTest();
    await show(store);
    expect(screen.getByRole('header', { name: 'Lis avec tes proches.' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Proches' })).toBeNull();
    expect(screen.getByText(SENTENCE)).toBeOnTheScreen();
  });

  it('with a real account that has no friend: the same invitation, and not the old empty state', async () => {
    await showLanguage('fr');
    await show(await realStore(false));
    expect(screen.getByRole('header', { name: 'Lis avec tes proches.' })).toBeOnTheScreen();
    expect(screen.getByText(SENTENCE)).toBeOnTheScreen();
    expect(screen.queryByText('Tu n’as pas encore de proches')).toBeNull();
    expect(screen.getByTestId('friends-invitation')).toBeOnTheScreen();
  });

  it('puts the two QR buttons under the sentence: the filled one shows my code, the other scans', async () => {
    setDeviceConditions({ fontScale: 1 });
    await showLanguage('fr');
    await show(await realStore(false));
    const qr = screen.getByRole('button', { name: 'Mon QR code' });
    const scan = screen.getByRole('button', { name: 'Scanner' });
    expect(touchTargetHeight(qr)).toBeGreaterThanOrEqual(44);
    expect(touchTargetHeight(scan)).toBeGreaterThanOrEqual(44);
    await fireEvent.press(qr);
    expect(NAVIGATION.addFriend).toHaveBeenCalledTimes(1);
  });

  it('shows the week of a group as an example, marked « Exemple », three people and their pages', async () => {
    await showLanguage('fr');
    await show(await realStore(false));
    const week = screen.getByTestId('friends-example-week');
    expect(within(week).getByText('Famille, cette semaine')).toBeOnTheScreen();
    expect(within(week).getByText('Exemple')).toBeOnTheScreen();
    for (const [rank, name, pages] of [
      ['1', 'Mostapha', '41 pages'],
      ['2', 'Toi', '23 pages'],
      ['3', 'Taghread', '18 pages'],
    ] as const) {
      expect(within(week).getByText(name)).toBeOnTheScreen();
      expect(within(week).getByText(pages)).toBeOnTheScreen();
      expect(within(week).getByText(rank)).toBeOnTheScreen();
    }
  });

  it('says the example is one, for VoiceOver too: each line is one sentence, the card says « exemple »', async () => {
    await showLanguage('fr');
    await show(await realStore(false));
    const week = screen.getByTestId('friends-example-week');
    expect(
      within(week).getByRole('header', { name: 'Exemple : Famille, cette semaine' }),
    ).toBeOnTheScreen();
    expect(within(week).getByLabelText(/Mostapha.*41 pages/)).toBeOnTheScreen();
  });

  it('keeps the note that the examples go at the first friend', async () => {
    await showLanguage('fr');
    await show(await realStore(false));
    expect(
      screen.getByText(
        'Des exemples, pour voir à quoi ça ressemble. Ils disparaissent dès ton premier proche.',
      ),
    ).toBeOnTheScreen();
  });

  it('in the demonstration, keeps the example friends, marked, between the buttons and the week', async () => {
    await showLanguage('fr');
    const { store } = await signedInDemoForTest();
    await show(store);
    expect(screen.getByTestId(`friend-card-${DEMO_USERS.mustapha}`)).toBeOnTheScreen();
    expect(screen.getAllByText('Exemple').length).toBeGreaterThan(1);
    expect(screen.getByTestId('friends-example-week')).toBeOnTheScreen();
  });

  it('puts « Ensemble » after it, unchanged', async () => {
    await showLanguage('fr');
    await show(await realStore(false));
    expect(screen.getByTestId('friends-together')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Ensemble' })).toBeOnTheScreen();
  });
});

describe('with a real friend: the screen is today’s', () => {
  it('keeps « Proches » as its title, with no sentence, no example week, no example mark', async () => {
    await showLanguage('fr');
    await show(await realStore(true));
    expect(screen.getByRole('header', { name: 'Proches' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'Lis avec tes proches.' })).toBeNull();
    expect(screen.queryByText(SENTENCE)).toBeNull();
    expect(screen.queryByTestId('friends-invitation')).toBeNull();
    expect(screen.queryByTestId('friends-example-week')).toBeNull();
    expect(screen.queryByText('Exemple')).toBeNull();
    expect(screen.getByTestId('friends-together')).toBeOnTheScreen();
  });
});

describe('in the three languages', () => {
  it('in English', async () => {
    await showLanguage('en');
    await show(await realStore(false));
    expect(screen.getByRole('header', { name: 'Read with your loved ones.' })).toBeOnTheScreen();
    expect(screen.getByTestId('friends-example-week')).toBeOnTheScreen();
    expect(screen.getByText('Family, this week')).toBeOnTheScreen();
  });

  it('in Arabic, mirrored, in the feminine for a woman', async () => {
    setDeviceConditions({ rightToLeft: true });
    await showLanguage('ar');
    await show(await realStore(false));
    expect(screen.getByTestId('friends-invitation')).toBeOnTheScreen();
    expect(screen.getByTestId('friends-example-week')).toBeOnTheScreen();
    expect(directionDependentStyles(screen.getByTestId('friends-list'))).toEqual([]);
  });
});
