/**
 * « L'eau d'abord » on the home screen (owner's decision of 5 December 2026, D112): what the
 * person sees and what VoiceOver says, for the young garden left without reading, the first hizb
 * and the first day.
 */
import { render, screen } from '@testing-library/react-native';

import { quranStructure } from '@/data/quran';
import { EMPTY_JOURNAL, recordPageRead, type ReadingJournal } from '@/domain/khatm';
import { addDays, parseLocalDate, type LocalDate } from '@/domain/shared/local-date';
import { skyStateAt } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { droughtSkies } from '@/ui/sky-tokens';
import { resetDeviceConditions } from '@/ui/test-support/environment';

import { formatHeaderDate } from '../format-date';
import { buildHomeModel, type HomeActions, type HomeReadyModel } from '../home-model';
import { HomeScreen, type HomeScreenProps } from '../home-screen';
import { chromeOf } from '../use-sky-chrome';

afterEach(async () => {
  await resetDeviceConditions();
  jest.useRealTimers();
});

const TODAY = parseLocalDate('2026-12-05');
const RANGES = quranStructure.hizbPageRanges();

function read(journal: ReadingJournal, from: number, to: number, day: LocalDate): ReadingJournal {
  let next = journal;
  for (let page = from; page <= to; page += 1) next = recordPageRead(next, { page, date: day });
  return next;
}

function modelOf(journal: ReadingJournal): HomeReadyModel {
  return buildHomeModel({
    journal,
    settings: { dailyGoalPages: 5, userSeed: 2026, lastOpenedPage: null, pauses: [] },
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

/** The four days of the owner's capture: the first hizb read, then nothing. */
const YOUNG = modelOf(read(EMPTY_JOURNAL, 1, 11, addDays(TODAY, -5)));
/** The same four days, with a plant: the first bed finished (hizb 3). */
const PLANTED = modelOf(read(EMPTY_JOURNAL, 1, 31, addDays(TODAY, -5)));

function actions(): HomeActions {
  return {
    readAndWater: jest.fn(),
    retry: jest.fn(),
    openProfile: jest.fn(),
    openFriends: jest.fn(),
    openFriend: jest.fn(),
    startNewKhatma: jest.fn(),
    share: jest.fn(),
    dismissArrival: jest.fn(),
    recognize: jest.fn(),
  };
}

function propsOf(model: HomeReadyModel, overrides: Partial<HomeScreenProps> = {}): HomeScreenProps {
  return {
    model,
    actions: actions(),
    today: TODAY,
    neighbours: { status: 'ready', gardens: [] },
    arrival: null,
    chrome: chromeOf(skyStateAt(12.5), 'light'),
    sunNotice: null,
    ...overrides,
  };
}

/** Only the clock's date is faked: the sky of the hour, at 12:30, whatever the hour the tests run. */
function noonOfTheDay(): void {
  jest.useFakeTimers({
    now: new Date(2026, 11, 5, 12, 30),
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
}

describe('the young garden left without reading, as the owner’s capture of 5 December', () => {
  it('has the premise of the capture: the first hizb finished, nothing planted, a thirsty layout', () => {
    expect(YOUNG.hizb.completed).toBe(1);
    expect(YOUNG.layout).toBe('thirsty');
    expect(PLANTED.layout).toBe('thirsty');
  });

  it('says « L’eau t’attend » and the validated effort, with the date above and no streak', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(YOUNG)} />);
    expect(screen.getByRole('header', { name: 'L’eau t’attend' })).toBeOnTheScreen();
    expect(screen.getByTestId('home-subtitle')).toHaveTextContent(
      'Une page suffit pour que l’eau revienne',
    );
    expect(screen.getByTestId('home-sky-line')).toHaveTextContent(formatHeaderDate(TODAY, 'fr'));
    expect(screen.queryByTestId('home-streak')).toBeNull();
    expect(screen.queryByText(/sans eau/)).toBeNull();
    expect(screen.queryByText(/soif/i)).toBeNull();
  });

  it.each(['fr', 'en', 'ar'] as const)(
    'VoiceOver hears the same in %s: no thirst, no number of days',
    async (language) => {
      await showLanguage(language);
      await render(<HomeScreen {...propsOf(YOUNG)} />);
      const label = screen.getByTestId('home-garden-3d').props.accessibilityLabel as string;
      expect(label).toBe(
        {
          fr: 'Jeune jardin, 1 hizb sur 60, l’eau est à sec',
          en: 'Young garden, 1 of 60 hizb, the water has run dry',
          ar: 'حديقة ناشئة، 1 من 60 حزبًا، جفّ الماء',
        }[language],
      );
      expect(label).not.toMatch(/soif|assoiff|thirst|عطش|\d+\s*(jours|days|يوم)/);
    },
  );

  it('keeps the sky of the hour, not the drought’s grey', async () => {
    await showLanguage('fr');
    noonOfTheDay();
    await render(<HomeScreen {...propsOf(YOUNG, { chrome: undefined })} />);
    const sky = JSON.stringify(
      screen.getByTestId('home-sky', { includeHiddenElements: true }).props.style,
    );
    // The sun is re-timed on the phone's place: the hour's own blue, never the drought's grey.
    expect(sky).not.toContain(droughtSkies.light.top);
    expect(sky).not.toContain(droughtSkies.light.mid);
  });

  it('greys the sky of a garden that has a plant to wither', async () => {
    await showLanguage('fr');
    noonOfTheDay();
    await render(<HomeScreen {...propsOf(PLANTED, { chrome: undefined })} />);
    const sky = JSON.stringify(
      screen.getByTestId('home-sky', { includeHiddenElements: true }).props.style,
    );
    expect(sky).toContain(droughtSkies.light.top);
  });

  it('leaves a garden with a plant as it is: the day count, the thirst, the garden’s own label', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(PLANTED)} />);
    expect(screen.getByRole('header', { name: 'Ton jardin a soif' })).toBeOnTheScreen();
    expect(screen.getByTestId('home-sky-line')).toHaveTextContent('4 jours sans eau');
    expect(screen.getByTestId('home-garden-3d').props.accessibilityLabel).toMatch(/assoiffé/);
  });
});

describe('the first hizb and the first day', () => {
  it('writes « L’eau avance » over the exact count, and keeps « Premier jour » after the page', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(modelOf(read(EMPTY_JOURNAL, 1, 1, TODAY)))} />);
    expect(screen.getByRole('header', { name: 'L’eau avance' })).toBeOnTheScreen();
    expect(screen.getByTestId('home-subtitle')).toHaveTextContent('Hizb 1 : 1 page sur 11');
    expect(screen.getByLabelText('Premier jour')).toHaveTextContent('Premier jour');
    expect(screen.queryByText(/1 jour de suite/)).toBeNull();
  });

  it('writes the days in a row from the second day', async () => {
    await showLanguage('fr');
    const second = modelOf(read(read(EMPTY_JOURNAL, 1, 5, addDays(TODAY, -1)), 6, 8, TODAY));
    await render(<HomeScreen {...propsOf(second)} />);
    expect(screen.getByTestId('home-streak-text')).toHaveTextContent('2 jours de suite');
  });

  it('shows no friend of the demonstration: the line is not there for nobody', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(modelOf(EMPTY_JOURNAL))} />);
    expect(screen.queryByTestId('home-friends-chip')).toBeNull();
    expect(screen.queryByText(/Mostapha/)).toBeNull();
  });
});
