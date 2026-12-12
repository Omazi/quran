import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import HomeRoute from '@/app/(tabs)/index';
import { quranStructure } from '@/data/quran';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { resolveResumePage } from '@/features/reader';
import { AppStoreProvider, type AppStore } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { buildReadingHistory, type ReadingHistoryName } from '../dev-preview/reading-histories';
import { deviceLocalDate } from '../use-today';
import { HALO_STROKES } from '@/features/garden/garden3d/earth-plan-picture';

/** The home after the first day (D150): before it, the home tells the first day instead. */
const AFTER_FIRST_DAY = { onboardingCompleted: true } as const;

jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  useIsFocused: () => true,
  useLocalSearchParams: () => ({}),
}));

afterEach(resetDeviceConditions);

/** A person at hizb 24 who read every day, three pages already today. */
function readerStore(): AppStore {
  const today = deviceLocalDate(new Date());
  const { journal, settings } = buildReadingHistory(
    'thriving',
    today,
    quranStructure.hizbPageRanges(),
  );
  return createTestAppStore({ journal, settings: { ...settings, ...AFTER_FIRST_DAY } });
}

async function renderRoute(store: AppStore) {
  await showLanguage('fr');
  await render(
    <AppStoreProvider store={store}>
      <HomeRoute />
    </AppStoreProvider>,
  );
}

describe('the "Jardin" tab', () => {
  it('shows a new person a bare earth, not made-up data', async () => {
    await renderRoute(createTestAppStore({ settings: AFTER_FIRST_DAY }));
    expect(screen.getByRole('header', { name: 'Une terre nue' })).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: /^Terre nue, aucun hizb terminé/ })).toBeOnTheScreen();
    // The day's reading is its own named bar above the main button (brief of 29 November 2026).
    expect(screen.getByTestId('home-today-bar')).toHaveProp(
      'accessibilityValue',
      expect.objectContaining({ text: '0 page sur 5' }),
    );
    // Nothing read yet: « Commencer page 1 » (owner, 4 December 2026); VoiceOver hears where it
    // opens. Once a page is read it is « Reprendre page N », the Coran tab's name.
    expect(screen.getByRole('button', { name: 'Commencer page 1' })).toHaveProp(
      'accessibilityHint',
      'Ouvre Al-Fatiha',
    );
  });

  it('says « Commencer page 1 » until a page was read, then « Reprendre page N »', async () => {
    const store = readerStore();
    await renderRoute(store);
    expect(screen.queryByRole('button', { name: /^Commencer/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Reprendre page \d+$/ })).toBeOnTheScreen();
  });

  it('shows the garden of what the person read', async () => {
    await renderRoute(readerStore());
    expect(screen.getByRole('image', { name: /^Jardin, 24 hizb sur 60/ })).toBeOnTheScreen();
  });

  // docs/specs/reader.md, section 4: the reader opens on the page to resume.
  it('« Reprendre page N » opens the reader on the page to resume and reads no page', async () => {
    const store = readerStore();
    const journal = store.getState().journal;
    const resumePage = resolveResumePage({
      lastOpenedPage: null,
      journal,
      hizbPageRanges: quranStructure.hizbPageRanges(),
    });
    await renderRoute(store);
    await fireEvent.press(screen.getByRole('button', { name: `Reprendre page ${resumePage}` }));
    // Under Jest the button is not on a screen to be measured: the reader opens the plain way
    // (the passage drawn by the home screen is checked in passage tests).
    await waitFor(() => expect(router.push).toHaveBeenCalledTimes(1));
    expect(router.push).toHaveBeenCalledWith(`/reader/${resumePage}`);
    // Nothing was added to the journal: the pages of the day are what they were.
    expect(store.getState().journal).toBe(journal);
    expect(screen.getByTestId('home-today-bar')).toHaveProp(
      'accessibilityValue',
      expect.objectContaining({ text: '3 pages sur 5' }),
    );
  });

  it('tells VoiceOver the page its button opens, once the reader was opened elsewhere', async () => {
    const store = readerStore();
    store.getState().setLastOpenedPage(293);
    await renderRoute(store);
    // accueil.png: "Al-Kahf · Reprendre page 293", the Arabic name beside it. Page 293 opens on
    // the last verses of Al-Isra: the surah of its first verse names it, as the reader does.
    expect(screen.getByRole('button', { name: 'Reprendre page 293' })).toHaveProp(
      'accessibilityHint',
      'Ouvre Al-Isra',
    );
    expect(screen.queryByTestId('home-next-page')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Reprendre page 293' }));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/reader/293'));
  });

  it('names the first unread page too while the reader was never opened', async () => {
    const store = readerStore();
    await renderRoute(store);
    const resumePage = resolveResumePage({
      lastOpenedPage: store.getState().settings.lastOpenedPage,
      journal: store.getState().journal,
      hizbPageRanges: quranStructure.hizbPageRanges(),
    });
    expect(screen.getByTestId('home-read')).toHaveTextContent(`Reprendre page ${resumePage}`);
  });

  // D117: the route gives the home the art of the person's level, always (`useGardenArt`). The
  // gold plan must stay on what has not grown through the real route, not only on a screen
  // rendered alone without any art (D111: « le plan d'or reste »).
  it.each<[ReadingHistoryName, number]>([
    ['bare-earth', 6],
    ['first-page', 4],
    ['six-pages', 4],
    ['first-hizb-done', 4],
    ['young-left', 4],
  ])('keeps the gold plan of the first garden through the route: %s', async (name, loops) => {
    const today = deviceLocalDate(new Date());
    const { journal, settings } = buildReadingHistory(name, today, quranStructure.hizbPageRanges());
    await renderRoute(
      createTestAppStore({ journal, settings: { ...settings, ...AFTER_FIRST_DAY } }),
    );
    // The garden has its size: the plan is drawn over the picture, as the 3D garden draws it.
    await fireEvent(screen.getByTestId('home-garden-3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 852 } },
    });
    const plan = screen.getByTestId('garden-earth-plan', { includeHiddenElements: true });
    // Each loop shown is its halo's soft strokes and its line (D119).
    const strokes = new Set<string>();
    const walk = (node: { props: Record<string, unknown>; children: unknown[] }) => {
      if (typeof node.props.d === 'string') {
        strokes.add(`${node.props.d}|${String(node.props.strokeWidth)}`);
      }
      for (const child of node.children) {
        if (typeof child === 'object' && child !== null) walk(child as typeof node);
      }
    };
    walk(plan as unknown as Parameters<typeof walk>[0]);
    expect(strokes.size / (HALO_STROKES + 1)).toBe(loops);
  });
});
