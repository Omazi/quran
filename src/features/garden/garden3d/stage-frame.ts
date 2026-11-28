/**
 * The frame of the home garden on a given screen (maquette-wow, shot 01, validated on 27 November
 * 2026): the garden fills the width and bleeds off both edges, its slab's front corner just above
 * the glass panel. The mockup gives the frame of its own phone (`GARDEN_3D.stage`); here it is
 * worked out for any screen from the room the glass leaves: the bottom of what floats at the top,
 * the top of the panel. Pure: points in, a frame out.
 */

import type { StageFrame } from './camera-rig';
import { MOCKUP_STAGE } from './camera-rig';
import { GARDEN_3D } from './config';

export interface ViewSize {
  readonly width: number;
  readonly height: number;
}

/** Where the garden may be, in points from the top of the view: under the header, over the panel. */
export interface StageRoom {
  readonly top: number;
  readonly bottom: number;
}

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const BOX_ASPECT = GARDEN_3D.frame.width / GARDEN_3D.frame.height;

function assertView(view: ViewSize): void {
  if (!(view.width > 0 && view.height > 0)) {
    throw new RangeError(`A stage needs a view with a size, not ${view.width} × ${view.height}.`);
  }
}

/**
 * The frame for this screen. The box of the pictures is as wide as the mockup's (1.46 screens, v3),
 * centred at the maquette's height when the room allows it (v3), never lower than the garden's
 * front corner (the box's bottom margin) `gapAbovePanel` over the panel; on a screen too short for
 * that, it narrows until the garden's top (the box's top margin) meets the header, but never below
 * one screen's width: past that the header's glass floats over the garden rather than the garden
 * shrinking to a stamp. Unmeasured: the mockup's frame.
 */
export function stageFrameFor(view: ViewSize, room: StageRoom | null): StageFrame {
  assertView(view);
  if (room === null) return MOCKUP_STAGE;
  const { widthShare, minWidthShare, gapAbovePanel, margin, centerYShare } = GARDEN_3D.stage;
  const corner = room.bottom - gapAbovePanel;
  // From the front corner to the garden's top, the box minus its two margins.
  const tallestBox = (corner - room.top) / (1 - 2 * margin);
  const share = Math.max(
    minWidthShare,
    Math.min(widthShare, (tallestBox * BOX_ASPECT) / view.width),
  );
  const boxHeight = (share * view.width) / BOX_ASPECT;
  // Lowest: the front corner just above the panel. Highest: the garden's top at the header.
  const lowest = corner + margin * boxHeight - boxHeight / 2;
  const highest = room.top - margin * boxHeight + boxHeight / 2;
  // v3 (approved on 28 November 2026): where the room allows, the garden's centre is the
  // maquette's (44.4 % of the height), so a shorter dock leaves the garden in the middle of the
  // sky rather than sliding it down onto the dock.
  const wanted = centerYShare * view.height;
  const centre = Math.min(lowest, Math.max(highest, wanted));
  return { kind: 'stage', widthShare: share, centerYShare: centre / view.height };
}

/** The box of the pictures on screen for this frame: where the still picture is laid. */
export function stagePictureRect(view: ViewSize, frame: StageFrame): Rect {
  assertView(view);
  const width = frame.widthShare * view.width;
  const height = width / BOX_ASPECT;
  return {
    left: (view.width - width) / 2,
    top: frame.centerYShare * view.height - height / 2,
    width,
    height,
  };
}
