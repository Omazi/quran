/**
 * How the reader's bottom bar fits a narrow iPhone (D120, bug of TestFlight 20261206.291: « 3 sur
 * 5 » cut to « 3 s… » at 375 points, under « Écouter » at 320). The count of the day is never cut:
 * when the row is short, the two buttons keep their symbol alone (toolbars.md › Best practices:
 * define which items give way as the bar becomes narrower), then, if even that does not fit, the
 * counter takes its own row above them, as with large text.
 */

import { readerShapes, spacing } from '@/ui';

import { compactButtonsWidth, fitBottomBar } from '../bottom-bar-fit';

const GAP = spacing.s2;

/** The row inside the glass: the window less the two side insets and the bar's padding. */
function rowOf(windowWidth: number): number {
  return windowWidth - 2 * readerShapes.glassSideInset - 2 * readerShapes.glassBarPadding;
}

// Widths read on the simulator's capture of the release (`ecran-lecteur-simple-fr-clair`, 402
// points): the counter « 3 sur 5 » with its ring ends 101 points into the row, « Écouter » and
// « Réciter » take 230. « 12 sur 20 » is two figures wider.
const COUNTER = 101;
const LONG_COUNTER = 117;
const LABELLED = 230;

describe('fitBottomBar', () => {
  it('keeps the words of the buttons when everything fits (430 and 393 points)', () => {
    for (const width of [430, 393]) {
      expect(
        fitBottomBar({
          rowWidth: rowOf(width),
          counterWidth: COUNTER,
          labelledButtonsWidth: LABELLED,
          buttonCount: 2,
          isTextLarge: false,
        }),
      ).toEqual({ isStacked: false, areButtonsLabelled: true });
    }
  });

  it('gives the buttons their symbol alone when the count would be cut (375 and 320 points)', () => {
    for (const width of [375, 320]) {
      expect(
        fitBottomBar({
          rowWidth: rowOf(width),
          counterWidth: LONG_COUNTER,
          labelledButtonsWidth: LABELLED,
          buttonCount: 2,
          isTextLarge: false,
        }),
      ).toEqual({ isStacked: false, areButtonsLabelled: false });
    }
  });

  it('puts the counter on its own row when even two symbols leave it no room', () => {
    expect(
      fitBottomBar({
        rowWidth: 200,
        counterWidth: 150,
        labelledButtonsWidth: LABELLED,
        buttonCount: 2,
        isTextLarge: false,
      }),
    ).toEqual({ isStacked: true, areButtonsLabelled: false });
  });

  it('stacks with large text, and keeps the words if the buttons fit their own row', () => {
    expect(
      fitBottomBar({
        rowWidth: rowOf(430),
        counterWidth: 300,
        labelledButtonsWidth: 330,
        buttonCount: 2,
        isTextLarge: true,
      }),
    ).toEqual({ isStacked: true, areButtonsLabelled: true });
    expect(
      fitBottomBar({
        rowWidth: rowOf(320),
        counterWidth: 300,
        labelledButtonsWidth: 330,
        buttonCount: 2,
        isTextLarge: true,
      }),
    ).toEqual({ isStacked: true, areButtonsLabelled: false });
  });

  it('shows the words until the buttons were measured with them', () => {
    expect(
      fitBottomBar({
        rowWidth: rowOf(320),
        counterWidth: COUNTER,
        labelledButtonsWidth: null,
        buttonCount: 2,
        isTextLarge: false,
      }),
    ).toEqual({ isStacked: false, areButtonsLabelled: true });
  });

  it('counts exactly: the count, a gap and the buttons fill the row to the point', () => {
    const rowWidth = COUNTER + GAP + LABELLED;
    const fit = (row: number) =>
      fitBottomBar({
        rowWidth: row,
        counterWidth: COUNTER,
        labelledButtonsWidth: LABELLED,
        buttonCount: 2,
        isTextLarge: false,
      }).areButtonsLabelled;
    expect(fit(rowWidth)).toBe(true);
    expect(fit(rowWidth - 1)).toBe(false);
  });

  it('makes a symbol-only button a 48-point circle, the bar’s own button', () => {
    expect(compactButtonsWidth(2)).toBe(2 * readerShapes.glassBarButton + GAP);
    expect(compactButtonsWidth(1)).toBe(readerShapes.glassBarButton);
  });
});
