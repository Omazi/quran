/**
 * The reader's bottom bar on a narrow iPhone (D120): the count of the day is never cut; when the
 * row is short the buttons keep their symbol alone, with the same VoiceOver name.
 */

import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { showLanguage } from '@/features/garden/test-support/screen-conditions';
import { readerShapes } from '@/ui';
import { resetDeviceConditions, setDeviceConditions, styleOf } from '@/ui/test-support/environment';

import { ReaderBottomBar } from '../reader-chrome';

beforeEach(async () => {
  // The standard text size: the counter shares the row with the buttons.
  setDeviceConditions({ os: 'ios', fontScale: 1 });
  await showLanguage('fr');
});
afterEach(resetDeviceConditions);

function renderBar(todayPages = 3, goalPages = 5) {
  return render(
    <ReaderBottomBar
      isVisible
      bottom={0}
      todayPages={todayPages}
      goalPages={goalPages}
      onListen={jest.fn()}
      onListenToReciter={jest.fn()}
      isMotionReduced={false}
    />,
  );
}

function layOut(testID: string, width: number) {
  return fireEvent(screen.getByTestId(testID, { includeHiddenElements: true }), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width, height: readerShapes.glassBarButton } },
  });
}

/** The row inside the glass for a window of this width. */
function rowOf(windowWidth: number): number {
  return windowWidth - 2 * readerShapes.glassSideInset - 2 * readerShapes.glassBarPadding;
}

// Widths read on the simulator's capture of the release (402 points wide): the counter and the two
// buttons with their words.
const COUNTER = 101;
const LABELLED = 230;

async function layOutAt(windowWidth: number, counter = COUNTER) {
  await layOut('reader-bar-row', rowOf(windowWidth));
  await layOut('reader-today-content', counter);
  await layOut('reader-bar-buttons', LABELLED);
}

describe('the bottom bar on a narrow iPhone', () => {
  it('names both buttons in words at 393 points', async () => {
    await renderBar();
    await layOutAt(393);
    const recite = screen.getByRole('button', { name: 'Réciter, suivi par l’appli' });
    expect(recite).toHaveTextContent('Réciter');
    expect(screen.getByRole('button', { name: 'Écouter un récitant' })).toHaveTextContent(
      'Écouter',
    );
  });

  it('keeps « 3 sur 5 » whole at 375 points: the buttons keep their symbol alone, and their name', async () => {
    await renderBar();
    await layOutAt(375);
    const recite = screen.getByRole('button', { name: 'Réciter, suivi par l’appli' });
    const listen = screen.getByRole('button', { name: 'Écouter un récitant' });
    expect(within(recite).queryByText('Réciter')).toBeNull();
    expect(within(listen).queryByText('Écouter')).toBeNull();
    // A 48-point circle: the bar's own button, more than 44 points to touch.
    for (const button of [recite, listen]) {
      expect(styleOf(button).width).toBe(readerShapes.glassBarButton);
      expect(styleOf(button).minHeight).toBe(readerShapes.glassBarButton);
    }
  });

  it('never lets the count shrink: the counter keeps its whole width', async () => {
    await renderBar(12, 20);
    await layOutAt(320, COUNTER + 16);
    const today = screen.getByTestId('reader-today');
    expect(styleOf(today).flexShrink ?? 0).toBe(0);
    const goal = within(today).getByText('sur 20', { includeHiddenElements: true });
    expect(goal.props.numberOfLines).toBeUndefined();
  });

  it('gives the words back when the bar is wide again', async () => {
    await renderBar();
    await layOutAt(375);
    expect(screen.queryByText('Réciter')).toBeNull();
    await layOut('reader-bar-row', rowOf(430));
    expect(screen.getByText('Réciter')).toBeOnTheScreen();
  });

  it('measures the words again in another language before it hides them', async () => {
    await renderBar();
    await layOutAt(375);
    expect(screen.queryByText('Réciter')).toBeNull();
    await showLanguage('en');
    await renderBar();
    // New words, not yet measured: drawn once in full.
    expect(screen.getByText('Recite')).toBeOnTheScreen();
  });

  it('puts the counter on its own row when even the symbols leave it no room', async () => {
    await renderBar();
    await layOut('reader-bar-row', 200);
    await layOut('reader-today-content', 150);
    await layOut('reader-bar-buttons', LABELLED);
    expect(styleOf(screen.getByTestId('reader-today')).flexBasis).toBe('100%');
  });
});
