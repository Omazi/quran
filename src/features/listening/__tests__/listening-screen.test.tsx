import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, processColor } from 'react-native';

import { quranStructure } from '@/data/quran';
import type { SpeechEngine } from '@/domain/listening';
import type { VerseIndex } from '@/domain/recognition';
import type { Gender } from '@/domain/shared/gender';
import {
  reactNativeViewsInsideSwiftUI,
  SCREEN_CONDITIONS,
  showLanguage,
  type ScreenConditions,
} from '@/features/garden/test-support/screen-conditions';
import { AppStoreProvider } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { quranDisplayText } from '@/ui/quran-display';
import { appColors, palette } from '@/ui/tokens';
import {
  directionDependentStyles,
  renderOnIOS,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
  touchTargetHeight,
  withDescendants,
  type RenderedElement,
} from '@/ui/test-support/environment';

import type { UnderstandingEntry } from '@/domain/understanding';
import { FIXTURE_REVELATION_SURAH } from '@/domain/understanding/__fixtures__/entries';

import { ListeningScreen } from '../listening-screen';
import { createScenarioEngine, type ScenarioName } from '../simulated/scenarios';
import { loadQuranVerseIndex, loadQuranVerseText } from '../verse-index-source';

// A mock factory runs before imports: `require` is the only way to load the stand-in here.
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('../test-support/reanimated-stand-in'));

let index: VerseIndex;
beforeAll(async () => {
  index = await loadQuranVerseIndex();
});

afterEach(async () => {
  jest.useRealTimers();
  await resetDeviceConditions();
});

const actions = {
  onClose: jest.fn(),
  onOpenPage: jest.fn(),
  onOpenSettings: jest.fn(),
  onReadFrom: jest.fn(),
  onOpenTopic: jest.fn(),
  onOpenSources: jest.fn(),
};
beforeEach(() => {
  for (const action of Object.values(actions)) action.mockClear();
  entries = [];
});

/** The reviewed summaries the screen is given: none, as the app ships (D56), unless a test says. */
let entries: readonly UnderstandingEntry[] = [];

function screenFor(engine: SpeechEngine) {
  return (
    <ListeningScreen
      engine={engine}
      autoStart
      loadVerseIndex={() => Promise.resolve(index)}
      structure={quranStructure}
      loadVerseText={loadQuranVerseText}
      understandingEntries={entries}
      {...actions}
    />
  );
}

/** Moves the clock on and lets every promise settle. */
async function wait(milliseconds: number) {
  await act(async () => {
    for (let elapsed = 0; elapsed < milliseconds; elapsed += 100) {
      jest.advanceTimersByTime(100);
      await Promise.resolve();
      await Promise.resolve();
    }
  });
}

/** Time for every scenario to reach its end. */
const WHOLE_SCENARIO_MS = 20000;

/** Renders the screen with a scenario until it has reached its state. */
async function showScenario(
  scenario: ScenarioName,
  conditions: ScreenConditions & { reducedMotion?: boolean; gender?: 'male' | 'female' },
  milliseconds = WHOLE_SCENARIO_MS,
) {
  const { language, gender, ...device } = conditions;
  setDeviceConditions(device);
  await showLanguage(language);
  jest.useFakeTimers();
  const view = screenFor(createScenarioEngine(scenario));
  await render(
    gender === undefined ? (
      view
    ) : (
      <AppStoreProvider store={createTestAppStore({ settings: { gender } })}>
        {view}
      </AppStoreProvider>
    ),
  );
  await wait(milliseconds);
}

/** The rosette is hidden from screen readers: the queries must ask for it. */
const HIDDEN = { includeHiddenElements: true };

const MOTION = [false, true] as const;
const MATRIX = SCREEN_CONDITIONS.flatMap((conditions) =>
  MOTION.map((reducedMotion) => ({ ...conditions, reducedMotion })),
);
const label = ({ language, scheme, reducedMotion }: (typeof MATRIX)[number]) =>
  `${language}, ${scheme}, ${reducedMotion ? 'reduced motion' : 'motion'}`;

const TEXT = {
  fr: { title: 'J’écoute…', stop: 'Arrêter', again: 'Écouter à nouveau', close: 'Fermer' },
  ar: { title: 'أستمع إليك…', stop: 'إيقاف', again: 'استمع مجددًا', close: 'إغلاق' },
} as const;

/** A colour as react-native-svg hands it to the native side. */
function brush(color: string) {
  return { type: 0, payload: processColor(color) };
}

function strokeOf(testID: string): unknown {
  const path = withDescendants(screen.getByTestId(testID, HIDDEN)).find(
    (element) => element.props.stroke !== undefined,
  );
  return path?.props.stroke;
}

function language(conditions: ScreenConditions): 'fr' | 'ar' {
  return conditions.language === 'ar' ? 'ar' : 'fr';
}

describe.each(MATRIX)(
  'listening ($language, $scheme, reduced motion: $reducedMotion)',
  (conditions) => {
    const text = TEXT[language(conditions)];

    it(`${label(conditions)}: the rosette, the title and one button to stop`, async () => {
      await showScenario('listening', conditions, 3000);
      expect(screen.getByRole('header', { name: text.title })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: text.stop })).toBeOnTheScreen();
      expect(screen.getByTestId('rosette-heart', HIDDEN)).toBeOnTheScreen();
      expect(screen.getByTestId('rosette-outer', HIDDEN)).toBeOnTheScreen();
      expect(screen.getByTestId('rosette-inside', HIDDEN)).toBeOnTheScreen();
      // It listens as a heartbeat (owner, 27 November 2026; MOTION-SPEC.md §1): a ripple per
      // beat instead of petals, and none with reduced motion (D29).
      expect(screen.queryByTestId('rosette-petals', HIDDEN)).toBeNull();
      expect(screen.queryByTestId('rosette-ripples', HIDDEN) === null).toBe(
        conditions.reducedMotion,
      );
      // The light on the lines and the points at the tips belong to the night only.
      const isNight = conditions.scheme === 'dark';
      expect(screen.queryByTestId('rosette-glow', HIDDEN) !== null).toBe(isNight);
      expect(screen.queryByTestId('rosette-nodes', HIDDEN) !== null).toBe(isNight);
    });

    it(`${label(conditions)}: the title is the display title, Fraunces at 40 points (D74), as a heading`, async () => {
      await showScenario('listening', conditions, 500);
      const title = screen.getByRole('header');
      expect(styleOf(title)).toMatchObject({
        fontFamily: 'FrauncesSemiBold',
        fontSize: 40,
        fontWeight: '600',
      });
      expect(title.props.dynamicTypeRamp).toBe('largeTitle');
    });

    it(`${label(conditions)}: drawn on paper with the app's colours, the heart in high-contrast water`, async () => {
      await showScenario('listening', conditions, 500);
      const { scheme } = conditions;
      const appearance = scheme === 'dark' ? 'dark' : 'light';
      expect(styleOf(screen.getByTestId('listening')).backgroundColor).toBe(
        appColors.paper[appearance],
      );
      expect(strokeOf('rosette-heart')).toEqual(brush(appColors.accentStrong[appearance]));
      expect(strokeOf('rosette-outer')).toEqual(brush(appColors.accent[appearance]));
      expect(strokeOf('rosette-inside')).toEqual(brush(appColors.ornamentLine[appearance]));
    });
  },
);

describe('listening, for everyone', () => {
  it('the rosette is an ornament: screen readers never reach it', async () => {
    await showScenario('listening', SCREEN_CONDITIONS[0] ?? { language: 'fr' }, 500);
    const rosette = screen.getByTestId('rosette', HIDDEN);
    expect(rosette.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(rosette.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces that it listens, then the passage it found', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await showScenario('found', { language: 'fr' });
    expect(announce).toHaveBeenCalledWith('J’écoute');
    expect(announce).toHaveBeenLastCalledWith('Passage reconnu : Sourate Al-Baqarah, Verset 255');
  });

  it('the stop button is a 44-point target, and nothing is placed by a physical side', async () => {
    await showScenario('listening', { language: 'ar', rightToLeft: true }, 500);
    expect(touchTargetHeight(screen.getByTestId('listening-stop'))).toBeGreaterThanOrEqual(44);
    expect(directionDependentStyles(screen.getByTestId('listening'))).toEqual([]);
  });

  it('closes the screen when the person stops before a word', async () => {
    await showScenario('listening', { language: 'fr' }, 500);
    await fireEvent.press(screen.getByRole('button', { name: 'Arrêter' }));
    await wait(100);
    expect(actions.onClose).toHaveBeenCalledTimes(1);
  });
});

/** A surah's name as the screen prints it: the data's, with a typographic apostrophe. */
function printedName(surah: number, isArabic: boolean): string {
  const info = quranStructure.surah(surah);
  return isArabic
    ? `سورة ${info.nameArabic}`
    : `Sourate ${info.nameTransliterated.replace(/'/g, '\u2019')}`;
}

/** Whether a button is the prominent one: its label is drawn on the accent. */
function isProminent(name: string, conditions: ScreenConditions): boolean {
  const appearance = conditions.scheme === 'dark' ? 'dark' : 'light';
  return styleOf(screen.getByText(name)).color === palette.onAction[appearance];
}

describe.each(MATRIX)(
  'passage found ($language, $scheme, reduced motion: $reducedMotion)',
  (conditions) => {
    it(`${label(conditions)}: the verse, its name, where it is, and the reader one press away (v3)`, async () => {
      await showScenario('found', conditions);
      const isArabic = conditions.language === 'ar';
      const page = quranStructure.pageOfVerse({ surah: 2, verse: 255 });
      const juz = quranStructure.juzOfPage(page);
      // No card: the passage's name is the screen's heading, in the interface's language.
      const name = quranStructure.surah(2);
      expect(
        screen.getByRole('header', {
          name: isArabic ? `${name.nameArabic}، الآية 255` : 'Al-Baqarah, verset 255',
        }),
      ).toBeOnTheScreen();
      expect(
        screen.getByText(
          isArabic
            ? `الصفحة ${page} من المصحف، الجزء ${juz}`
            : `Page ${page} du mushaf, juz ${juz}`,
        ),
      ).toBeOnTheScreen();
      // "Comprendre ce passage" (D56): reading starts at the passage's verse.
      const open = isArabic ? 'اقرأ من الآية 255' : 'Lire depuis le verset 255';
      await fireEvent.press(screen.getByRole('button', { name: open }));
      expect(actions.onReadFrom).toHaveBeenCalledWith({ surah: 2, verse: 255 });
      // The listening rosette has stopped; it is now the passage's seal, on the same paper.
      expect(screen.queryByTestId('rosette', HIDDEN)).toBeNull();
      expect(screen.getByTestId('still-rosette', HIDDEN)).toBeOnTheScreen();
      const appearance = conditions.scheme === 'dark' ? 'dark' : 'light';
      expect(styleOf(screen.getByTestId('listening-found')).backgroundColor).toBe(
        appColors.paper[appearance],
      );
      // One prominent button: reading from the verse. Listening again and closing are round,
      // quieter buttons with a symbol, named for VoiceOver.
      const text = TEXT[language(conditions)];
      expect(isProminent(open, conditions)).toBe(true);
      expect(screen.getByRole('button', { name: text.again })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: text.close })).toBeOnTheScreen();
      expect(screen.queryByText(text.again)).toBeNull();
      for (const id of [
        'listening-again',
        'listening-close',
        'understand-read-from',
        'understand-read-surah',
        'understand-topic-revelation',
        'understand-topic-story',
      ]) {
        expect(touchTargetHeight(screen.getByTestId(id))).toBeGreaterThanOrEqual(44);
      }
      expect(directionDependentStyles(screen.getByTestId('understand-sheet'))).toEqual([]);
    });
  },
);

describe('passage found, the verse', () => {
  it('is written word by word, each word as the data layer gives it, then its verse mark', async () => {
    await showScenario('found', { language: 'fr' });
    const verse = await loadQuranVerseText({ surah: 2, verse: 255 });
    const block = screen.getByTestId('listening-verses');
    const words = withDescendants(block)
      .filter(
        (element) =>
          element.type === 'Text' &&
          styleOf(element).fontFamily === 'AmiriQuran' &&
          typeof element.props.children === 'string',
      )
      .map((element) => element.props.children as string);
    // The publisher's signs as Amiri Quran draws them, and its ornate end of ayah (D53).
    expect(words.slice(0, -1).join(' ')).toBe(quranDisplayText(verse));
    expect(words.at(-1)).toBe('\u06DD٢٥٥');
    // Said once, whole, in Arabic: never word by word.
    expect(block.props.accessibilityLabel).toBe(`${verse} \u06DD٢٥٥`);
    expect(block.props.accessibilityLanguage).toBe('ar');
  });

  it('names the passage, then its surah on the sheet, as the two headings, in Arabic too', async () => {
    await showScenario('found', { language: 'ar', rightToLeft: true });
    const name = quranStructure.surah(2).nameArabic;
    expect(screen.getAllByRole('header')).toHaveLength(2);
    expect(screen.getByRole('header', { name: `${name}، الآية 255` })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: `سورة ${name}` })).toBeOnTheScreen();
  });
});

describe('passage found, « Comprendre ce passage » (D56)', () => {
  it('shows the surah’s facts from the mushaf’s data, nothing more', async () => {
    await showScenario('found', { language: 'fr' });
    const info = quranStructure.surah(2);
    const first = quranStructure.pageOfVerse({ surah: 2, verse: 1 });
    const last = quranStructure.pageOfVerse({ surah: 2, verse: info.verseCount });
    expect(screen.getByRole('header', { name: 'Al-Baqarah' })).toBeOnTheScreen();
    expect(screen.getByText('Sourate 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Sourate : Médinoise')).toBeOnTheScreen();
    expect(screen.getByLabelText(`Versets : ${info.verseCount}`)).toBeOnTheScreen();
    expect(screen.getByLabelText(`Pages : ${first} à ${last}`)).toBeOnTheScreen();
    // No meaning of the name, no order of revelation: no reviewed source in the app yet.
    expect(screen.queryByText(/Ordre de révélation/)).toBeNull();
  });

  it('reads the whole surah from verse 1, and opens the sources', async () => {
    await showScenario('found', { language: 'fr' });
    await fireEvent.press(
      screen.getByRole('button', { name: 'Toute la sourate, depuis le début' }),
    );
    expect(actions.onReadFrom).toHaveBeenCalledWith({ surah: 2, verse: 1 });
    await fireEvent.press(screen.getByRole('link', { name: 'Sources' }));
    expect(actions.onOpenSources).toHaveBeenCalledTimes(1);
  });

  it('keeps both topics visible while nothing is reviewed, and says so in words', async () => {
    await showScenario('found', { language: 'fr' });
    for (const [topic, title] of [
      ['revelation', 'Pourquoi elle est descendue'],
      ['story', 'L’histoire de ce passage'],
    ] as const) {
      const choice = screen.getByRole('button', { name: `${title}, En cours de relecture` });
      await fireEvent.press(choice);
      expect(actions.onOpenTopic).toHaveBeenLastCalledWith(topic, { surah: 2, verse: 255 });
    }
  });

  it('says « Avec sa source » for a reviewed reason of revelation (test fixture)', async () => {
    entries = [
      {
        ...FIXTURE_REVELATION_SURAH,
        id: 'fixture-revelation-2',
        scope: { surah: 2, verses: 'whole-surah' },
      },
    ];
    await showScenario('found', { language: 'fr' });
    expect(
      screen.getByRole('button', { name: 'Pourquoi elle est descendue, Avec sa source' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'L’histoire de ce passage, En cours de relecture' }),
    ).toBeOnTheScreen();
  });

  it('on the mockup’s passage, 18:10: Al-Kahf, Meccan, 110 verses, pages 293 to 304', async () => {
    await showScenario('found-kahf', { language: 'fr' });
    expect(screen.getByRole('header', { name: 'Al-Kahf, verset 10' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Sourate : Mecquoise')).toBeOnTheScreen();
    expect(screen.getByLabelText('Versets : 110')).toBeOnTheScreen();
    expect(screen.getByLabelText('Pages : 293 à 304')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Lire depuis le verset 10' }));
    expect(actions.onReadFrom).toHaveBeenCalledWith({ surah: 18, verse: 10 });
  });

  it('speaks to a woman in Arabic: « اقرئي »', async () => {
    await showScenario('found', { language: 'ar', rightToLeft: true, gender: 'female' });
    expect(screen.getByRole('button', { name: 'اقرئي من الآية 255' })).toBeOnTheScreen();
  });
});

describe.each(MATRIX)(
  'several passages ($language, $scheme, reduced motion: $reducedMotion)',
  (conditions) => {
    it(`${label(conditions)}: every place, in the order of the mushaf, each opening its page`, async () => {
      await showScenario('several', conditions);
      const isArabic = conditions.language === 'ar';
      expect(
        screen.getByRole('header', { name: isArabic ? 'عدة مقاطع' : 'Plusieurs passages' }),
      ).toBeOnTheScreen();
      const names = [1, 6, 10, 37, 39, 40].map((surah) => printedName(surah, isArabic));
      const rows = screen
        .getAllByRole('button')
        .filter((button) =>
          names.some(
            (name) =>
              (button.props.accessibilityLabel ?? '').includes(name) || hasText(button, name),
          ),
        );
      expect(rows).toHaveLength(6);
      const firstPage = quranStructure.pageOfVerse({ surah: 1, verse: 2 });
      await fireEvent.press(rows[0] as RenderedElement);
      expect(actions.onOpenPage).toHaveBeenCalledWith(firstPage);
      // Choosing a place is the next step: no prominent button.
      const text = TEXT[language(conditions)];
      expect(isProminent(text.again, conditions)).toBe(false);
      expect(isProminent(text.close, conditions)).toBe(false);
      expect(screen.getByTestId('still-rosette', HIDDEN)).toBeOnTheScreen();
      expect(screen.getByTestId('scroll-edge-fade', HIDDEN)).toBeOnTheScreen();
    });
  },
);

describe('several passages, the rows', () => {
  it('begin with the opening words of their verse, whole words as the data gives them', async () => {
    await showScenario('several', { language: 'fr' });
    const verse = await loadQuranVerseText({ surah: 6, verse: 45 });
    const row = screen.getByTestId('listening-place-6-45');
    const opening = quranDisplayText(verse.split(' ').slice(0, 6).join(' '));
    expect(hasText(row, opening)).toBe(true);
    expect(row.props.accessibilityLabel).toBe('Sourate Al-An’am, Verset 45 · Page 133');
    expect(touchTargetHeight(row)).toBeGreaterThanOrEqual(44);
  });
});

function hasText(element: RenderedElement, text: string): boolean {
  return withDescendants(element).some(
    (descendant) => descendant.type === 'Text' && descendant.props.children === text,
  );
}

const OUTCOMES = [
  {
    scenario: 'nothing',
    fr: 'Je n’ai pas reconnu ce passage',
    ar: 'لم أتعرّف على هذا المقطع',
    action: { fr: 'Écouter à nouveau', ar: 'استمع مجددًا' },
  },
  {
    scenario: 'silence',
    fr: 'Je ne t’ai pas entendu',
    ar: 'لم أسمعك',
    action: { fr: 'Écouter à nouveau', ar: 'استمع مجددًا' },
  },
  {
    scenario: 'denied',
    fr: 'Micro refusé',
    ar: 'الميكروفون مرفوض',
    action: { fr: 'Ouvrir les réglages', ar: 'افتح الإعدادات' },
  },
  {
    scenario: 'failed',
    fr: 'L’écoute s’est arrêtée',
    ar: 'توقف الاستماع',
    action: { fr: 'Écouter à nouveau', ar: 'استمع مجددًا' },
  },
] as const;

describe.each(OUTCOMES)('$scenario', (outcome) => {
  it.each(MATRIX)('%#: says what happened and what to do, without blame', async (conditions) => {
    await showScenario(outcome.scenario, conditions);
    const lang = language(conditions);
    // The listening screen at rest: its paper, its rosette, still, and its display title.
    const title = screen.getByRole('header', { name: outcome[lang] });
    expect(styleOf(title)).toMatchObject({
      fontFamily: 'FrauncesSemiBold',
      fontSize: 40,
      fontWeight: '600',
    });
    expect(screen.getByTestId('still-rosette', HIDDEN)).toBeOnTheScreen();
    expect(screen.queryByTestId('rosette', HIDDEN)).toBeNull();
    const appearance = conditions.scheme === 'dark' ? 'dark' : 'light';
    expect(
      styleOf(screen.getByTestId(`listening-${testIDOf(outcome.scenario)}`)).backgroundColor,
    ).toBe(appColors.paper[appearance]);
    const action = screen.getByRole('button', { name: outcome.action[lang] });
    expect(screen.getByRole('button', { name: TEXT[lang].close })).toBeOnTheScreen();
    // The one next step is prominent, closing is plain.
    expect(isProminent(outcome.action[lang], conditions)).toBe(true);
    expect(isProminent(TEXT[lang].close, conditions)).toBe(false);
    expect(touchTargetHeight(action)).toBeGreaterThanOrEqual(44);
    await fireEvent.press(action);
    if (outcome.scenario === 'denied') expect(actions.onOpenSettings).toHaveBeenCalledTimes(1);
  });
});

function testIDOf(scenario: (typeof OUTCOMES)[number]['scenario']): string {
  switch (scenario) {
    case 'denied':
      return 'microphone-denied';
    case 'failed':
      return 'failed';
    default:
      return 'not-found';
  }
}

describe('listen again', () => {
  it('after nothing found, listens again from nothing', async () => {
    await showScenario('nothing', { language: 'fr' });
    await fireEvent.press(screen.getByRole('button', { name: 'Écouter à nouveau' }));
    await wait(200);
    expect(screen.getByRole('header', { name: 'J’écoute…' })).toBeOnTheScreen();
  });
});

describe('on an iPhone', () => {
  it.each(['listening', 'found', 'several', 'nothing', 'denied', 'failed'] as const)(
    '%s: every system view has a host, and no React Native view is left inside SwiftUI',
    async (scenario) => {
      setDeviceConditions({ os: 'ios' });
      await showLanguage('fr');
      jest.useFakeTimers();
      await renderOnIOS(screenFor(createScenarioEngine(scenario)));
      await wait(scenario === 'listening' ? 500 : WHOLE_SCENARIO_MS);
      expect(reactNativeViewsInsideSwiftUI()).toEqual([]);
    },
  );
});

describe('keep reciting, when the recognition hesitates (D55)', () => {
  const HINT = { fr: 'Continue à réciter…', ar: 'واصل التلاوة…' } as const;
  /** After "الحمد لله رب": the search lists six places and the voice goes on. */
  const HESITATING_MS = 6000;

  describe.each(MATRIX)('$language, $scheme, reduced motion: $reducedMotion', (conditions) => {
    it(`${label(conditions)}: a calm line under the title, in the secondary ink, while it listens`, async () => {
      await showScenario('keep-reciting', conditions, HESITATING_MS);
      const appearance = conditions.scheme === 'dark' ? 'dark' : 'light';
      const hint = screen.getByTestId('listening-keep-reciting');
      expect(hint).toHaveTextContent(HINT[language(conditions)]);
      expect(styleOf(hint)).toMatchObject({
        fontSize: 17,
        fontWeight: '400',
        color: appColors.inkSecondary[appearance],
      });
      expect(hint.props.dynamicTypeRamp).toBe('body');
      // Still the listening screen: its title and its one button.
      expect(screen.getByRole('header')).toBeOnTheScreen();
      expect(
        screen.getByRole('button', { name: TEXT[language(conditions)].stop }),
      ).toBeOnTheScreen();
    });
  });

  it('is not there before the recognition hesitates', async () => {
    await showScenario('keep-reciting', { language: 'fr' }, 1000);
    expect(screen.queryByTestId('listening-keep-reciting')).toBeNull();
    await showScenario('listening', { language: 'fr' }, 3000);
    expect(screen.queryByTestId('listening-keep-reciting')).toBeNull();
  });

  it('is announced once, however long it stays', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    // The spy may already exist, with the calls of the screens shown before.
    announce.mockClear();
    await showScenario('keep-reciting', { language: 'fr' }, HESITATING_MS + 10000);
    const hints = announce.mock.calls.filter(([spoken]) => spoken === HINT.fr);
    expect(hints).toHaveLength(1);
  });

  it.each([
    ['female', 'واصلي التلاوة…'],
    ['male', 'واصل التلاوة…'],
    [null, 'واصل التلاوة…'],
  ] as const)('in Arabic, speaks to the person (%s): "%s"', async (gender: Gender | null, text) => {
    await showLanguage('ar');
    jest.useFakeTimers();
    const store = createTestAppStore({ settings: { gender, genderAsked: true } });
    await render(
      <AppStoreProvider store={store}>
        {screenFor(createScenarioEngine('keep-reciting'))}
      </AppStoreProvider>,
    );
    await wait(HESITATING_MS);
    expect(screen.getByTestId('listening-keep-reciting')).toHaveTextContent(text);
  });

  it('in English: "Keep reciting…"', async () => {
    await showScenario('keep-reciting', { language: 'en' }, HESITATING_MS);
    expect(screen.getByTestId('listening-keep-reciting')).toHaveTextContent('Keep reciting…');
  });
});
