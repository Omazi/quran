import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { State } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { Dimensions, StyleSheet } from 'react-native';

import { createInertNotificationPermissions } from '@/data/notifications';
import type { SecondsByDay } from '@/domain/stats';
import { useProgression } from '@/features/gardens';
import { useResumeState } from '@/features/reader';
import { closeHandles, getHandle, openHandles } from '@/features/screen-check/handles';
import { useSettings } from '@/features/settings';
import {
  createFixedDirection,
  renderWithStore,
} from '@/features/settings/test-support/render-with-store';
import type { AppLanguage } from '@/i18n';
import { useAppStore } from '@/store';
import { profileShapes } from '@/ui';
import {
  APPEARANCES_AND_DIRECTIONS,
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  swiftUIViewsWithoutHost,
} from '@/ui/test-support/environment';

import { ProfileScreen } from '../profile-screen';
import { buildFixtureTable, day, FIXTURE_PAGE, journalOf } from '../test-support/stats-fixtures';
import { useProfileGarden } from '../use-profile-garden';
import { useProfileStats } from '../use-profile-stats';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-notifications', () =>
  jest
    .requireActual<typeof import('@/data/notifications/test-support/quiet-expo-notifications')>(
      '@/data/notifications/test-support/quiet-expo-notifications',
    )
    .loadQuietly(),
);
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(), releaseCapture: jest.fn() }));

// The portrait is the « portrait » agent's (D133): a probe that keeps what the screen asks of it.
jest.mock('@/features/garden/garden-portrait', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  // The test renderer keeps any prop of a host view: the probe holds the portrait's props.
  const ProbeView = View as unknown as (mockProps: Record<string, unknown>) => React.JSX.Element;
  return {
    GardenPortrait: (mockPortrait: Record<string, unknown>) => (
      <ProbeView testID="portrait-probe" portrait={mockPortrait} />
    ),
  };
});

const mockHaptics: string[] = [];
jest.mock('@/features/feedback', () => ({
  playHaptic: (kind: string) => mockHaptics.push(kind),
}));

const table = buildFixtureTable();
// A test may hold the table back, to see the screen while its figures are prepared.
const tableGate: { held: Promise<typeof table> | null } = { held: null };
const loadTable = () => tableGate.held ?? Promise.resolve(table);
// Wednesday 25 November 2026, in the afternoon.
const clock = () => new Date('2026-11-25T15:00:00');

const openSettings = jest.fn();
const read = jest.fn();
const openGardens = jest.fn();

function ProfileHarness({ displayName = null }: { displayName?: string | null }) {
  const { model: stats, actions: statsActions } = useProfileStats({ clock, loadTable });
  const garden = useProfileGarden({ clock });
  const progression = useProgression();
  const showLevel = useAppStore((state) => state.settings.showLevel);
  const setShowLevel = useAppStore((state) => state.setShowLevel);
  const resume = useResumeState();
  const { model: settings, actions: settingsActions } = useSettings({
    notifications: createInertNotificationPermissions({ status: 'granted' }),
    direction: createFixedDirection(false).platform,
    getDeviceLanguageCodes: () => ['fr'],
    openSystemSettings: jest.fn(),
    openIntroduction: jest.fn(),
  });
  return (
    <ProfileScreen
      stats={stats}
      statsActions={statsActions}
      settings={settings}
      settingsActions={settingsActions}
      garden={garden}
      progression={progression}
      showLevel={showLevel}
      resume={resume}
      displayName={displayName}
      actions={{ openSettings, read, openGardens, setShowLevel }}
    />
  );
}

// With the real hizb of the mushaf: up to page 181, hizb 18; pages 182..192 end hizb 19 (an olive
// tree) on Monday, pages 193..201 end hizb 20 (the fountain) on Tuesday, three pages on
// Wednesday: hizb 21 (pages 201..211, the fig tree) has 4 of its 11 pages.
const weekJournal = journalOf([
  ['2026-11-02', 181],
  ['2026-11-23', 11],
  ['2026-11-24', 9],
  ['2026-11-25', 3],
]);
const readingTime: SecondsByDay = {
  [day('2026-11-23')]: { app: 1800, reader: 1500 },
  [day('2026-11-25')]: { app: 4500, reader: 4200 },
};
// One khatma completed in September, the second one under way since Monday.
const levelTwoJournal = journalOf([
  ['2026-09-01', 604],
  ['2026-11-23', 4],
  ['2026-11-25', 3],
]);

const PAGE_HASANAT = FIXTURE_PAGE.letters * 10;

async function renderProfile(
  options: {
    language?: AppLanguage;
    journal?: 'week' | 'level-two' | 'empty';
    lastOpenedPage?: number;
    displayName?: string | null;
  } = {},
) {
  const journal = options.journal ?? 'week';
  const store = await renderWithStore(<ProfileHarness displayName={options.displayName} />, {
    language: options.language ?? 'fr',
    settings: { onboardingCompleted: true, lastOpenedPage: options.lastOpenedPage ?? null },
    journal: journal === 'empty' ? undefined : journal === 'week' ? weekJournal : levelTwoJournal,
    timeSpent: journal === 'empty' ? undefined : readingTime,
  });
  await screen.findByTestId(journal === 'empty' ? 'profile-first-day' : 'profile-story');
  return store;
}

/** What the screen asks of the garden's portrait now. */
function portrait(): Record<string, unknown> {
  return screen.getByTestId('portrait-probe', { includeHiddenElements: true }).props.portrait;
}

/** Text with the grouping spaces of French (narrow no-break) and no-break spaces made plain. */
function plain(text: string): string {
  return text.replace(/[  ]/g, ' ');
}

type TextTree = { children?: unknown[] } | string;

/** Every text written under a node, in order. */
function textsUnder(node: TextTree): string[] {
  if (typeof node === 'string') return [node];
  return (node.children ?? []).flatMap((child) => textsUnder(child as TextTree));
}

/**
 * The sentence of the new things as it reads: the words of each group together, a space where
 * the row's gap separates two groups (a sentence without names is one text).
 */
function sentenceRead(): string {
  const sentence = screen.getByTestId('profile-new-things') as { children?: unknown[] };
  return plain(
    (sentence.children ?? []).map((group) => textsUnder(group as TextTree).join('')).join(' '),
  );
}

beforeEach(() => {
  mockHaptics.length = 0;
});

afterEach(async () => {
  await resetDeviceConditions();
  openSettings.mockClear();
  read.mockClear();
  openGardens.mockClear();
});

describe('ProfileScreen › the head: the sky, the name, the level, the settings', () => {
  it('opens on the name of the account in the title face, and the level on one line', async () => {
    await renderProfile({ displayName: 'Omar' });
    expect(screen.getByRole('header', { name: 'Omar' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Niveau 1, Cour à fontaine')).toBeOnTheScreen();
    expect(within(screen.getByTestId('profile-level')).getByText('Niveau 1')).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('profile-level')).getByText('Cour à fontaine'),
    ).toBeOnTheScreen();
  });

  // D137: the light stands where the home's rule puts it, once the words are measured; and a veil
  // lies behind the words, as on the home, thick enough for them at the hour.
  async function layOutHead(): Promise<void> {
    const layout = (x: number, y: number, width: number, height: number) => ({
      nativeEvent: { layout: { x, y, width, height } },
    });
    const hidden = { includeHiddenElements: true };
    await fireEvent(screen.getByTestId('profile-sky', hidden), 'layout', layout(0, 0, 402, 424));
    await fireEvent(screen.getByTestId('profile-who', hidden), 'layout', layout(0, 42, 402, 64));
    await fireEvent(screen.getByTestId('profile-name', hidden), 'layout', layout(20, 0, 84, 40));
    await fireEvent(screen.getByTestId('profile-level', hidden), 'layout', layout(20, 44, 197, 20));
  }

  it('lays the sun or the moon on its sky only once the words are measured, beside them', async () => {
    await renderProfile();
    const hidden = { includeHiddenElements: true };
    expect(screen.queryByTestId('profile-sky-lights', hidden)).toBeNull();
    await layOutHead();
    expect(screen.getByTestId('profile-sky-lights', hidden)).toBeTruthy();
  });

  it('lays the mockups’ deep blue shade behind the words in Dark Mode, past the level line', async () => {
    setDeviceConditions({ scheme: 'dark' });
    await renderProfile();
    const hidden = { includeHiddenElements: true };
    expect(screen.queryByTestId('profile-sky-veil', hidden)).toBeNull();
    await layOutHead();
    const veil = StyleSheet.flatten(screen.getByTestId('profile-sky-veil', hidden).props.style);
    expect(String(veil.backgroundImage)).toContain('rgba(20, 22, 60');
    // Its full part (62 %) reaches past the level line's foot, 106 points down the head.
    expect(veil.top + veil.height * 0.62).toBeGreaterThanOrEqual(106);
  });

  // D142: in the dark appearance of a daylight hour the veil put the sun out — a grey glow in
  // place of an astre. The astre is drawn OVER the veil now; its air (the wide halo, the light it
  // spreads) stays under it, which is what the veil is worked out for.
  it('draws the astre over the veil, its air under it, in the dark appearance by day', async () => {
    setDeviceConditions({ scheme: 'dark' });
    await renderProfile();
    await layOutHead();
    const hidden = { includeHiddenElements: true };
    const head = screen.getByTestId('profile-sky', hidden);
    const order = (testID: string) =>
      (head.children as { props?: Record<string, unknown> }[]).findIndex(
        (child) => child.props?.testID === testID,
      );
    expect(order('profile-sky-lights')).toBeGreaterThanOrEqual(0);
    expect(order('profile-sky-veil')).toBeGreaterThan(order('profile-sky-lights'));
    expect(order('profile-sky-astre')).toBeGreaterThan(order('profile-sky-veil'));
    // The astre is the body alone — the sun's own disc or the moon's crescent, whichever the
    // hour shows: nothing of the air it spreads is drawn over the veil.
    const body =
      screen.queryByTestId('profile-sky-astre-sun-disc', hidden) ??
      screen.queryByTestId('profile-sky-astre-moon-crescent', hidden);
    expect(body).not.toBeNull();
    expect(screen.queryByTestId('profile-sky-astre-sun-halo', hidden)).toBeNull();
    expect(screen.queryByTestId('profile-sky-astre-sun', hidden)).toBeNull();
    expect(screen.queryByTestId('profile-sky-lights-sun-disc', hidden)).toBeNull();
    expect(screen.queryByTestId('profile-sky-lights-moon-crescent', hidden)).toBeNull();
  });

  it('is titled « Profil » without an account name', async () => {
    await renderProfile();
    expect(screen.getByRole('header', { name: 'Profil' })).toBeOnTheScreen();
  });

  it('opens the settings from the round glass button over the sky', async () => {
    await renderProfile();
    await fireEvent.press(screen.getByRole('button', { name: 'Réglages' }));
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it('shows the garden in progress, the new things of the week in its glow, nothing in focus', async () => {
    await renderProfile();
    expect(portrait()).toMatchObject({
      variant: 'fountain-courtyard',
      hizbDone: 20,
      glow: ['tree-9', 'fountain'],
      focus: null,
    });
  });

  // D106 (couleurs.md, audit 59): at night the sky melts into the page over 150 points, no band.
  it('melts its sky into the warm black page over 150 points in Dark Mode', async () => {
    setDeviceConditions({ scheme: 'dark' });
    await renderProfile();
    const fade = screen.getByTestId('profile-sky-gradient-fade', { includeHiddenElements: true });
    expect(StyleSheet.flatten(fade.props.style)).toMatchObject({ height: 150 });
  });

  it('lays the veil of the page under the tab bar', async () => {
    await renderProfile();
    expect(screen.getByTestId('profile-tab-veil', { includeHiddenElements: true })).toHaveProp(
      'pointerEvents',
      'none',
    );
  });
});

describe('ProfileScreen › the period, in a menu under the title (question 3)', () => {
  it('names the period in a pop-up button, and the bar of four buttons is gone', async () => {
    await renderProfile();
    const menu = screen.getByRole('button', { name: 'Période' });
    expect(menu.props.accessibilityValue).toEqual({ text: 'Cette semaine' });
    expect(screen.queryByRole('radio', { name: 'Semaine' })).toBeNull();
  });

  it('changes the sentence, the canal and the figure with the period', async () => {
    await renderProfile();
    await fireEvent.press(screen.getByRole('button', { name: 'Période' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Aujourd’hui' }));
    expect(screen.getByText('hasanat aujourd’hui')).toBeOnTheScreen();
    expect(plain(screen.getByTestId('profile-hasanat-value').props.children)).toBe(
      `≈ ${(3 * PAGE_HASANAT).toLocaleString('fr-FR').replace(/[  ]/g, ' ')}`,
    );
    expect(sentenceRead()).toBe('Rien de neuf encore : le figuier t’attend, encore 7 pages.');
  });

  it('draws the month in thirty narrower slabs, and all time in twelve months', async () => {
    await renderProfile();
    await fireEvent.press(screen.getByRole('button', { name: 'Période' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Ce mois-ci' }));
    const captions = () =>
      screen.getAllByTestId(/^profile-canal-caption-/, { includeHiddenElements: true });
    expect(captions()).toHaveLength(30);
    await fireEvent.press(screen.getByRole('button', { name: 'Période' }));
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Depuis le début' }));
    expect(captions()).toHaveLength(12);
    expect(screen.getByText('hasanat depuis le début')).toBeOnTheScreen();
    expect(screen.getByText('Meilleur mois')).toBeOnTheScreen();
  });
});

describe('ProfileScreen › the sentence of the new things', () => {
  it('names what the week grew, each name a button that lights its element while touched', async () => {
    await renderProfile();
    expect(sentenceRead()).toBe('Deux nouveautés : un olivier et la fontaine.');
    const fountain = screen.getByRole('button', {
      name: 'La fontaine, arrivée mardi. La montrer dans le jardin',
    });
    await fireEvent(fountain, 'pressIn');
    expect(portrait()).toMatchObject({ focus: 'fountain' });
    await fireEvent(fountain, 'pressOut');
    expect(portrait()).toMatchObject({ focus: null });
    expect(
      screen.getByRole('button', { name: 'Un olivier, arrivé lundi. Le montrer dans le jardin' }),
    ).toBeOnTheScreen();
  });
});

describe('ProfileScreen › the canal and the finger on a day', () => {
  it('is one adjustable element that says today, with its pages and its hasanat', async () => {
    await renderProfile();
    const canal = screen.getByRole('adjustable', { name: 'Les pages de chaque jour' });
    expect(plain(canal.props.accessibilityValue.text)).toBe(
      'Mercredi 25 novembre, 3 pages, environ 12 000 hasanat',
    );
  });

  it('writes the letter and the pages under each day, nothing under the days to come', async () => {
    await renderProfile();
    const caption = (index: number) =>
      screen.getByTestId(`profile-canal-caption-${index}`, { includeHiddenElements: true });
    ['11', '9', '3'].forEach((value, index) => {
      expect(within(caption(index)).getByText(value, { includeHiddenElements: true })).toBeTruthy();
    });
    expect(within(caption(0)).getByText('L', { includeHiddenElements: true })).toBeTruthy();
    expect(within(caption(4)).queryByText(/\d/, { includeHiddenElements: true })).toBeNull();
  });

  it('holds Tuesday: the line, the gold figure of the day, the garden of that evening', async () => {
    await renderProfile();
    const canal = screen.getByRole('adjustable', { name: 'Les pages de chaque jour' });
    await fireEvent(canal, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(plain(screen.getByTestId('profile-day-line').props.children)).toBe(
      'Mardi 24 novembre · 9 pages · la fontaine',
    );
    expect(plain(screen.getByTestId('profile-hasanat-value').props.children)).toBe('≈ 36 000');
    expect(screen.getByText('hasanat mardi')).toBeOnTheScreen();
    expect(screen.queryByText('Meilleur jour')).toBeNull();
    expect(portrait()).toMatchObject({ hizbDone: 20, glow: ['fountain'], focus: 'fountain' });
    expect(plain(canal.props.accessibilityValue.text)).toBe(
      'Mardi 24 novembre, 9 pages, environ 36 000 hasanat, la fontaine est arrivée',
    );
    // A selection tick, as the finger reaches another day (playing-haptics.md › Selection).
    expect(mockHaptics).toEqual(['selection']);
  });

  it('holds each day the finger slides over, and comes back to today when it lifts', async () => {
    await renderProfile();
    const column = (Dimensions.get('window').width - 40) / 7;
    await act(() => {
      fireGestureHandler(getByGestureTestId('profile-canal-slide'), [
        { state: State.BEGAN, x: column * 0.5 },
        { state: State.ACTIVE, x: column * 1.5 },
      ]);
    });
    expect(await screen.findByTestId('profile-day-line')).toBeOnTheScreen();
    expect(portrait()).toMatchObject({ focus: 'fountain' });
    await act(() => {
      fireGestureHandler(getByGestureTestId('profile-canal-slide'), [
        { state: State.ACTIVE, x: column * 1.5 },
        { state: State.END, x: column * 1.5 },
      ]);
    });
    await waitFor(() => expect(screen.queryByTestId('profile-day-line')).toBeNull());
    expect(portrait()).toMatchObject({ hizbDone: 20, focus: null });
  });
});

describe('ProfileScreen › the hasanat and the facts', () => {
  it('writes the hasanat in gold with « ≈ », the best day beside them', async () => {
    await renderProfile();
    expect(plain(screen.getByTestId('profile-hasanat-value').props.children)).toBe('≈ 92 000');
    expect(screen.getByText('hasanat cette semaine')).toBeOnTheScreen();
    const best = screen.getByTestId('profile-best');
    expect(within(best).getByText('Meilleur jour')).toBeOnTheScreen();
    expect(plain(best.props.accessibilityLabel)).toBe('Meilleur jour : lundi 23 novembre, 44 000');
  });

  it('gives the four facts as plain facts, none of them a button (question 2)', async () => {
    await renderProfile();
    const facts = screen.getByTestId('profile-facts');
    expect(within(facts).getByText('230')).toBeOnTheScreen();
    expect(within(facts).getByText('versets')).toBeOnTheScreen();
    expect(within(facts).getByText('2 300'.replace(' ', ' '))).toBeOnTheScreen();
    expect(within(facts).getByText('23')).toBeOnTheScreen();
    // 1 500 + 4 200 seconds in the reader this week: 95 minutes.
    expect(within(facts).getByText('95')).toBeOnTheScreen();
    expect(within(facts).queryAllByRole('button')).toEqual([]);
  });

  it('gives the source of the estimate once, word for word', async () => {
    await renderProfile();
    expect(screen.getAllByText(/Tirmidhî/)).toHaveLength(1);
    expect(screen.getByTestId('profile-hasanat-note')).toHaveTextContent(
      /^Estimation : dix hasanat par lettre lue, .*Allah seul connaît la récompense\.$/,
    );
  });

  it('puts the facts in one column at the largest text sizes', async () => {
    setDeviceConditions({ fontScale: 1.35 });
    await renderProfile();
    const fact = screen.getByTestId('profile-fact-verses');
    expect(StyleSheet.flatten(fact.props.style)).toMatchObject({ flexBasis: '100%' });
  });
});

describe('ProfileScreen › « Tes jardins », « Montrer mon niveau »', () => {
  it('shows the garden in progress then six numbered skies, the estimated end, and opens « Mes jardins »', async () => {
    await renderProfile();
    const band = screen.getByRole('button', { name: 'Mes jardins' });
    expect(plain(band.props.accessibilityValue.text)).toBe('Cour à fontaine, 20 hizb sur 60');
    for (const level of [2, 3, 4, 5, 6, 7]) {
      expect(within(band).getByText(String(level), { includeHiddenElements: true })).toBeTruthy();
    }
    expect(screen.getByTestId('profile-band-note')).toHaveTextContent(
      /^Fin estimée le .+, au rythme de 5 pages par jour\. Les six jardins suivants restent une surprise\.$/,
    );
    await fireEvent.press(band);
    expect(openGardens).toHaveBeenCalledTimes(1);
  });

  it('no longer lists the badges: their share stays in « Mes jardins » and on « Khatma terminée »', async () => {
    await renderProfile({ journal: 'level-two' });
    expect(screen.queryByRole('button', { name: /^Partager le badge/ })).toBeNull();
    expect(screen.getByTestId('profile-band-note')).toHaveTextContent(
      /Les cinq jardins suivants restent une surprise\.$/,
    );
  });

  it('lets the person hide their level from friends, as before', async () => {
    await renderProfile();
    expect(screen.getByText('Tes proches voient ton niveau et tes badges.')).toBeOnTheScreen();
    await fireEvent(screen.getByTestId('profile-show-level-switch'), 'valueChange', false);
    expect(screen.getByText('Ton niveau et tes badges restent pour toi.')).toBeOnTheScreen();
  });
});

describe('ProfileScreen › the first day', () => {
  it('shows the bare earth, says what will grow, and opens the reader, without a zero', async () => {
    await renderProfile({ journal: 'empty' });
    expect(screen.getByText('Ta première page t’attend')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Elle fera couler l’eau dans ton jardin. Ensuite, tu verras ici ce qui pousse, jour après jour.',
      ),
    ).toBeOnTheScreen();
    expect(portrait()).toMatchObject({ hizbDone: 0, glow: [] });
    expect(screen.queryByText(/≈/)).toBeNull();
    expect(screen.queryByText(/^0/, { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('profile-facts')).toBeNull();
    expect(screen.getByRole('adjustable', { name: 'Les pages de chaque jour' })).toBeOnTheScreen();
    expect(screen.getByTestId('profile-band-note')).toHaveTextContent(
      'Sept jardins, de l’aube à la nuit. Chaque khatma en ouvre un.',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer page 1' }));
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('says « Reprendre page N » once the reader was opened', async () => {
    await renderProfile({ journal: 'empty', lastOpenedPage: 245 });
    expect(screen.getByRole('button', { name: 'Reprendre page 245' })).toBeOnTheScreen();
  });
});

describe('ProfileScreen › languages', () => {
  it('says it in English', async () => {
    await renderProfile({ language: 'en' });
    expect(screen.getByRole('button', { name: 'Period' }).props.accessibilityValue).toEqual({
      text: 'This Week',
    });
    expect(sentenceRead()).toBe('Two new things: an olive tree and the fountain.');
  });

  it('is written in Arabic, mirrored, with Western digits', async () => {
    setDeviceConditions({ rightToLeft: true });
    await renderProfile({ language: 'ar' });
    expect(sentenceRead()).toBe('إضافتان: شجرة زيتون، والنافورة.');
    expect(screen.getByText('الحسنات هذا الأسبوع')).toBeOnTheScreen();
    expect(screen.getByTestId('profile-hasanat-value')).toHaveTextContent(/^‏≈\s92[,٬]000$/);
    expect(directionDependentStyles(screen.getByTestId('profile'))).toEqual([]);
  });
});

describe('ProfileScreen › for the check: it says when it can be photographed', () => {
  const calm = () => getHandle<() => boolean>('profile-rest');

  beforeEach(() => openHandles());
  afterEach(() => {
    closeHandles();
    tableGate.held = null;
  });

  // The pictures of 8 December 2026 were taken after a number of seconds: three of four showed
  // the wheel of the figures still being prepared (the simulator draws the garden slowly).
  it('is calm once its figures are on the screen, not while they are prepared', async () => {
    let release: (value: typeof table) => void = () => undefined;
    tableGate.held = new Promise((resolve) => {
      release = resolve;
    });
    await renderWithStore(<ProfileHarness />, {
      language: 'fr',
      settings: { onboardingCompleted: true, lastOpenedPage: null },
      journal: weekJournal,
      timeSpent: readingTime,
    });
    expect(screen.getByTestId('profile-stats-loading')).toBeOnTheScreen();
    expect(calm()?.()).toBe(false);
    await act(async () => release(table));
    await screen.findByTestId('profile-story');
    expect(calm()?.()).toBe(true);
  });

  // « Oasis », 8 December 2026: the pack of a level garden came late, the first garden stood in.
  it('says its garden’s own art is there: at once for the first garden', async () => {
    await renderProfile();
    expect(getHandle<() => boolean>('profile-art-rest')?.()).toBe(true);
  });
});

describe('ProfileScreen › the words of the sentence keep their spaces', () => {
  // On the iPhone (simulator, 8 December 2026) the Arabic sentence had lost every space after a
  // comma and after the colon: each space ended a text of its own, and the phone does not count
  // a space that ends a text written from right to left. The space is the row's gap, in every
  // language: nothing to measure.
  it.each(['fr', 'ar'] as const)(
    'in %s: the row’s gap separates them, no text begins or ends with a space',
    async (language) => {
      setDeviceConditions({ rightToLeft: language === 'ar' });
      await renderProfile({ language });
      const sentence = screen.getByTestId('profile-new-things');
      const texts = textsUnder(sentence as TextTree);
      expect(texts.length).toBeGreaterThan(3);
      expect(texts.filter((text) => text !== text.trim() || text === '')).toEqual([]);
      expect(StyleSheet.flatten(sentence.props.style).columnGap).toBe(profileShapes.wordSpace);
    },
  );

  it('widens the gap with the text size the person chose', async () => {
    setDeviceConditions({ fontScale: 2 });
    await renderProfile();
    expect(StyleSheet.flatten(screen.getByTestId('profile-new-things').props.style).columnGap).toBe(
      profileShapes.wordSpace * 2,
    );
  });
});

describe('ProfileScreen › the Arabic sentence keeps its own direction', () => {
  it('lays its words from right to left, whether the interface is mirrored or not', async () => {
    const direction = () =>
      StyleSheet.flatten(screen.getByTestId('profile-new-things').props.style).flexDirection;
    setDeviceConditions({ rightToLeft: true });
    await renderProfile({ language: 'ar' });
    expect(direction()).toBe('row');
    await resetDeviceConditions();
    setDeviceConditions({ rightToLeft: false });
    await renderProfile({ language: 'ar' });
    expect(direction()).toBe('row-reverse');
  });
});

describe.each(APPEARANCES_AND_DIRECTIONS)('ProfileScreen in %o', (conditions) => {
  it.each(['week', 'empty'] as const)(
    'renders the %s with no left or right of its own',
    async (journal) => {
      setDeviceConditions(conditions);
      await renderProfile({ journal, language: conditions.rightToLeft ? 'ar' : 'fr' });
      expect(directionDependentStyles(screen.getByTestId('profile'))).toEqual([]);
    },
  );
});

describe('ProfileScreen on an iPhone', () => {
  it('gives every SwiftUI control a host', async () => {
    await renderWithStore(<ProfileHarness />, {
      onIOS: true,
      settings: { onboardingCompleted: true },
      journal: weekJournal,
      timeSpent: readingTime,
    });
    expect(await screen.findByTestId('profile-story')).toBeOnTheScreen();
    expect(swiftUIViewsWithoutHost()).toEqual([]);
  });
});
