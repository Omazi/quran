import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

import { readerShapes, spacing } from '@/ui';

/** The space between the pieces of the bar's row, and between its two buttons. */
export const BOTTOM_BAR_GAP = spacing.s2;

export interface BottomBarMeasures {
  /** The width of the row inside the glass. */
  readonly rowWidth: number;
  /** The whole width of the day's counter: its ring and « 3 sur 5 » over « pages », never cut. */
  readonly counterWidth: number;
  /** The width of the buttons with their words, once measured; `null` before. */
  readonly labelledButtonsWidth: number | null;
  readonly buttonCount: number;
  /** Large text: the counter has its own row above the buttons (D83). */
  readonly isTextLarge: boolean;
}

export interface BottomBarFit {
  /** The counter on its own row, the buttons on the row below. */
  readonly isStacked: boolean;
  /** The buttons say their word beside their symbol; otherwise the symbol alone. */
  readonly areButtonsLabelled: boolean;
}

/** The buttons with their symbol alone: 48-point circles, the bar's own button. */
export function compactButtonsWidth(buttonCount: number): number {
  return buttonCount * readerShapes.glassBarButton + Math.max(0, buttonCount - 1) * BOTTOM_BAR_GAP;
}

/**
 * How the bottom bar fits its row (D120). The count of the day is never cut. The buttons give way
 * first, as the items of a toolbar do when it narrows (toolbars.md › Best practices): their word
 * goes, their symbol and their VoiceOver name stay. If even the symbols leave the counter no room,
 * the counter takes its own row above them, as with large text. Until the buttons were measured
 * with their words, they keep them: the row is measured as it would be drawn in full.
 */
export function fitBottomBar(measures: BottomBarMeasures): BottomBarFit {
  const { rowWidth, counterWidth, labelledButtonsWidth, buttonCount, isTextLarge } = measures;
  if (labelledButtonsWidth === null) return { isStacked: isTextLarge, areButtonsLabelled: true };
  const buttonsFitTheirOwnRow = labelledButtonsWidth <= rowWidth;
  if (isTextLarge) return { isStacked: true, areButtonsLabelled: buttonsFitTheirOwnRow };
  if (counterWidth + BOTTOM_BAR_GAP + labelledButtonsWidth <= rowWidth) {
    return { isStacked: false, areButtonsLabelled: true };
  }
  if (counterWidth + BOTTOM_BAR_GAP + compactButtonsWidth(buttonCount) <= rowWidth) {
    return { isStacked: false, areButtonsLabelled: false };
  }
  return { isStacked: true, areButtonsLabelled: buttonsFitTheirOwnRow };
}

/**
 * The measures of the bar as it lays itself out, and the fit they give. The width of the buttons
 * with their words is kept for the words it was measured with (`labelsKey`: the words and the text
 * size), so the bar can tell when they fit again after it has drawn the symbols alone; new words
 * are drawn once in full to be measured.
 */
export function useBottomBarFit({
  buttonCount,
  isTextLarge,
  labelsKey,
}: {
  buttonCount: number;
  isTextLarge: boolean;
  labelsKey: string;
}): {
  fit: BottomBarFit;
  onRowLayout: (event: LayoutChangeEvent) => void;
  onCounterLayout: (event: LayoutChangeEvent) => void;
  onButtonsLayout: (event: LayoutChangeEvent) => void;
} {
  const [rowWidth, setRowWidth] = useState<number | null>(null);
  const [counterWidth, setCounterWidth] = useState<number | null>(null);
  const [labelled, setLabelled] = useState<{ key: string; width: number } | null>(null);
  const labelledButtonsWidth =
    labelled !== null && labelled.key === labelsKey ? labelled.width : null;
  const fit =
    rowWidth === null || counterWidth === null
      ? { isStacked: isTextLarge, areButtonsLabelled: true }
      : fitBottomBar({ rowWidth, counterWidth, labelledButtonsWidth, buttonCount, isTextLarge });
  const isLabelled = fit.areButtonsLabelled;
  const onRowLayout = useCallback((event: LayoutChangeEvent) => {
    setRowWidth(event.nativeEvent.layout.width);
  }, []);
  const onCounterLayout = useCallback((event: LayoutChangeEvent) => {
    setCounterWidth(event.nativeEvent.layout.width);
  }, []);
  const onButtonsLayout = useCallback(
    (event: LayoutChangeEvent) => {
      // Only the buttons drawn with their words say how wide their words are.
      if (!isLabelled) return;
      const { width } = event.nativeEvent.layout;
      setLabelled((current) =>
        current !== null && current.key === labelsKey && current.width === width
          ? current
          : { key: labelsKey, width },
      );
    },
    [isLabelled, labelsKey],
  );
  return { fit, onRowLayout, onCounterLayout, onButtonsLayout };
}
