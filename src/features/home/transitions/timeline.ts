/**
 * The passages from the home garden to the reader, to the listening and to a friend's garden, as
 * the validated mockup plays them (docs/design/maquette-wow, `js/app.js` toReader, fromReader,
 * toListen, fromListen, toFriend; shots 10 to 13, 30 to 33, 40 to 43). Pure: the timings, the
 * curves and the geometry of each frame. The values are written out in
 * docs/design/maquette-wow/MOTION.md; change both together. The frame functions are worklets:
 * Reanimated runs them on the UI thread, every frame, without React.
 */

export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A cubic Bézier curve, as `cubic-bezier(x1, y1, x2, y2)`. */
export interface Curve {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/** The mockup's curves (`FX.E`): strong ease-out, ease-in-out for moves, iOS's drawer. */
export const CURVES = {
  easeOut: { x1: 0.23, y1: 1, x2: 0.32, y2: 1 },
  easeInOut: { x1: 0.77, y1: 0, x2: 0.175, y2: 1 },
  drawer: { x1: 0.32, y1: 0.72, x2: 0, y2: 1 },
} as const satisfies Record<string, Curve>;

export const HOME_TRANSITIONS = {
  read: {
    /** The page opens from the button to the screen (`clip` tween: 680, drawer, after 60). */
    openMs: 680,
    openDelayMs: 60,
    /** Corner radius of the page: the button's capsule, then the screen's corners. */
    radiusFrom: 26,
    radiusTo: 56,
    /** The text rises line after line (`kids`: 26 points, 620, ease-out, 200 + 50 each). */
    textRise: { distance: 26, ms: 620, delayMs: 200, staggerMs: 50 },
    /** Back: the page becomes glass and goes into the button (520, drawer, after 120). */
    closeMs: 520,
    closeDelayMs: 120,
    /** The home's glass steps aside while the page rises, and comes back after it (homeOut). */
    homeOutMs: 300,
  },
  recognize: {
    /** The listening ground opens in a circle from the button (720, ease-out, after 40). */
    revealMs: 720,
    revealDelayMs: 40,
    /** The rosette grows out of the button and turns one eighth (860, ease-in-out). */
    growMs: 860,
    turnDegrees: 45,
    /** Height of the arc it rises along, in points (`- Math.sin(πk) * 30`). */
    arc: 30,
    /** Back: the circle closes (560, ease-in-out, after 120), the rosette returns (640). */
    closeMs: 560,
    closeDelayMs: 120,
    returnMs: 640,
    /** The circle reaches a little past the farthest corner (`+ 20`). */
    coverMargin: 20,
  },
  friend: {
    /** The garden turns a quarter while a wave of light crosses it (2000 and 1800, ease-in-out). */
    turnMs: 2000,
    waveMs: 1800,
    /** A breath out and in during the turn (zoom 1 → 0.86 → 1, 900 then 1000). */
    breath: { zoom: 0.86, outMs: 900, inMs: 1000 },
    /** His card rises (560, drawer, from 40 points and 0.98). */
    cardMs: 560,
  },
  /** With Reduce Motion, every passage is a crossfade of this length (`anim opacity 220`). */
  crossfadeMs: 220,
} as const;

function assertProgress(t: number): void {
  'worklet';
  if (!(t >= 0 && t <= 1)) throw new RangeError(`A progress goes from 0 to 1, not ${t}.`);
}

function lerp(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}

/** The rectangle `t` of the way from `from` to `to`. */
export function lerpRect(from: Rect, to: Rect, t: number): Rect {
  'worklet';
  assertProgress(t);
  return {
    left: lerp(from.left, to.left, t),
    top: lerp(from.top, to.top, t),
    width: lerp(from.width, to.width, t),
    height: lerp(from.height, to.height, t),
  };
}

/**
 * How opaque the rising page is (`--solid`): frosted glass that shows the garden for the first
 * half, then the paper comes in quickly, all paper at the end.
 */
export function pageSolidity(t: number): number {
  'worklet';
  assertProgress(t);
  return 0.2 + 0.8 * Math.max(0, (t - 0.5) / 0.5) ** 2;
}

/** On the way back the page turns to glass again as it goes into the button. */
export function returnSolidity(t: number): number {
  'worklet';
  assertProgress(t);
  return 1 - 0.72 * t;
}

/**
 * Where the rosette is, `k` of the way from the button to its place: across with an ease-out (a
 * cubic one, close to the mockup's `E.out` and cheap enough for every frame),
 * up with the progress, along an arc above the straight line.
 */
export function arcPoint(from: Point, to: Point, k: number): Point {
  'worklet';
  assertProgress(k);
  const across = 1 - (1 - k) ** 3;
  return {
    x: lerp(from.x, to.x, across),
    y: lerp(from.y, to.y, k) - Math.sin(Math.PI * k) * HOME_TRANSITIONS.recognize.arc,
  };
}

/** The radius of a circle from `center` that covers the whole view. */
export function coverRadius(view: { width: number; height: number }, center: Point): number {
  const dx = Math.max(center.x, view.width - center.x);
  const dy = Math.max(center.y, view.height - center.y);
  return Math.hypot(dx, dy) + HOME_TRANSITIONS.recognize.coverMargin;
}
