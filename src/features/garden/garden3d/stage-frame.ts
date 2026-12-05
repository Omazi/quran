/**
 * « L'île entière » (rapport ui-complet, chapitre 4, « La règle de caméra, exacte », approved by
 * the owner on 30 November 2026; decision D75): at rest the whole island, its four tips, its slab
 * and its tallest tree, fits in the free zone of its screen, at least 16 points from every edge.
 * The camera is orthographic and its zoom is worked out, never set by hand:
 *
 * 1. the eight corners of the island's box, projected with the camera's orientation, give the
 *    island's extent on the view plane, in metres, and its centre;
 * 2. the free zone is the screen's width less 16 a side, and the room the layout leaves between
 *    the header and the « Aujourd'hui » block less 16 above and below (measured, not constants);
 * 3. points per metre = the smaller of the two ratios, the island's centre at the zone's middle;
 * 5. the extent is the largest over a whole turn, so that turning does not make the zoom breathe.
 *
 * Pure: points in, a frame out.
 */

import { GARDEN_CATALOG, type GardenElementKind } from '@/domain/garden';

import type { Orbit, StageFrame } from './camera-rig';
import { DEFAULT_ORBIT } from './camera-rig';
import { GARDEN_3D } from './config';
import { viewPlaneOffset } from './glide';
import { projectGardenPoint, type GardenPoint } from './project-point';

export interface ViewSize {
  readonly width: number;
  readonly height: number;
}

/**
 * The room the layout leaves the garden, in points from the top of its view: from the bottom of
 * what is laid over its top (the header and the friend line) to the top of what is laid over its
 * bottom (the « Aujourd'hui » block, a card, the signature).
 */
export interface StageRoom {
  readonly top: number;
  readonly bottom: number;
}

/** Where the island may be, in points from the top left of the view. */
export interface FreeZone {
  readonly left: number;
  readonly right: number;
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

/** The eight corners of the island's box (point 1): the slab's foot, the tallest tree's top. */
export const ISLAND_CORNERS: readonly GardenPoint[] = (() => {
  const { half, bottom, top } = GARDEN_3D.island;
  const corners: GardenPoint[] = [];
  for (const y of [bottom, top]) {
    for (const x of [-half, half]) for (const z of [-half, half]) corners.push([x, y, z]);
  }
  return corners;
})();

function assertView(view: ViewSize): void {
  if (!(view.width > 0 && view.height > 0)) {
    throw new RangeError(`A stage needs a view with a size, not ${view.width} × ${view.height}.`);
  }
}

/** The free zone (point 2): the view less `island.margin` a side, the room less it above and below. */
export function freeZoneOf(view: ViewSize, room: StageRoom | null): FreeZone {
  const { margin } = GARDEN_3D.island;
  const top = room?.top ?? 0;
  const bottom = room?.bottom ?? view.height;
  return { left: margin, right: view.width - margin, top: top + margin, bottom: bottom - margin };
}

/**
 * The island's extent on the camera's plane, in metres from the point looked at (y up), the
 * largest over a whole turn at this tilt (points 1 and 5).
 */
export function islandExtent(elevation: number): FreeZone {
  let left = Infinity;
  let right = -Infinity;
  let top = -Infinity;
  let bottom = Infinity;
  const { turnSamples } = GARDEN_3D.island;
  for (let step = 0; step < turnSamples; step += 1) {
    const orbit: Orbit = {
      ...DEFAULT_ORBIT,
      elevation,
      azimuth: (2 * Math.PI * step) / turnSamples,
    };
    for (const corner of ISLAND_CORNERS) {
      const { x, y } = viewPlaneOffset(orbit, corner);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.max(top, y);
      bottom = Math.min(bottom, y);
    }
  }
  return { left, right, top, bottom };
}

/** The extent at the tilt of the pictures: the frame at rest. Worked out once. */
const REST_EXTENT = islandExtent(GARDEN_3D.picture.elevation);

/** The narrowest a free zone is taken to be, in points: a zone squeezed to nothing still frames. */
const SMALLEST_ZONE = 1;

/**
 * How a garden rests in its view: `island`, the whole island in the free zone (D75); `close`, the
 * home garden of the award mockups (owner's decision of 30 November 2026, D90): big, its sides
 * past the screen's edges, its height still in the room.
 */
export type StageFraming = 'island' | 'close';

/** The elements that are the ground, not something that grows: the channels, the paving. */
const GROUNDWORK: ReadonlySet<GardenElementKind> = new Set(['channels', 'paving']);

/**
 * How the home garden rests, by what has grown (owner's decision of 5 December 2026, D111): the
 * WHOLE island, upright, while nothing stands on it, because a bare slab cut by the screen's edges
 * reads as a plank and not as a garden; the close garden of D90 once the first thing that grows
 * is finished (the first bed, hizb 3: the first green), when there is something to fill the
 * screen with. `closeFromHizb` is read from the catalogue (the first element that is neither the
 * channels nor the paving), so that it follows the order of the first elements should it change;
 * the words of the young garden read the same rule (D112).
 */
export const HOME_FRAMING: { readonly closeFromHizb: number } = (() => {
  const first = GARDEN_CATALOG.find((element) => !GROUNDWORK.has(element.kind));
  if (first === undefined) throw new RangeError('The garden catalogue has nothing that grows.');
  return { closeFromHizb: first.hizb };
})();

export function homeFramingFor(hizbCompleted: number): StageFraming {
  if (!(Number.isInteger(hizbCompleted) && hizbCompleted >= 0)) {
    throw new RangeError(`A garden has a whole number of finished hizb, not ${hizbCompleted}.`);
  }
  return hizbCompleted >= HOME_FRAMING.closeFromHizb ? 'close' : 'island';
}

/**
 * The frame for this screen: the whole island in the free zone, as large as it allows, its
 * centre at the zone's middle (point 3). `fades`: the view's edges dissolve once zoomed (a garden
 * in its own view). The zoom of this frame is the zoom at rest and the smallest
 * (`GARDEN_3D.zoom.min`, point 5).
 *
 * `framing: 'close'` (the home garden, D90): the picture's box spans `GARDEN_3D.closeUp.home`
 * widths of the view, so the island's tips go past the screen's edges as in the mockups, unless
 * the room is too short for the island's height (large text, a small phone): then the height
 * decides, as for the whole island. The island's centre stays at the room's middle.
 */
export function stageFrameFor(
  view: ViewSize,
  room: StageRoom | null,
  options: { readonly fades?: boolean; readonly framing?: StageFraming } = {},
): StageFrame {
  assertView(view);
  const zone = freeZoneOf(view, room);
  const zoneWidth = Math.max(SMALLEST_ZONE, zone.right - zone.left);
  const zoneHeight = Math.max(SMALLEST_ZONE, zone.bottom - zone.top);
  const extent = REST_EXTENT;
  const { frame } = GARDEN_3D;
  const fitsHeight = zoneHeight / (extent.top - extent.bottom);
  // Points per metre of the view plane.
  const scale =
    options.framing === 'close'
      ? Math.min((GARDEN_3D.closeUp.home * view.width) / frame.width, fitsHeight)
      : Math.min(zoneWidth / (extent.right - extent.left), fitsHeight);
  const widthShare = (scale * frame.width) / view.width;
  // The island's centre, in metres, lands at the zone's middle: the box of the pictures (centred
  // on `frame.centerY`) is placed accordingly.
  const islandMiddle = (extent.top + extent.bottom) / 2;
  const zoneMiddle = (zone.top + zone.bottom) / 2;
  const boxCentre = zoneMiddle - (frame.centerY - islandMiddle) * scale;
  // Across, the island is centred on the axis, as the box of the pictures is: the view's middle.
  const centerYShare = boxCentre / view.height;
  return options.fades === true
    ? { kind: 'stage', widthShare, centerYShare, fades: true }
    : { kind: 'stage', widthShare, centerYShare };
}

/** The island's corners on the view through `orbit` and `frame`: their box, in points. */
export function islandScreenBox(orbit: Orbit, frame: StageFrame, view: ViewSize): FreeZone {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const corner of ISLAND_CORNERS) {
    const point = projectGardenPoint(orbit, frame, view, corner);
    left = Math.min(left, point.x);
    right = Math.max(right, point.x);
    top = Math.min(top, point.y);
    bottom = Math.max(bottom, point.y);
  }
  return { left, right, top, bottom };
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

/**
 * The widest a still picture of the garden may be laid on a screen `screenWidth` points wide so
 * that its island keeps `island.margin` from both edges (the picture holds the island and the
 * `pictureInset` pixels it was cut with): the same rule for a garden that has no camera.
 */
export function islandPictureWidth(screenWidth: number, pictureWidth: number): number {
  const { margin, pictureInset } = GARDEN_3D.island;
  const islandShare = 1 - (2 * pictureInset) / pictureWidth;
  return Math.max(0, screenWidth - 2 * margin) / islandShare;
}
