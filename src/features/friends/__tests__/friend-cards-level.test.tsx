/**
 * D162: the cards of the Proches tab never draw the first garden in the place of a friend's own
 * (P2), and the list fetches ahead the 3D models of the friends' levels, once each, models only.
 * In the demonstration, the friends Mostapha (level 3) and Sarah (level 4) grow later gardens.
 */
import { render, screen, within } from '@testing-library/react-native';

import { prefetchGardenModels } from '@/data/garden-art';
import { DEMO_USERS } from '@/data/social';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { FriendsHome } from '../friends-pages';
import { signedInDemoForTest, withStore } from '../test-support/demo';

jest.mock('@/data/garden-art', () => ({
  ...jest.requireActual<object>('@/data/garden-art'),
  // No pack of a later level on this phone; nothing is downloaded by the list.
  installedGardenArtFiles: jest.fn(async () => null),
  loadGardenArtFiles: jest.fn(() => Promise.reject(new Error('the list downloads no pack'))),
  loadGardenModelFiles: jest.fn(() => new Promise(() => undefined)),
  prefetchGardenModels: jest.fn(),
}));

const NAVIGATION = {
  openFriend: jest.fn(),
  openGroup: jest.fn(),
  addFriend: jest.fn(),
  createGroup: jest.fn(),
  openScanner: jest.fn(),
};

async function showList() {
  await showLanguage('fr');
  const { store } = await signedInDemoForTest();
  await render(withStore(store, <FriendsHome {...NAVIGATION} />));
  await screen.findByTestId('friends-cards');
}

describe('the cards of the Proches tab (D162)', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('fetches ahead the models of the friends’ later gardens, not the first one', async () => {
    await showList();
    const asked = jest.mocked(prefetchGardenModels).mock.calls.flatMap(([levels]) => levels);
    expect([...new Set(asked)].sort()).toEqual([3, 4]);
  });

  it('never draws the first garden on the card of a friend at level 3', async () => {
    await showList();
    const card = screen.getByTestId(`friend-card-${DEMO_USERS.mustapha}`);
    // The pictures of level 3 are not on the phone: the plot's silhouette, nothing else.
    expect(
      within(card).getByTestId('garden-thumb-silhouette', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(within(card).queryByTestId('garden-scene', { includeHiddenElements: true })).toBeNull();
  });
});
