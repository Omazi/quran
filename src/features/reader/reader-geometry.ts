/**
 * Where the reader's pieces lie on the screen (D148, « la page reliée », validated mockup
 * `lecteur-v3/mushaf`, `proto/pageA.py`): under the status bar the head margin of the sheet, a row
 * of bare glyphs; the sheets of the mushaf scroll beneath it, one under the other; at the foot the
 * leather binding, its row above the home indicator (layout.md › Guides and safe areas). The pill
 * of the drop sits above the binding (owner's decision of 27 November 2026). Pure: the window and
 * the safe area are parameters; every length is a token of the design system.
 */

import { readerShapes } from '@/ui';

import { READER_CONFIG } from './config';

export interface ReaderGeometryInput {
  readonly windowHeight: number;
  readonly insets: { readonly top: number; readonly bottom: number };
}

export interface ReaderGeometry {
  /** The head margin's row of glyphs: where it starts, under the status bar, and where it ends. */
  readonly topBarTop: number;
  readonly topBarBottom: number;
  /** The leather binding: its whole height, the home indicator's room included. */
  readonly bindingHeight: number;
  /** What floats above the binding stands this far from the bottom of the screen. */
  readonly bottomBarOffset: number;
  /** Where the binding starts, from the top of the screen. */
  readonly bottomBarTop: number;
  /** The room the scroll keeps above its first sheet and below its last. */
  readonly contentTop: number;
  readonly contentBottom: number;
  /** The text has faded out under the head margin above this line (the fade is in its paper). */
  readonly fadeTopEnd: number;
  /** The pill: its distance to the bottom of the screen, and the height of its middle. */
  readonly pillOffset: number;
  readonly pillCenterY: number;
  /** The highest and lowest points a drop starts from: in the clear text, above the pill. */
  readonly dropMinY: number;
  readonly dropMaxY: number;
}

export function readerGeometry({ windowHeight, insets }: ReaderGeometryInput): ReaderGeometry {
  const { dropPillHeight, dropPillGap, mushaf } = readerShapes;
  const topBarTop = insets.top;
  const topBarBottom = topBarTop + mushaf.headRow;
  const bindingHeight = mushaf.bindingRow + insets.bottom;
  const bottomBarTop = windowHeight - bindingHeight;
  const fadeTopEnd = topBarBottom;
  const pillOffset = bindingHeight + dropPillGap;
  const pillCenterY = windowHeight - pillOffset - dropPillHeight / 2;
  const dropMinY = fadeTopEnd;
  const dropMaxY = Math.max(dropMinY, pillCenterY - READER_CONFIG.drop.minimumFallPoints);
  return {
    topBarTop,
    topBarBottom,
    bindingHeight,
    bottomBarOffset: bindingHeight,
    bottomBarTop,
    // The first sheet's own top margin lies under the head margin, which is the same paper: at
    // rest the jadwal starts right under the glyphs, as in the mockup.
    contentTop: topBarBottom - mushaf.sheetMargin,
    contentBottom: bindingHeight + mushaf.sheetGap,
    fadeTopEnd,
    pillOffset,
    pillCenterY,
    dropMinY,
    dropMaxY,
  };
}

/** Where a drop starts: at the end of its page's text, kept in the clear part of the screen. */
export function dropStartY(
  pageEndOnScreen: number | null,
  geometry: Pick<ReaderGeometry, 'dropMinY' | 'dropMaxY'>,
): number {
  if (pageEndOnScreen === null) return geometry.dropMaxY;
  return Math.min(geometry.dropMaxY, Math.max(geometry.dropMinY, pageEndOnScreen));
}
