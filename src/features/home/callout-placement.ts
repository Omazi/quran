/**
 * Where the callout of what grows sits on the home garden (design B, approved by the owner on 29
 * November 2026): pinned to the growing plant by a dot and a leader, inside the room the header and
 * the water button leave. Pure: points in, a placement out, so that the rules are tested without a
 * screen, and run on every frame the camera moves (gestures skill: the label follows 1:1).
 *
 * - **Under the plant**, centred on it, as in the approved mockup; above it when the water button
 *   leaves no room below (popovers.md › Position popovers appropriately: point as directly as
 *   possible at the element, without covering it).
 * - **Along the edges**: the box slides to stay in the room; the leader still lands on it, inside
 *   its rounded corners.
 * - **Hidden** when the plant is under the header, behind the water button, off the screen or
 *   behind the camera: a label pinned to nothing would lie (maps.md › Keep the location on your map
 *   visible when displaying a place card).
 * - **Resting** above the actions, without a leader, while no camera says where the plant is (the
 *   still picture, before the 3D garden or when it failed): the words are never lost.
 *
 * No writing direction: the leader points at a place on the garden, which is not mirrored
 * (right-to-left.md › Controls: preserve the direction of what points to an onscreen area).
 */

export interface CalloutPoint {
  readonly x: number;
  readonly y: number;
}

/** A point of the garden on the screen (`ProjectedPoint` of the garden module). */
export interface CalloutAnchor extends CalloutPoint {
  readonly isInFront: boolean;
}

/** The room the callout and its dot may use, in points from the screen's top left. */
export interface CalloutBounds {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface CalloutSize {
  readonly width: number;
  readonly height: number;
}

export interface CalloutRect extends CalloutPoint, CalloutSize {}

/** The leader's length and its shortest, the dot's radius, and the box's corner (src/ui tokens). */
export interface CalloutMetrics {
  readonly leader: number;
  readonly leaderMin: number;
  readonly dotRadius: number;
  readonly cornerInset: number;
}

export type CalloutPlacement =
  | {
      readonly kind: 'pinned';
      readonly side: 'below' | 'above';
      readonly dot: CalloutPoint;
      readonly box: CalloutRect;
      /** The leader, vertical, from the dot's edge to the box. */
      readonly line: { readonly x: number; readonly top: number; readonly bottom: number };
    }
  | { readonly kind: 'resting'; readonly box: CalloutRect }
  | { readonly kind: 'hidden' };

export interface CalloutPlacementInput {
  /** Where the plant (or the fountain) stands on screen; null while no camera says it. */
  readonly anchor: CalloutAnchor | null;
  readonly size: CalloutSize;
  readonly bounds: CalloutBounds;
  readonly metrics: CalloutMetrics;
}

const HIDDEN: CalloutPlacement = { kind: 'hidden' };

/** The box's left edge: centred on `x`, kept inside the room (at its left edge if wider). */
function boxLeft(x: number, width: number, bounds: CalloutBounds): number {
  return Math.max(bounds.left, Math.min(x - width / 2, bounds.right - width));
}

export function placeCallout({
  anchor,
  size,
  bounds,
  metrics,
}: CalloutPlacementInput): CalloutPlacement {
  if (!(size.width > 0 && size.height > 0)) {
    throw new RangeError(`A callout needs a size, not ${size.width} × ${size.height}.`);
  }
  const { width, height } = size;
  if (anchor === null) {
    const centre = (bounds.left + bounds.right) / 2;
    return {
      kind: 'resting',
      box: { x: boxLeft(centre, width, bounds), y: bounds.bottom - height, width, height },
    };
  }
  const { leader, leaderMin, dotRadius, cornerInset } = metrics;
  const { x, y } = anchor;
  const isInRoom =
    anchor.isInFront &&
    x >= bounds.left + cornerInset &&
    x <= bounds.right - cornerInset &&
    y >= bounds.top + dotRadius &&
    y <= bounds.bottom - dotRadius;
  if (!isInRoom) return HIDDEN;
  const left = boxLeft(x, width, bounds);
  for (const length of [leader, leaderMin]) {
    if (y + length + height <= bounds.bottom) {
      const top = y + length;
      return {
        kind: 'pinned',
        side: 'below',
        dot: { x, y },
        box: { x: left, y: top, width, height },
        line: { x, top: y + dotRadius, bottom: top },
      };
    }
    if (y - length - height >= bounds.top) {
      const bottom = y - length;
      return {
        kind: 'pinned',
        side: 'above',
        dot: { x, y },
        box: { x: left, y: bottom - height, width, height },
        line: { x, top: bottom, bottom: y - dotRadius },
      };
    }
  }
  return HIDDEN;
}
