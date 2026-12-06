/**
 * The day's count of the dock is never drawn over two lines beside the button (D124). Where it
 * would break, it goes above the button before the frame is drawn: the web export showed it on
 * two lines for two frames at every opening of the home on a 320 to 375 point screen, then
 * above the button, and again at every new count (typography.md › Consider adjusting your layout
 * at large font sizes: a stacked layout rather than a crowded one).
 */
import { render, screen } from '@testing-library/react-native';

import { quranStructure } from '@/data/quran';
import { parseLocalDate } from '@/domain/shared/local-date';
import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { textStyles } from '@/ui';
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
