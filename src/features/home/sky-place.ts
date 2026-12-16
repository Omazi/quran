/**
 * Where the sun and the moon stand in the home sky (audit A à Z, défauts 17 et 18): in the sky
 * itself, beside the friend line or under it, never behind the trees nor on the words. Pure:
 * the header's measured layout in, a centre out.
 */

import { HOME_SKY_BODY } from './config';

/** A box on the screen, in points from its top left corner. */
export interface ScreenBox {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface HomeSkyLayout {
  readonly viewWidth: number;
  /** Arabic: the friend line starts on the right, its free end is on the left. */
  readonly isRightToLeft: boolean;
  /** The bottom of the header: the title, its line, and the friend line when there is one. */
  readonly headerBottom: number;
  /** The friend line's pill, or null when it is not shown (signed out, alone). */
  readonly friends: ScreenBox | null;
  /**
   * Where the ground meets the sky, from the top of the screen (D165), when the garden says it: the
   * halo of the moon (the low sun) must end above it, never be cut by the ground.
   */
  readonly horizonY?: number;
}

/**
 * The centre of the sun (by day) or the moon (by night): at the trailing end of the screen,
 * `HOME_SKY_BODY.inset` from its edge (the mockup mirrors it in Arabic, where the friend line
 * leaves the left free). On the friend line's middle when its free end leaves the disc and its gap;
 * otherwise under the header, so that it never covers the line, the title or the date. Then the
 * moon is never cut by the ground (D165): it rises until its halo ends `horizonGap` above the
 * horizon, but never closer than `headerClear` under the header's words.
 */
export function homeSkyBodyCentre(layout: HomeSkyLayout): { x: number; y: number } {
  const placed = laidOut(layout);
  const { horizonY, headerBottom } = layout;
  if (horizonY === undefined || !Number.isFinite(horizonY)) return placed;
  const { halo, horizonGap, headerClear, radius } = HOME_SKY_BODY;
  const highest = headerBottom + radius + headerClear;
  const clear = Math.max(highest, horizonY - halo - horizonGap);
  return { x: placed.x, y: Math.min(placed.y, clear) };
}

function laidOut(layout: HomeSkyLayout): { x: number; y: number } {
  const { viewWidth, isRightToLeft, headerBottom, friends } = layout;
  if (!(viewWidth > 0) || !Number.isFinite(headerBottom)) {
    throw new RangeError(`A sky needs a width and a header, not ${viewWidth} and ${headerBottom}.`);
  }
  const { inset, radius, gap, below } = HOME_SKY_BODY;
  const x = isRightToLeft ? inset : viewWidth - inset;
  if (friends !== null) {
    const room = isRightToLeft ? friends.left - (x + radius) : x - radius - friends.right;
    if (room >= gap) return { x, y: (friends.top + friends.bottom) / 2 };
  }
  return { x, y: headerBottom + below + radius };
}
