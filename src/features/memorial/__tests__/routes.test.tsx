/**
 * « Lire pour un défunt » through expo-router (D59): from the presentation to a khatma made on
 * this phone, its grid and its part, the demonstration's khatma and its completion, the duas, and
 * an invitation link this phone cannot open yet — never an error, never an empty screen.
 */
import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

import { createMemoryStorage } from '@/data/storage/memory-storage';
import { DEMO_COMPLETED_MEMORIAL_ID, DEMO_MEMORIAL_ID } from '@/data/memorial';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';

import KhatmaJoin from '../../../app/khatma/[code]';
import MemorialLayout from '../../../app/memorial/_layout';
import MemorialBorn from '../../../app/memorial/[id]/born';
import MemorialChoose from '../../../app/memorial/[id]/choose';
import MemorialDuas from '../../../app/memorial/[id]/duas';
import MemorialKhatma from '../../../app/memorial/[id]/index';
import MemorialIntro from '../../../app/memorial/index';
import MemorialNew from '../../../app/memorial/new';
import { createMemorialStore, replaceSharedMemorialStore } from '../memorial-store';

jest.mock('@/features/garden', () => ({
  ...jest.requireActual<typeof import('@/features/garden')>('@/features/garden'),
  // The 3D garden is tested on its own (garden3d); here it is the screens around it.
  GardenView3D: () => null,
}));
jest.mock('@/features/friends', () => ({ useSelfDisplayName: () => null }));

jest.setTimeout(60_000);

function Stub({ name }: { name: string }) {
  return <Text>{name}</Text>;
}

const ROUTES = {
  'memorial/_layout': MemorialLayout,
  'memorial/index': MemorialIntro,
  'memorial/new': MemorialNew,
  'memorial/[id]/index': MemorialKhatma,
  'memorial/[id]/born': MemorialBorn,
  'memorial/[id]/choose': MemorialChoose,
  'memorial/[id]/duas': MemorialDuas,
  'khatma/[code]': KhatmaJoin,
  quran: () => <Stub name="Onglet Coran" />,
  friends: () => <Stub name="Onglet Proches" />,
  'reader/[page]': () => <Stub name="Lecteur" />,
};

async function open(url: string) {
  await renderRouter(ROUTES, { initialUrl: url });
  // The verses are read from the data files: a few turns of the promises.
  for (let turn = 0; turn < 5; turn += 1) {
    await act(async () => {
      await Promise.resolve();
    });
  }
}

beforeEach(async () => {
  await showLanguage('fr');
  replaceSharedMemorialStore(createMemorialStore(createMemoryStorage()));
});
afterAll(() => replaceSharedMemorialStore(null));

describe('making a khatma on this phone', () => {
  it('goes from the presentation to the garden born, then to my part', async () => {
    await open('/memorial');
    expect(screen.getByText('Lire pour un défunt')).toBeOnTheScreen();
    expect(screen.getByText('Ses proches se partagent les 30 juz')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('memorial-intro-start'));
    expect(await screen.findByText('Pour qui lis-tu ?')).toBeOnTheScreen();

    // An empty name is refused where it was typed.
    await fireEvent.press(screen.getByTestId('memorial-name-create'));
    expect(screen.getByText('Écris son prénom.')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByTestId('memorial-name-field'), 'Fatima');
    await fireEvent.press(screen.getByText('Elle'));
    expect(screen.getByText('رَحِمَهَا اللَّهُ', { includeHiddenElements: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('memorial-name-create'));

    expect(await screen.findByText('Son jardin est né')).toBeOnTheScreen();
    expect(screen.getByText('Fatima')).toBeOnTheScreen();
    expect(screen.getByText(/Chaque page lue pour elle le fera grandir/)).toBeOnTheScreen();
    // With no server, said once, calmly.
    expect(screen.getByTestId('memorial-notice')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('memorial-born-choose'));
    expect(await screen.findByText('Choisis ta part')).toBeOnTheScreen();
    expect(screen.getByText('Juz 1')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('memorial-cell-17'));
    expect(screen.getByText('Juz 17')).toBeOnTheScreen();
    expect(screen.getByText('De Al-Anbya, page 322 à 341')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('memorial-choose-take'));
    expect(screen.getByText('Le juz 17 est à toi')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('memorial-choose-later'));
    expect(await screen.findByText('Ta part : juz 17')).toBeOnTheScreen();
    expect(screen.getByText('0 pages sur 20')).toBeOnTheScreen();
    // The ring of thirty says its counts in its legend, and its value to VoiceOver (D94).
    expect(screen.getByText('Lu 0')).toBeOnTheScreen();
    // Bug 12 of the review of 6 December 2026: my own part was counted « Pris par un proche ».
    // The ring draws every part being read alike, so its legend says so: « En cours ».
    expect(screen.getByText('En cours 1')).toBeOnTheScreen();
    expect(screen.queryByText(/Pris par un proche/)).toBeNull();
    // Nobody has read yet: no pastille.
    expect(screen.queryByTestId('memorial-today')).toBeNull();
    expect(screen.getByTestId('memorial-ring')).toHaveProp('accessibilityValue', {
      text: '0 juz sur 30',
    });
  });
});

// Bug 13 of the review of 6 December 2026: once the khatma was made, going back from it led to
// the presentation « Commencer », as if to make it again, instead of Proches.
describe('going back from a khatma just made', () => {
  it('leads to Proches, never to the presentation', async () => {
    await open('/friends');
    await act(async () => router.push('/memorial'));
    await fireEvent.press(await screen.findByTestId('memorial-intro-start'));
    await fireEvent.changeText(await screen.findByTestId('memorial-name-field'), 'Fatima');
    await fireEvent.press(screen.getByTestId('memorial-name-create'));
    await fireEvent.press(await screen.findByTestId('memorial-born-choose'));
    await fireEvent.press(await screen.findByTestId('memorial-cell-1'));
    await fireEvent.press(screen.getByTestId('memorial-choose-take'));
    await fireEvent.press(screen.getByTestId('memorial-choose-later'));
    await screen.findByText('Ta part : juz 1');
    await act(async () => router.back());
    expect(screen).toHavePathname('/friends');
    expect(screen.queryByTestId('memorial-intro-start')).toBeNull();
  });
});

describe('the demonstration khatma', () => {
  it('shows its garden in the ring of thirty, my part under it, and opens my part in the reader', async () => {
    await open(`/memorial/${DEMO_MEMORIAL_ID}`);
    expect(await screen.findByText('Abdallah')).toBeOnTheScreen();
    expect(screen.getByText('Khatma partagée')).toBeOnTheScreen();
    expect(screen.getByText('Exemple')).toBeOnTheScreen();
    expect(screen.getByTestId('memorial-ring')).toHaveProp('accessibilityValue', {
      text: '5 juz sur 30',
    });
    expect(screen.getByText('Lu 5')).toBeOnTheScreen();
    expect(screen.getByTestId('memorial-legend')).toHaveProp(
      'accessibilityLabel',
      expect.stringMatching(/^5 juz lus, \d+ en cours de lecture, \d+ libres$/),
    );
    // Who read today, back under the name (owner's choice, D97).
    expect(screen.getByText('Sarah a lu aujourd’hui')).toBeOnTheScreen();
    expect(screen.getByTestId('memorial-today')).toHaveProp(
      'accessibilityLabel',
      expect.stringMatching(/^Ont lu aujourd’hui : Sarah/),
    );
    expect(screen.getByText('Ta part : juz 16')).toBeOnTheScreen();
    expect(screen.getByText('9 pages sur 20')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('memorial-khatma-read'));
    expect(await screen.findByText('Lecteur')).toBeOnTheScreen();
  });

  it('says it is complete, who read it and in how many days, with the two ways on', async () => {
    await open(`/memorial/${DEMO_COMPLETED_MEMORIAL_ID}`);
    expect(await screen.findByText('Les 30 juz sont lus')).toBeOnTheScreen();
    expect(screen.getByText('La khatma pour Abdallah est complète.')).toBeOnTheScreen();
    expect(screen.getByText(/et toi, en 19 jours\./)).toBeOnTheScreen();
    expect(screen.getByText('Commencer une autre khatma pour lui')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('memorial-complete-dua'));
    expect(await screen.findByText('Douas')).toBeOnTheScreen();
  });

  it('lists the duas of the Quran with their references, and no meaning yet', async () => {
    await open(`/memorial/${DEMO_MEMORIAL_ID}/duas`);
    expect(await screen.findByText('Al-Hashr, 10')).toBeOnTheScreen();
    expect(screen.getByText('Pour un père ou une mère')).toBeOnTheScreen();
    expect(screen.getByText(/Al-Isra’?, 24 \(extrait\)/)).toBeOnTheScreen();
    expect(screen.queryByText(/Notre Seigneur/)).toBeNull();
  });
});

describe('an invitation link', () => {
  it('to a khatma this phone does not have: the calm line, and the way back', async () => {
    await open('/khatma/ZZZZZZ');
    expect(await screen.findByText('Rejoindre une khatma')).toBeOnTheScreen();
    expect(screen.getByText(/le lien ne relie pas encore deux téléphones/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('memorial-missing-back'));
    // « Pour un défunt » lives in Proches since D109: the way back leads there.
    expect(await screen.findByText('Onglet Proches')).toBeOnTheScreen();
  });

  it('to a khatma this phone has: its grid', async () => {
    await open(`/memorial/${DEMO_MEMORIAL_ID}`);
    await screen.findByText('Abdallah');
    await open('/khatma/7GQ2XK');
    expect(await screen.findByText('Choisis ta part')).toBeOnTheScreen();
  });
});
