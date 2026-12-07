/**
 * The day's count of the dock is never drawn over two lines beside the button (D124). Where it
 * would break, it goes above the button before the frame is drawn: the web export showed it on
 * two lines for two frames at every opening of the home on a 320 to 375 point screen, then
 * above the button, and again at every new count (typography.md › Consider adjusting your layout
 * at large font sizes: a stacked layout rather than a crowded one).
 */
import { fireEvent, render, screen } from '@testing-library/react-native';

import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { textStyles } from '@/ui';
import { arabicTitleStyles } from '@/ui/tokens';
import { resetDeviceConditions, setDeviceConditions } from '@/ui/test-support/environment';

import { buildReadingHistory } from '../dev-preview/reading-histories';
import { GardenPanel } from '../garden-panel';
import { buildHomeModel, type HomeReadyModel } from '../home-model';

/** What the native view measures now, in a layout effect (null: it cannot be read at once). */
const mockHeight: { now: number | null } = { now: null };
jest.mock('../measure-now', () => ({ heightNow: () => mockHeight.now }));

const TODAY = parseLocalDate('2026-11-24');
const MODEL: HomeReadyModel = buildHomeModel({
  ...buildReadingHistory('six-pages', TODAY, quranStructure.hizbPageRanges()),
  today: TODAY,
  hizbPageRanges: quranStructure.hizbPageRanges(),
});
const GOAL = MODEL.today.goalPages;
const ONE_LINE = textStyles.title2.lineHeight;
const TWO_LINES = ONE_LINE * 2;

const panel = (pagesShown: number) => (
  <GardenPanel
    model={MODEL}
    appearance="light"
    veil={0}
    pagesShown={pagesShown}
    onRead={() => undefined}
  />
);
const row = () => screen.getByTestId('home-today');
/** A layout event, the fallback where a view cannot be measured at once. */
const laidOut = (testID: string, height: number) =>
  fireEvent(screen.getByTestId(testID, { includeHiddenElements: true }), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 120, height } },
  });
/** The widest count of a French day (`widestDayCounts`), measured unseen beside the button. */
const WIDEST = 'home-today-widest-40';

beforeEach(async () => {
  setDeviceConditions({ fontScale: 1 });
  await showLanguage('fr');
});
afterEach(async () => {
  mockHeight.now = null;
  await resetDeviceConditions();
});

describe('the day’s count of the home’s dock', () => {
  it('goes above the button in the frame where it would break beside it, not a frame later', async () => {
    mockHeight.now = TWO_LINES;
    await render(panel(GOAL));
    // No layout event has come: the measure read before the frame decided.
    expect(row()).not.toHaveStyle({ flexDirection: 'row' });
  });

  it('stays above the button when the count moves on with the drop (« 6 pages sur 5 »)', async () => {
    mockHeight.now = TWO_LINES;
    await render(panel(GOAL));
    await screen.rerender(panel(GOAL + 1));
    expect(
      screen.getByText(`${GOAL + 1} pages sur ${GOAL}`, { includeHiddenElements: true }),
    ).toBeOnTheScreen();
    expect(row()).not.toHaveStyle({ flexDirection: 'row' });
  });

  it('keeps the count beside the button where it holds on one line (the mockup’s dock)', async () => {
    mockHeight.now = ONE_LINE;
    await render(panel(GOAL));
    await screen.rerender(panel(GOAL + 1));
    expect(row()).toHaveStyle({ flexDirection: 'row' });
  });
});

describe('the place of the day’s count, kept all day (D128)', () => {
  it('goes above the button from the start when the widest count of the day would break beside it', async () => {
    await render(panel(1));
    await laidOut('home-today-value-box', ONE_LINE);
    await laidOut(WIDEST, TWO_LINES);
    // « 1 page sur 5 » holds on one line, « 40 pages sur 5 » does not: above, before it grows.
    expect(row()).not.toHaveStyle({ flexDirection: 'row' });
  });

  it('does not move while the count grows (« 1 », « 2 », then « 10 pages sur 5 »)', async () => {
    await render(panel(1));
    await laidOut('home-today-value-box', ONE_LINE);
    await laidOut(WIDEST, TWO_LINES);
    for (const shown of [2, 9, 10]) {
      await screen.rerender(panel(shown));
      expect(row()).not.toHaveStyle({ flexDirection: 'row' });
    }
  });

  it('stays beside the button all day where the widest count holds on one line', async () => {
    await render(panel(1));
    await laidOut('home-today-value-box', ONE_LINE);
    await laidOut(WIDEST, ONE_LINE);
    for (const shown of [2, 9, 10]) {
      await screen.rerender(panel(shown));
      expect(row()).toHaveStyle({ flexDirection: 'row' });
    }
  });

  it('may still go above once for a count of three digits, and stays there', async () => {
    await render(panel(99));
    await laidOut('home-today-value-box', ONE_LINE);
    await laidOut(WIDEST, ONE_LINE);
    expect(row()).toHaveStyle({ flexDirection: 'row' });
    await screen.rerender(panel(100));
    await laidOut('home-today-value-box', TWO_LINES);
    expect(row()).not.toHaveStyle({ flexDirection: 'row' });
    await screen.rerender(panel(101));
    expect(row()).not.toHaveStyle({ flexDirection: 'row' });
  });

  it('measures the widest counts unseen, out of VoiceOver’s way', async () => {
    await render(panel(1));
    const widest = screen.getByTestId(WIDEST, { includeHiddenElements: true });
    expect(widest).toHaveStyle({ opacity: 0, position: 'absolute' });
    expect(screen.queryByText(/^40.pages sur 5$/)).toBeNull();
    expect(screen.getByText(/^40.pages sur 5$/, { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('an Arabic count and the room of its ink (D125, D127)', () => {
  it('is not judged broken because its text frame carries the ink’s room above and below', async () => {
    await showLanguage('ar');
    const line = arabicTitleStyles.title2.lineHeight;
    await render(panel(1));
    // The text's frame (one line, plus the padding of the ink's room, taken back by a negative
    // margin) is taller than a line and a half: the judgement does not read it.
    expect(
      screen.getByTestId('home-today-value', { includeHiddenElements: true }).props.onLayout,
    ).toBeUndefined();
    // The box around it holds the lines only.
    await laidOut('home-today-value-box', line);
    for (const count of [0, 2, 10, 40]) await laidOut(`home-today-widest-${count}`, line);
    expect(row()).toHaveStyle({ flexDirection: 'row' });
  });
});
