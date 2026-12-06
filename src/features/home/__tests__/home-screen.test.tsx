import {
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react-native';

import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { gardenSceneLabel } from '@/features/garden/garden-words';
import {
  reactNativeViewsInsideSwiftUI,
  SCREEN_CONDITIONS,
  showLanguage,
} from '@/features/garden/test-support/screen-conditions';
import { StyleSheet } from 'react-native';

import { skyStateAt } from '@/features/garden';
import { colorValuesFor, layout, useColors } from '@/ui';
import {
  directionDependentStyles,
  fixedHeightsAroundText,
  LARGEST_FONT_SCALE,
  renderOnIOS,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
  touchTargetHeight,
} from '@/ui/test-support/environment';

import arHome from '../../../i18n/locales/ar/home.json';
import enHome from '../../../i18n/locales/en/home.json';
import frHome from '../../../i18n/locales/fr/home.json';
import { newArrival } from '../arrival';
import { formatHeaderDate } from '../format-date';
import { homeSceneLabelOf } from '../home-garden';
import {
  buildReadingHistory,
  READING_HISTORY_CONFIG,
  type ReadingHistoryName,
} from '../dev-preview/reading-histories';
import {
  buildHomeModel,
  type HomeActions,
  type HomeModel,
  type HomeReadyModel,
} from '../home-model';
import { HomeScreen, type HomeScreenProps } from '../home-screen';
import { homeTitleOf } from '../home-title';
import type { NeighbourGardens } from '../neighbours';
import { playFeedback } from '../feedback-events';
import { chromeOf } from '../use-sky-chrome';
import { currentStatusBarStyle } from '@/ui/status-bar-style';
import { HALO_STROKES } from '@/features/garden/garden3d/earth-plan-picture';

// The feedback service is the app's; here only which moment is played matters.
jest.mock('../feedback-events', () => ({ playFeedback: jest.fn() }));

afterEach(resetDeviceConditions);

const TODAY = parseLocalDate('2026-11-24');
const RANGES = quranStructure.hizbPageRanges();

function modelOf(history: ReadingHistoryName): HomeReadyModel {
  return buildHomeModel({
    ...buildReadingHistory(history, TODAY, RANGES),
    today: TODAY,
    hizbPageRanges: RANGES,
  });
}

const MODELS: Readonly<Record<ReadingHistoryName, HomeReadyModel>> = {
  'bare-earth': modelOf('bare-earth'),
  'first-pages': modelOf('first-pages'),
  'first-page': modelOf('first-page'),
  'six-pages': modelOf('six-pages'),
  'first-hizb-done': modelOf('first-hizb-done'),
  'young-left': modelOf('young-left'),
  'young-dry': modelOf('young-dry'),
  'first-tree-growing': modelOf('first-tree-growing'),
  'first-tree': modelOf('first-tree'),
  thriving: modelOf('thriving'),
  thirsty: modelOf('thirsty'),
  wilting: modelOf('wilting'),
  dying: modelOf('dying'),
  dead: modelOf('dead'),
  recovering: modelOf('recovering'),
  'khatma-complete': modelOf('khatma-complete'),
};
const HISTORIES = Object.keys(MODELS) as ReadingHistoryName[];

type ActionsSpy = { [Key in keyof HomeActions]: jest.Mock } & HomeActions;

function actionsSpy(): ActionsSpy {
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

const SIGNED_OUT: NeighbourGardens = { status: 'signed-out' };

function propsOf(model: HomeModel, overrides: Partial<HomeScreenProps> = {}): HomeScreenProps {
  return {
    model,
    actions: actionsSpy(),
    today: TODAY,
    neighbours: SIGNED_OUT,
    arrival: null,
    // Noon by default: the tests do not depend on the hour they run at.
    chrome: chromeOf(skyStateAt(12.5), 'light'),
    sunNotice: null,
    ...overrides,
  };
}

/**
 * The name of the main button of each layout, in French. Reading has one name everywhere, the
 * Coran tab's: « Reprendre page N » (owner's decision of 4 December 2026, question 5).
 */
const RESUME = /^Reprendre page \d+$/;
/** The same button before any page was read (owner's decision of 4 December 2026). */
const START = 'Commencer page 1';
/** Either name, for the tests that look for the button and not for its words. */
const READ = /^(Reprendre|Commencer) page \d+$/;
const MAIN_ACTION_OF = (model: HomeReadyModel): string | RegExp =>
  model.layout === 'complete'
    ? 'Nouvelle khatma'
    : model.reading.hasStarted || model.layout === 'dead'
      ? RESUME
      : START;

describe.each(HISTORIES)('HomeScreen, %s', (history) => {
  const model = MODELS[history];

  it.each(SCREEN_CONDITIONS)(
    'shows the garden and what to read ($scheme, $language)',
    async ({ language, ...device }) => {
      setDeviceConditions(device);
      const i18n = await showLanguage(language);
      const t = i18n.getFixedT(language, 'home');
      const tGarden = i18n.getFixedT(language, 'garden');
      const { result: colors } = await renderHook(() => useColors());
      const isLiving = model.layout === 'growing' || model.layout === 'thirsty';
      const chrome = chromeOf(skyStateAt(12.5), device.scheme ?? 'light');
      await render(<HomeScreen {...propsOf(model, { chrome })} />);

      // The garden, described in words for screen readers: the home's own (D112, D115), which
      // are the garden module's for the gardens that are neither young nor in their first water.
      const sceneLabel = isLiving
        ? homeSceneLabelOf(model, model.growingPages?.read ?? null, { home: t, garden: tGarden })
        : gardenSceneLabel(model.garden, tGarden);
      expect(screen.getByRole('image', { name: sceneLabel })).toBeOnTheScreen();
      // The title, in the heading colour of the mockups (the completed khatma has its own). On
      // the living garden it says what grows (D90).
      const title = screen.getByRole('header', {
        name: isLiving
          ? homeTitleOf(model, { home: t, garden: tGarden, language }).title
          : t(model.layout === 'complete' ? 'complete.title' : 'title'),
      });
      // On the living garden, in the values of the sky's appearance (an appearance scope).
      expect(styleOf(title).color).toBe(
        isLiving ? colorValuesFor(chrome.appearance).heading : colors.current.heading,
      );

      // Mirrors in Arabic, cuts no text.
      expect(directionDependentStyles(screen.container)).toEqual([]);
      expect(fixedHeightsAroundText(screen.container)).toEqual([]);
      // Orange never colours a word: it stays on symbols.
      const orangeTexts = screen.container.queryAll(
        (element) => element.type === 'Text' && styleOf(element).color === colors.current.warning,
      );
      expect(orangeTexts).toHaveLength(0);
    },
  );

  it('has one main button, named by what it does, large enough to touch', async () => {
    await showLanguage('fr');
    const props = propsOf(model);
    await render(<HomeScreen {...props} />);
    const main = screen.getByRole('button', { name: MAIN_ACTION_OF(model) });
    expect(touchTargetHeight(main)).toBeGreaterThanOrEqual(layout.touchTarget);
    await fireEvent.press(main);
    if (model.layout === 'complete') {
      expect(props.actions.startNewKhatma).toHaveBeenCalledWith(1);
    } else {
      // Not measurable under Jest: the reader opens the plain way, without the passage.
      await waitFor(() => expect(props.actions.readAndWater).toHaveBeenCalledTimes(1));
    }
  });

  it('keeps every word whole and reachable at the largest text size', async () => {
    setDeviceConditions({ fontScale: LARGEST_FONT_SCALE });
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(model)} />);
    expect(fixedHeightsAroundText(screen.container)).toEqual([]);
    // The initial in an avatar is a shape, hidden from screen readers: the only text kept at its
    // size. Nothing is cut any more: the callout and its two-line limit are gone (D90).
    const limitedTexts = screen.container.queryAll(
      ({ type, props }) =>
        type === 'Text' &&
        (props.numberOfLines !== undefined ||
          props.allowFontScaling === false ||
          props.maxFontSizeMultiplier !== undefined),
    );
    expect(limitedTexts).toHaveLength(0);
  });

  it('renders on an iPhone: no React Native view inside a SwiftUI host', async () => {
    await showLanguage('fr');
    await renderOnIOS(<HomeScreen {...propsOf(model)} />);
    expect(reactNativeViewsInsideSwiftUI()).toEqual([]);
  });
});

describe('HomeScreen, the living garden (maquette-wow, validated 27 November 2026) at hizb 24', () => {
  const model = MODELS.thriving;

  it('has the date, the title and the streak named in full on glass; no profile circle (answer 2)', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(model)} />);
    expect(screen.getByText(formatHeaderDate(TODAY, 'fr'))).toBeOnTheScreen();
    expect(formatHeaderDate(TODAY, 'fr')).toBe('Mardi 24 novembre');
    // « 26 jours de suite » with the sign of water (rendu 4.1); VoiceOver says what they count.
    expect(
      screen.getByLabelText(`${model.streakDays} jours d’arrosage de suite`),
    ).toHaveTextContent(`${model.streakDays} jours de suite`);
    // The Profil tab is there: the circle has left the top.
    expect(screen.queryByRole('button', { name: 'Profil' })).toBeNull();
    expect(screen.queryByTestId('home-profile')).toBeNull();
  });

  it('lays no word on the garden: its layer holds the 3D garden alone (owner, maquette-wow)', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(model)} />);
    const layer = screen.getByTestId('home-garden-layer');
    expect(layer.queryAll(({ type }) => type === 'Text')).toHaveLength(0);
    // Every word of the screen is in the overlay, on the sky or on glass.
    const overlay = screen.getByTestId('home-overlay');
    const texts = screen.container.queryAll(({ type }) => type === 'Text');
    const overlayTexts = overlay.queryAll(({ type }) => type === 'Text');
    const outside = texts.filter((text) => !overlayTexts.includes(text));
    expect(outside.map((text) => [text.props.testID, text.props.children])).toEqual([]);
  });

  it('shows the garden full screen, alive, under the sky of the hour', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(model)} />);
    const layer = screen.getByTestId('home-garden-layer');
    expect(StyleSheet.flatten(layer.props.style)).toMatchObject({ position: 'absolute', top: 0 });
  });

  it('says in the title what grows, and under it how far: « Un grenadier pousse », « Hizb 25 : 3 pages sur 10 » (D90)', async () => {
    await showLanguage('fr');
    const next = model.garden.nextElement;
    if (next === null) throw new Error('hizb 24 has a next element');
    const growing = {
      ...model,
      garden: {
        ...model.garden,
        nextElement: {
          ...next,
          element: { ...next.element, kind: 'pomegranate' as const },
          growth: 0.3,
        },
      },
      growingPages: { read: 3, total: 10 },
    };
    await render(<HomeScreen {...propsOf(growing)} />);
    expect(screen.getByRole('header', { name: 'Un grenadier pousse' })).toBeOnTheScreen();
    expect(screen.getByTestId('home-subtitle')).toHaveTextContent('Hizb 25\u00a0: 3 pages sur 10');
    // The pill pinned to the plant is gone: the plant has its ring of light, in the 3D garden.
    expect(screen.queryByTestId('home-callout')).toBeNull();
    // Read in the mockup's order: the date, the streak, the title, then the button.
    const order = screen.container.queryAll(
      ({ props }) =>
        props.testID === 'home-streak' ||
        props.testID === 'home-title' ||
        props.testID === 'home-read',
    );
    expect(order.map(({ props }) => props.testID)).toEqual([
      'home-streak',
      'home-title',
      'home-read',
    ]);
  });

  it('says what the real sun does near sunset, above the title (v3)', async () => {
    await showLanguage('fr');
    await render(
      <HomeScreen {...propsOf(model, { sunNotice: { kind: 'sunset-soon', minutes: 36 } })} />,
    );
    expect(screen.getByTestId('home-sky-line')).toHaveTextContent(
      'Le soleil se couche dans 36 min',
    );
  });

  it('lays the day on one line of water, then « Aujourd’hui » and one button (planche-02, D90)', async () => {
    setDeviceConditions({ fontScale: 1 });
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(model)} />);
    const read = screen.getByRole('button', { name: READ });
    // The button says what it does and where, as the Coran tab's: no count, no water inside it.
    expect(read).toHaveTextContent(
      `${model.reading.hasStarted ? 'Reprendre' : 'Commencer'} page ${model.reading.nextPage}`,
    );
    expect(
      screen.getByTestId('home-today-text', { includeHiddenElements: true }),
    ).toHaveTextContent('Aujourd’hui3 pages sur 5');
    const bar = screen.getByRole('progressbar', { name: 'Aujourd’hui' });
    expect(bar).toHaveProp('accessibilityValue', {
      min: 0,
      max: 5,
      now: 3,
      text: '3 pages sur 5',
    });
    // The words and the button share the row under the line.
    expect(screen.getByTestId('home-today')).toHaveStyle({ flexDirection: 'row' });
    expect(within(screen.getByTestId('home-today')).getByRole('button')).toBe(read);
  });

  it('once the goal is reached, the line is gold and the green button steps back (planche-02)', async () => {
    await showLanguage('fr');
    const done = { ...model, today: { ...model.today, pagesRead: 5, goalPages: 5 } };
    await render(<HomeScreen {...propsOf(done)} />);
    const colors = colorValuesFor('light');
    expect(
      screen.getByTestId('home-today-text', { includeHiddenElements: true }),
    ).toHaveTextContent('Objectif atteint5 pages sur 5');
    // The same name once the goal is reached: only its style steps back.
    const continueReading = screen.getByRole('button', { name: READ });
    expect(styleOf(continueReading).backgroundColor).not.toBe(colors.action);
    expect(
      styleOf(screen.getByTestId('home-today-bar-water', { includeHiddenElements: true }))
        .backgroundColor,
    ).toBe(colors.goldB);
  });

  it('leaves « Reprendre page N » alone: « Reconnaître » is the rosette of the tab bar (D89)', async () => {
    setDeviceConditions({ fontScale: 1 });
    await showLanguage('fr');
    const props = propsOf(model);
    await render(<HomeScreen {...props} />);
    const colors = colorValuesFor('light');
    const read = screen.getByRole('button', { name: READ });
    expect(styleOf(read).backgroundColor).toBe(colors.action);
    expect(read).toHaveTextContent(READ);
    expect(screen.queryByRole('button', { name: 'Reconnaître un passage' })).toBeNull();
    expect(screen.queryByTestId('home-recognize')).toBeNull();
  });

  // « Reprendre page 245 » is wider than « Lire et arroser » was: where « 3 pages sur 5 » would
  // break over two lines beside it, the day goes above the button, whole (typography.md ›
  // Consider adjusting your layout at large font sizes: a stacked layout rather than a crowded one).
  it('stacks the day above its button when « 3 pages sur 5 » would break beside it', async () => {
    setDeviceConditions({ fontScale: 1 });
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(model)} />);
    expect(screen.getByTestId('home-today')).toHaveStyle({ flexDirection: 'row' });
    const value = screen.getByTestId('home-today-value', { includeHiddenElements: true });
    // Two lines of the title face: the value broke.
    await fireEvent(value, 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 100, height: 56 } },
    });
    expect(screen.getByTestId('home-today')).not.toHaveStyle({ flexDirection: 'row' });
    expect(screen.getByRole('button', { name: READ })).toHaveTextContent(READ);
  });

  it('stacks the day above its button, whole, at the largest text size', async () => {
    setDeviceConditions({ fontScale: LARGEST_FONT_SCALE });
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(model)} />);
    expect(screen.getByTestId('home-today')).not.toHaveStyle({ flexDirection: 'row' });
    expect(screen.getByRole('button', { name: READ })).toHaveTextContent(READ);
    expect(screen.queryByTestId('home-recognize')).toBeNull();
  });

  it('takes the night values over a night sky: the words and the glass follow the sky', async () => {
    await showLanguage('fr');
    await render(
      <HomeScreen {...propsOf(model, { chrome: chromeOf(skyStateAt(22.5), 'light') })} />,
    );
    const title = screen.getByTestId('home-title');
    expect(styleOf(title).color).toBe(colorValuesFor('dark').heading);
  });

  it('signed out or without friends, shows no friends chip: the Proches tab is there', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(model)} />);
    expect(screen.queryByTestId('home-friends-chip')).toBeNull();
    await render(<HomeScreen {...propsOf(model, { neighbours: { status: 'loading' } })} />);
    expect(screen.queryByTestId('home-friends-chip')).toBeNull();
  });

  it("signed in, the line under the title gives a friend's news and opens their garden", async () => {
    await showLanguage('fr');
    const neighbours: NeighbourGardens = {
      status: 'ready',
      gardens: [
        {
          userId: 'u1',
          name: 'Imane',
          initial: 'I',
          colorIndex: 0,
          garden: MODELS.thriving.garden,
          detail: { kind: 'watered', hizb: 38, days: 21 },
        },
        {
          userId: 'u2',
          name: 'Bilal',
          initial: 'B',
          colorIndex: 1,
          garden: MODELS.thirsty.garden,
          detail: { kind: 'thirsty', hizb: 14, days: 2 },
        },
      ],
    };
    const props = propsOf(model, { neighbours });
    await render(<HomeScreen {...props} />);
    const chip = screen.getByRole('button', {
      name: 'Proches\u00a0: Imane, Bilal. Imane, hizb 38 · 21 j de suite',
    });
    expect(chip).toHaveProp('accessibilityHint', 'Ouvre le jardin de Imane');
    await fireEvent.press(chip);
    expect(props.actions.openFriend).toHaveBeenCalledWith('u1');
  });
});

describe('HomeScreen, a thirsty garden (v3: the same places, other words, never blame)', () => {
  it.each<[ReadingHistoryName, number]>([
    ['thirsty', 3],
    ['wilting', 6],
    ['dying', 10],
  ])(
    '%s: the line above the title says how long, the button says where to resume',
    async (history, days) => {
      await showLanguage('fr');
      await render(<HomeScreen {...propsOf(MODELS[history])} />);
      expect(screen.getByTestId('home-sky-line')).toHaveTextContent(`${days} jours sans eau`);
      // The short form the owner chose, in the thirst's ink (rendu 4.7).
      expect(styleOf(screen.getByTestId('home-sky-line')).color).toBe(
        colorValuesFor('light').thirst,
      );
      expect(screen.getByRole('button', { name: READ })).toBeOnTheScreen();
      // The title says the state, never a reproach, and the line the exact effort; no streak
      // (planche-02, « Dix jours sans eau », D90).
      const titles = {
        thirsty: 'Ton jardin a soif',
        wilting: 'Ton jardin fane',
        dying: 'Ton jardin se dessèche',
      } as const;
      expect(
        screen.getByRole('header', { name: titles[history as keyof typeof titles] }),
      ).toBeOnTheScreen();
      expect(screen.getByTestId('home-subtitle')).toHaveTextContent(
        'Une page suffit pour que l’eau revienne',
      );
      expect(screen.queryByTestId('home-streak')).toBeNull();
    },
  );
});

describe('HomeScreen, a garden watered again after a drought', () => {
  it('says that the water came back, on the panel', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(MODELS.recovering)} />);
    expect(screen.getByTestId('home-notice-recovering')).toBeOnTheScreen();
  });
});

describe('HomeScreen, the name of the reading button (owner, 4 December 2026)', () => {
  it('says « Commencer page 1 » while no page was read, « Reprendre page N » afterwards', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(MODELS['bare-earth'])} />);
    expect(screen.getByRole('button', { name: START })).toHaveProp(
      'accessibilityHint',
      'Ouvre Al-Fatiha',
    );
    expect(screen.queryByRole('button', { name: /^Reprendre/ })).toBeNull();
  });

  it('says it in English', async () => {
    await showLanguage('en');
    await render(<HomeScreen {...propsOf(MODELS['bare-earth'])} />);
    expect(screen.getByRole('button', { name: 'Start on page 1' })).toBeOnTheScreen();
  });

  it('keeps « Reprendre page N » on the dry earth, even for a model that read nothing', async () => {
    await showLanguage('fr');
    const dry = { ...MODELS.dead, reading: { ...MODELS.dead.reading, hasStarted: false } };
    await render(<HomeScreen {...propsOf(dry)} />);
    expect(screen.getByRole('button', { name: RESUME })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: START })).toBeNull();
  });
});

describe('HomeScreen, a dead garden (mort.png)', () => {
  it('says what happened, that the hizb stay counted, and offers one page', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(MODELS.dead)} />);
    expect(screen.getByRole('header', { name: 'Ton jardin s’est desséché' })).toBeOnTheScreen();
    expect(
      screen.getByText('14 jours sans lecture. Il ne reste qu’une terre sèche.'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('home-notice-dead')).toHaveTextContent(
      'Tes 24 hizb restent comptés. Dès que tu reprends, l’eau revient, puis ton jardin repousse, élément par élément.',
    );
    // Only what brings the garden back: no card of the day, no neighbours.
    expect(screen.queryByTestId('home-today')).toBeNull();
    expect(screen.queryByTestId('home-neighbours')).toBeNull();
  });
});

describe('HomeScreen, the completed khatma (khatm.png)', () => {
  const model = MODELS['khatma-complete'];

  it('gives the figures of the khatma, a blessing, and two buttons', async () => {
    await showLanguage('fr');
    const props = propsOf(model);
    await render(<HomeScreen {...props} />);
    const days = model.completedKhatma?.days ?? Number.NaN;
    expect(screen.getByText('60 hizb sur 60')).toBeOnTheScreen();
    expect(screen.getByText('تقبّل الله منك')).toBeOnTheScreen();
    expect(screen.getByText('Qu’Allah l’accepte de toi.')).toBeOnTheScreen();
    expect(screen.getByLabelText(`60 hizb, 604 pages, en ${days} jours`)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Partager' }));
    expect(props.actions.share).toHaveBeenCalledWith(
      `J’ai terminé une khatma en ${days} jours. Mon jardin est complet.`,
    );
  });

  it('in Arabic, the blessing is not translated into itself', async () => {
    await showLanguage('ar');
    await render(<HomeScreen {...propsOf(model)} />);
    expect(screen.getByText('تقبّل الله منك')).toBeOnTheScreen();
    expect(screen.queryByText('Qu’Allah l’accepte de toi.')).toBeNull();
  });
});

describe('HomeScreen, a hizb just finished (nouveau.png)', () => {
  const garden = MODELS.thriving.garden;
  const arrival = newArrival({ ...garden, hizbCompleted: 23 }, garden);

  it('opens a sheet with the element, its sentence and the next one', async () => {
    if (arrival === null) throw new Error('an arrival is expected');
    await showLanguage('fr');
    const props = propsOf(MODELS.thriving, { arrival });
    await render(<HomeScreen {...props} />);
    const sheet = screen.getByTestId('home-arrival');
    expect(sheet).toHaveTextContent(/Hizb 24 terminé/);
    expect(sheet).toHaveTextContent(/Des sources jaillissent dans ton jardin/);
    expect(sheet).toHaveTextContent(/Prochain élément, au hizb 25/);
    await fireEvent.press(screen.getByRole('button', { name: 'Voir dans mon jardin' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fermer' }));
    expect(props.actions.dismissArrival).toHaveBeenCalledTimes(2);
    await fireEvent.press(screen.getByRole('button', { name: 'Partager' }));
    expect(props.actions.share).toHaveBeenCalledTimes(1);
  });

  it('is not shown over a garden that suffers', async () => {
    if (arrival === null) throw new Error('an arrival is expected');
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(MODELS.thirsty, { arrival })} />);
    expect(screen.queryByTestId('home-arrival')).toBeNull();
  });
});

describe('HomeScreen, unavailable', () => {
  it.each(SCREEN_CONDITIONS)(
    'says what happened and offers to try again ($scheme, $language)',
    async ({ language, ...device }) => {
      setDeviceConditions(device);
      const i18n = await showLanguage(language);
      const t = i18n.getFixedT(language, 'home');
      const props = propsOf({ status: 'unavailable' });
      await render(<HomeScreen {...props} />);
      expect(screen.getByTestId('home-unavailable')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: t('unavailable.retry') }));
      expect(props.actions.retry).toHaveBeenCalledTimes(1);
      expect(directionDependentStyles(screen.container)).toEqual([]);
    },
  );
});

describe('the home locale files', () => {
  /** Plural forms differ by language: "streak_one" and "streak_few" are both the key "streak". */
  function keysOf(value: unknown, prefix = ''): string[] {
    if (typeof value !== 'object' || value === null) {
      // A gendered form ("text_female", "description_female_one") is a wording, not a key.
      return [prefix.replace(/_(zero|one|two|few|many|other)$/, '').replace(/_(male|female)$/, '')];
    }
    return Object.entries(value).flatMap(([key, child]) =>
      keysOf(child, prefix === '' ? key : `${prefix}.${key}`),
    );
  }
  const uniqueKeys = (locale: unknown) => [...new Set(keysOf(locale))].sort();
  const textsOf = (locale: unknown): string[] =>
    typeof locale === 'string'
      ? [locale]
      : typeof locale === 'object' && locale !== null
        ? Object.values(locale).flatMap(textsOf)
        : [];

  it('have the same keys in French, English and Arabic', () => {
    expect(uniqueKeys(enHome)).toEqual(uniqueKeys(frHome));
    expect(uniqueKeys(arHome)).toEqual(uniqueKeys(frHome));
  });

  it('French never lets a colon start a line: the space before it does not break', () => {
    expect(textsOf(frHome).filter((text) => / :/.test(text))).toEqual([]);
    expect(textsOf(frHome).filter((text) => / :/.test(text)).length).toBeGreaterThan(0);
  });

  // One rule for the English titles of the home since D119: sentence case, as the titles of the
  // garden module (« An orange tree is growing ») and the validated mockups write them
  // (english-titles.test.ts; writing.md › Best practices). They were in title case before.
  it('English titles are written in sentence case, like the titles of what grows', () => {
    const titles = [
      enHome.title,
      ...Object.values(enHome.thirst.title),
      enHome.dead.title,
      enHome.complete.title,
      enHome.notice.recovering.title,
      enHome.firstDayTitle,
    ];
    const capitalisedWords = titles.flatMap((title) =>
      title
        .split(' ')
        .slice(1)
        .filter((word) => /^[A-Z]/.test(word)),
    );
    expect(capitalisedWords).toEqual([]);
  });

  it('give Arabic its six plural forms', async () => {
    const i18n = await showLanguage('ar');
    const t = i18n.getFixedT('ar', 'home');
    const pages = [1, 2, 3, 11, 100].map((count) => t('today.pages', { count, goal: 5 }));
    expect(new Set(pages).size).toBe(pages.length);
    for (const count of [0, 1, 2, 3, 11, 100, READING_HISTORY_CONFIG.dailyGoalPages]) {
      for (const key of ['streak', 'today.hizbLeft', 'dead.text', 'thirst.text.thirsty']) {
        expect(t(key, { count, hizb: 25 })).not.toContain(key);
      }
    }
  });
});

// Audit of 27 November 2026, I3: the time and the battery stayed dark over the night sky with the
// phone in light mode, and the tab bar stayed light (the StatusBar component has no effect on iOS).
describe('the status bar and the tab bar over the home sky', () => {
  it('asks for light text over the night sky, the phone in light mode', async () => {
    await showLanguage('fr');
    await render(
      <HomeScreen {...propsOf(MODELS.thriving, { chrome: chromeOf(skyStateAt(22.5), 'light') })} />,
    );
    expect(currentStatusBarStyle('tabs')).toBe('light');
  });

  it('asks for dark text over the day sky', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(MODELS.thriving)} />);
    expect(currentStatusBarStyle('tabs')).toBe('dark');
  });

  it('asks nothing once another tab is in front', async () => {
    await showLanguage('fr');
    await render(
      <HomeScreen
        {...propsOf(MODELS.thriving, {
          chrome: chromeOf(skyStateAt(22.5), 'light'),
          isFocused: false,
        })}
      />,
    );
    expect(currentStatusBarStyle('tabs')).toBe('auto');
  });
});

// Audit of 27 November 2026, M2: the sound "open" was played nowhere. A screen that opens out of
// its button (the reader, the listening, a friend's garden) is heard and felt as it opens.
describe('the sound of a screen that opens', () => {
  beforeEach(() => jest.mocked(playFeedback).mockClear());

  it('plays as « Reprendre page N » opens the reader', async () => {
    await showLanguage('fr');
    const actions = actionsSpy();
    await render(<HomeScreen {...propsOf(MODELS.thriving, { actions })} />);
    await fireEvent.press(screen.getByRole('button', { name: READ }));
    // Not measurable under Jest: the reader opens the plain way, after the passage's wait.
    await waitFor(() => expect(actions.readAndWater).toHaveBeenCalledTimes(1));
    expect(playFeedback).toHaveBeenLastCalledWith('open');
  });
});

describe('HomeScreen, day one on the bare earth (rendu 4.5)', () => {
  it('traces the plan of the garden in gold over the still picture, and says what the first page does', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(MODELS['bare-earth'])} />);
    await fireEvent(screen.getByTestId('home-garden-3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 852 } },
    });
    expect(screen.getByTestId('garden-earth-plan', { includeHiddenElements: true })).toBeTruthy();
    // « Une terre nue », what the first page does, and « Premier jour », not « 0 jour de suite ».
    expect(screen.getByRole('header', { name: 'Une terre nue' })).toBeOnTheScreen();
    expect(screen.getByTestId('home-subtitle')).toHaveTextContent(
      'Ta première page fait couler l’eau.',
    );
    expect(screen.getByLabelText('Premier jour')).toHaveTextContent('Premier jour');
  });

  /** The loops of the gold plan drawn over the still picture: its halo's strokes and its line. */
  async function planLoops(model: (typeof MODELS)[keyof typeof MODELS]): Promise<number> {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(model)} />);
    await fireEvent(screen.getByTestId('home-garden-3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 852 } },
    });
    const plan = screen.getByTestId('garden-earth-plan', { includeHiddenElements: true });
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
    return strokes.size / (HALO_STROKES + 1);
  }

  it('traces the whole plan on day one: four beds and the basin’s two circles', async () => {
    expect(await planLoops(MODELS['bare-earth'])).toBe(6);
  });

  it('keeps the four beds traced once a page is read, and gives the basin’s circles to the water (D111)', async () => {
    expect(await planLoops(MODELS['first-pages'])).toBe(4);
  });

  it('draws no plan on a garden whose beds have all grown', async () => {
    await showLanguage('fr');
    await render(<HomeScreen {...propsOf(MODELS.thriving)} />);
    await fireEvent(screen.getByTestId('home-garden-3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 393, height: 852 } },
    });
    expect(screen.queryByTestId('garden-earth-plan', { includeHiddenElements: true })).toBeNull();
  });
});
