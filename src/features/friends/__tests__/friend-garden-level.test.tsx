/**
 * D162, the owner's report of 14 December 2026 (TestFlight 148): « je dois voir son deuxième
 * jardin et je dois pouvoir le pivoter et le tourner. C'est pas je vois son premier jardin et que
 * c'est une photo statique. » Mostapha, of the demonstration, grows his third garden (level 3,
 * « Verger au bord de l'eau »).
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import {
  installedGardenArtFiles,
  loadGardenArtFiles,
  type GardenModelFiles,
} from '@/data/garden-art';
import { DEMO_USERS } from '@/data/social';
import { LEVEL_1_ART, type GardenView3DProps } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { deviceLocalDate } from '@/features/home';

import { FriendScreen } from '../friend-screen';
import { buildFriendPageModel } from '../friends-model';
import { signedInDemoForTest } from '../test-support/demo';

jest.mock(
  'expo-camera',
  () =>
    jest.requireActual<typeof import('../test-support/camera')>('../test-support/camera')
      .fakeExpoCamera,
);

/** The network of the test: each model load waits until the test ends it. */
const models: {
  readonly level: number;
  resolve: (files: GardenModelFiles) => void;
  reject: (error: Error) => void;
}[] = [];

jest.mock('@/data/garden-art', () => ({
  ...jest.requireActual<object>('@/data/garden-art'),
  loadGardenModelFiles: jest.fn(
    (level: number) =>
      new Promise((resolve, reject) => {
        models.push({ level, resolve, reject });
      }),
  ),
  // Nothing on the phone yet, and no pack downloads in this test (the badges' pictures).
  installedGardenArtFiles: jest.fn(async () => null),
  loadGardenArtFiles: jest.fn(() => new Promise(() => undefined)),
}));

/** The 3D garden as the page gives it, last first; drawn as a plain view with its test id. */
let mockGarden: GardenView3DProps | null = null;
jest.mock('@/features/garden', () => {
  const actual = jest.requireActual<typeof import('@/features/garden')>('@/features/garden');
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    ...actual,
    GardenView3D: (props: GardenView3DProps) => {
      mockGarden = props;
      return createElement(View, { testID: props.testID });
    },
  };
});

const noop = () => undefined;
const MODEL_KEY = 'level-3-model-2d1c3791';

async function renderMostapha({ hidesLevel = false } = {}) {
  await showLanguage('fr');
  const { demo } = await signedInDemoForTest();
  const view = await demo.repository.getPersonView(DEMO_USERS.mustapha);
  const shown =
    view !== null && view.kind === 'friend' && hidesLevel ? { ...view, level: null } : view;
  await render(
    <FriendScreen
      model={buildFriendPageModel({
        isDemonstration: true,
        view: shown,
        encouragedToday: false,
        today: deviceLocalDate(new Date()),
      })}
      refusal={null}
      actions={{ encourage: noop, remove: noop, block: noop }}
    />,
  );
}

/** The 3D garden on the page now, or null. */
const shownGarden = () =>
  screen.queryByTestId('friend-garden-3d') === null
    ? null
    : { props: mockGarden as GardenView3DProps };

describe("a friend's page shows the friend's own garden, in 3D (D162)", () => {
  beforeEach(() => {
    models.length = 0;
    mockGarden = null;
    jest.mocked(loadGardenArtFiles).mockClear();
    jest.mocked(installedGardenArtFiles).mockClear();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('never draws the first garden while the garden of level 3 is coming: it says it comes', async () => {
    await renderMostapha();
    expect(models.map((load) => load.level)).toEqual([3]);
    expect(shownGarden()).toBeNull();
    expect(
      screen.getByTestId('friend-garden-waiting-caption', { includeHiddenElements: true }),
    ).toHaveTextContent('Le jardin de Mostapha arrive');
  });

  it('draws the 3D garden of level 3 as soon as its model is there', async () => {
    await renderMostapha();
    await act(async () =>
      models[0]?.resolve({
        level: 3,
        modelKey: MODEL_KEY,
        modelBytes: async () => new ArrayBuffer(4),
      }),
    );
    const garden = shownGarden();
    expect(garden).not.toBeNull();
    expect(garden?.props.art).not.toBe(LEVEL_1_ART);
    expect(garden?.props.art?.modelKey).toBe(MODEL_KEY);
    expect(screen.queryByTestId('friend-garden-waiting')).toBeNull();
  });

  it('says when the garden cannot come, and fetches it again on « Réessayer »', async () => {
    await renderMostapha();
    await act(async () => models[0]?.reject(new Error('offline')));
    expect(shownGarden()).toBeNull();
    expect(screen.getByText('Jardin pas encore téléchargé')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(models.map((load) => load.level)).toEqual([3, 3]);
    expect(
      screen.getByTestId('friend-garden-waiting-caption', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  });

  it('keeps the first garden for a friend who hides their level: the style would tell it (D46)', async () => {
    await renderMostapha({ hidesLevel: true });
    expect(models).toEqual([]);
    expect(shownGarden()?.props.art).toBe(LEVEL_1_ART);
  });

  it('lets the finger reach the garden: nothing on the first screen takes its touches', async () => {
    await renderMostapha();
    await act(async () =>
      models[0]?.resolve({
        level: 3,
        modelKey: MODEL_KEY,
        modelBytes: async () => new ArrayBuffer(4),
      }),
    );
    // From the garden up to the page: no view that refuses touches for all it holds.
    let node = screen.getByTestId('friend-garden-3d').parent;
    while (node !== null && node.props.testID !== 'friend-first-screen') {
      expect(node.props.pointerEvents).not.toBe('none');
      node = node.parent;
    }
    // Over the garden, the title and the room above the card let the touches through to it.
    for (const id of ['friend-head', 'friend-garden-room']) {
      expect(['none', 'box-none']).toContain(screen.getByTestId(id).props.pointerEvents);
    }
    // A vertical drag scrolls the page; a sideways one turns the garden.
    expect(shownGarden()?.props.living?.ownsVerticalDrag).toBe(false);
  });

  it('is the garden the check reads its rest from, not the home behind it', async () => {
    await renderMostapha();
    await act(async () =>
      models[0]?.resolve({
        level: 3,
        modelKey: MODEL_KEY,
        modelBytes: async () => new ArrayBuffer(4),
      }),
    );
    expect(shownGarden()?.props.living?.restHandle).toBe('friend-garden-rest');
  });

  it('starts no download of a whole pack: its badges are the thumbnails of the app (D163)', async () => {
    await renderMostapha();
    await act(async () => undefined);
    expect(loadGardenArtFiles).not.toHaveBeenCalled();
    expect(installedGardenArtFiles).toHaveBeenCalledWith(3);
    expect(installedGardenArtFiles).toHaveBeenCalledTimes(1);
  });

  it('draws each badge with the garden of its own level, from the thumbnails (D163)', async () => {
    await renderMostapha();
    const pictures: string[] = [];
    const walk = (node: { props: Record<string, unknown>; children: unknown[] }) => {
      const given = node.props.source;
      for (const source of Array.isArray(given) ? given : given === undefined ? [] : [given]) {
        const uri = (source as { testUri?: unknown } | null)?.testUri;
        if (typeof uri === 'string') pictures.push(uri.replace(/^.*assets\/images\/garden\//, ''));
      }
      for (const child of node.children) {
        if (typeof child === 'object' && child !== null) walk(child as typeof node);
      }
    };
    for (const thumb of screen.getAllByTestId('garden-thumb', { includeHiddenElements: true })) {
      walk(thumb as unknown as Parameters<typeof walk>[0]);
    }
    // Khatma 1: the first garden, whole; khatma 2: the second, whole; in progress: the third at
    // hizb 42 (the step 45), its water flowing.
    expect(pictures).toEqual([
      'level-1/base/h60-f0.webp',
      'level-1/water/h60-f0-w2.webp',
      'thumbs/level-2/h60-f0.webp',
      'thumbs/level-2/h60-w2.webp',
      'thumbs/level-3/h45-f0.webp',
      'thumbs/level-3/h45-w2.webp',
    ]);
  });
});
