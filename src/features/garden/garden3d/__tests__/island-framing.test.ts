/**
 * « L'île entière » (rapport ui-complet, chapitre 4, « La règle de caméra, exacte », point 7): for
 * every stage of the garden, everything drawn lies in the island's box, and the box's corners,
 * seen through the camera over a whole turn, stay in the free zone, on small and large screens
 * and at default and large text sizes (where the header and the panel grow, the free zone shrinks).
 */

import type { FoliageStage, GardenStage, WaterLevel } from '../../garden-picture';
import { GARDEN_STEP_COUNT } from '../../config';
import { DEFAULT_ORBIT, type Orbit } from '../camera-rig';
import { GARDEN_3D } from '../config';
import {
  isGroundMark,
  isItemShown,
  readGardenModel,
  type GardenModel,
  type ModelMesh,
} from '../garden-model';
import { parseGlb } from '../glb';
import { projectGardenPoint } from '../project-point';
import {
  freeZoneOf,
  ISLAND_CORNERS,
  islandExtent,
  islandScreenBox,
  stageFrameFor,
} from '../stage-frame';
import { shippedGardenBytes } from '../test-support/shipped-model';

type Triple = [number, number, number];

/** A value of a typed array; past its end, NaN, which fails every check below. */
function valueAt(array: ArrayLike<number>, at: number): number {
  return array[at] ?? Number.NaN;
}

function tripleAt(array: ArrayLike<number>, at: number): Triple {
  return [valueAt(array, at), valueAt(array, at + 1), valueAt(array, at + 2)];
}

function vertexOf(mesh: ModelMesh, vertex: number): Triple {
  const { array, stride, normalized } = mesh.position;
  const unit = normalized ? 32767 : 1;
  const [x, y, z] = tripleAt(array, vertex * stride);
  return [x / unit, y / unit, z / unit];
}

/** Rotates `v` by the quaternion (x, y, z, w). */
function rotate([x, y, z]: Triple, [qx, qy, qz, qw]: [number, number, number, number]): Triple {
  const ix = qw * x + qy * z - qz * y;
  const iy = qw * y + qz * x - qx * z;
  const iz = qw * z + qx * y - qy * x;
  const iw = -qx * x - qy * y - qz * z;
  return [
    ix * qw - iw * qx - iy * qz + iz * qy,
    iy * qw - iw * qy - iz * qx + ix * qz,
    iz * qw - iw * qz - ix * qy + iy * qx,
  ];
}

/**
 * What a piece reaches, seen over a whole turn of the camera at the pictures' tilt: a point at
 * `r` metres from the axis sweeps the view plane from -r to r across, and `r × sin(tilt)` above
 * and below its height's place. In metres from the point looked at.
 */
interface Reach {
  across: number;
  top: number;
  bottom: number;
  lowest: number;
  highest: number;
}

interface Piece {
  readonly reach: Reach;
  readonly from: number;
  readonly until: number;
  readonly comboMask: number;
  readonly name: string;
}

const TILT = GARDEN_3D.picture.elevation;
const TARGET_Y = GARDEN_3D.picture.target[1];

function emptyReach(): Reach {
  return { across: 0, top: -Infinity, bottom: Infinity, lowest: Infinity, highest: -Infinity };
}

/** `pull`: how far a ground mark may reach past the rim, taken off its distance to the axis. */
function reachPoint(reach: Reach, x: number, y: number, z: number, pull: number): void {
  const r = Math.max(0, Math.hypot(x, z) - pull);
  const height = (y - TARGET_Y) * Math.cos(TILT);
  reach.across = Math.max(reach.across, r);
  reach.top = Math.max(reach.top, height + r * Math.sin(TILT));
  reach.bottom = Math.min(reach.bottom, height - r * Math.sin(TILT));
  reach.lowest = Math.min(reach.lowest, y);
  reach.highest = Math.max(reach.highest, y);
}

/** Each piece of the model with what it reaches, from every vertex it draws. */
function piecesOf(model: GardenModel): Piece[] {
  const pieces: Piece[] = [];
  const { groundMarkReach } = GARDEN_3D.island;
  for (const mesh of model.meshes) {
    const pull = isGroundMark(mesh.material.name) ? groundMarkReach : 0;
    const name = mesh.material.name;
    const instances = mesh.instances;
    if (instances === null) {
      for (const item of mesh.items) {
        const reach = emptyReach();
        const s = mesh.positionScale;
        for (let i = item.start; i < item.start + item.count; i += 1) {
          const [x, y, z] = vertexOf(mesh, valueAt(mesh.index, i));
          reachPoint(reach, x * s, y * s, z * s, pull);
        }
        pieces.push({ ...item, reach, name });
      }
      continue;
    }
    const reaches = new Map<number, Reach>();
    for (const item of instances.items) {
      const i = item.instance;
      let reach = reaches.get(i);
      if (reach === undefined) {
        reach = emptyReach();
        const [sx, sy, sz] = tripleAt(instances.scale, i * 3);
        const [tx, ty, tz] = tripleAt(instances.translation, i * 3);
        const q: [number, number, number, number] = [
          ...tripleAt(instances.rotation, i * 4),
          valueAt(instances.rotation, i * 4 + 3),
        ];
        for (let v = 0; v < mesh.vertexCount; v += 1) {
          const [x, y, z] = vertexOf(mesh, v);
          const [rx, ry, rz] = rotate([x * sx, y * sy, z * sz], q);
          reachPoint(reach, rx + tx, ry + ty, rz + tz, pull);
        }
        reaches.set(i, reach);
      }
      pieces.push({ ...item, reach, name });
    }
  }
  return pieces;
}

const STAGES: GardenStage[] = [];
for (let count = 0; count <= GARDEN_STEP_COUNT; count += 1) {
  for (const water of [0, 1, 2] as WaterLevel[]) {
    for (const foliage of [0, 1, 2, 3] as FoliageStage[]) STAGES.push({ count, water, foliage });
  }
}

/** Phones from the smallest to the largest, each at default, large and accessibility text. */
const SCREENS = [
  // iPhone SE (3rd generation)
  { name: 'SE, default text', view: { width: 375, height: 667 }, room: { top: 132, bottom: 470 } },
  { name: 'SE, large text', view: { width: 375, height: 667 }, room: { top: 196, bottom: 430 } },
  { name: 'SE, AX text', view: { width: 375, height: 667 }, room: { top: 262, bottom: 400 } },
  // iPhone 13 mini
  { name: 'mini, default', view: { width: 375, height: 812 }, room: { top: 150, bottom: 600 } },
  // iPhone 16 (the mockup's phone)
  { name: '16, default text', view: { width: 393, height: 852 }, room: { top: 154, bottom: 636 } },
  { name: '16, large text', view: { width: 393, height: 852 }, room: { top: 230, bottom: 560 } },
  { name: '16, AX text', view: { width: 393, height: 852 }, room: { top: 300, bottom: 520 } },
  // iPhone 16 Pro Max
  { name: 'Pro Max, default', view: { width: 440, height: 956 }, room: { top: 160, bottom: 724 } },
  // Contemplating, a friend's garden, an opened badge: their whole view.
  { name: 'own view', view: { width: 393, height: 520 }, room: null },
] as const;

const TOLERANCE = 1e-6;

describe('the island holds everything the garden draws, at every stage, over a whole turn', () => {
  const pieces = piecesOf(readGardenModel(parseGlb(shippedGardenBytes())));
  const { bottom, top } = GARDEN_3D.island;
  const extent = islandExtent(GARDEN_3D.picture.elevation);

  it.each([['level 1 (the garden that ships)', pieces]])('%s', (_name, all) => {
    const outside: string[] = [];
    for (const stage of STAGES) {
      for (const piece of all) {
        if (!isItemShown(piece, stage)) continue;
        const { reach } = piece;
        const isInside =
          reach.lowest >= bottom - TOLERANCE &&
          reach.highest <= top + TOLERANCE &&
          reach.across <= extent.right + TOLERANCE &&
          -reach.across >= extent.left - TOLERANCE &&
          reach.top <= extent.top + TOLERANCE &&
          reach.bottom >= extent.bottom - TOLERANCE;
        if (!isInside)
          outside.push(`${piece.name} ${JSON.stringify(reach)} at ${JSON.stringify(stage)}`);
      }
    }
    expect(outside.slice(0, 5)).toEqual([]);
  });
});

describe('the projected corners of the island stay in the free zone', () => {
  it.each(SCREENS.map((screen) => [screen.name, screen] as const))('%s', (_name, screen) => {
    const { view, room } = screen;
    const zone = freeZoneOf(view, room);
    const frame = stageFrameFor(view, room);
    for (let degrees = 0; degrees < 360; degrees += 3) {
      const orbit: Orbit = { ...DEFAULT_ORBIT, azimuth: (degrees * Math.PI) / 180 };
      for (const corner of ISLAND_CORNERS) {
        const point = projectGardenPoint(orbit, frame, view, corner);
        expect(point.x).toBeGreaterThanOrEqual(zone.left - TOLERANCE);
        expect(point.x).toBeLessThanOrEqual(zone.right + TOLERANCE);
        expect(point.y).toBeGreaterThanOrEqual(zone.top - TOLERANCE);
        expect(point.y).toBeLessThanOrEqual(zone.bottom + TOLERANCE);
      }
    }
    // And the island is as large as the zone allows: it touches two of its sides at rest.
    const rest = islandScreenBox(DEFAULT_ORBIT, frame, view);
    const fillsWidth =
      Math.abs(rest.left - zone.left) < 1e-3 && Math.abs(rest.right - zone.right) < 1e-3;
    const fillsHeight =
      Math.abs(rest.top - zone.top) < 1e-3 && Math.abs(rest.bottom - zone.bottom) < 1e-3;
    expect(fillsWidth || fillsHeight).toBe(true);
  });
});

/**
 * The home garden of the award redesign (owner's decision of 30 November 2026, D90): big at rest,
 * its tips past the screen's sides as the mockups draw it, its height still between the header
 * and the dock; the close-ups of v3 unchanged; contemplating it still shows the whole island.
 */
describe('the close home framing (D90)', () => {
  const homeScreens = SCREENS.filter((screen) => screen.room !== null);

  it.each(homeScreens.map((screen) => [screen.name, screen] as const))(
    '%s: the island stays in the room from top to bottom, over a whole turn',
    (_name, screen) => {
      const { view, room } = screen;
      const zone = freeZoneOf(view, room);
      const frame = stageFrameFor(view, room, { framing: 'close' });
      for (let degrees = 0; degrees < 360; degrees += 3) {
        const orbit: Orbit = { ...DEFAULT_ORBIT, azimuth: (degrees * Math.PI) / 180 };
        for (const corner of ISLAND_CORNERS) {
          const point = projectGardenPoint(orbit, frame, view, corner);
          expect(point.y).toBeGreaterThanOrEqual(zone.top - TOLERANCE);
          expect(point.y).toBeLessThanOrEqual(zone.bottom + TOLERANCE);
        }
      }
      // Never smaller than the whole island: the close frame only comes nearer.
      expect(frame.widthShare).toBeGreaterThanOrEqual(stageFrameFor(view, room).widthShare - 1e-9);
      expect(frame.widthShare).toBeLessThanOrEqual(GARDEN_3D.homeRest.widthShare + 1e-9);
    },
  );

  // Since « le jardin sur l'eau » (D142) the home garden rests as large as its room allows, up
  // to `homeRest.widthShare`; on a phone of today its height is what binds, so it fills the room
  // from top to bottom and spans more views than the 1.46 of D90.
  it("on the mockup's phone, the picture fills the room and the tips go past both sides", () => {
    const view = { width: 393, height: 852 };
    const room = { top: 154, bottom: 636 };
    const frame = stageFrameFor(view, room, { framing: 'close' });
    expect(frame.widthShare).toBeGreaterThan(GARDEN_3D.closeUp.home);
    expect(frame.widthShare).toBeLessThanOrEqual(GARDEN_3D.homeRest.widthShare);
    const zone = freeZoneOf(view, room);
    const box = islandScreenBox(DEFAULT_ORBIT, frame, view);
    expect(box.top).toBeCloseTo(zone.top, 3);
    expect(box.bottom).toBeCloseTo(zone.bottom, 3);
    const rest = islandScreenBox(DEFAULT_ORBIT, frame, view);
    expect(rest.left).toBeLessThan(0);
    expect(rest.right).toBeGreaterThan(view.width);
    // No further than the mockup (planche-02, its 640-point picture: each tip about 115 points,
    // 29 % of the width, past its side); here about 83.
    expect(-rest.left).toBeLessThan(view.width * 0.29);
    expect(rest.right - view.width).toBeLessThan(view.width * 0.29);
  });

  // Audit A à Z, défaut 19 (« ni entier, ni franchement débordant »), mockup 01-accueil.jpg: its
  // island runs 66 points (17 %) past each side. On the iPhone of the audit (402 × 874, the
  // header to 239, the « Aujourd'hui » block from 692, measured on its capture) and on the mockup's
  // phone, the tips go past both sides at least that far: a clear overflow, not a touch.
  it.each([
    ['the iPhone of the audit', { width: 402, height: 874 }, { top: 239, bottom: 692 }],
    ["the mockup's phone", { width: 393, height: 852 }, { top: 208, bottom: 672 }],
  ] as const)('%s: the tips go clearly past both sides (at least 15 %%)', (_name, view, room) => {
    const rest = islandScreenBox(
      DEFAULT_ORBIT,
      stageFrameFor(view, room, { framing: 'close' }),
      view,
    );
    expect(-rest.left).toBeGreaterThanOrEqual(view.width * 0.15);
    expect(rest.right - view.width).toBeGreaterThanOrEqual(view.width * 0.15);
  });

  it('at accessibility text sizes, the height decides: the island is smaller, and whole in height', () => {
    const view = { width: 375, height: 667 };
    const room = { top: 262, bottom: 400 };
    const frame = stageFrameFor(view, room, { framing: 'close' });
    expect(frame.widthShare).toBeLessThan(GARDEN_3D.closeUp.home);
    expect(frame).toEqual(stageFrameFor(view, room));
  });
});
