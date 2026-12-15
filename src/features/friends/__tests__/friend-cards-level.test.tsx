/**
 * D162: the cards of the Proches tab never draw the first garden in the place of a friend's own
 * (P2), and the list fetches ahead the 3D models of the friends' levels, once each, models only.
 * In the demonstration, the friends Mostapha (level 3) and Sarah (level 4) grow later gardens.
 * D163: their cards draw them, in their state, from the thumbnails shipped with the app.
 */
import { render, screen, within } from '@testing-library/react-native';

import {
  installedGardenArtFiles,
  loadGardenArtFiles,
  prefetchGardenModels,
} from '@/data/garden-art';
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

/** The pictures a card's garden draws, by their file under assets/images/garden/. */
function picturesOf(card: ReturnType<typeof screen.getByTestId>): string[] {
  const found: string[] = [];
  const walk = (node: { props: Record<string, unknown>; children: unknown[] }) => {
    // expo-image is given an asset; under Jest it arrives as a list of one `{ testUri }`.
    const given = node.props.source;
    for (const source of Array.isArray(given) ? given : given === undefined ? [] : [given]) {
      const uri = (source as { testUri?: unknown } | null)?.testUri;
      if (typeof uri === 'string') found.push(uri.replace(/^.*assets\/images\/garden\//, ''));
    }
    for (const child of node.children) {
      if (typeof child === 'object' && child !== null) walk(child as typeof node);
    }
  };
  for (const thumb of within(card).getAllByTestId('garden-thumb', {
    includeHiddenElements: true,
  })) {
    walk(thumb as unknown as Parameters<typeof walk>[0]);
  }
  return found;
}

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

  it('draws on Mostapha’s card the garden of level 3, at its step, its water flowing (D163)', async () => {
    await showList();
    const card = screen.getByTestId(`friend-card-${DEMO_USERS.mustapha}`);
    // Hizb 42: the nearest sampled step is 45; read every day: full leaf, water flowing.
    expect(picturesOf(card)).toEqual(['thumbs/level-3/h45-f0.webp', 'thumbs/level-3/h45-w2.webp']);
  });

  it('draws on Sarah’s card the garden of level 4 in its drought: bare, no water (D163)', async () => {
    await showList();
    const card = screen.getByTestId(`friend-card-${DEMO_USERS.sarah}`);
    // Her health of 0.25 is about eleven days of drought (friend-garden.ts): the garden is dying,
    // four or five of her nine elements are left (the step 4), every tree is bare (leaf state 3)
    // and the water is gone, as a card of the first garden would show it.
    expect(picturesOf(card)).toEqual(['thumbs/level-4/h04-f3.webp']);
  });

  it('downloads nothing for the cards: no pack, no model beyond the fetch ahead', async () => {
    await showList();
    expect(loadGardenArtFiles).not.toHaveBeenCalled();
    expect(installedGardenArtFiles).not.toHaveBeenCalled();
  });
});
