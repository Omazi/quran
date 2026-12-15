/**
 * D162: the home of a person who has started their second khatma never draws the first garden in
 * the place of their second one: while its model is coming, the garden's place says so.
 */
import { act, render, screen } from '@testing-library/react-native';

import HomeRoute from '@/app/(tabs)/index';
import type { GardenModelFiles } from '@/data/garden-art';
import { quranStructure } from '@/data/quran';
import { recordPageRead } from '@/domain/khatm';
import { getProgression } from '@/domain/levels';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { buildReadingHistory } from '../dev-preview/reading-histories';
import { deviceLocalDate } from '../use-today';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
}));

const loads: { level: number; resolve: (files: GardenModelFiles) => void }[] = [];
jest.mock('@/data/garden-art', () => ({
  ...jest.requireActual<object>('@/data/garden-art'),
  loadGardenModelFiles: jest.fn(
    (level: number) =>
      new Promise((resolve) => {
        loads.push({ level, resolve });
      }),
  ),
  loadGardenArtFiles: jest.fn(() => new Promise(() => undefined)),
  installedGardenArtFiles: jest.fn(async () => null),
  prefetchGardenModels: jest.fn(),
}));

afterEach(resetDeviceConditions);

describe('the home of the second garden (D162)', () => {
  it('says the garden is coming, then draws the garden of level 2, never the first one', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const today = deviceLocalDate(new Date());
    const ranges = quranStructure.hizbPageRanges();
    const history = buildReadingHistory('khatma-complete', today, ranges);
    // The first page of the second khatma, today: the second garden has started (D20).
    const journal = recordPageRead(history.journal, { page: 1, date: today });
    expect(getProgression(journal, ranges)).toMatchObject({ level: 2, styleId: 'oasis' });
    await showLanguage('fr');
    await render(
      <AppStoreProvider
        store={createTestAppStore({
          journal,
          settings: { ...history.settings, onboardingCompleted: true },
        })}
      >
        <HomeRoute />
      </AppStoreProvider>,
    );
    expect(loads.map((load) => load.level)).toEqual([2]);
    expect(screen.queryByTestId('home-garden-3d')).toBeNull();
    expect(
      screen.getByTestId('home-garden-waiting-caption', { includeHiddenElements: true }),
    ).toHaveTextContent('Ton jardin arrive');
    await act(async () =>
      loads[0]?.resolve({
        level: 2,
        modelKey: 'level-2-model-test',
        modelBytes: async () => new ArrayBuffer(4),
      }),
    );
    expect(screen.getByTestId('home-garden-3d')).toBeOnTheScreen();
    jest.restoreAllMocks();
  });
});
