import { fireEvent, render, screen, within } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { StyleSheet } from 'react-native';

import { HIZB_PAGE_RANGES } from '@/domain/khatm/__fixtures__/hizb-page-ranges';
import {
  buildCompletedKhatmas,
  day,
  pageRange,
  readPages,
} from '@/domain/khatm/__fixtures__/journal-builders';
import { getProgression } from '@/domain/levels';
import { previewGardenState } from '@/features/garden';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { glassTones, pieceSizes, stateOpacity, textStyles } from '@/ui';
import { palette } from '@/ui/tokens';
import { currentStatusBarStyle } from '@/ui/status-bar-style';
import {
  APPEARANCES_AND_DIRECTIONS,
  directionDependentStyles,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
} from '@/ui/test-support/environment';

import { BadgeShelf, badgeButtonStyle } from '../badge-shelf';
import { FriendLevelSection } from '../friend-level-section';
import { GardenViewerScreen } from '../garden-viewer-screen';
import { cardWordsWidth } from '../garden-path';
import { celebrationOf, ownGardenView, ownShelf } from '../gardens-model';
import { KhatmaCelebrationScreen } from '../khatma-celebration-screen';
import { MyGardensScreen } from '../my-gardens-screen';

// D162: a level garden's 3D model, there at once (src/data/garden-art downloads it on a phone).
jest.mock('@/data/garden-art', () => ({
  ...jest.requireActual<object>('@/data/garden-art'),
  loadGardenModelFiles: jest.fn(async (level: number) => ({
    level,
    modelKey: `level-${level}-model-test`,
    modelBytes: async () => new ArrayBuffer(4),
  })),
  installedGardenArtFiles: jest.fn(async () => null),
}));

jest.mock('expo-haptics', () => ({
  ...jest.requireActual('expo-haptics'),
  notificationAsync: jest.fn(() => Promise.resolve()),
}));

afterEach(resetDeviceConditions);

const START = day('2026-03-01');
const oneKhatmaThenNine = readPages(
  buildCompletedKhatmas(1, START, 10),
  2,
  pageRange(1, 91),
  day('2026-04-01'),
);
const progression = getProgression(oneKhatmaThenNine, HIZB_PAGE_RANGES);

describe('the khatma celebration', () => {
  const celebration = celebrationOf(
    getProgression(buildCompletedKhatmas(1, START, 10), HIZB_PAGE_RANGES).completed[0]!,
  );

  async function show(language: 'fr' | 'en' | 'ar' = 'fr') {
    await showLanguage(language);
    const onSeeGarden = jest.fn();
    const onClose = jest.fn();
    await render(
      <KhatmaCelebrationScreen
        celebration={celebration}
        onSeeGarden={onSeeGarden}
        onClose={onClose}
      />,
    );
    return { onSeeGarden, onClose };
  }

  // Audit defect 35 (D105): the sky of the celebration is violet at the top, by day and by night
  // (D91), whatever the phone's appearance; without a wish the time and the battery follow the
  // phone and are dark over the violet, 1.9:1.
  it('asks for light status bar text, over its violet sky, whatever the phone shows', async () => {
    await show();
    expect(currentStatusBarStyle('celebration')).toBe('light');
  });

  it('shows the badge, the invocation, the numbers and the new garden', async () => {
    await show();
    expect(screen.getByLabelText('Badge de la khatma 1, Cour à fontaine')).toBeOnTheScreen();
    expect(screen.getByText('Khatma terminée')).toBeOnTheScreen();
    expect(screen.getByText('تقبّل الله منك')).toBeOnTheScreen();
    expect(screen.getByText('Qu’Allah l’accepte de toi.')).toBeOnTheScreen();
    expect(screen.getByLabelText('60 hizb, 604 pages, 7 jours')).toBeOnTheScreen();
    expect(screen.getByText('Ton nouveau jardin t’attend')).toBeOnTheScreen();
    expect(screen.getByText('Niveau 2 · Oasis, sur une terre nue')).toBeOnTheScreen();
  });

  it('lays the title as the screen’s header, the figures on the sky, and the action on the next garden’s card (D91)', async () => {
    await show();
    expect(screen.getByRole('header', { name: 'Khatma terminée' })).toBeOnTheScreen();
    const next = screen.getByTestId('khatma-celebration-next');
    expect(within(next).getByRole('button', { name: 'Voir mon nouveau jardin' })).toBeOnTheScreen();
    expect(screen.getByTestId('khatma-celebration-close')).toBeOnTheScreen();
  });

  // Bug 1 of the review of 6 December 2026: on a 375 × 667 phone (and 320 × 568, or at a large
  // text size) the button was under the bottom of the screen and the page did not scroll.
  it('keeps « Voir mon nouveau jardin » reachable: the page scrolls when it is taller than the screen', async () => {
    await show();
    const page = screen.getByTestId('khatma-celebration-scroll');
    expect(page.type).toBe('RCTScrollView');
    // As tall as the screen at least, so that a tall phone lays it out as before.
    expect(StyleSheet.flatten(page.props.contentContainerStyle)).toMatchObject({ flexGrow: 1 });
    // It only moves when there is more to see (scroll-views.md › Best practices).
    expect(page.props.alwaysBounceVertical).toBe(false);
    expect(within(page).getByRole('button', { name: 'Voir mon nouveau jardin' })).toBeOnTheScreen();
  });

  // Audit A to Z, defect 38 (D110): the invocation in the deep gold made for a sky (goldOnSky,
  // 5.4:1 on the sunset), not the ornament's gold (4.2:1).
  it('writes the invocation in the gold made for a sky', async () => {
    await show();
    expect(styleOf(screen.getByText('تقبّل الله منك')).color).toBe(palette.goldOnSky.light);
  });

  // Audit A to Z, defect 37 (D110): « Partager » in the night's glass, with its light words, like
  // the close button beside it: it no longer looks switched off on the sunset.
  it('draws « Partager » in the glass of the night, with its light words and symbol', async () => {
    await show();
    const share = screen.getByTestId('khatma-celebration-share');
    expect(share).toHaveProp('accessibilityLabel', 'Partager le badge de la khatma 1');
    expect(styleOf(within(share).getByText('Partager')).color).toBe(glassTones.night.ink);
  });

  // Audit A to Z, defect 36 (D110): the next garden's picture is small, so that its two lines of
  // words fit beside it without a word alone on a line.
  it('gives the next garden’s picture a small fixed width, and its detail the footnote size', async () => {
    await show();
    const picture = screen.getByTestId('khatma-celebration-next-picture');
    expect(styleOf(picture).width).toBe(pieceSizes.khatmaNextPicture);
    expect(styleOf(screen.getByText('Niveau 2 · Oasis, sur une terre nue')).fontSize).toBe(
      textStyles.footnote.fontSize,
    );
  });

  it('marks the moment with a success haptic', async () => {
    jest.mocked(Haptics.notificationAsync).mockClear();
    // The celebration of the earlier tests of this file was felt a moment ago: the feedback waits
    // two seconds before it plays the same event again, so the clock moves on.
    const now = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(now + 10_000);
    await show();
    clock.mockRestore();
    expect(Haptics.notificationAsync).toHaveBeenCalledWith(
      Haptics.NotificationFeedbackType.Success,
    );
  });

  it('leads to the new garden, or closes', async () => {
    const { onSeeGarden, onClose } = await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Voir mon nouveau jardin' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fermer' }));
    expect(onSeeGarden).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('draws no petals and still shows everything when motion is reduced', async () => {
    setDeviceConditions({ reducedMotion: true });
    await show();
    expect(await screen.findByText('Khatma terminée')).toBeOnTheScreen();
  });

  it('is written in Arabic without repeating the invocation, mirrored', async () => {
    setDeviceConditions({ rightToLeft: true });
    await show('ar');
    expect(screen.getByText('تمّت الختمة')).toBeOnTheScreen();
    expect(screen.getAllByText('تقبّل الله منك')).toHaveLength(1);
    expect(directionDependentStyles(screen.getByTestId('khatma-celebration'))).toEqual([]);
  });

  it('beyond the last garden, says the same garden grows anew', async () => {
    const last = getProgression(buildCompletedKhatmas(7, START, 30), HIZB_PAGE_RANGES)
      .completed[6]!;
    await showLanguage('fr');
    await render(
      <KhatmaCelebrationScreen
        celebration={celebrationOf(last)}
        onSeeGarden={jest.fn()}
        onClose={jest.fn()}
      />,
    );
    expect(
      screen.getByText('Un nouveau jardin, Jardin de nuit, sur une terre nue'),
    ).toBeOnTheScreen();
  });
});

describe('"Mes jardins"', () => {
  it('never leaves « le » alone at the end of a line: it is bound to the whole date (D97)', async () => {
    await showLanguage('fr');
    await render(<MyGardensScreen progression={progression} garden={null} />);
    const detail = screen.getByText(/^Khatma 1, le/, { normalizer: (text) => text });
    // Raw text: « le », a no-break space, then the date, itself unbreakable.
    expect(detail.props.children).toBe('Khatma 1, le\u00a07\u00a0mars\u00a02026');
  });

  it('shows the earned garden, the one in progress, and the gardens to come as secret rows (D109)', async () => {
    await showLanguage('fr');
    await render(<MyGardensScreen progression={progression} garden={null} />);
    expect(
      screen.getByLabelText('Jardin 1, Cour à fontaine, Achevé, Khatma 1, le 7 mars 2026'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Jardin 2, Oasis, 9 hizb sur 60')).toBeOnTheScreen();
    const ordinals = ['deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième'];
    for (let level = 3; level <= 7; level += 1) {
      const ordinal = ordinals[level - 3];
      expect(
        screen.getByLabelText(
          `Jardin ${level}, encore secret. Il s’ouvre après ta ${ordinal} khatma.`,
        ),
      ).toBeOnTheScreen();
      expect(screen.getByText(`Après ta ${ordinal} khatma`)).toBeOnTheScreen();
    }
    // Their names stay secret, and no « À venir » label: the row says how to open each.
    expect(screen.queryByText('À venir')).toBeNull();
    for (const secret of ['Verger au bord de l’eau', 'Jardin de nuit', 'Cerisiers en fleurs']) {
      expect(screen.queryByText(secret)).toBeNull();
    }
    expect(screen.queryByTestId('my-gardens-last')).toBeNull();
  });

  it('lays the seven hours across each card and carries the garden in progress on the fil d’eau (step 6)', async () => {
    await showLanguage('fr');
    await render(<MyGardensScreen progression={progression} garden={null} />);
    const thread = screen.getByTestId('my-gardens-level-2-thread', { includeHiddenElements: true });
    expect(thread.props.accessibilityRole).toBe('progressbar');
    expect(thread.props.accessibilityValue).toMatchObject({ min: 0, max: 60, now: 9 });
    // Only the garden in progress has one.
    expect(screen.queryByTestId('my-gardens-level-1-thread')).toBeNull();
    const card = screen.getByLabelText('Jardin 2, Oasis, 9 hizb sur 60');
    expect(String(StyleSheet.flatten(card.props.style).backgroundImage)).toMatch(
      /^linear-gradient\(120deg, /,
    );
  });

  // Bug 14 of the review of 6 December 2026: « Khatma 1, le 6 novembre 2026 » lay on the picture
  // at 375 points and touched it at 393. The words stop before the picture, whatever the width,
  // and wrap under themselves.
  it('keeps the words of a card off its picture', async () => {
    expect(cardWordsWidth(440)).toBe(pieceSizes.gardenPath.wordsWidth);
    expect(cardWordsWidth(393)).toBe(213);
    expect(cardWordsWidth(375)).toBe(195);
    expect(cardWordsWidth(320)).toBe(140);
    setDeviceConditions();
    await showLanguage('fr');
    await render(<MyGardensScreen progression={progression} garden={null} />);
    // The test window is 390 points wide.
    expect(
      StyleSheet.flatten(screen.getByTestId('my-gardens-level-1-words').props.style),
    ).toMatchObject({ maxWidth: cardWordsWidth(390) });
  });

  it('says more gardens will come once the last one is reached', async () => {
    await showLanguage('fr');
    const atTheTop = getProgression(buildCompletedKhatmas(6, START, 30), HIZB_PAGE_RANGES);
    await render(<MyGardensScreen progression={atTheTop} garden={null} />);
    expect(screen.getByTestId('my-gardens-last')).toBeOnTheScreen();
  });

  it.each(APPEARANCES_AND_DIRECTIONS)(
    'lays out without physical sides (%o)',
    async (conditions) => {
      setDeviceConditions(conditions);
      await showLanguage(conditions.rightToLeft ? 'ar' : 'fr');
      await render(<MyGardensScreen progression={progression} garden={null} />);
      expect(directionDependentStyles(screen.getByTestId('my-gardens'))).toEqual([]);
    },
  );
});

describe('the badge shelf', () => {
  it('shares its width while it holds three places or fewer', async () => {
    await showLanguage('fr');
    await render(<BadgeShelf items={ownShelf(progression)} testID="shelf" />);
    expect(screen.queryByTestId('shelf-scroll')).toBeNull();
  });

  it('reads each place as one sentence, in English too', async () => {
    await showLanguage('en');
    await render(<BadgeShelf items={ownShelf(progression)} testID="shelf" />);
    expect(
      screen.getByLabelText('Khatma 1 badge, Fountain Courtyard, earned on March 7, 2026'),
    ).toBeOnTheScreen();
    expect(screen.getByLabelText('Oasis, in progress, 9 hizb of 60')).toBeOnTheScreen();
    // What grows, said under the garden growing (ui-award profile.jpg, D95).
    expect(screen.getByText('9 hizb of 60')).toBeOnTheScreen();
    expect(screen.getByLabelText('Level 3, coming up')).toBeOnTheScreen();
  });

  it('scrolls sideways once there are more than three places', async () => {
    await showLanguage('fr');
    const many = getProgression(buildCompletedKhatmas(4, START, 30), HIZB_PAGE_RANGES);
    await render(<BadgeShelf items={ownShelf(many)} testID="shelf" />);
    expect(screen.getByTestId('shelf-scroll')).toBeOnTheScreen();
    expect(screen.getAllByLabelText(/^Badge de la khatma/)).toHaveLength(4);
  });
});

describe('a friend’s level', () => {
  const badges = [
    { userId: 'f', khatmNumber: 1, completedOn: day('2026-02-02') },
    { userId: 'f', khatmNumber: 2, completedOn: day('2026-08-30') },
  ];
  const shared = {
    level: 3,
    badgeCount: 2,
    badges,
    wordsRead: 1,
    versesRead: 1,
    hasanatEstimate: 10,
  };

  it('shows their level and garden, their badges with dates, and the garden in progress', async () => {
    await showLanguage('fr');
    await render(<FriendLevelSection level={shared} hizbCompleted={18} />);
    expect(screen.getByLabelText('Niveau 3, Verger au bord de l’eau')).toBeOnTheScreen();
    expect(screen.getByText('2 khatmas terminées')).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Badge de la khatma 2, Oasis, obtenu le 30 août 2026'),
    ).toBeOnTheScreen();
    expect(
      screen.getByLabelText('Verger au bord de l’eau, en cours, 18 hizb sur 60'),
    ).toBeOnTheScreen();
    // What comes next in someone else's path is not shown.
    expect(screen.queryByLabelText(/à venir/)).toBeNull();
  });

  // Review of 6 December 2026, bug 16: « Their gardens » under « His Reading » on the same page.
  it('says whose gardens they are as the page says whose reading it is', async () => {
    await showLanguage('en');
    await render(<FriendLevelSection level={shared} hizbCompleted={18} gender="male" />);
    expect(screen.getByText('His Gardens')).toBeOnTheScreen();
    await showLanguage('ar');
    await render(<FriendLevelSection level={shared} hizbCompleted={18} gender="female" />);
    expect(screen.getByText('حدائقها')).toBeOnTheScreen();
    await render(<FriendLevelSection level={shared} hizbCompleted={18} gender={null} />);
    expect(screen.getByText('الحدائق')).toBeOnTheScreen();
  });

  it('shows nothing when the friend hides their level', async () => {
    await showLanguage('fr');
    await render(<FriendLevelSection level={null} hizbCompleted={18} />);
    expect(screen.queryByTestId('friend-level-section')).toBeNull();
  });
});

describe('a badge opens its garden (owner, 28 November 2026)', () => {
  it('is a button: its sentence, the hint « Ouvrir le jardin », and what it opens', async () => {
    await showLanguage('fr');
    const onOpen = jest.fn();
    await render(<BadgeShelf items={ownShelf(progression)} onOpen={onOpen} testID="shelf" />);
    const earned = screen.getByRole('button', { name: /^Badge de la khatma 1/ });
    expect(earned).toHaveProp('accessibilityHint', 'Ouvrir le jardin');
    await fireEvent.press(earned);
    expect(onOpen).toHaveBeenLastCalledWith({ kind: 'khatma', khatm: 1 });
    await fireEvent.press(screen.getByRole('button', { name: 'Oasis, en cours, 9 hizb sur 60' }));
    expect(onOpen).toHaveBeenLastCalledWith({ kind: 'current' });
    // A level to come has no garden yet: not a button.
    expect(screen.queryByRole('button', { name: 'Niveau 3, à venir' })).toBeNull();
  });

  it('shows that it is pressed (buttons.md › Best practices)', () => {
    expect(StyleSheet.flatten(badgeButtonStyle({ pressed: true }))).toMatchObject({
      opacity: stateOpacity.pressed,
    });
    expect(StyleSheet.flatten(badgeButtonStyle({ pressed: false }))?.opacity).toBeUndefined();
  });

  it('on a friend’s shelf, opens their khatmas and their garden, never a hidden one', async () => {
    await showLanguage('fr');
    const onOpen = jest.fn();
    const shared = {
      level: 3,
      badgeCount: 1,
      badges: [{ userId: 'f', khatmNumber: 1, completedOn: day('2026-02-02') }],
      wordsRead: 1,
      versesRead: 1,
      hasanatEstimate: 10,
    };
    const { rerender } = await render(
      <FriendLevelSection level={shared} hizbCompleted={18} onOpen={onOpen} />,
    );
    await fireEvent.press(screen.getByRole('button', { name: /^Badge de la khatma 1/ }));
    expect(onOpen).toHaveBeenLastCalledWith({ kind: 'khatma', khatm: 1 });
    expect(screen.getByRole('button', { name: /en cours, 18 hizb sur 60$/ })).toBeOnTheScreen();
    await rerender(<FriendLevelSection level={shared} hizbCompleted={null} onOpen={onOpen} />);
    expect(screen.queryByRole('button', { name: /en cours/ })).toBeNull();
  });
});

describe('the garden viewer', () => {
  it('shows a completed khatma’s garden whole, with its khatma and its day', async () => {
    await showLanguage('fr');
    const view = ownGardenView(progression, null, { kind: 'khatma', khatm: 1 });
    await render(<GardenViewerScreen view={view} />);
    expect(screen.getByText('Jardin terminé')).toBeOnTheScreen();
    expect(screen.getByTestId('garden-viewer-caption')).toHaveTextContent(/^Khatma 1, le /);
    expect(screen.getByTestId('garden-viewer-3d').props.accessibilityLabel).toMatch(/complet/);
  });

  it('shows the garden in progress as it is now, never filled', async () => {
    await showLanguage('fr');
    const now = previewGardenState({ hizbCompleted: 9 });
    const view = ownGardenView(progression, now, { kind: 'current' });
    await render(<GardenViewerScreen view={view} />);
    expect(screen.getByText('Jardin en cours')).toBeOnTheScreen();
    expect(screen.getByTestId('garden-viewer-caption')).toHaveTextContent('9 hizb sur 60');
    expect((await screen.findByTestId('garden-viewer-3d')).props.accessibilityLabel).toMatch(
      /^Jardin, 9 hizb sur 60/,
    );
  });

  it('says that the new garden waits for its first page, as the profile card does', async () => {
    await showLanguage('fr');
    const fresh = getProgression([], HIZB_PAGE_RANGES);
    await render(<GardenViewerScreen view={ownGardenView(fresh, null, { kind: 'current' })} />);
    expect(screen.getByTestId('garden-viewer-caption')).toHaveTextContent(
      'Ta prochaine page le fera pousser',
    );
  });

  it('says so calmly when there is no garden to show', async () => {
    await showLanguage('fr');
    await render(<GardenViewerScreen view={null} />);
    expect(screen.getByText('Ce jardin n’est pas à voir')).toBeOnTheScreen();
    expect(screen.getByText(/Il n’est pas partagé pour le moment/)).toBeOnTheScreen();
    expect(screen.queryByTestId('garden-viewer-3d')).toBeNull();
  });

  it('says whose khatma it is when a friend’s garden is shown', async () => {
    await showLanguage('fr');
    const view = ownGardenView(progression, null, { kind: 'khatma', khatm: 1 });
    await render(<GardenViewerScreen view={view} ownerName="Mostapha" />);
    expect(screen.getByTestId('garden-viewer-caption')).toHaveTextContent(
      /^Khatma 1 de Mostapha, terminée le /,
    );
  });

  it('says whose garden in progress it is, with its hizb', async () => {
    await showLanguage('fr');
    const now = previewGardenState({ hizbCompleted: 9 });
    const view = ownGardenView(progression, now, { kind: 'current' });
    await render(<GardenViewerScreen view={view} ownerName="Mostapha" />);
    expect(screen.getByTestId('garden-viewer-caption')).toHaveTextContent(
      'Le jardin en cours de Mostapha : 9 hizb sur 60.',
    );
  });
});
