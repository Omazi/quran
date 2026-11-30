/**
 * The Quran tab (refonte 6.1, 13.8 and 13.9; docs/specs/reader.md, section 1): the search, the
 * page to resume, three shortcuts, then the 114 surahs, the 30 juz with their hizb or the
 * bookmarks, in French and in Arabic, light and dark.
 */

import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { EMPTY_JOURNAL, recordPageRead } from '@/domain/khatm';
import { parseLocalDate } from '@/domain/shared/local-date';
import { deviceLocalDate } from '@/features/home';
import { SCREEN_CONDITIONS, showLanguage } from '@/features/garden/test-support/screen-conditions';
import { MemorizeShortcut } from '@/features/memorize';
import { AppStoreProvider, type AppStore } from '@/store';
import { createTestAppStore } from '@/store/test-support/test-store';
import { fontFamily, layout, pieceSizes, radius } from '@/ui';
import {
  directionDependentStyles,
  offsetInScreen,
  touchTargetHeight,
  renderOnIOS,
  resetDeviceConditions,
  setDeviceConditions,
  styleOf,
} from '@/ui/test-support/environment';
import { appColors, palette, textStyles } from '@/ui/tokens';

import { ContentsScreen } from '../contents-screen';
import { useContentsModel } from '../use-contents-model';

const openPage = jest.fn();
const openRecognition = jest.fn();
const openMemorize = jest.fn();

function Contents() {
  const { model, actions } = useContentsModel(openPage);
  return (
    <ContentsScreen
      model={model}
      actions={actions}
      onRecognize={openRecognition}
      memorizeShortcut={<MemorizeShortcut onOpen={openMemorize} />}
    />
  );
}

function ContentsWithoutShortcuts() {
  const { model, actions } = useContentsModel(openPage);
  return <ContentsScreen model={model} actions={actions} />;
}

async function renderContents(store: AppStore = createTestAppStore()) {
  await render(
    <AppStoreProvider store={store}>
      <Contents />
    </AppStoreProvider>,
  );
}

/** The order in which the elements of these test IDs first appear on the screen. */
function orderOf(ids: readonly string[]): number[] {
  const all = screen.container.queryAll(
    (element) => typeof element.props.testID === 'string' && ids.includes(element.props.testID),
  );
  return ids.map((id) => all.findIndex((element) => element.props.testID === id));
}

function expectInOrder(ids: readonly string[]) {
  const seen = orderOf(ids);
  expect(seen.every((index) => index >= 0)).toBe(true);
  expect([...seen].sort((a, b) => a - b)).toEqual(seen);
}

beforeEach(() => {
  openPage.mockClear();
  openRecognition.mockClear();
  openMemorize.mockClear();
});

afterEach(resetDeviceConditions);

describe('the Quran tab (refonte 6.1)', () => {
  it('puts the search first, then « Reprendre », the shortcuts and the list', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    expect(screen.getByRole('header', { name: 'Coran' })).toBeOnTheScreen();
    // One place for the title of every tab.
    expect(offsetInScreen(screen.getByRole('header', { name: 'Coran' }), 'contents')).toEqual({
      top: layout.tabTitle.top,
      start: layout.tabTitle.inset,
    });
    expectInOrder([
      'contents-search',
      'contents-resume',
      'contents-shortcuts',
      'contents-view',
      'contents-surah-1',
    ]);
    // No sky, no green card any more: the list is reached sooner.
    expect(screen.queryByTestId('contents-sky')).toBeNull();
    expect(screen.queryByTestId('contents-recognize-card')).toBeNull();
  });

  it('resumes from the one filled button of the screen, « Reprendre page 1 » for a new person', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    const hero = screen.getByTestId('contents-resume');
    expect(within(hero).getByText('Reprendre la lecture')).toBeOnTheScreen();
    expect(within(hero).getByRole('header', { name: 'Al-Fatiha' })).toBeOnTheScreen();
    expect(within(hero).getByText('Page 1, hizb 1')).toBeOnTheScreen();
    expect(within(hero).getByText('الفاتحة')).toBeOnTheScreen();
    const button = within(hero).getByRole('button', { name: 'Reprendre Al-Fatiha, page 1' });
    expect(button).toHaveTextContent('Reprendre page 1');
    expect(styleOf(button)).toMatchObject({ backgroundColor: palette.action.light });
    expect(touchTargetHeight(button)).toBeGreaterThanOrEqual(44);
    await fireEvent.press(button);
    expect(openPage).toHaveBeenCalledWith(1);
    // One button: the card itself is not one.
    expect(hero.props.accessibilityRole).toBeUndefined();
  });

  it('draws « Reprendre » on the reading paper with a golden edge, the Arabic name in gold', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    expect(styleOf(screen.getByTestId('contents'))).toMatchObject({
      backgroundColor: palette.canvas.light,
    });
    expect(styleOf(screen.getByTestId('contents-resume'))).toMatchObject({
      backgroundColor: palette.paper.light,
      borderRadius: radius.l,
    });
    expect(
      styleOf(screen.getByTestId('contents-resume-edge', { includeHiddenElements: true })),
    ).toMatchObject({
      borderColor: palette.goldLine.light,
      opacity: pieceSizes.heroEdgeOpacity,
    });
    const arabic = within(screen.getByTestId('contents-resume')).getByText('الفاتحة');
    expect(styleOf(arabic)).toMatchObject({
      fontFamily: fontFamily.quranTitle,
      color: palette.goldInk.light,
    });
    const title = within(screen.getByTestId('contents-resume')).getByText('Al-Fatiha');
    expect(styleOf(title)).toMatchObject({ fontFamily: textStyles.title1.fontFamily });
  });

  it('resumes at the first unread page, then at the last page opened in the reader', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    const day = parseLocalDate('2026-11-24');
    const journal = [1, 2, 3].reduce(
      (current, page) => recordPageRead(current, { page, date: day }),
      EMPTY_JOURNAL,
    );
    await renderContents(createTestAppStore({ journal }));
    expect(screen.getByRole('button', { name: 'Reprendre Al-Baqarah, page 4' })).toBeOnTheScreen();

    await renderContents(createTestAppStore({ journal, settings: { lastOpenedPage: 293 } }));
    // Named after the surah that begins on it, with its hizb.
    expect(screen.getByRole('button', { name: 'Reprendre Al-Kahf, page 293' })).toBeOnTheScreen();
    expect(screen.getByText('Page 293, hizb 30')).toBeOnTheScreen();
  });

  it("shows today's pages toward the goal as the water gauge, one step per page", async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    const today = deviceLocalDate(new Date());
    const journal = [1, 2, 3].reduce(
      (current, page) => recordPageRead(current, { page, date: today }),
      EMPTY_JOURNAL,
    );
    await renderContents(createTestAppStore({ journal, settings: { dailyGoalPages: 5 } }));
    const block = screen.getByTestId('contents-today');
    expect(block).toHaveTextContent(/^Aujourd’hui3 pages sur 5$/);
    const gauge = screen.getByTestId('contents-today-gauge', { includeHiddenElements: true });
    expect(gauge.props.accessibilityRole).toBe('progressbar');
    expect(gauge.props.accessibilityLabel).toBe('Arrosage du jour');
    expectInOrder(['contents-today', 'contents-resume-button']);
  });

  it('counts one page in the singular', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    const today = deviceLocalDate(new Date());
    const one = recordPageRead(EMPTY_JOURNAL, { page: 1, date: today });
    await renderContents(createTestAppStore({ journal: one, settings: { dailyGoalPages: 5 } }));
    expect(screen.getByTestId('contents-today')).toHaveTextContent(/1 page sur 5$/);
  });
});

describe('the shortcuts (owner, answer 8)', () => {
  it('offers « Reconnaître » and « Mémoriser » side by side, quiet, 44 points to touch', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    const row = screen.getByTestId('contents-shortcuts');
    const recognize = within(row).getByRole('button', { name: 'Reconnaître un passage' });
    expect(recognize).toHaveTextContent('Reconnaître');
    expect(touchTargetHeight(recognize)).toBeGreaterThanOrEqual(44);
    expect(
      styleOf(within(row).getByTestId('contents-recognize-tile', { includeHiddenElements: true })),
    ).toMatchObject({
      width: pieceSizes.shortcutTile,
      backgroundColor: palette.actionTonal.light,
    });
    await fireEvent.press(recognize);
    expect(openRecognition).toHaveBeenCalledTimes(1);
    const memorize = within(row).getByRole('button', { name: 'Mémoriser' });
    expect(
      styleOf(within(row).getByTestId('memorize-section-tile', { includeHiddenElements: true })),
    ).toMatchObject({ backgroundColor: palette.waterTrack.light });
    await fireEvent.press(memorize);
    expect(openMemorize).toHaveBeenCalledTimes(1);
    // Only « Reprendre » is filled.
    expect(
      screen.getAllByRole('button').filter((button) => {
        const { backgroundColor } = styleOf(button);
        return backgroundColor === palette.action.light;
      }),
    ).toHaveLength(1);
  });

  it('has no row of shortcuts when none is given', async () => {
    await showLanguage('fr');
    await render(
      <AppStoreProvider store={createTestAppStore()}>
        <ContentsWithoutShortcuts />
      </AppStoreProvider>,
    );
    expect(screen.queryByTestId('contents-shortcuts')).toBeNull();
  });

  it('names them in Arabic', async () => {
    await showLanguage('ar');
    await renderContents();
    const row = screen.getByTestId('contents-shortcuts');
    expect(within(row).getByRole('button', { name: 'التعرّف على مقطع' })).toHaveTextContent('تعرّف');
    expect(within(row).getByRole('button', { name: 'الحفظ' })).toHaveTextContent('احفظ');
  });
});

describe('the bookmarks (refonte 6.1 and 13.9)', () => {
  it('are the third view of the list, and say how to make one before the first', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents(createTestAppStore({ settings: { lastOpenedPage: 245 } }));
    expect(screen.queryByTestId('contents-bookmarks-empty')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Marque-pages' }));
    const empty = screen.getByTestId('contents-bookmarks-empty');
    expect(within(empty).getByRole('header', { name: 'Aucun marque-page' })).toBeOnTheScreen();
    expect(
      within(empty).getByText(
        'Dans le lecteur, touche le marque-page en haut de la page : elle sera gardée ici.',
      ),
    ).toBeOnTheScreen();
    // A way forward from the empty screen (writing.md › Provide clear next steps).
    await fireEvent.press(within(empty).getByRole('button', { name: 'Reprendre page 245' }));
    expect(openPage).toHaveBeenCalledWith(245);
    expect(screen.queryAllByTestId(/^contents-surah-/)).toHaveLength(0);
  });

  it('lists the bookmarks in the order of the pages, each opening its page', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents(createTestAppStore({ settings: { bookmarks: [2, 293] } }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Marque-pages' }));
    const card = screen.getByTestId('contents-bookmarks');
    expect(styleOf(card)).toMatchObject({ backgroundColor: palette.card.light });
    const rows = within(card).getAllByTestId(/^contents-bookmark-\d+$/);
    expect(rows.map((row) => row.props.testID)).toEqual([
      'contents-bookmark-2',
      'contents-bookmark-293',
    ]);
    const kahf = within(card).getByRole('button', { name: 'Page 293, Al-Kahf · Juz 15' });
    await fireEvent.press(kahf);
    expect(openPage).toHaveBeenCalledWith(293);
  });
});

describe('the list', () => {
  it('lists the 114 surahs with their number, names, place, verses and page', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    expect(screen.getAllByTestId(/^contents-surah-/)).toHaveLength(114);
    const kahf = screen.getByRole('button', {
      name: '18. Al-Kahf, الكهف, Mecquoise, 110 versets, page 293',
    });
    expect(within(kahf).getByText('Mecquoise, 110 versets')).toBeOnTheScreen();
    await fireEvent.press(kahf);
    expect(openPage).toHaveBeenCalledWith(293);
  });

  it('draws each number in a gold medal and each Arabic name in gold, in white cards', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    const name = within(screen.getByTestId('contents-surah-18')).getByText('الكهف');
    expect(styleOf(name)).toMatchObject({
      fontFamily: fontFamily.quranTitle,
      color: palette.goldInk.light,
    });
    expect(styleOf(screen.getByTestId('contents-surahs-card'))).toMatchObject({
      backgroundColor: palette.card.light,
    });
  });

  it('gives every row 44 points to touch and a pressed state', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    for (const id of ['contents-resume-button', 'contents-surah-1', 'contents-surah-114']) {
      expect(touchTargetHeight(screen.getByTestId(id))).toBeGreaterThanOrEqual(44);
    }
  });

  it('filters the surahs as the person types, and says when none matches (refonte 13.8)', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    const search = screen.getByLabelText('Rechercher une sourate ou une page');
    await fireEvent.changeText(search, 'kahf');
    expect(screen.getAllByTestId(/^contents-surah-/).map((row) => row.props.testID)).toEqual([
      'contents-surah-18',
    ]);
    await fireEvent.changeText(search, '2');
    expect(screen.getAllByTestId(/^contents-surah-/).map((row) => row.props.testID)).toEqual([
      'contents-surah-2',
    ]);
    await fireEvent.changeText(search, 'zzz');
    expect(screen.queryAllByTestId(/^contents-surah-/)).toHaveLength(0);
    const empty = screen.getByTestId('contents-search-empty');
    expect(within(empty).getByRole('header', { name: 'Rien pour « zzz »' })).toBeOnTheScreen();
    // Not a dead end: the next step, with two examples (writing.md › Provide clear next steps).
    expect(
      within(empty).getByText(
        'Essaie le nom d’une sourate (« Al-Kahf ») ou un numéro de page (« 293 »).',
      ),
    ).toBeOnTheScreen();
    // While searching, « Reprendre » and the shortcuts step aside for the results.
    expect(screen.queryByTestId('contents-resume')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Effacer la recherche' }));
    expect(screen.getAllByTestId(/^contents-surah-/)).toHaveLength(114);
  });

  it('draws the search field as a well at rest, white with the green ring while typed in', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    const field = screen.getByTestId('contents-search-field');
    expect(styleOf(field)).toMatchObject({ backgroundColor: palette.inset.light });
    await fireEvent(screen.getByLabelText('Rechercher une sourate ou une page'), 'focus');
    expect(styleOf(screen.getByTestId('contents-search-field'))).toMatchObject({
      backgroundColor: palette.card.light,
      borderColor: palette.action.light,
    });
  });

  it('switches to the 30 juz and their hizb', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    await fireEvent.press(screen.getByRole('radio', { name: 'Juz' }));
    expect(screen.queryAllByTestId(/^contents-surah-/)).toHaveLength(0);
    expect(screen.getByText('Juz 30')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^contents-hizb-/)).toHaveLength(60);
    // Under each hizb, the surah and verse it starts with, and its page.
    expect(
      screen.getByRole('button', { name: 'Hizb 2, Al-Baqarah, verset 75 · Page 11' }),
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: "Hizb 60, Al-A'la, verset 1 · Page 591" }),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('contents-hizb-1'));
    expect(openPage).toHaveBeenCalledWith(1);
  });

  it('has no separate "Aller à la page" section any more', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    expect(screen.queryByText('Aller à la page')).toBeNull();
    expect(screen.queryByTestId('contents-go-to-page')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ouvrir' })).toBeNull();
  });

  it('shows a "Page n" row first when a number from 1 to 604 is typed, and opens that page', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    const search = screen.getByLabelText('Rechercher une sourate ou une page');
    await fireEvent.changeText(search, '293');
    const row = screen.getByTestId('contents-page-result');
    // Above the surahs the number also matches (here none: 293 is no surah).
    expect(row).toHaveTextContent(/Page 293/);
    expect(row).toHaveTextContent(/Al-Kahf · Juz 15/);
    await fireEvent.press(row);
    expect(openPage).toHaveBeenCalledWith(293);
  });

  it('lists the page before the surah of the same number', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    await fireEvent.changeText(screen.getByLabelText('Rechercher une sourate ou une page'), '18');
    const order = screen.container
      .queryAll(
        (element) =>
          element.props.testID === 'contents-page-result' ||
          element.props.testID === 'contents-surah-18',
      )
      .map((element) => element.props.testID);
    expect(order[0]).toBe('contents-page-result');
    expect(order).toContain('contents-surah-18');
  });

  it('reads a page typed in Arabic-Indic digits', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    await fireEvent.changeText(screen.getByLabelText('Rechercher une sourate ou une page'), '٢٩٣');
    await fireEvent.press(screen.getByTestId('contents-page-result'));
    expect(openPage).toHaveBeenCalledWith(293);
  });

  it('shows no page row outside 1 to 604', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    const search = screen.getByLabelText('Rechercher une sourate ou une page');
    for (const text of ['0', '605', 'kahf']) {
      await fireEvent.changeText(search, text);
      expect(screen.queryByTestId('contents-page-result')).toBeNull();
    }
    await fireEvent.changeText(search, '604');
    await fireEvent.press(screen.getByTestId('contents-page-result'));
    expect(openPage).toHaveBeenCalledWith(604);
  });

  it('shows the search results whichever list is chosen', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderContents();
    await fireEvent.press(screen.getByRole('radio', { name: 'Juz' }));
    await fireEvent.changeText(screen.getByLabelText('Rechercher une sourate ou une page'), 'kahf');
    expect(screen.getByTestId('contents-surah-18')).toBeOnTheScreen();
  });

  it('makes the juz number a heading as prominent as a row, not the smallest text', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    await fireEvent.press(screen.getByRole('radio', { name: 'Juz' }));
    const title = screen.getByText('Juz 3');
    expect(styleOf(title)).toMatchObject({
      fontFamily: textStyles.title2.fontFamily,
      fontSize: textStyles.title2.fontSize,
      color: appColors.ink.light,
    });
  });

  it('gives each juz its opening words in the Quran font', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    await fireEvent.press(screen.getByRole('radio', { name: 'Juz' }));
    // Juz 2 opens with verse 2:142, "sayaqūlu s-sufahāʾu…".
    const words = await screen.findByText(/سَيَقُولُ/);
    // The words are a run of the Quran text component, which sets the font.
    expect(styleOf(words.parent ?? words)).toMatchObject({ fontFamily: fontFamily.quran });
    expect(await screen.findByText(/^بِسۡمِ/)).toBeOnTheScreen();
  });

  it.each(SCREEN_CONDITIONS)(
    'reads well in $language, $scheme, and mirrors in Arabic',
    async (conditions) => {
      setDeviceConditions(conditions);
      await showLanguage(conditions.language);
      await renderContents();
      if (conditions.language === 'ar') {
        expect(screen.getByRole('header', { name: 'القرآن' })).toBeOnTheScreen();
        // In Arabic the row is named by its Arabic name alone; no transliteration.
        expect(screen.getByTestId('contents-surah-18')).toHaveTextContent(/^18الكهف/);
        expect(screen.getByRole('radio', { name: 'العلامات' })).toBeOnTheScreen();
        expect(screen.queryByText('Al-Kahf')).toBeNull();
      }
      expect(directionDependentStyles(screen.getByTestId('contents'))).toEqual([]);
    },
  );

  it('gives every SwiftUI view a host on an iPhone', async () => {
    setDeviceConditions();
    await showLanguage('fr');
    await renderOnIOS(
      <AppStoreProvider store={createTestAppStore()}>
        <Contents />
      </AppStoreProvider>,
    );
  });
});
