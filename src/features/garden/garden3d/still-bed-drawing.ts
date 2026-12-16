/**
 * The flat drawing of the lake's bed (D165): what `StillBed` lays as SVG, worked out from the same
 * description as the 3D bed (`ground-bed.ts`), layer after layer as `bedColorAt` composes them.
 * Pure: the render tool draws it too (tools/garden-3d), with the browser's SVG.
 *
 * Everything is in points of a box whose top is the horizon (`horizonY` of the scene) and whose
 * foot is the foot of the view. The relief's masks lie as patterns, in the tile's frame mapped to
 * the screen exactly (the camera is orthographic); the island's contact shadow lies in the
 * ground's own frame (its sides), mapped the same way.
 */

import { lakeColors } from '@/ui/sky-tokens';

import { BED_RELIEF } from './bed-relief.generated';
import { DEFAULT_ORBIT, type FrameAnchor } from './camera-rig';
import { GARDEN_3D } from './config';
import { bedLightShare, bedProfile, type Affine, type BedScene } from './ground-bed';
import { projectGardenPoint, type ProjectionView } from './project-point';

/** A stop of a gradient: where (0 to 1), its colour, its opacity. */
export interface DrawnStop {
  readonly offset: number;
  readonly color: string;
  readonly opacity: number;
}

/** A gradient laid straight down the box, from its top (the horizon) to its foot. */
export interface DrawnColumn {
  readonly height: number;
  readonly stops: readonly DrawnStop[];
}

/** One region of the island's shadow, in metres of the ground (x, z). */
export type ContactPiece =
  | {
      /** Under the island, where its shadow is at its darkest (seen under its wall). */
      readonly kind: 'inside';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    }
  | {
      readonly kind: 'edge';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      /** The gradient's line, from the island's side outwards. */
      readonly from: readonly [number, number];
      readonly to: readonly [number, number];
    }
  | {
      readonly kind: 'corner';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      /** The corner of the island the shadow turns around. */
      readonly cx: number;
      readonly cy: number;
    };

export interface StillBedDrawing {
  readonly width: number;
  readonly height: number;
  /** The bed's own colour and how much of it shows over the sky, down the box. */
  readonly base: DrawnColumn;
  /** The haze of the horizon over everything, down the box. */
  readonly haze: DrawnColumn;
  /** The pale light under the moon: an ellipse of `glow` colour. */
  readonly glow: {
    readonly cx: number;
    readonly cy: number;
    readonly rx: number;
    readonly ry: number;
    readonly color: string;
    readonly stops: readonly DrawnStop[];
  };
  /** The relief's tile on the box: a pattern of `tile` metres under this transform. */
  readonly tile: { readonly size: number; readonly transform: Affine };
  /** The light of the ridges: its colour, its most opacity; what of it the far bed keeps. */
  readonly light: {
    readonly color: string;
    readonly opacity: number;
    /** Black over the mask, darkening it towards the far bed (1 − relief). */
    readonly fade: DrawnColumn;
    /** Black over the mask away from the moon (the light is 2.3 times as strong under it). */
    readonly dim: readonly DrawnStop[];
  };
  readonly shade: { readonly color: string; readonly opacity: number; readonly fade: DrawnColumn };
  /** The island's shadow: pieces in the ground's frame, this transform to the box. */
  readonly contact: {
    readonly color: string;
    readonly transform: Affine;
    readonly stops: readonly DrawnStop[];
    readonly reach: number;
    readonly pieces: readonly ContactPiece[];
  };
}

/** How far the island's shadow is drawn from its sides, in metres: past it, less than 1 %. */
const CONTACT_REACH = 14;
/** Stops a gradient is sampled with: enough for curves of this softness. */
const STOPS = 14;
/** The glow's gradient reaches this many of its radii: exp(−2.5²) is under 0.2 %. */
const GLOW_REACH = 2.5;

function lowered(affine: Affine, by: number): Affine {
  return { ...affine, f: affine.f - by };
}

/** The ground's own frame (metres of x and z) on the view at rest. */
export function worldToScreen(anchor: FrameAnchor, view: ProjectionView): Affine {
  const y = GARDEN_3D.lake.earthY;
  const at = (x: number, z: number) => projectGardenPoint(DEFAULT_ORBIT, anchor, view, [x, y, z]);
  const o = at(0, 0);
  const px = at(1, 0);
  const pz = at(0, 1);
  return { a: px.x - o.x, b: px.y - o.y, c: pz.x - o.x, d: pz.y - o.y, e: o.x, f: o.y };
}

/** The pieces of the island's shadow: under its square, along its four sides, round its corners. */
function contactPieces(scene: BedScene): ContactPiece[] {
  const [cx, cz] = scene.contact.centre;
  const h = scene.contact.half;
  const r = CONTACT_REACH;
  const pieces: ContactPiece[] = [
    { kind: 'inside', x: cx - h, y: cz - h, width: 2 * h, height: 2 * h },
  ];
  for (const sx of [-1, 1]) {
    pieces.push({
      kind: 'edge',
      x: sx > 0 ? cx + h : cx - h - r,
      y: cz - h,
      width: r,
      height: 2 * h,
      from: [cx + sx * h, cz],
      to: [cx + sx * (h + r), cz],
    });
    pieces.push({
      kind: 'edge',
      x: cx - h,
      y: sx > 0 ? cz + h : cz - h - r,
      width: 2 * h,
      height: r,
      from: [cx, cz + sx * h],
      to: [cx, cz + sx * (h + r)],
    });
    for (const sz of [-1, 1]) {
      pieces.push({
        kind: 'corner',
        x: sx > 0 ? cx + h : cx - h - r,
        y: sz > 0 ? cz + h : cz - h - r,
        width: r,
        height: r,
        cx: cx + sx * h,
        cy: cz + sz * h,
      });
    }
  }
  return pieces;
}

/**
 * The bed of `scene` as the flat ground lays it, for a view framed by `anchor` (the stage frame
 * the scene was made for).
 */
export function stillBedDrawing(scene: BedScene, anchor: FrameAnchor): StillBedDrawing {
  const { look, view, horizonY } = scene;
  const height = Math.max(1, view.height - horizonY);
  const profile = bedProfile(look, height, STOPS * 2);
  const column = (pick: (point: (typeof profile)[number]) => DrawnStop): DrawnColumn => ({
    height,
    stops: profile.map(pick),
  });
  const { base: under, peak } = GARDEN_3D.lake.bed.lightUnder;
  const { tight, wide, most } = GARDEN_3D.lake.bed.contact;
  const glowStops: DrawnStop[] = [];
  const dim: DrawnStop[] = [];
  for (let k = 0; k <= STOPS; k += 1) {
    const offset = k / STOPS;
    const glow = Math.exp(-((offset * GLOW_REACH) ** 2));
    glowStops.push({ offset, color: look.glow, opacity: look.glowOpacity * glow });
    // The mask keeps (under + peak × glow) / (under + peak) of the light: black over the rest.
    dim.push({
      offset,
      color: lakeColors.bed.maskOut,
      opacity: 1 - (under + peak * glow) / (under + peak),
    });
  }
  const contactStops: DrawnStop[] = [];
  for (let k = 0; k <= STOPS; k += 1) {
    const offset = k / STOPS;
    const distance = offset * CONTACT_REACH;
    const share = Math.min(
      most,
      look.contactNear * Math.exp(-distance / tight) +
        look.contactWide * Math.exp(-distance / wide),
    );
    contactStops.push({ offset, color: look.shade, opacity: share });
  }
  const { tile } = BED_RELIEF[scene.kind];
  return {
    width: view.width,
    height,
    base: column((p) => ({ offset: p.at / height, color: p.base, opacity: p.alpha })),
    // Each layer over the bed shows as much as the bed does over the sky (`alpha`).
    haze: column((p) => ({ offset: p.at / height, color: look.haze, opacity: p.haze * p.alpha })),
    glow: {
      cx: scene.glow.x,
      cy: scene.glow.y - horizonY,
      rx: scene.glow.rx * GLOW_REACH,
      ry: scene.glow.ry * GLOW_REACH,
      color: look.glow,
      stops: glowStops,
    },
    tile: { size: tile, transform: lowered(scene.ground, horizonY) },
    light: {
      color: look.light,
      // The light of a full ridge at the middle of the glow (`bedLightShare`, never past 1); the
      // masks' grey of 255 is `BED_LIT_RANGE` of light, which it counts already.
      opacity: bedLightShare(look, 1),
      fade: column((p) => ({
        offset: p.at / height,
        color: lakeColors.bed.maskOut,
        opacity: 1 - p.relief * p.alpha,
      })),
      dim,
    },
    shade: {
      color: look.shade,
      opacity: look.shadeAmount,
      fade: column((p) => ({
        offset: p.at / height,
        color: lakeColors.bed.maskOut,
        opacity: 1 - p.relief * p.alpha,
      })),
    },
    contact: {
      color: look.shade,
      transform: lowered(worldToScreen(anchor, view), horizonY),
      stops: contactStops,
      reach: CONTACT_REACH,
      pieces: contactPieces(scene),
    },
  };
}

/**
 * The island's wall under the bed's level, on the view at rest (D165): the still pictures show
 * the island down to its foot (`island.bottom`), the 3D bed hides what is under its own level
 * (`lake.earthY`). The flat bed is laid over the picture there, so that the picture and the 3D
 * garden that takes its place show the same edge. The two front faces of the island, from the bed's
 * level to under its foot, in points of the view.
 */
export function wallBelowBed(anchor: FrameAnchor, view: ProjectionView): [number, number][] {
  const { half, bottom } = GARDEN_3D.island;
  const level = GARDEN_3D.lake.earthY;
  // A hair under the foot: the picture's last row of pixels.
  const foot = bottom - 0.1;
  const corners: [number, number][] = [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
  ];
  const at = (corner: [number, number], y: number) => {
    const p = projectGardenPoint(DEFAULT_ORBIT, anchor, view, [corner[0], y, corner[1]]);
    return [p.x, p.y] as [number, number];
  };
  // The corner closest to the viewer is the lowest on the screen; its two neighbours end the faces.
  const lowest = corners
    .map((corner, index) => ({ index, y: at(corner, level)[1] }))
    .reduce((a, b) => (b.y > a.y ? b : a)).index;
  const front = corners[lowest]!;
  const before = corners[(lowest + 3) % 4]!;
  const after = corners[(lowest + 1) % 4]!;
  return [
    at(before, level),
    at(front, level),
    at(after, level),
    at(after, foot),
    at(front, foot),
    at(before, foot),
  ];
}
