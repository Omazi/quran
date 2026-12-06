/**
 * The gardens already begun when the names of the trees became those of the drawn tree (D118).
 * What is displayed changes once for five people out of six (« Un dattier pousse » becomes « Un
 * grenadier pousse »), the drawing does not, and nothing that is stored has to be converted: the
 * stored data holds the seed of the person and the pages read, never the name of a tree.
 */
import { createMemoryStorage } from '@/data/storage';
import {
  GARDEN_CATALOG,
  TREE_SPECIES_CYCLE,
  catalogForVariant,
  computeGardenState,
  gardenVariant,
} from '@/domain/garden';
import { gardenInput } from '@/domain/garden/test-support/garden-test-kit';
import { getCurrentKhatm } from '@/domain/khatm';
import { parseLocalDate } from '@/domain/shared/local-date';

import { loadAppStore } from '../app-store';
import { STORED_DATA_KEY } from '../config';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const DAY = parseLocalDate('2026-12-05');

/** One seed for each of the six shifts the catalogue used to have (`seed % 6`, after mixing). */
function seedsOfEveryOldShift(): number[] {
  const found = new Map<number, number>();
  for (let seed = 0; found.size < TREE_SPECIES_CYCLE.length; seed += 1) {
    found.set(gardenVariant(1, seed).seed % TREE_SPECIES_CYCLE.length, seed);
  }
  return [...found.values()];
}

/** A phone that has read 40 pages with the seed `userSeed`: what the old app stored. */
async function storedGardenOf(userSeed: number) {
  const storage = createMemoryStorage();
  const { store } = await loadAppStore({ storage, drawUserSeed: () => userSeed });
  for (let page = 1; page <= 40; page += 1) store.getState().recordPageRead({ page, date: DAY });
  await store.whenSaved();
  return { storage, raw: storage.peek(STORED_DATA_KEY) ?? '' };
}

describe('the gardens begun before the names followed the drawing', () => {
  it('the seeds cover every shift the catalogue used to have, so the test is the whole case', () => {
    const shifts = seedsOfEveryOldShift().map((seed) => gardenVariant(1, seed).seed % 6);
    expect([...shifts].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it.each(seedsOfEveryOldShift())(
    'seed %i: the stored data holds no tree name, and loading it again rewrites nothing',
    async (userSeed) => {
      const { storage, raw } = await storedGardenOf(userSeed);
      expect(raw).toContain(String(userSeed));
      for (const species of TREE_SPECIES_CYCLE) expect(raw).not.toContain(species);
      // The app of today opens the data of the app of yesterday: it is read as it is.
      const { store, discarded } = await loadAppStore({ storage, drawUserSeed: () => 1 });
      await store.whenSaved();
      expect(discarded).toEqual([]);
      expect(store.getState().settings.userSeed).toBe(userSeed);
      expect(storage.peek(STORED_DATA_KEY)).toBe(raw);
    },
  );

  it.each(seedsOfEveryOldShift())(
    'seed %i: the garden of the stored pages is the same elements, and its trees are the drawn ones',
    async (userSeed) => {
      const { storage } = await storedGardenOf(userSeed);
      const { store } = await loadAppStore({ storage, drawUserSeed: () => 1 });
      const { journal, settings } = store.getState();
      const variant = gardenVariant(getCurrentKhatm(journal), settings.userSeed);
      // Elements come from the catalogue: the same ids and order as for the reference variant.
      const catalog = catalogForVariant(variant);
      expect(catalog).toBe(GARDEN_CATALOG);
      const state = computeGardenState(gardenInput('W', 'read', { hizbCompleted: 3, variant }));
      expect(state.visibleElements.map(({ id }) => id)).toEqual(['channels', 'tree-1', 'bed-1']);
      expect(state.visibleElements[1]?.kind).toBe('pomegranate');
    },
  );
});
