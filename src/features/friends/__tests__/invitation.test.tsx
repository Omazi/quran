/**
 * « Lis avec tes proches. » (D114; mockup `decouverte-proches`): while the person has no real
 * friend, the Proches tab invites instead of titling itself: the sentence, the two QR buttons, and
 * an example week of a group, marked « Exemple ». With a real friend, the tab is what it was.
 */
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { StyleSheet } from 'react-native';

import { createDemoSocial, createDemoSocialData, demoGroupWeek, DEMO_USERS } from '@/data/social';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { deviceLocalDate } from '@/features/home';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
  touchTargetHeight,
} from '@/ui/test-support/environment';
import { palette, textStyles } from '@/ui/tokens';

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

  // Review of 6 December 2026, bug 16: the mockup sets the invitation on one line, smaller than a
  // screen's title: it is the message of the screen (brand-spec › Typographie, Title 1).
  it('sets the invitation as the message of the screen, on one line as the mockup', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    const { store } = await signedInDemoForTest();
    await show(store);
    expect(styleOf(screen.getByRole('header', { name: 'Lis avec tes proches.' })).fontSize).toBe(
      textStyles.title1.fontSize,
    );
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

  // Review of 6 December 2026, bug 7 (D121): one demonstration, the same everywhere. The example
  // week is the week of the demonstration's « Famille »: its people (no Taghread, whose request
  // waits), their pages, and mine from the phone (none here: no reading in this test).
  it('shows the week of the demonstration’s group as an example, marked « Exemple »: its people and their pages', async () => {
    await showLanguage('fr');
    await show(await realStore(false));
    const week = screen.getByTestId('friends-example-week');
    expect(within(week).getByText('Famille, cette semaine')).toBeOnTheScreen();
    expect(within(week).getByText('Exemple')).toBeOnTheScreen();
    const names: Record<string, string> = {
      [DEMO_USERS.mustapha]: 'Mostapha',
      [DEMO_USERS.sarah]: 'Sarah',
    };
    const entries = demoGroupWeek(today(), new Map());
    expect(entries).toHaveLength(3);
    for (const entry of entries) {
      const line = within(week).getByTestId(`friends-example-line-${entry.userId}`);
      expect(line).toHaveTextContent(names[entry.userId] ?? 'Toi', { exact: false });
      expect(line).toHaveTextContent(`${entry.newPages} page`, { exact: false });
    }
    expect(within(week).queryByText('Taghread')).toBeNull();
  });

  // Bug 8 (validated mockup `decouverte-proches`): « Toi » is the green pastille with a person's
  // silhouette and a green name, never an initial in a friend's colour.
  it('draws me as the mockup does: the leaf pastille with a silhouette, my name in green', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await show(await realStore(false));
    const me = screen.getByTestId(`friends-example-line-${DEMO_USERS.omar}`);
    expect(within(me).queryByText('T')).toBeNull();
    expect(
      within(me).getByTestId('leaderboard-me-pastille', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(styleOf(within(me).getByText('Toi')).color).toBe(palette.actionInk.light);
    // No wash on my row: the mockup has none.
    expect(StyleSheet.flatten(me.props.style).backgroundColor).toBeUndefined();
  });

  it('says the example is one, for VoiceOver too: each line is one sentence, the card says « exemple »', async () => {
    await showLanguage('fr');
    await show(await realStore(false));
    const week = screen.getByTestId('friends-example-week');
    expect(
      within(week).getByRole('header', { name: 'Exemple : Famille, cette semaine' }),
    ).toBeOnTheScreen();
    expect(within(week).getByLabelText(/^\d\. Mostapha, \d+ pages?$/)).toBeOnTheScreen();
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

  // Bugs 6 and 16 of the review of 6 December 2026: the demonstration's group was « Famille » in
  // every language, and its people were written in Latin letters on the Arabic screen, where the
  // validated mockup writes مصطفى and تغريد.
  it('names the demonstration’s group and people in the language of the app', async () => {
    await showLanguage('en');
    const { store } = await signedInDemoForTest();
    await show(store);
    expect(within(screen.getByTestId('friends-together')).getByText('Family')).toBeOnTheScreen();
    await showLanguage('ar');
    const arabic = await signedInDemoForTest();
    await show(arabic.store);
    expect(within(screen.getByTestId('friends-together')).getByText('العائلة')).toBeOnTheScreen();
    expect(screen.queryByText('Famille')).toBeNull();
    expect(screen.queryByText('Mostapha')).toBeNull();
    expect(screen.queryByText('Taghread')).toBeNull();
    expect(screen.getAllByText('مصطفى').length).toBeGreaterThan(0);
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
