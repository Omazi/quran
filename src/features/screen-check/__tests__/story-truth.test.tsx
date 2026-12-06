/**
 * Each made-up history of the check shows what a real person in that state would see (D117).
 *
 * The simulator photographs of 5 December 2026 said « Reprendre page 3 » on every young garden,
 * « jour 1, rien lu » included: an earlier launch of the check had opened the reader on page 3,
 * and the seed kept what that launch left on the phone (the page last opened, the growth last
 * shown, the moments already seen). A seed now sets everything the screen reads, on a phone left
 * in any state by the launch before it.
 */
import { act, render, screen } from '@testing-library/react-native';

import HomeRoute from '@/app/(tabs)/index';
import { deviceStorage } from '@/data/storage';
import { quranStructure } from '@/data/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { GROWTH_MEMORY_KEY } from '@/features/garden/garden3d/use-growth-playback';
import {
  growingTarget,
  growthSegments,
  lastShownGrowth,
  readGrowthMemory,
  shownGrowth,
} from '@/features/garden/growth-motion';
import { buildHomeModel, deviceLocalDate } from '@/features/home';
import { CONTEMPLATE_TIP } from '@/features/home/config';
import { buildReadingHistory } from '@/features/home/dev-preview/reading-histories';
import { FIRST_MOMENTS, readFirstMoments } from '@/features/home/first-moments';
import { homeGardenOf } from '@/features/home/home-garden';
import { AppStoreProvider, type AppStore, type KeyValueStorage } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { seedStory } from '../demo-seed';
import { CHECK_YOUNG_SEEDS, parseCheckLaunch } from '../parse';

// The phone's own storage, in memory: the seed writes where the home screen reads.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
}));

const RANGES = quranStructure.hizbPageRanges();
const TODAY = deviceLocalDate(new Date());

afterEach(resetDeviceConditions);

/** A phone as an earlier launch of the check left it: the reader opened on page 3, a garden shown. */
async function usedPhone(): Promise<{ store: AppStore; storage: KeyValueStorage }> {
  const before = buildReadingHistory('thriving', TODAY, RANGES);
  const store = createTestAppStore({ journal: before.journal, settings: before.settings });
  store.getState().setLastOpenedPage(3);
  const storage = deviceStorage;
  await storage.removeItem(CONTEMPLATE_TIP.storageKey);
  await storage.setItem(GROWTH_MEMORY_KEY, JSON.stringify({ plants: { '1:25': 0.3 } }));
  await storage.setItem(FIRST_MOMENTS.storageKey, JSON.stringify({ water: true, goal: true }));
  return { store, storage };
}

async function showHome(store: AppStore) {
  await showLanguage('fr');
  await render(
    <AppStoreProvider store={store}>
      <HomeRoute />
    </AppStoreProvider>,
  );
  await act(async () => undefined);
}

/** What the screen of a real person in each state says. `streak`: the pill, or null for none. */
const STORIES: Record<
  string,
  { title: string; subtitle: string; today: string; button: string; streak: string | null }
> = {
  'day-one': {
    title: 'Une terre nue',
    subtitle: 'Ta première page fait couler l’eau.',
    today: '0 page sur 5',
    button: 'Commencer page 1',
    streak: 'Premier jour',
  },
  'first-page': {
    title: 'L’eau avance',
    subtitle: 'Hizb 1 : 1 page sur 11',
    today: '1 page sur 5',
    button: 'Reprendre page 2',
    streak: 'Premier jour',
  },
  // Five pages the day before, one today.
  'six-pages': {
    title: 'L’eau avance',
    subtitle: 'Hizb 1 : 6 pages sur 11',
    today: '1 page sur 5',
    button: 'Reprendre page 7',
    streak: '2 jours de suite',
  },
  // Five, five, and the eleventh page today: the page that ends the first hizb starts the second.
  'first-hizb': {
    title: 'Un grenadier pousse',
    subtitle: 'Hizb 2 : 1 page sur 11',
    today: '1 page sur 5',
    button: 'Reprendre page 12',
    streak: '3 jours de suite',
  },
  'young-left': {
    title: 'L’eau t’attend',
    subtitle: 'Une page suffit pour que l’eau revienne',
    today: '0 page sur 5',
    button: 'Reprendre page 14',
    streak: null,
  },
  'young-dry': {
    title: 'L’eau t’attend',
    subtitle: 'Une page suffit pour que l’eau revienne',
    today: '0 page sur 5',
    button: 'Reprendre page 14',
    streak: null,
  },
  'tree-growing': {
    title: 'Un grenadier pousse',
    subtitle: 'Hizb 2 : 10 pages sur 11',
    today: '5 pages sur 5',
    button: 'Reprendre page 21',
    streak: '4 jours de suite',
  },
  'first-tree': {
    title: 'Un parterre se dessine',
    subtitle: 'Hizb 3 : 0 page sur 10',
    today: '1 page sur 5',
    button: 'Reprendre page 22',
    streak: '5 jours de suite',
  },
};

describe('the stories of the young garden, as the check photographs them', () => {
  it('has an expected screen for every seed of the young garden', () => {
    expect(Object.keys(STORIES).sort()).toEqual(Object.keys(CHECK_YOUNG_SEEDS).sort());
  });

  it.each(Object.entries(STORIES))(
    '%s shows what a real person in that state sees, on a phone used before',
    async (word, expected) => {
      const { store, storage } = await usedPhone();
      await seedStory(store, TODAY, RANGES, CHECK_YOUNG_SEEDS[word]!, { storage });
      await showHome(store);
      expect(screen.getByTestId('home-title')).toHaveTextContent(expected.title);
      expect(screen.getByTestId('home-subtitle')).toHaveTextContent(expected.subtitle);
      expect(screen.getByTestId('home-today-bar')).toHaveProp(
        'accessibilityValue',
        expect.objectContaining({ text: expected.today }),
      );
      expect(screen.getByTestId('home-read')).toHaveTextContent(expected.button);
      const pill = screen.queryByTestId('home-streak-text');
      if (expected.streak === null) expect(pill).toBeNull();
      else expect(pill).toHaveTextContent(expected.streak);
    },
  );

  it('is one person’s garden from the first day to the first tree: the same trees', async () => {
    const seeds = new Set<number>();
    for (const name of Object.values(CHECK_YOUNG_SEEDS)) {
      seeds.add(buildReadingHistory(name, TODAY, RANGES).settings.userSeed);
    }
    expect(seeds.size).toBe(1);
  });
});

describe('what the phone remembers of a story (the growth shown, the moments seen)', () => {
  /** The growth the home garden would play for the story, from what the seed left on the phone. */
  async function growthToPlay(word: string, storage: KeyValueStorage) {
    const source = buildReadingHistory(CHECK_YOUNG_SEEDS[word]!, TODAY, RANGES);
    const model = buildHomeModel({ ...source, today: TODAY, hizbPageRanges: RANGES });
    if (model.status !== 'ready') throw new Error('no model');
    const target = growingTarget(homeGardenOf(model));
    if (target === null) return [];
    const memory = readGrowthMemory(await storage.getItem(GROWTH_MEMORY_KEY));
    const same = shownGrowth(memory, target.plant);
    const previous =
      same === null ? lastShownGrowth(memory) : { plant: target.plant, growth: same };
    return growthSegments(previous, target);
  }

  it.each(Object.keys(STORIES))(
    '%s is at rest: nothing is left to grow in front of the person, no moment to play',
    async (word) => {
      const { store, storage } = await usedPhone();
      await seedStory(store, TODAY, RANGES, CHECK_YOUNG_SEEDS[word]!, { storage });
      expect(await growthToPlay(word, storage)).toEqual([]);
      // A person who read a page has seen the first water; who reached a goal, the first goal.
      const seen = readFirstMoments(await storage.getItem(FIRST_MOMENTS.storageKey));
      const { journal } = store.getState();
      expect(seen.water).toBe(journal.length > 0);
      const goalReached = [
        'tree-growing',
        'first-tree',
        'first-hizb',
        'six-pages',
        'young-left',
        'young-dry',
      ];
      expect(seen.goal).toBe(goalReached.includes(word));
      // « Appuie longuement… » comes once, after the first page read: already seen then.
      expect(await storage.getItem(CONTEMPLATE_TIP.storageKey)).toBe(
        word === 'day-one' ? null : '1',
      );
    },
  );

  it('« La première eau » (-screenCheckSeed first-water): the first page read, its moment not seen yet', async () => {
    const launch = parseCheckLaunch(
      (name) =>
        name === 'screenCheckGo'
          ? 'garden'
          : name === 'screenCheckSeed'
            ? 'first-water'
            : undefined,
      true,
    );
    expect(launch).toMatchObject({ seedHistory: 'first-page', moment: 'first-water' });
    const { store, storage } = await usedPhone();
    await seedStory(store, TODAY, RANGES, 'first-page', { storage, moment: 'first-water' });
    expect(store.getState().journal).toHaveLength(1);
    // The basin fills in front of the person: from the bare earth to the first page.
    const source = buildReadingHistory('first-page', TODAY, RANGES);
    const model = buildHomeModel({ ...source, today: TODAY, hizbPageRanges: RANGES });
    if (model.status !== 'ready') throw new Error('no model');
    const target = growingTarget(homeGardenOf(model));
    const memory = readGrowthMemory(await storage.getItem(GROWTH_MEMORY_KEY));
    expect(target).not.toBeNull();
    expect(growthSegments(lastShownGrowth(memory), target!)).toEqual([
      expect.objectContaining({ hizb: 1, from: 0 }),
    ]);
    expect(readFirstMoments(await storage.getItem(FIRST_MOMENTS.storageKey))).toEqual({
      water: false,
      goal: false,
    });
    // The tip comes after the moment: not seen yet either.
    expect(await storage.getItem(CONTEMPLATE_TIP.storageKey)).toBeNull();
  });

  it('every other seed of the check asks for no moment', () => {
    for (const word of [...Object.keys(CHECK_YOUNG_SEEDS), 'demo', 'gardens', 'drought']) {
      const launch = parseCheckLaunch(
        (name) =>
          name === 'screenCheckGo' ? 'garden' : name === 'screenCheckSeed' ? word : undefined,
        true,
      );
      expect(launch?.moment ?? null).toBeNull();
    }
  });
});
