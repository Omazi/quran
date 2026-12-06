/**
 * The plan of the garden traced in gold on the bare earth of day one (rapport ui-complet 4.5,
 * approved by the owner on 29 November 2026, answer 4): the plan the first drop draws in the
 * introduction (`firstDropShapes`: four beds with round corners, the basin's two circles), kept on
 * the home garden until the first page is read, so that one sees what will grow. Pure: shapes in
 * the garden's own metres, on the ground, for the 3D garden (`buildEarthPlan`) and for the still
 * picture (`projectGardenPoint`).
 */

import { GARDEN_CATALOG } from '@/domain/garden';
import { firstDropShapes as F } from '@/ui/tokens';

import { GARDEN_3D } from './config';

/** A closed line on the ground: its points (x, z) in metres from the fountain. */
export type PlanLoop = readonly (readonly [number, number])[];

/**
 * The introduction draws the plan on its picture's earth, 2 × `earthHalf` across; the 3D slab is
 * 2 × `island.half`. The same plan, at the slab's size.
 */
const SCALE = GARDEN_3D.island.half / F.earthHalf;

/** The points of a quarter circle (round corner of a bed), from `from` radians. */
function corner(cx: number, cz: number, from: number): [number, number][] {
  return Array.from({ length: 6 }, (_, k): [number, number] => {
    const angle = from + (k / 5) * (Math.PI / 2);
    return [cx + Math.cos(angle) * F.bedCorner, cz + Math.sin(angle) * F.bedCorner];
  });
}

function circle(radius: number, count: number): [number, number][] {
  return Array.from({ length: count }, (_, k): [number, number] => {
    const angle = (k / count) * 2 * Math.PI;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
}

/** The six closed lines of the plan, in metres (the introduction's `gardenPlanLines`, in 3D). */
export function earthPlanLoops(): PlanLoop[] {
  const near = F.bedFrom + F.bedCorner;
  const far = F.bedTo - F.bedCorner;
  const loops: [number, number][][] = [];
  for (const [sx, sz] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ] as const) {
    loops.push(
      [
        ...corner(far, far, 0),
        ...corner(near, far, Math.PI / 2),
        ...corner(near, near, Math.PI),
        ...corner(far, near, 1.5 * Math.PI),
      ].map(([x, z]): [number, number] => [x * sx, z * sz]),
    );
  }
  loops.push(circle(F.basinOuter, 40), circle(F.basinInner, 24));
  return loops.map((loop) => loop.map(([x, z]) => [x * SCALE, z * SCALE] as const));
}

/**
 * The shape of a loop, for the halo (D119): a rounded box, its centre and half size on the ground
 * (x, z) in metres, its corners of `radius`. A circle is the box whose half size is its radius.
 */
export interface PlanShape {
  readonly centre: readonly [number, number];
  readonly half: readonly [number, number];
  readonly radius: number;
}

/** The shapes of `earthPlanLoops`, in the same order: each loop lies on its shape. */
export function earthPlanShapes(): PlanShape[] {
  const middle = ((F.bedFrom + F.bedTo) / 2) * SCALE;
  const half = ((F.bedTo - F.bedFrom) / 2) * SCALE;
  const beds = (
    [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ] as const
  ).map(([sx, sz]): PlanShape => ({
    centre: [middle * sx, middle * sz],
    half: [half, half],
    radius: F.bedCorner * SCALE,
  }));
  const circle = (radius: number): PlanShape => ({
    centre: [0, 0],
    half: [radius * SCALE, radius * SCALE],
    radius: radius * SCALE,
  });
  return [...beds, circle(F.basinOuter), circle(F.basinInner)];
}

/**
 * How far a point of the ground is from the line of a loop, in metres: negative inside, positive
 * outside, 0 on the line (the distance to a rounded box). The shader computes the same.
 */
export function planDistance(shape: PlanShape, x: number, z: number): number {
  const qx = Math.abs(x - shape.centre[0]) - shape.half[0] + shape.radius;
  const qz = Math.abs(z - shape.centre[1]) - shape.half[1] + shape.radius;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
  return outside + Math.min(Math.max(qx, qz), 0) - shape.radius;
}

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/**
 * The light of the halo at `distance` metres from the line, from 1 on it to 0 at its reach: a
 * soft bell, wider by night (`night` from 0 to 1, the sky's), faded out before the reach so that
 * it never ends on an edge. The shader computes the same (`PLAN_HALO_GLSL`).
 */
export function planHaloAt(distance: number, night = 0): number {
  const { sigma, fadeFrom, reach } = GARDEN_3D.earthPlan.halo;
  const d = Math.abs(distance);
  if (d >= reach) return 0;
  const width = sigma.day + (sigma.night - sigma.day) * night;
  return Math.exp(-((d / width) ** 2)) * (1 - smoothstep(fadeFrom, reach, d));
}

/** `planDistance` and `planHaloAt` in GLSL, with the same numbers (`width`: the bell's sigma). */
export const PLAN_HALO_GLSL = `float planDistance( vec2 p, vec4 shape, float radius ) {
  vec2 q = abs( p - shape.xy ) - shape.zw + radius;
  return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - radius;
}
float planHalo( float d, float width ) {
  float x = d / width;
  return exp( -x * x ) * ( 1.0 - smoothstep( ${GARDEN_3D.earthPlan.halo.fadeFrom.toFixed(4)}, ${GARDEN_3D.earthPlan.halo.reach.toFixed(4)}, d ) );
}`;

/**
 * Two triangles per loop for its halo: the square that holds the loop and the whole reach of its
 * light, flat at `height`, as positions (x, y, z) for a non-indexed buffer.
 */
export function haloSquarePositions(shape: PlanShape, reach: number, height: number): Float32Array {
  const [cx, cz] = shape.centre;
  const x0 = cx - shape.half[0] - reach;
  const x1 = cx + shape.half[0] + reach;
  const z0 = cz - shape.half[1] - reach;
  const z1 = cz + shape.half[1] + reach;
  return new Float32Array([
    x0,
    height,
    z0,
    x1,
    height,
    z0,
    x1,
    height,
    z1,
    x0,
    height,
    z0,
    x1,
    height,
    z1,
    x0,
    height,
    z1,
  ]);
}

/**
 * The element each loop of `earthPlanLoops` announces, in the same order (D111, « le plan d'or
 * reste sur ce qui n'a pas encore poussé »): the four beds, each in the quarter where the level-1
 * garden lays it (`tools/garden-3d/source/layout.json`, `plot.beds`; earth-plan.test.ts reads the
 * shipped model), then the basin's two circles, which the water of the channels takes.
 */
export const EARTH_PLAN_ELEMENTS: readonly string[] = [
  'bed-2',
  'bed-4',
  'bed-3',
  'bed-1',
  'channels',
  'channels',
];

/**
 * The hizb whose element each loop announces, read from the catalogue: nothing here knows the
 * order of the first elements (the beds of hizb 3, 5, 6 and 8 since D116; 3, 4, 6 and 8 before).
 */
export const EARTH_PLAN_HIZB: readonly number[] = EARTH_PLAN_ELEMENTS.map((id) => {
  const element = GARDEN_CATALOG.find((candidate) => candidate.id === id);
  if (element === undefined) throw new RangeError(`The garden catalogue has no element "${id}".`);
  return element.hizb;
});

/** The hizb of the garden's first water: its two circles go with the first page, not the last. */
const FIRST_WATER_HIZB = 1;

/** What the plan needs to know of the garden. */
export interface EarthPlanGarden {
  /** Hizb finished: their elements stand in the garden. */
  readonly hizbCompleted: number;
  /** The first page was read: the basin holds water, its two circles are the water's edge. */
  readonly hasFirstWater: boolean;
}

/**
 * Which loops are drawn, in the order of `earthPlanLoops`: a trace stays while its element has
 * not grown, the growing one included (it is still a promise), and goes when the thing is there.
 * The plan never shows what does not exist: it shows what comes.
 */
export function earthPlanShown(garden: EarthPlanGarden): boolean[] {
  const { hizbCompleted, hasFirstWater } = garden;
  if (!(Number.isInteger(hizbCompleted) && hizbCompleted >= 0)) {
    throw new RangeError(`A garden has a whole number of finished hizb, not ${hizbCompleted}.`);
  }
  return EARTH_PLAN_HIZB.map((hizb) =>
    hizb === FIRST_WATER_HIZB ? hizbCompleted === 0 && !hasFirstWater : hizbCompleted < hizb,
  );
}

/**
 * The ribbons of a loop, flat on the ground: two triangles per segment, `width` metres wide, as
 * positions (x, y, z) for a non-indexed buffer. A line of GL is one pixel wide whatever is asked
 * (WebGL's `lineWidth`), too thin to be seen on a phone: the plan is drawn as thin flat strips.
 */
export function ribbonPositions(loop: PlanLoop, width: number, height: number): Float32Array {
  const half = width / 2;
  const out: number[] = [];
  loop.forEach((point, k) => {
    const next = loop[(k + 1) % loop.length] ?? point;
    const dx = next[0] - point[0];
    const dz = next[1] - point[1];
    const length = Math.hypot(dx, dz);
    if (length === 0) return;
    // The normal on the ground, and a little more length so that the corners close.
    const nx = (-dz / length) * half;
    const nz = (dx / length) * half;
    const ex = (dx / length) * half;
    const ez = (dz / length) * half;
    const a = [point[0] - ex + nx, height, point[1] - ez + nz];
    const b = [point[0] - ex - nx, height, point[1] - ez - nz];
    const c = [next[0] + ex - nx, height, next[1] + ez - nz];
    const d = [next[0] + ex + nx, height, next[1] + ez + nz];
    out.push(...a, ...b, ...c, ...a, ...c, ...d);
  });
  return new Float32Array(out);
}

/**
 * Where each vertex of `ribbonPositions` lies across its strip: 1 on one edge, -1 on the other.
 * The line's heart (0) is whitened by the shader (D119).
 */
export function ribbonAcross(loop: PlanLoop): Float32Array {
  const out: number[] = [];
  loop.forEach((point, k) => {
    const next = loop[(k + 1) % loop.length] ?? point;
    if (Math.hypot(next[0] - point[0], next[1] - point[1]) === 0) return;
    out.push(1, -1, -1, 1, -1, 1);
  });
  return new Float32Array(out);
}
