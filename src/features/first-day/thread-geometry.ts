/**
 * Where the knob of the thread of time stands, in both writing directions (D152). Pure.
 *
 * The knob is laid at the `start` edge of the thread (the left in French, the right in Arabic: a
 * layout mirrors `start`, and React Native also swaps `left` in a right-to-left layout), then
 * moved by a translation, which no layout ever mirrors. So the translation carries the direction
 * itself: towards the trailing end, to the right in French, to the left in Arabic. The simulator
 * showed what happens otherwise: the Arabic knob pushed past the right edge of the screen.
 */

import { firstDayShapes as S } from '@/ui';

/** The knob with its ring of light, in points. */
const BOX = S.knob + 2 * S.knobRing;

/** The translation of the knob laid at its start edge, so that it stands at `share` of the thread. */
export function knobShift(share: number, width: number, isRightToLeft: boolean): number {
  'worklet';
  const along = share * width - BOX / 2;
  return isRightToLeft ? -along : along;
}

/** Where the knob's centre is, in points from the left of the thread (what the eye sees). */
export function knobCentreX(share: number, width: number, isRightToLeft: boolean): number {
  'worklet';
  const anchored = isRightToLeft ? width - BOX / 2 : BOX / 2;
  return anchored + knobShift(share, width, isRightToLeft);
}

/** The share of the thread under a finger `x` points from its left (forwards: the trailing end). */
export function threadShareAt(x: number, width: number, isRightToLeft: boolean): number {
  'worklet';
  if (!(width > 0)) return 0;
  return isRightToLeft ? 1 - x / width : x / width;
}
