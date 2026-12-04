import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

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
import { arabicTitleStyles, colorRoles, palette, textStyles } from '@/ui/tokens';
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
};
beforeEach(() => {
  for (const action of Object.values(actions)) action.mockClear();
  entries = [];
});

/** The reviewed summaries the screen is given: none, as the app ships (D56), unless a test says. */
let entries: readonly UnderstandingEntry[] = [];

function screenFor(engine: SpeechEngine, listenLimitMs?: number) {
  return (
    <ListeningScreen
      engine={engine}
      autoStart
      listenLimitMs={listenLimitMs}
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

/** The deep water (D89): always dark, whatever the phone's appearance. */
const DEEP = colorRoles.deep.dark;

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
      // The rosette of the deep water (D89): its lines of water, still water, not yet gold.
      expect(screen.getByTestId('rosette', HIDDEN)).toBeOnTheScreen();
      expect(styleOf(screen.getByTestId('water-rosette-lines-water', HIDDEN)).opacity).toBe(1);
      expect(styleOf(screen.getByTestId('water-rosette-lines-gold', HIDDEN)).opacity).toBe(0);
      // The close button of the bar, named for VoiceOver.
      expect(screen.getByRole('button', { name: text.close })).toBeOnTheScreen();
    });

    it(`${label(conditions)}: the title is the message title, Fraunces at 28 points (Amiri Bold at 35 in Arabic, D106), as a heading`, async () => {
      await showScenario('listening', conditions, 500);
      const title = screen.getByRole('header');
      const { fontFamily, fontSize, fontWeight } =
        language(conditions) === 'ar' ? arabicTitleStyles.title1 : textStyles.title1;
      expect(styleOf(title)).toMatchObject({
        fontFamily,
        fontSize,
        fontWeight,
        color: palette.onDeep.dark,
      });
      expect(title.props.dynamicTypeRamp).toBe('title1');
    });

    it(`${label(conditions)}: on the deep water in both appearances (D89)`, async () => {
      await showScenario('listening', conditions, 500);
      expect(styleOf(screen.getByTestId('listening')).backgroundColor).toBe(DEEP);
      expect(screen.getByTestId('deep-water', HIDDEN)).toBeOnTheScreen();
      expect(screen.getByTestId('listening-bar-title')).toHaveTextContent(
        conditions.language === 'ar' ? 'التعرّف على مقطع' : 'Reconnaître un passage',
      );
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

/** Whether a button is the prominent one: its label is drawn on the white capsule (D89). */
function isProminent(name: string): boolean {
  return styleOf(screen.getByText(name)).color === palette.onActionCapsule.dark;
}

describe.each(MATRIX)(
  'passage found ($language, $scheme, reduced motion: $reducedMotion)',
  (conditions) => {
    it(`${label(conditions)}: the seal, the verse, its name, three facts, two buttons (D89)`, async () => {
      await showScenario('found', conditions);
      const isArabic = conditions.language === 'ar';
      const page = quranStructure.pageOfVerse({ surah: 2, verse: 255 });
      const juz = quranStructure.juzOfPage(page);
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
      expect(screen.getByTestId('listening-bar-title')).toHaveTextContent(
        isArabic ? 'تم التعرّف على المقطع' : 'Passage reconnu',
      );
      // The listening rosette is now the passage's seal, in gold, on the same deep water.
      expect(screen.queryByTestId('rosette', HIDDEN)).toBeNull();
      expect(screen.getByTestId('still-rosette', HIDDEN)).toBeOnTheScreen();
      expect(styleOf(screen.getByTestId('water-rosette-lines-gold', HIDDEN)).opacity).toBe(1);
      expect(styleOf(screen.getByTestId('listening-found')).backgroundColor).toBe(DEEP);
      // Three facts of the surah, from the mushaf's data.
      for (const key of ['place', 'verses', 'pages']) {
        expect(screen.getByTestId(`listening-fact-${key}`)).toBeOnTheScreen();
      }
      // One prominent button, reading from the verse; listening again in words.
      const open = isArabic ? 'اقرأ من الآية 255' : 'Lire depuis le verset 255';
      const text = TEXT[language(conditions)];
      expect(isProminent(open)).toBe(true);
      expect(isProminent(text.again)).toBe(false);
      await fireEvent.press(screen.getByRole('button', { name: open }));
      expect(actions.onReadFrom).toHaveBeenCalledWith({ surah: 2, verse: 255 });
      expect(screen.getByRole('button', { name: text.close })).toBeOnTheScreen();
      for (const id of ['listening-again', 'listening-read-from']) {
        expect(touchTargetHeight(screen.getByTestId(id))).toBeGreaterThanOrEqual(44);
      }
      // The round glass close button is 44 points square.
      expect(styleOf(screen.getByTestId('listening-close')).height).toBeGreaterThanOrEqual(44);
      expect(directionDependentStyles(screen.getByTestId('listening-found'))).toEqual([]);
    });
  },
);

describe('passage found, the verse', () => {
  it('is written word by word in gold, each word as the data layer gives it, then its verse mark', async () => {
    await showScenario('found', { language: 'fr' });
    const verse = await loadQuranVerseText({ surah: 2, verse: 255 });
    const block = screen.getByTestId('listening-verses');
    const words = withDescendants(block).filter(
      (element) =>
        element.type === 'Text' &&
        styleOf(element).fontFamily === 'AmiriQuran' &&
        typeof element.props.children === 'string',
    );
    const texts = words.map((element) => element.props.children as string);
    // The publisher's signs as Amiri Quran draws them, and its ornate end of ayah (D53).
    expect(texts.slice(0, -1).join(' ')).toBe(quranDisplayText(verse));
    expect(texts.at(-1)).toBe('\u06DD٢٥٥');
    // Gold on the deep water, at the mockup's size (30 points).
    for (const word of words) {
      expect(styleOf(word)).toMatchObject({ color: palette.goldLight.dark, fontSize: 30 });
    }
    // Said once, whole, in Arabic: never word by word.
    expect(block.props.accessibilityLabel).toBe(`${verse} \u06DD٢٥٥`);
    expect(block.props.accessibilityLanguage).toBe('ar');
  });

  it('names the passage as the one heading, in Arabic too', async () => {
    await showScenario('found', { language: 'ar', rightToLeft: true });
    const name = quranStructure.surah(2).nameArabic;
    expect(screen.getAllByRole('header')).toHaveLength(1);
    expect(screen.getByRole('header', { name: `${name}، الآية 255` })).toBeOnTheScreen();
  });
});

describe('passage found, the three facts (D89, from the mushaf’s data as D56)', () => {
  it('Al-Baqarah: Medinan, its verses, its pages, each said with its name', async () => {
    await showScenario('found', { language: 'fr' });
    const info = quranStructure.surah(2);
    const first = quranStructure.pageOfVerse({ surah: 2, verse: 1 });
    const last = quranStructure.pageOfVerse({ surah: 2, verse: info.verseCount });
    expect(screen.getByLabelText('Sourate : Médinoise')).toHaveTextContent('Médinoise');
    expect(screen.getByLabelText(`Versets : ${info.verseCount}`)).toHaveTextContent(
      `${info.verseCount} versets`,
    );
    expect(screen.getByLabelText(`Pages : ${first} à ${last}`)).toHaveTextContent(
      `pages ${first} à ${last}`,
    );
  });

  it('on the mockup’s passage, 18:10: Al-Kahf, Meccan, 110 verses, pages 293 to 304', async () => {
    await showScenario('found-kahf', { language: 'fr' });
    expect(screen.getByRole('header', { name: 'Al-Kahf, verset 10' })).toBeOnTheScreen();
    expect(screen.getByText('Mecquoise')).toBeOnTheScreen();
    expect(screen.getByText('110 versets')).toBeOnTheScreen();
    expect(screen.getByText('pages 293 à 304')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Lire depuis le verset 10' }));
    expect(actions.onReadFrom).toHaveBeenCalledWith({ surah: 18, verse: 10 });
  });

  it('in Arabic: « مكية », « 110 آيات », « الصفحات 293–304 »', async () => {
    await showScenario('found-kahf', { language: 'ar', rightToLeft: true });
    expect(screen.getByText('مكية')).toBeOnTheScreen();
    expect(screen.getByText('110 آيات')).toBeOnTheScreen();
    expect(screen.getByText('الصفحات 293–304')).toBeOnTheScreen();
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
      expect(isProminent(text.again)).toBe(false);
      expect(isProminent(text.close)).toBe(false);
      expect(screen.getByTestId('still-rosette', HIDDEN)).toBeOnTheScreen();
      expect(styleOf(screen.getByTestId('listening-several')).backgroundColor).toBe(DEEP);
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
    // The same world (D89): the deep water, the rosette still and dimmed, the message title.
    const title = screen.getByRole('header', { name: outcome[lang] });
    // Fraunces at 28 points; Amiri Bold, one step larger, in Arabic (D106).
    const { fontFamily, fontSize, fontWeight } =
      lang === 'ar' ? arabicTitleStyles.title1 : textStyles.title1;
    expect(styleOf(title)).toMatchObject({ fontFamily, fontSize, fontWeight });
    expect(screen.getByTestId('still-rosette', HIDDEN)).toBeOnTheScreen();
    expect(screen.queryByTestId('rosette', HIDDEN)).toBeNull();
    expect(
      styleOf(screen.getByTestId(`listening-${testIDOf(outcome.scenario)}`)).backgroundColor,
    ).toBe(DEEP);
    const action = screen.getByRole('button', { name: outcome.action[lang] });
    // Closing twice: the bar's round button, and in words under the next step.
    expect(screen.getAllByRole('button', { name: TEXT[lang].close })).toHaveLength(2);
    // The one next step is prominent, closing is plain.
    expect(isProminent(outcome.action[lang])).toBe(true);
    expect(isProminent(TEXT[lang].close)).toBe(false);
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
    it(`${label(conditions)}: the title asks to keep reciting, while it listens (the mockup's title)`, async () => {
      await showScenario('keep-reciting', conditions, HESITATING_MS);
      const hint = screen.getByTestId('listening-keep-reciting');
      expect(hint).toHaveTextContent(HINT[language(conditions)]);
      // Title 1: 28 points, or Amiri Bold at 35 in Arabic (D106).
      const fontSize = (language(conditions) === 'ar' ? arabicTitleStyles : textStyles).title1
        .fontSize;
      expect(styleOf(hint)).toMatchObject({ fontSize, color: palette.onDeep.dark });
      // Still the listening screen: its title is that line, and its one button.
      expect(screen.getByRole('header')).toBe(hint);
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
