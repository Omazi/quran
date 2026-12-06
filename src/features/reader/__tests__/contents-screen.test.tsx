/**
 * The Quran tab (refonte 6.1, 13.8 and 13.9; ui-award step 6, D95; docs/specs/reader.md,
 * section 1): the search, the page to resume with its first line and its marker of the margin,
 * two shortcuts, then the 114 surahs on the paper, the 30 juz with their hizb and quarters, or the
 * bookmarks, in French and in Arabic, light and dark.
 */

import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { quranRepository } from '@/data/quran';
import { EMPTY_JOURNAL, recordPageRead } from '@/domain/khatm';
import { parseLocalDate } from '@/domain/shared/local-date';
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
const openMemorize = jest.fn();

function Contents() {
  const { model, actions } = useContentsModel(openPage);
  return (
    <ContentsScreen
      model={model}
      actions={actions}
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

  it('resumes from the one filled button of the screen, « Commencer page 1 » for a new person', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    const hero = screen.getByTestId('contents-resume');
    // Each thing said once (audit-az 54, D108): no « Reprendre la lecture » above the name, no
    // « Page 1 » beside the marker, the button says both.
    expect(within(hero).queryByText('Reprendre la lecture')).toBeNull();
    expect(within(hero).queryByText(/^Page 1/)).toBeNull();
    expect(within(hero).getByRole('header', { name: 'Al-Fatiha' })).toBeOnTheScreen();
    // The last marker of the margin passed: the juz at page 1.
    expect(within(hero).getByText('Juz 1')).toBeOnTheScreen();
    expect(within(hero).getByText('الفاتحة')).toBeOnTheScreen();
    const button = within(hero).getByRole('button', { name: 'Commencer Al-Fatiha, page 1' });
    expect(button).toHaveTextContent('Commencer page 1');
    expect(styleOf(button)).toMatchObject({ backgroundColor: palette.action.light });
    expect(touchTargetHeight(button)).toBeGreaterThanOrEqual(44);
    await fireEvent.press(button);
    expect(openPage).toHaveBeenCalledWith(1);
    // One button: the card itself is not one.
    expect(hero.props.accessibilityRole).toBeUndefined();
  });

  it('says « Reprendre page N » as soon as a page was read, or the reader was opened', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    const journal = recordPageRead(EMPTY_JOURNAL, { page: 1, date: parseLocalDate('2026-11-24') });
    await renderContents(createTestAppStore({ journal }));
    const hero = screen.getByTestId('contents-resume');
    expect(within(hero).getByRole('button', { name: /^Reprendre / })).toHaveTextContent(
      'Reprendre page 2',
    );
  });

  it('says it in English and in Arabic for a new person', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('en');
    await renderContents();
    expect(screen.getByTestId('contents-resume-button')).toHaveTextContent('Start on page 1');
    await showLanguage('ar');
    expect(screen.getByTestId('contents-resume-button')).toHaveTextContent('ابدأ من الصفحة 1');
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
    // Tightened (audit-az 51, D108): the name in the second title size, as the mockup sets it.
    expect(styleOf(title)).toMatchObject({
      fontFamily: textStyles.title2.fontFamily,
      fontSize: textStyles.title2.fontSize,
    });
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
    expect(screen.getByText('Hizb 30')).toBeOnTheScreen();
  });

  it('shows the first line of the page as the mushaf prints it, fading where the card cuts it', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents(createTestAppStore({ settings: { lastOpenedPage: 245 } }));
    const line = await screen.findByTestId('contents-resume-line');
    // Page 245 opens with 12:79, « قَالَ مَعَاذَ ٱللَّهِ… », the data's words untouched.
    const verse = await quranRepository.getVerse('12:79');
    const opening = verse.text.split(' ').slice(0, 3).join(' ');
    const words = within(line).getByText(verse.text.split(' ')[0] ?? '');
    expect(String(words.parent?.props.accessibilityLabel ?? '')).toMatch(new RegExp(`^${opening}`));
    expectInOrder(['contents-resume-where', 'contents-resume-line', 'contents-resume-button']);
    // Where it resumes: the first quarter of hizb 25 passed (12:77, page 244); the page is the
    // button's.
    expect(screen.getByTestId('contents-resume-where')).toHaveTextContent('¼ du hizb\u00a025');
    expect(screen.getByTestId('contents-resume-where').props.accessibilityLabel).toBe(
      'Un quart du hizb 25',
    );
    // No more water gauge of the day on this card: the home garden carries it.
    expect(screen.queryByTestId('contents-today')).toBeNull();
  });

  // D106 (audit-az, audit 75): what scrolls dies out before it passes under the tab bar.
  it('lays the veil of the page under the tab bar', async () => {
    await renderContents();
    expect(screen.getByTestId('contents-tab-veil', { includeHiddenElements: true })).toHaveProp(
      'pointerEvents',
      'none',
    );
  });

  it('names the marker as the Arabic margin does', async () => {
    setDeviceConditions({ os: 'android', rightToLeft: true });
    await showLanguage('ar');
    await renderContents(createTestAppStore({ settings: { lastOpenedPage: 245 } }));
    expect(screen.getByTestId('contents-resume-where')).toHaveTextContent('ربع الحزب\u00a025');
  });
});

describe('the shortcuts (ui-award step 6)', () => {
  it('offers « Mémoriser » as a quiet white row that says its state; « Pour un défunt » is in Proches', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    const row = screen.getByTestId('contents-shortcuts');
    // « Reconnaître » is the rosette of the tab bar now (D89): not here any more.
    expect(within(row).queryByTestId('contents-recognize')).toBeNull();
    const memorize = within(row).getByRole('button', { name: /^Mémoriser/ });
    expect(touchTargetHeight(memorize)).toBeGreaterThanOrEqual(44);
    // A row (audit-az 52, D108): the symbol, then the word and its state beside it, 60 points.
    expect(styleOf(memorize)).toMatchObject({
      backgroundColor: palette.card.light,
      borderRadius: radius.m,
      flexDirection: 'row',
      alignItems: 'center',
    });
    // The symbol in ink, on no tinted tile (audit-az 53): the water stays the progression.
    const tile = within(row).getByTestId('memorize-section-tile', { includeHiddenElements: true });
    expect(styleOf(tile).backgroundColor).toBeUndefined();
    const symbols = tile.queryAll(({ props }) => props.tintColor !== undefined);
    expect(symbols.length).toBeGreaterThan(0);
    for (const symbol of symbols) expect(symbol.props.tintColor).toBe(palette.ink.light);
    await fireEvent.press(memorize);
    expect(openMemorize).toHaveBeenCalledTimes(1);
    // D109, then D110 (Finitions): « Pour un défunt » has no slot here any more.
    expect(within(row).queryByRole('button', { name: 'Lire pour un défunt' })).toBeNull();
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

  it('names it in Arabic', async () => {
    await showLanguage('ar');
    await renderContents();
    const row = screen.getByTestId('contents-shortcuts');
    expect(within(row).getByRole('button', { name: /^الحفظ/ })).toHaveTextContent(/^احفظ/);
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
    expect(screen.queryAllByTestId(/^contents-surah-/)).toHaveLength(0);
  });

  // D120 (TestFlight 20261206.291): the empty state repeated « Reprendre page 245 » under the card
  // that says it, two filled buttons on one screen (buttons.md › Style: one prominent button).
  // The way forward is the card just above (writing.md › Provide clear next steps).
  it.each([
    [{ settings: { lastOpenedPage: 245 } }, 'Reprendre page 245', 245],
    [{}, 'Commencer page 1', 1],
  ] as const)(
    'leaves the one filled button of the screen to « Reprendre » (%o)',
    async (state, label, page) => {
      setDeviceConditions();
      await showLanguage('fr');
      await renderContents(createTestAppStore(state));
      await fireEvent.press(screen.getByRole('radio', { name: 'Marque-pages' }));
      const empty = screen.getByTestId('contents-bookmarks-empty');
      expect(within(empty).queryAllByRole('button')).toHaveLength(0);
      // Its words once on the screen, on the card's button.
      expect(screen.getAllByText(label)).toHaveLength(1);
      const resume = screen.getByTestId('contents-resume-button');
      expect(resume).toHaveTextContent(label);
      await fireEvent.press(resume);
      expect(openPage).toHaveBeenCalledWith(page);
    },
  );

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

  it('draws each number in a gold medal and each Arabic name in gold, on the paper itself', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    await renderContents();
    const name = within(screen.getByTestId('contents-surah-18')).getByText('الكهف');
    expect(styleOf(name)).toMatchObject({
      fontFamily: fontFamily.quranTitle,
      color: palette.goldInk.light,
    });
    // No card: the rows lie on the paper, a hairline between them from the words on.
    expect(styleOf(screen.getByTestId('contents-surahs-list')).backgroundColor).toBeUndefined();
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
    expect(screen.getAllByTestId(/^contents-hizb-\d+$/)).toHaveLength(60);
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

  it('rules each hizb in four quarters, as the margin of the mushaf, and says how far the khatma is', async () => {
    setDeviceConditions({ os: 'android' });
    await showLanguage('fr');
    const day = parseLocalDate('2026-11-24');
    // Hizb 1 read whole (pages 1 to 11), then the first quarter of hizb 25 (pages 242 to 244).
    const pages = [...Array.from({ length: 11 }, (_, index) => index + 1), 242, 243, 244];
    const journal = pages.reduce(
      (current, page) => recordPageRead(current, { page, date: day }),
      EMPTY_JOURNAL,
    );
    await renderContents(createTestAppStore({ journal }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Juz' }));
    expect(screen.getByTestId('contents-hizb-1').props.accessibilityLabel).toBe(
      'Hizb\u00a01, Al-Fatiha, verset\u00a01 · Page\u00a01, lu',
    );
    const hizb25 = screen.getByTestId('contents-hizb-25');
    expect(hizb25.props.accessibilityLabel).toMatch(/, Un quart du hizb 25$/);
    expect(within(hizb25).getByTestId('contents-hizb-25-passed')).toHaveTextContent('¼');
    const thread = within(hizb25).getByTestId('contents-hizb-25-thread', {
      includeHiddenElements: true,
    });
    expect(thread.props.accessibilityValue).toMatchObject({ min: 0, max: 4, now: 1 });
    // Not begun: neither tick nor fraction.
    expect(screen.queryByTestId('contents-hizb-26-passed')).toBeNull();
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
    expect((await screen.findAllByText(/^بِسۡمِ/)).length).toBeGreaterThan(0);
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
