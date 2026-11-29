import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

import { gapBelowInk, inkMetrics, inkRoomStyle, type InkMetrics } from './ink-centre';

/**
 * The room a Quran text set in the flow needs around its lines, as a style to add to the text
 * (`inkRoomStyle`): padding for the signs that go past its first and last line, taken back as a
 * margin so nothing moves. A text view draws nothing outside its frame, and the Quran font's ink
 * goes 0.41 em under its own box (ink-centre.ts): without this room the lowest signs of a verse's
 * last line are cut on a phone. It follows the device's text size (the room grows with the
 * letters).
 */
export function useQuranInkRoom(fontSize: number, lineHeight: number) {
  const { fontScale } = useWindowDimensions();
  return useMemo(
    () => inkRoomStyle(inkMetrics.quran, fontSize, lineHeight, fontScale),
    [fontSize, lineHeight, fontScale],
  );
}

/**
 * The top margin of the Latin line set under a Quran text of the same size and line: it starts
 * under the lowest ink of the Arabic, with `PHONETIC_GAP` of air (`gapBelowInk`), the ink of the
 * whole font unless the text is known (`basmalaInkMetrics`). Pair it with
 * `useQuranInkRoom` on the Arabic, which keeps the Arabic's frame where it was.
 */
export function useLatinGapBelowQuran(
  fontSize: number,
  lineHeight: number,
  metrics: InkMetrics = inkMetrics.quran,
): number {
  const { fontScale } = useWindowDimensions();
  return useMemo(
    () => gapBelowInk(metrics, fontSize, lineHeight, fontScale),
    [metrics, fontSize, lineHeight, fontScale],
  );
}
