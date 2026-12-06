/**
 * Lot 5 of the A-to-Z audit (D109), from the approved before/after boards `07-proches` and
 * `08-jardin-proche` (owner, 4 December 2026): the request made small, two full lines per card,
 * evening skies at night, the paper ground with its veil under the tab bar, « Ensemble » with the
 * khatma for the departed; the friend's name as the title of their page, the whole garden, and
 * the sheet's grabber.
 */

import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { DEMO_GROUP_ID, DEMO_USERS } from '@/data/social';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { colorValuesFor, pieceSizes } from '@/ui';
import { backdropGradients } from '@/ui/tokens';
import {
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
  touchTargetHeight,
} from '@/ui/test-support/environment';

import { skyStateAt } from '@/features/garden';

import { friendGardenLiving } from '../friend-screen';
import { FriendPage, FriendsHome } from '../friends-pages';
import { signedInDemoForTest, withStore } from '../test-support/demo';

afterEach(resetDeviceConditions);

const NAVIGATION = {
  openFriend: jest.fn(),
  openGroup: jest.fn(),
  addFriend: jest.fn(),
  createGroup: jest.fn(),
  openScanner: jest.fn(),
};

async function showList(together?: React.ReactNode) {
  const { store } = await signedInDemoForTest();
  await render(withStore(store, <FriendsHome {...NAVIGATION} together={together} />));
  await screen.findByTestId('friends-cards');
}

describe('Proches, audit lot 5 (D109)', () => {
  it('shows the request small: no « Demandes » title, both answers side by side, 44 points each', async () => {
    setDeviceConditions();
    const t = (await showLanguage('fr')).getFixedT('fr', 'friends');
    await showList();
    expect(screen.queryByText(t('list.requestsTitle'))).toBeNull();
    const request = screen.getByTestId(`request-card-${DEMO_USERS.taghread}`);
    const accept = within(request).getByRole('button', {
      name: t('list.accept', { name: 'Taghread' }),
    });
    const decline = within(request).getByRole('button', {
      name: t('list.decline', { name: 'Taghread' }),
    });
    expect(touchTargetHeight(accept)).toBe(44);
    expect(touchTargetHeight(decline)).toBe(44);
    // The compact capsules, not the 54-point buttons of the bottom of a screen.
    expect(styleOf(accept).minHeight).toBe(44);
    expect(styleOf(accept).height).toBeUndefined();
  });

  it('says where the garden is and when it had water on two full lines', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await showList();
    const card = screen.getByTestId(`friend-sky-${DEMO_USERS.mustapha}`);
    expect(within(card).getByText('Hizb 42 sur 60')).toBeOnTheScreen();
    expect(within(card).getByText('Arrosé aujourd’hui')).toBeOnTheScreen();
    const thirsty = screen.getByTestId(`friend-sky-${DEMO_USERS.sarah}`);
    expect(within(thirsty).getByText('Hizb 9 sur 60')).toBeOnTheScreen();
    expect(within(thirsty).getByText('6 jours sans eau')).toBeOnTheScreen();
    // VoiceOver still hears one sentence.
    expect(screen.getByTestId(`friend-card-${DEMO_USERS.mustapha}`)).toHaveProp(
      'accessibilityLabel',
      expect.stringMatching(/Mostapha, Hizb 42 sur 60, arrosé\saujourd’hui$/),
    );
  });

  it('lays an evening sky under each card at night, its words light', async () => {
    setDeviceConditions({ scheme: 'dark' });
    await showLanguage('fr');
    await showList();
    expect(backdropGradients.friendWatered.dark).not.toEqual(backdropGradients.friendWatered.light);
    expect(backdropGradients.friendThirsty.dark).not.toEqual(backdropGradients.friendThirsty.light);
    const card = screen.getByTestId(`friend-sky-${DEMO_USERS.mustapha}`);
    const name = within(card).getByText('Mostapha');
    expect(styleOf(name).color).toBe(colorValuesFor('dark').heading);
    const line = within(card).getByText('Arrosé aujourd’hui');
    expect(styleOf(line).color).toBe(colorValuesFor('dark').heading);
  });

  it('keeps the day sky and dark words by day', async () => {
    setDeviceConditions({ scheme: 'light' });
    await showLanguage('fr');
    await showList();
    const card = screen.getByTestId(`friend-sky-${DEMO_USERS.mustapha}`);
    expect(styleOf(within(card).getByText('Mostapha')).color).toBe(colorValuesFor('light').heading);
  });

  it('lies on the paper, like Coran and Profil, under a veil at the tab bar', async () => {
    for (const scheme of ['light', 'dark'] as const) {
      setDeviceConditions({ scheme });
      await showLanguage('fr');
      await showList();
      const page = styleOf(screen.getByTestId('friends-list'));
      expect(page.backgroundColor).toBe(colorValuesFor(scheme).canvas);
      expect((page as { backgroundImage?: unknown }).backgroundImage).toBeUndefined();
      const veil = screen.getByTestId('friends-list-tab-veil', { includeHiddenElements: true });
      expect(String((styleOf(veil) as { backgroundImage?: unknown }).backgroundImage)).toContain(
        'linear-gradient(180deg',
      );
      await resetDeviceConditions();
    }
  });

  it('gathers the groups and what is read together under « Ensemble »', async () => {
    setDeviceConditions();
    const t = (await showLanguage('fr')).getFixedT('fr', 'friends');
    await showList(<Text testID="together-slot">Pour un défunt</Text>);
    expect(screen.getByRole('header', { name: t('list.togetherTitle') })).toBeOnTheScreen();
    expect(t('list.togetherTitle')).toBe('Ensemble');
    expect(screen.queryByText(t('list.groupsTitle'))).toBeNull();
    const section = screen.getByTestId('friends-together');
    const order = section.queryAll(
      ({ props }) =>
        props.testID === `group-${DEMO_GROUP_ID}` ||
        props.testID === 'together-slot' ||
        props.testID === 'groups-create',
    );
    // The groups and their « Créer un groupe », then the khatma for the departed, in one card.
    expect(order.map(({ props }) => props.testID)).toEqual([
      `group-${DEMO_GROUP_ID}`,
      'groups-create',
      'together-slot',
    ]);
  });

  it.each([
    { scheme: 'light', rightToLeft: false, language: 'fr' },
    { scheme: 'dark', rightToLeft: true, language: 'ar' },
  ] as const)('mirrors without a physical side (%o)', async ({ language, ...device }) => {
    setDeviceConditions(device);
    const t = (await showLanguage(language)).getFixedT(language, 'friends');
    await showList();
    expect(directionDependentStyles(screen.getByTestId('friends-list'))).toEqual([]);
    expect(screen.getByText(t('list.togetherTitle'))).toBeOnTheScreen();
  });
});

describe("a friend's page, audit lot 5 (D109)", () => {
  async function showFriend() {
    const { store } = await signedInDemoForTest();
    await render(withStore(store, <FriendPage userId={DEMO_USERS.mustapha} goBack={jest.fn()} />));
    await screen.findByTestId('friend-card');
  }

  it('makes the name the title of the page, the line of the garden under it, at the leading edge', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await showFriend();
    const title = screen.getByRole('header', { name: 'Mostapha' });
    expect(title).toHaveTextContent('Mostapha');
    expect(styleOf(title).textAlign).not.toBe('center');
    expect(screen.getByTestId('friend-summary')).toHaveTextContent(
      'Hizb 42 sur 60, arrosé depuis 21 jours',
    );
    expect(styleOf(screen.getByTestId('friend-summary')).textAlign).not.toBe('center');
  });

  it('shows the whole garden, not a close-up', () => {
    const living = friendGardenLiving(skyStateAt(10), null, () => undefined);
    expect(living.framing).toBe('island');
    // Someone else's garden, seen: no life of its own, no ring of growth.
    expect(living.growthRing).toBe('hidden');
  });

  it('gives the sheet a grabber that leads to the rest of the page, for VoiceOver too', async () => {
    setDeviceConditions();
    const t = (await showLanguage('fr')).getFixedT('fr', 'friends');
    await showFriend();
    const grabber = screen.getByRole('button', { name: t('friend.more', { name: 'Mostapha' }) });
    expect(touchTargetHeight(grabber)).toBeGreaterThanOrEqual(44);
    const bar = screen.getByTestId('friend-grabber-bar', { includeHiddenElements: true });
    expect(StyleSheet.flatten(bar.props.style)).toMatchObject({
      width: pieceSizes.grabberWidth,
      height: pieceSizes.grabberHeight,
    });
    await fireEvent.press(grabber);
  });

  it('lays a veil of its sky under the tab bar, so nothing reads through the glass', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await showFriend();
    expect(screen.getByTestId('friend-tab-veil', { includeHiddenElements: true })).toBeTruthy();
  });

  // Bug 10 of the review of 6 December 2026 (D109, point 11): the « Niveau 3 » chip began right
  // under the card, behind the tab bar, and read through its glass. At rest, the room of the bar
  // under the first screen is empty sky: what follows starts below the bar.
  it('leaves the room of the tab bar empty under the card at rest', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await showFriend();
    const veil = screen.getByTestId('friend-tab-veil', { includeHiddenElements: true });
    const room = screen.getByTestId('friend-tab-room', { includeHiddenElements: true });
    expect(StyleSheet.flatten(room.props.style).height).toBe(
      StyleSheet.flatten(veil.props.style).height,
    );
    const order = screen
      .getByTestId('friend-scroll')
      .queryAll(({ props }) =>
        ['friend-first-screen', 'friend-tab-room', 'friend-level-section'].includes(props.testID),
      )
      .map(({ props }) => props.testID as string);
    expect([...new Set(order)]).toEqual([
      'friend-first-screen',
      'friend-tab-room',
      'friend-level-section',
    ]);
  });
});
