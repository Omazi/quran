import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { createInertNotificationPermissions } from '@/data/notifications';
import type { SecondsByDay } from '@/domain/stats';
import {
  createFixedDirection,
  renderWithStore,
} from '@/features/settings/test-support/render-with-store';
import { useResumeState } from '@/features/reader';
import { useSettings } from '@/features/settings';
import type { AppLanguage } from '@/i18n';
import {
  APPEARANCES_AND_DIRECTIONS,
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  swiftUIViewsWithoutHost,
} from '@/ui/test-support/environment';

import { useProgression } from '@/features/gardens';
import { useAppStore } from '@/store';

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

const table = buildFixtureTable();
const loadTable = () => Promise.resolve(table);
// Wednesday 25 November 2026, in the afternoon.
const clock = () => new Date('2026-11-25T15:00:00');

const openSettings = jest.fn();
const read = jest.fn();
const openGardens = jest.fn();

/** The profile tab as its route composes it, with a table and a clock the test controls. */
function ProfileHarness() {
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
      actions={{ openSettings, read, openGardens, setShowLevel }}
    />
  );
}

const readingJournal = journalOf([
  ['2026-09-01', 604],
  ['2026-11-23', 4],
  ['2026-11-25', 3],
]);
const readingTime: SecondsByDay = {
  [day('2026-11-23')]: { app: 1800, reader: 1500 },
  [day('2026-11-25')]: { app: 4500, reader: 4200 },
};

async function renderProfile(
  options: {
    language?: AppLanguage;
    empty?: boolean;
    lastOpenedPage?: number;
    dataResetNotice?: 'journal' | null;
  } = {},
) {
  const store = await renderWithStore(<ProfileHarness />, {
    language: options.language ?? 'fr',
    settings: { onboardingCompleted: true, lastOpenedPage: options.lastOpenedPage ?? null },
    journal: options.empty ? undefined : readingJournal,
    timeSpent: options.empty ? undefined : readingTime,
    dataResetNotice: options.dataResetNotice ?? null,
  });
  await screen.findByTestId(options.empty ? 'profile-stats-empty' : 'profile-hero');
  return store;
}

/** Text with the grouping spaces of French (narrow no-break) made plain, to compare. */
function plain(text: string): string {
  return text.replace(/[  ]/g, ' ');
}

afterEach(async () => {
  await resetDeviceConditions();
  openSettings.mockClear();
  read.mockClear();
});

describe('ProfileScreen › the garden under its sky (ui-award step 6)', () => {
  it('opens on the garden under the sky of the hour, then the name and the level', async () => {
    await renderProfile();
    const sky = screen.getByTestId('profile-sky');
    // The picture is described by the words under it, not by itself.
    expect(
      within(sky).getByTestId('garden-scene', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Profil' })).toBeOnTheScreen();
    expect(screen.getByLabelText('Niveau 2, Oasis')).toBeOnTheScreen();
  });

  // D106 (couleurs.md, audit 59): at night the sky melts into the page over 150 points, no band.
  it('melts its sky into the warm black page over 150 points in Dark Mode', async () => {
    setDeviceConditions({ scheme: 'dark' });
    await renderProfile();
    const fade = screen.getByTestId('profile-sky-gradient-fade', { includeHiddenElements: true });
    expect(StyleSheet.flatten(fade.props.style)).toMatchObject({ height: 150 });
    expect(StyleSheet.flatten(fade.props.style).backgroundImage).toContain('rgba(23, 21, 18, 1)');
  });

  // D106 (audit 75): what scrolls dies out before it passes under the tab bar.
  it('lays the veil of the page under the tab bar', async () => {
    await renderProfile();
    expect(screen.getByTestId('profile-tab-veil', { includeHiddenElements: true })).toHaveProp(
      'pointerEvents',
      'none',
    );
  });

  it('no longer asks « homme ou femme »: that lives in Réglages (« Je suis »)', async () => {
    await renderProfile();
    expect(screen.queryByTestId('gender-question')).toBeNull();
    expect(screen.queryByText('Pour s’adresser à toi correctement')).toBeNull();
  });
});

describe('ProfileScreen › statistics', () => {
  it('opens on the week: the hasanat written large, with its source in the same card', async () => {
    await renderProfile();
    const pagesThisWeek = 7;
    const hero = screen.getByTestId('profile-hero');
    expect(within(hero).getByText('Hasanat cette semaine')).toBeOnTheScreen();
    expect(plain(screen.getByTestId('profile-hero-value').props.children)).toBe(
      `≈ ${(pagesThisWeek * FIXTURE_PAGE.letters * 10).toLocaleString('fr-FR').replace(/[  ]/g, ' ')}`,
    );
    expect(
      within(screen.getByTestId('profile-stats')).getByTestId('profile-hasanat-note'),
    ).toHaveTextContent(/Estimation .*Tirmidhî n° 2910.*Allah seul connaît la récompense\./);
  });

  it('names the four other figures of the period in a row, each one a way to follow it', async () => {
    await renderProfile();
    expect(screen.queryByTestId('profile-figure-hasanat')).toBeNull();
    expect(within(screen.getByTestId('profile-figure-verses')).getByText('70')).toBeOnTheScreen();
    expect(within(screen.getByTestId('profile-figure-words')).getByText('700')).toBeOnTheScreen();
    expect(within(screen.getByTestId('profile-figure-pages')).getByText('7')).toBeOnTheScreen();
    // « 95 / Minutes », not « 1 h 35 min / Temps de / lecture » on three lines (audit-az 57).
    const time = screen.getByTestId('profile-figure-readingTime');
    expect(within(time).getByText('95')).toBeOnTheScreen();
    expect(within(time).getByText('Minutes')).toBeOnTheScreen();
    // The four values on one line: each figure starts from its top, never centred on its name.
    for (const metric of ['verses', 'words', 'pages', 'readingTime']) {
      expect(
        StyleSheet.flatten(screen.getByTestId(`profile-figure-${metric}`).props.style),
      ).toMatchObject({ justifyContent: 'flex-start' });
    }
    const verses = screen.getByRole('button', { name: 'Versets, 70' });
    expect(verses).toHaveProp('accessibilityHint', 'Le grand chiffre et les colonnes le suivent');
  });

  it('no longer writes the time in the app under the figures, the hasanat note stays (D97)', async () => {
    await renderProfile();
    expect(screen.queryByTestId('profile-app-time')).toBeNull();
    expect(screen.queryByText(/Temps dans l’appli/)).toBeNull();
    expect(screen.getByTestId('profile-hasanat-note')).toBeOnTheScreen();
  });

  it('reads the times in words, not in abbreviations', async () => {
    await renderProfile();
    expect(
      screen.getByRole('button', { name: 'Temps de lecture, 1 heure 35 minutes' }),
    ).toBeOnTheScreen();
  });

  it('changes every figure with the period', async () => {
    await renderProfile();
    await fireEvent.press(screen.getByRole('radio', { name: 'Jour' }));
    expect(screen.getByText('Hasanat aujourd’hui')).toBeOnTheScreen();
    expect(within(screen.getByTestId('profile-figure-pages')).getByText('3')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Tout' }));
    expect(screen.getByText('Hasanat depuis le début')).toBeOnTheScreen();
    expect(within(screen.getByTestId('profile-figure-pages')).getByText('611')).toBeOnTheScreen();
    expect(screen.getByTestId('profile-chart-summary')).toHaveTextContent(/^Meilleur mois/);
    expect(screen.getByTestId('profile-chart-summary').props.accessibilityLabel).toMatch(
      /^Meilleur mois : /,
    );
  });

  it('says the best day beside the figure, then draws each day, read by VoiceOver', async () => {
    await renderProfile();
    // What the chart shows is said before it (charts.md › Descriptive content), beside the figure
    // it explains (audit-az `05-profil.jpg`): « Meilleur jour », then « lundi, 16 000 ».
    const best = within(screen.getByTestId('profile-hero')).getByTestId('profile-chart-summary');
    expect(within(best).getByText('Meilleur jour')).toBeOnTheScreen();
    expect(plain(within(best).getByTestId('profile-best-value').props.children)).toBe(
      'lundi, 16 000',
    );
    // VoiceOver hears the whole date.
    expect(best).toHaveProp('accessible', true);
    expect(plain(best.props.accessibilityLabel)).toBe('Meilleur jour : lundi 23 novembre, 16 000');
    // The figure, the best day, then the columns, across the whole width.
    const ids = ['profile-hero-value', 'profile-chart-summary', 'profile-chart'];
    const all = screen.container.queryAll(
      (element) => typeof element.props.testID === 'string' && ids.includes(element.props.testID),
    );
    const seen = ids.map((id) => all.findIndex((element) => element.props.testID === id));
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
    expect(
      within(screen.getByTestId('profile-hero-row')).queryByTestId('profile-chart'),
    ).toBeNull();
    expect(screen.getByLabelText(/^lundi 23 novembre, Hasanat : /)).toBeOnTheScreen();
    // The days still to come are not read.
    expect(screen.queryByLabelText(/^jeudi 26 novembre/)).toBeNull();
  });

  it('makes the chosen figure the large one, and the chart follows it', async () => {
    await renderProfile();
    await fireEvent.press(screen.getByRole('button', { name: /^Temps de lecture, / }));
    expect(
      within(screen.getByTestId('profile-hero')).getByText('Temps de lecture cette semaine'),
    ).toBeOnTheScreen();
    expect(screen.getByTestId('profile-hero-value')).toHaveTextContent('1 h 35 min');
    // The hasanat take the place it leaves in the row.
    expect(screen.queryByTestId('profile-figure-readingTime')).toBeNull();
    expect(screen.getByRole('button', { name: /^Hasanat, environ/ })).toBeOnTheScreen();
    await waitFor(() =>
      expect(
        screen.getByLabelText('mercredi 25 novembre, Temps de lecture : 1 heure 10 minutes'),
      ).toBeOnTheScreen(),
    );
    // The source of the estimate stays with the hasanat, still listed in the card.
    expect(screen.getByTestId('profile-hasanat-note')).toBeOnTheScreen();
  });

  it('tells each khatma as the garden it grew, the one in progress first, with its estimated end', async () => {
    await renderProfile();
    expect(screen.getByRole('header', { name: 'Tes jardins' })).toBeOnTheScreen();
    // 597 pages left at the daily goal of 5 pages, 3 already read today.
    expect(
      within(screen.getByTestId('profile-khatma-2')).getByText(
        'Jardin 2 · en cours · fin estimée le 24 mars 2027',
      ),
    ).toBeOnTheScreen();
    expect(screen.getByText(/^Jardin 1 · achevé le 1 sept\. 2026$/)).toBeOnTheScreen();
    expect(
      within(screen.getByTestId('profile-khatma-1')).getByText(/^Khatma 1 · 604 pages/),
    ).toBeOnTheScreen();
  });

  it('gives the source of the estimate once', async () => {
    await renderProfile();
    expect(screen.getAllByText(/Tirmidhî/)).toHaveLength(1);
  });

  it('opens "Mes jardins" from the badges', async () => {
    await renderProfile();
    openGardens.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Mes jardins' }));
    expect(openGardens).toHaveBeenCalledTimes(1);
  });

  it('draws the days as columns of water, the best day and today lit, read one by one by VoiceOver', async () => {
    await renderProfile();
    const column = (date: string) =>
      StyleSheet.flatten(
        screen.getByTestId(`profile-chart-column-${date}`, { includeHiddenElements: true }).props
          .style,
      );
    // Hasanat: Monday is the best day, said beside the figure, lit and glowing (D108).
    expect(column('2026-11-23')).toMatchObject({ opacity: 1 });
    expect(String(column('2026-11-23').boxShadow)).toMatch(/^0px 0px /);
    // Today lit, without the glow of the best.
    expect(column('2026-11-25')).toMatchObject({ opacity: 1 });
    expect(column('2026-11-25').boxShadow).toBeUndefined();
    expect(String(column('2026-11-25').backgroundImage)).toMatch(/^linear-gradient\(180deg, /);
    // Reading time: today is the best, Monday pales.
    await fireEvent.press(screen.getByRole('button', { name: /^Temps de lecture, / }));
    await waitFor(() => expect(column('2026-11-23').opacity).toBeLessThan(1));
  });

  it('shows the badge earned, the garden in progress and the next level kept a surprise', async () => {
    await renderProfile();
    expect(
      screen.getByLabelText('Badge de la khatma 1, Cour à fontaine, obtenu le 1 septembre 2026'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText(/^Oasis, en cours, /)).toBeOnTheScreen();
    // No hizb of the new garden yet: « En cours », never « 0 hizb sur 60 » (D90).
    expect(within(screen.getByTestId('profile-badges')).getByText('En cours')).toBeOnTheScreen();
    expect(within(screen.getByTestId('profile-badges')).queryByText(/^0 hizb/)).toBeNull();
    expect(screen.getByLabelText('Niveau 3, à venir')).toBeOnTheScreen();
    // The garden to come is never named.
    expect(screen.queryByText('Verger au bord de l’eau')).toBeNull();
  });

  it('shares the badge earned as a picture, from the "Partager" under it', async () => {
    await renderProfile();
    expect(screen.getAllByRole('button', { name: /^Partager le badge/ })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Partager le badge de la khatma 1' }));
    expect(
      await screen.findByText('Khatma n°1 terminée', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  });

  it('lets the person hide their level from friends, and says what they see', async () => {
    await renderProfile();
    expect(screen.getByText('Tes proches voient ton niveau et tes badges.')).toBeOnTheScreen();
    await fireEvent(screen.getByTestId('profile-show-level-switch'), 'valueChange', false);
    expect(screen.getByText('Ton niveau et tes badges restent pour toi.')).toBeOnTheScreen();
  });

  it('says what will be counted, without a zero, before anything is read', async () => {
    await renderProfile({ empty: true });
    expect(screen.getByText('Ta première page t’attend')).toBeOnTheScreen();
    expect(screen.queryByTestId('profile-hero')).toBeNull();
    expect(screen.queryByTestId('profile-period')).toBeNull();
    // The bare garden under its sky.
    expect(
      within(screen.getByTestId('profile-sky')).getByTestId('garden-scene', {
        includeHiddenElements: true,
      }),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/hizb/)).toBeNull();
  });

  it('gives a blank profile its next step: the button that opens the reader', async () => {
    await renderProfile({ empty: true });
    // The home's name for a person who has read nothing (owner, 4 December 2026).
    await fireEvent.press(screen.getByRole('button', { name: 'Commencer page 1' }));
    expect(read).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Lire et arroser' })).toBeNull();
  });

  it('says « Reprendre page N » on a blank profile once the reader was opened', async () => {
    await renderProfile({ empty: true, lastOpenedPage: 245 });
    await fireEvent.press(screen.getByRole('button', { name: 'Reprendre page 245' }));
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('says it in English', async () => {
    await renderProfile({ empty: true, language: 'en' });
    expect(screen.getByRole('button', { name: 'Start on page 1' })).toBeOnTheScreen();
  });

  it('is written in Arabic, mirrored, with Western digits', async () => {
    setDeviceConditions({ rightToLeft: true });
    await renderProfile({ language: 'ar' });
    expect(screen.getByText('الحسنات هذا الأسبوع')).toBeOnTheScreen();
    expect(screen.getByTestId('profile-hasanat-note')).toHaveTextContent(/الترمذي، رقم 2910/);
    expect(screen.getByTestId('profile-hero-value')).toHaveTextContent(/^\u200f≈\s28[,٬]000$/);
    expect(directionDependentStyles(screen.getByTestId('profile'))).toEqual([]);
  });
});

describe('ProfileScreen › settings behind one button', () => {
  it('lists no setting itself: the round button over the sky opens the settings', async () => {
    await renderProfile();
    expect(screen.queryByTestId('language')).toBeNull();
    expect(screen.queryByRole('adjustable', { name: 'Pages par jour' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Réglages' }));
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it('keeps the button on a blank profile', async () => {
    await renderProfile({ empty: true });
    expect(screen.getByRole('button', { name: 'Réglages' })).toBeOnTheScreen();
  });

  it('says first, above the statistics, what data could not be read back, until it is read', async () => {
    await renderProfile({ dataResetNotice: 'journal' });
    expect(screen.getByRole('header', { name: 'À savoir' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('dismiss-data-reset-notice'));
    await waitFor(() => expect(screen.queryByRole('header', { name: 'À savoir' })).toBeNull());
  });
});

describe.each(APPEARANCES_AND_DIRECTIONS)('ProfileScreen in %o', (conditions) => {
  it.each([false, true])('renders, empty: %s, with no left or right of its own', async (empty) => {
    setDeviceConditions(conditions);
    await renderProfile({ empty, language: conditions.rightToLeft ? 'ar' : 'fr' });
    expect(directionDependentStyles(screen.getByTestId('profile'))).toEqual([]);
  });
});

describe('ProfileScreen on an iPhone', () => {
  it('gives every SwiftUI control a host', async () => {
    await renderWithStore(<ProfileHarness />, {
      onIOS: true,
      settings: { onboardingCompleted: true },
      journal: readingJournal,
      timeSpent: readingTime,
    });
    expect(await screen.findByTestId('profile-hero')).toBeOnTheScreen();
    expect(swiftUIViewsWithoutHost()).toEqual([]);
  });
});
