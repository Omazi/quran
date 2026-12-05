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
