/**
 * The pen of « La goutte d'encre » (docs/DECISIONS.md, D76): how the name جنتك is written on the
 * water, as a hand writes it, right to left. Pure TypeScript, no React.
 *
 * The ink shown is the icon's own outline (`LAUNCH_MARK.word`), uncovered by a wide stroke that
 * follows the pen: the centre line of each stroke below, on the icon's 1024 canvas, in the order
 * of the hand. Nothing is redrawn: the stroke only decides when each part of the outline shows.
 * The values are those of the approved mockup (gen/lancement/index.html, `PEN`).
 */
import { LAUNCH_MARK } from './mark-geometry';

export interface PenStroke {
  readonly id: 'jeem' | 'noon' | 'ta' | 'stem' | 'bowl' | 'hamza';
  /** The centre line, absolute `M`, `L`, `C` commands on the icon's canvas. */
  readonly d: string;
  /** The width of the stroke that uncovers the outline, in canvas units. */
  readonly width: number;
}

export const PEN: readonly PenStroke[] = [
  {
    id: 'jeem',
    d: 'M850,526 C795,562 742,512 706,542 C682,572 668,640 660,706 C716,702 772,640 802,578',
    width: 90,
  },
  {
    id: 'noon',
    d: 'M690,700 C668,720 644,712 634,688 L628,600 L634,688 C616,728 586,736 560,728',
    width: 62,
  },
  { id: 'ta', d: 'M580,690 C562,722 532,772 478,792', width: 124 },
  {
    id: 'stem',
    d: 'M480,790 C452,768 438,720 440,650 L447,520 C450,470 470,440 520,402 L758,219',
    width: 88,
  },
  {
    id: 'bowl',
    d: 'M444,630 C428,702 382,742 300,757 C220,770 122,772 100,716 C95,690 100,666 104,644',
    width: 104,
  },
  {
    id: 'hamza',
    d: 'M292,512 C250,545 234,575 258,592 C276,606 250,630 212,641',
    width: 78,
  },
];

/** The index in `PEN` of each stroke, by name. */
export const PEN_INDEX = Object.fromEntries(PEN.map((stroke, index) => [stroke.id, index])) as {
  readonly [K in PenStroke['id']]: number;
};

/**
 * The drops of the icon (`LAUNCH_MARK.drops`): 0 the two dots of the ta, 1 the nun's, 2 the jim's.
 * Each is set just after the stroke it belongs to. The jim's dot is the drop of water that falls.
 */
export const DOT_AFTER: readonly number[] = [PEN_INDEX.ta, PEN_INDEX.noon, PEN_INDEX.jeem];
export const JEEM_DOT = 2;

/** Points along each stroke for the light at the nib: this many steps of equal length. */
export const NIB_STEPS = 48;

type Point = readonly [number, number];

/**
 * The points of an outline, its curves cut in small straight steps. Reads the absolute commands
 * the icon's outlines and the pen use: `M`, `L`, `Q`, `C`, `Z`.
 */
export function samplePath(d: string, stepsPerCurve = 64): Point[][] {
  const tokens = d.match(/[MLQCZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const runs: Point[][] = [];
  let run: Point[] = [];
  let at: Point = [0, 0];
  let start: Point = [0, 0];
  let command = '';
  let index = 0;
  const number = () => Number(tokens[index++]);
  while (index < tokens.length) {
    const token = tokens[index] ?? '';
    if (/^[MLQCZ]$/i.test(token)) {
      command = token.toUpperCase();
      index += 1;
      if (command === 'Z') {
        run.push(start);
        at = start;
        continue;
      }
    }
    if (command === 'M') {
      if (run.length > 0) runs.push(run);
      at = [number(), number()];
      start = at;
      run = [at];
      command = 'L';
    } else if (command === 'L') {
      at = [number(), number()];
      run.push(at);
    } else if (command === 'Q') {
      const c: Point = [number(), number()];
      const end: Point = [number(), number()];
      const from = at;
      for (let step = 1; step <= stepsPerCurve; step += 1) {
        const u = step / stepsPerCurve;
        const v = 1 - u;
        run.push([
          v * v * from[0] + 2 * v * u * c[0] + u * u * end[0],
          v * v * from[1] + 2 * v * u * c[1] + u * u * end[1],
        ]);
      }
      at = end;
    } else if (command === 'C') {
      const c1: Point = [number(), number()];
      const c2: Point = [number(), number()];
      const end: Point = [number(), number()];
      const from = at;
      for (let step = 1; step <= stepsPerCurve; step += 1) {
        const u = step / stepsPerCurve;
        const v = 1 - u;
        run.push([
          v * v * v * from[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * end[0],
          v * v * v * from[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * end[1],
        ]);
      }
      at = end;
    } else {
      throw new Error(`Unexpected path data at "${token}"`);
    }
  }
  if (run.length > 0) runs.push(run);
  return runs;
}

/** A point of a sampled outline (there is always one at an index the loops below reach). */
function pointAt(points: readonly Point[], index: number): Point {
  return points[index] ?? [0, 0];
}

function distance(a: Point, b: Point): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function polylineLength(points: readonly Point[]): number {
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    length += distance(pointAt(points, i - 1), pointAt(points, i));
  }
  return length;
}

/** The length of a pen stroke on the canvas (its single run). */
export function strokeLength(d: string): number {
  return samplePath(d).reduce((sum, run) => sum + polylineLength(run), 0);
}

/** `steps + 1` points of the stroke at equal distances along it, flat: x0, y0, x1, y1… */
export function pointsAlong(d: string, steps: number): number[] {
  const points = samplePath(d).flat();
  const total = polylineLength(points);
  const out: number[] = [];
  let walked = 0;
  let segment = 1;
  for (let k = 0; k <= steps; k += 1) {
    const target = (total * k) / steps;
    while (segment < points.length - 1) {
      const length = distance(pointAt(points, segment - 1), pointAt(points, segment));
      if (walked + length >= target) break;
      walked += length;
      segment += 1;
    }
    const [ax, ay] = pointAt(points, segment - 1);
    const [bx, by] = pointAt(points, segment);
    const length = Math.hypot(bx - ax, by - ay);
    const u = length === 0 ? 0 : Math.min(1, Math.max(0, (target - walked) / length));
    out.push(ax + (bx - ax) * u, ay + (by - ay) * u);
  }
  return out;
}

/** The centre of the box around an outline (what a browser's `getBBox` gives). */
export function boxCentre(d: string): { x: number; y: number } {
  const points = samplePath(d).flat();
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

/** The length of each pen stroke, in canvas units, in the order of `PEN`. */
export const PEN_LENGTHS: readonly number[] = PEN.map((stroke) => strokeLength(stroke.d));

/** For the nib: each stroke's points at equal steps, flat, one array per stroke. */
export const PEN_POINTS: readonly (readonly number[])[] = PEN.map((stroke) =>
  pointsAlong(stroke.d, NIB_STEPS),
);

/** The centre of each drop of the icon, on the canvas: where each grows from, where the jim's falls from. */
export const DOT_CENTRES: readonly { x: number; y: number }[] = LAUNCH_MARK.drops.map(boxCentre);
