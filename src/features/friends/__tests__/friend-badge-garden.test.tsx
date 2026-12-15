/**
 * A friend's badge opens its garden (owner, 28 November 2026): « il faudra toujours afficher le
 * jardin actuel de la personne, pas le compléter s'il en a un ». Mostapha, of the demonstration,
 * grows his third garden (42 hizb) after two khatmas.
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { DEMO_USERS } from '@/data/social';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import { FriendGardenPage, FriendPage } from '../friends-pages';
import { signedInDemoForTest, withStore } from '../test-support/demo';

// D162: a level garden's 3D model, there at once (src/data/garden-art downloads it on a phone).
jest.mock('@/data/garden-art', () => ({
  ...jest.requireActual<object>('@/data/garden-art'),
  loadGardenModelFiles: jest.fn(async (level: number) => ({
    level,
    modelKey: `level-${level}-model-test`,
    modelBytes: async () => new ArrayBuffer(4),
  })),
  installedGardenArtFiles: jest.fn(async () => null),
}));

jest.mock(
  'expo-camera',
  () =>
    jest.requireActual<typeof import('../test-support/camera')>('../test-support/camera')
      .fakeExpoCamera,
);

describe("a friend's badges open their gardens", () => {
  it('a tap on a badge of their page opens that garden', async () => {
    await showLanguage('fr');
    const { store } = await signedInDemoForTest();
    const open = jest.fn();
    await render(
      withStore(
        store,
        <FriendPage userId={DEMO_USERS.mustapha} goBack={jest.fn()} openBadgeGarden={open} />,
      ),
    );
    const badge = await screen.findByRole('button', { name: /^Badge de la khatma 2/ });
    expect(badge).toHaveProp('accessibilityHint', 'Ouvrir le jardin');
    await fireEvent.press(badge);
    expect(open).toHaveBeenLastCalledWith({ kind: 'khatma', khatm: 2 });
    await fireEvent.press(screen.getByRole('button', { name: /en cours, 42 hizb sur 60$/ }));
    expect(open).toHaveBeenLastCalledWith({ kind: 'current' });
  });

  it('shows the garden in progress as it is now (42 hizb), never completed', async () => {
    await showLanguage('fr');
    const { store } = await signedInDemoForTest();
    const onTitle = jest.fn();
    await render(
      withStore(
        store,
        <FriendGardenPage
          userId={DEMO_USERS.mustapha}
          badge={{ kind: 'current' }}
          goBack={jest.fn()}
          onTitle={onTitle}
        />,
      ),
    );
    expect(await screen.findByTestId('friend-garden-viewer')).toBeOnTheScreen();
    expect(screen.getByTestId('friend-garden-viewer-caption')).toHaveTextContent(
      'Le jardin en cours de Mostapha : 42 hizb sur 60.',
    );
    const label = (await screen.findByTestId('friend-garden-viewer-3d')).props.accessibilityLabel;
    expect(label).toMatch(/42 hizb sur 60/);
    expect(label).not.toMatch(/complet/);
    expect(onTitle).toHaveBeenCalledWith('Le jardin de Mostapha');
  });

  it('shows a completed khatma’s garden whole, as it was finished', async () => {
    await showLanguage('fr');
    const { store } = await signedInDemoForTest();
    await render(
      withStore(
        store,
        <FriendGardenPage
          userId={DEMO_USERS.mustapha}
          badge={{ kind: 'khatma', khatm: 1 }}
          goBack={jest.fn()}
        />,
      ),
    );
    expect(await screen.findByTestId('friend-garden-viewer')).toBeOnTheScreen();
    expect(screen.getByTestId('friend-garden-viewer-caption')).toHaveTextContent(
      /^Khatma 1 de Mostapha, terminée le /,
    );
    expect(screen.getByTestId('friend-garden-viewer-3d').props.accessibilityLabel).toMatch(
      /complet/,
    );
  });

  it('shows a calm empty state, never a made-up garden, for a khatma they did not publish', async () => {
    await showLanguage('fr');
    const { store } = await signedInDemoForTest();
    await render(
      withStore(
        store,
        <FriendGardenPage
          userId={DEMO_USERS.mustapha}
          badge={{ kind: 'khatma', khatm: 9 }}
          goBack={jest.fn()}
        />,
      ),
    );
    expect(await screen.findByText('Ce jardin n’est pas à voir')).toBeOnTheScreen();
    expect(screen.queryByTestId('friend-garden-viewer-3d')).toBeNull();
  });

  it('titles their shelf « Ses jardins » with their completed khatmas', async () => {
    await showLanguage('fr');
    const { store } = await signedInDemoForTest();
    await render(withStore(store, <FriendPage userId={DEMO_USERS.mustapha} goBack={jest.fn()} />));
    expect(await screen.findByText('Ses jardins')).toBeOnTheScreen();
    expect(screen.getByText('2 khatmas terminées')).toBeOnTheScreen();
  });
});
