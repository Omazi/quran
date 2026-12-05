/**
 * « La goutte d'encre » (docs/DECISIONS.md, D76): the launch of every opening of the app.
 *
 * The name جنتك is written in ink on the deep water, right to left, as a hand writes it, with a
 * light at the nib; the dots are set, the leaf opens at the tip of the kaf. The dot of the jim is
 * a drop of water: it grows heavy, lets go, falls into the water, the phone answers once, softly,
 * and the ripple it sends opens the water onto the first screen under the sky of the hour.
 *
 * Everything is a pure function of the launch's own clock (milliseconds since the overlay's first
 * frame), of when the app was ready and of when the person touched the screen, as the approved
 * mockup computes it (gen/lancement/index.html, `stateAt`) and as the first drop of the first
 * launch does (onboarding/first-drop.ts). Marked as worklets: the overlay computes them on the UI
 * thread at every frame; the tests call them as plain functions. No worklet here reads a captured
 * name in a default parameter (D71).
 *
 * Frequency tier (animate skill › 1): once per cold start. Purpose (› 2): preventing a jarring
 * change (the native launch screen into the first screen), then delight.
 */
import { DOT_AFTER, JEEM_DOT, PEN, PEN_INDEX, PEN_LENGTHS, type PenStroke } from './launch-ink';

/**
 * The owner's switches, one constant each (owner, 30 November 2026: he compares on his iPhone).
 * - `form`: `full` at every opening (3.2 s), or `brief` (1.24 s, the same gesture faster).
 * - `ink`: the name in `gold` (the first drop's ink, D61) or in `white` (the icon's).
 * - `haptic`: one soft impact on the frame the drop lands.
 */
export const LAUNCH_SETTINGS = {
  form: 'full',
  ink: 'gold',
  haptic: true,
} as const satisfies { form: LaunchForm; ink: 'gold' | 'white'; haptic: boolean };

export type LaunchForm = 'full' | 'brief';
export type LaunchMotion = 'full' | 'brief' | 'reduced';

/** The curve of what enters and leaves (animate skill › 5: `cubic-bezier(0.23, 1, 0.32, 1)`). */
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;

export interface GestureTimeline {
  /** One still frame of plain water first: the native launch screen's own colour. */
  readonly inkStart: number;
  /** The pen's speed on the icon's canvas, milliseconds per unit. */
  readonly penMsPerUnit: number;
  /** A dot is set this long after its stroke, in `dotMs`, from `dotScaleFrom` of its size. */
  readonly dotAfter: number;
  readonly dotMs: number;
  readonly dotScaleFrom: number;
  /** The leaf opens from `leafFrom` of its size, folded by `leafFoldedBy` degrees. */
  readonly leafMs: number;
  readonly leafFrom: number;
  readonly leafFoldedBy: number;
  /** The drop grows heavy for `hangMs`, lets go at `dropAt` (or when the app is ready), falls `fall` points in `fallMs`. */
  readonly hangMs: number;
  readonly dropAt: number;
  readonly fall: number;
  readonly fallMs: number;
  /** The ripple that opens the water: `frontAfter` the impact, in `frontMs`. */
  readonly frontAfter: number;
  readonly frontMs: number;
  /** The ring behind, over the first screen, starts `ringTrail` after the front. */
  readonly ringTrail: number;
  /** The mark fades in `markFadeMs`, the light where the drop landed lasts `bloomMs`. */
  readonly markFadeMs: number;
  readonly bloomMs: number;
  /** The last of the water goes in the last `clearMs` of the ripple. */
  readonly clearMs: number;
}

/** The mockup's `TIMELINES` (owner's values of 30 November 2026). */
export const TIMELINES: { readonly full: GestureTimeline; readonly brief: GestureTimeline } = {
  full: {
    inkStart: 40,
    penMsPerUnit: 0.75,
    dotAfter: 60,
    dotMs: 300,
    dotScaleFrom: 0.55,
    leafMs: 650,
    leafFrom: 0.15,
    leafFoldedBy: 24,
    hangMs: 420,
    dropAt: 1850,
    fall: 100,
    fallMs: 240,
    frontAfter: 40,
    frontMs: 1100,
    ringTrail: 160,
    markFadeMs: 420,
    bloomMs: 560,
    clearMs: 380,
  },
  brief: {
    inkStart: 30,
    penMsPerUnit: 0.2,
    dotAfter: 20,
    dotMs: 150,
    dotScaleFrom: 0.55,
    leafMs: 260,
    leafFrom: 0.15,
    leafFoldedBy: 24,
    hangMs: 120,
    dropAt: 520,
    fall: 100,
    fallMs: 170,
    frontAfter: 20,
    frontMs: 520,
    ringTrail: 90,
    markFadeMs: 220,
    bloomMs: 320,
    clearMs: 200,
  },
};

/** Reduce Motion: nothing moves. The finished name fades in, stays, and everything fades out. */
export const REDUCED_TIMELINE = { fadeIn: 300, hold: 1600, fadeOut: 400 } as const;

/** A touch resolves the launch in this time, without a jump (the first drop's same 0.32 s, D61). */
export const SKIP_MS = 320;

/** Hanging, the drop grows 16 % longer and sags 2.5 points; waiting, it breathes every 0.9 s. */
export const HANG = { stretch: 0.16, sag: 2.5, breathMs: 900 } as const;

/** The ripple: a spring without bounce, within half a percent of its end at 1 (mockup `SETTLE`). */
const SETTLE = 7.4;

/** "Not yet": the app is not ready, nobody touched. A finite number, so the arithmetic stays finite. */
export const NEVER = 1e9;

/** When each stroke of the pen is written, for one form. Times in ms of the launch clock. */
export interface InkSchedule {
  readonly strokes: readonly (readonly [number, number])[];
  /** When each dot (`LAUNCH_MARK.drops`) starts to be set. */
  readonly dots: readonly number[];
  readonly leafAt: number;
  readonly inkEnd: number;
}

/** What the launch plays: its form and every time it needs. Plain data: it goes to the UI thread. */
export interface LaunchPlan {
  /**
   * `launch`: « La goutte d'encre » of every opening (D76). `threshold`: its end, played once more
   * between « Créer mon jardin » and the garden (D113): the water rises from the button, the
   * name is there, its drop falls, the water opens.
   */
  readonly kind: 'launch' | 'threshold';
  readonly motion: LaunchMotion;
  readonly timeline: GestureTimeline;
  readonly ink: InkSchedule;
}

/**
 * The order of the hand (mockup `scheduleOf`): jim, nun, ta one after the other; then the kaf
 * leaves its knot both ways at once (the stroke that rises to the leaf, the bowl that sweeps to
 * the left); the kaf's small sign last.
 */
export function inkSchedule(timeline: GestureTimeline): InkSchedule {
  const times = new Map<PenStroke['id'], readonly [number, number]>();
  const write = (id: PenStroke['id'], start: number) => {
    const span = [start, start + PEN_LENGTHS[PEN_INDEX[id]]! * timeline.penMsPerUnit] as const;
    times.set(id, span);
    return span;
  };
  let t = timeline.inkStart;
  for (const id of ['jeem', 'noon', 'ta'] as const) t = write(id, t)[1] - 8;
  const stem = write('stem', t);
  const bowl = write('bowl', t);
  const hamza = write('hamza', bowl[1] + 14);
  const strokes = PEN.map((stroke) => times.get(stroke.id) ?? ([0, 0] as const));
  return {
    strokes,
    dots: DOT_AFTER.map((stroke) => (strokes[stroke]?.[1] ?? 0) + timeline.dotAfter),
    leafAt: stem[1] - 20,
    inkEnd: Math.max(stem[1], hamza[1]),
  };
}

export function launchPlan(motion: LaunchMotion): LaunchPlan {
  const timeline = TIMELINES[motion === 'brief' ? 'brief' : 'full'];
  return { kind: 'launch', motion, timeline, ink: inkSchedule(timeline) };
}

/**
 * The threshold (D113, mockup `planche-seuil-fr.jpg`, `thrStyle`: 2.1 s in all): the water rises
 * from the button in `riseMs` and covers the screen (the garden is put under it then); the name,
 * already written, appears from `nameFrom` in `nameMs`, its drop with it; the drop lets go at
 * `dropAt` and falls as the launch's (`fallMs`), and the ripple opens the water as the launch's
 * (`frontAfter`, `frontMs`). With Reduce Motion: the water and the name fade in, hold, and fade
 * out (`reduced`), nothing rises or falls.
 */
export const THRESHOLD = {
  riseMs: 460,
  nameFrom: 210,
  nameMs: 290,
  dropAt: 684,
  reduced: { fadeIn: 200, hold: 300, fadeOut: 400 },
} as const;

export function thresholdPlan(motion: LaunchMotion): LaunchPlan {
  const timeline = TIMELINES.full;
  return {
    kind: 'threshold',
    motion: motion === 'reduced' ? 'reduced' : 'full',
    timeline,
    ink: inkSchedule(timeline),
  };
}

// --- small maths, as worklets ----------------------------------------------------------------

export function clamp01(value: number): number {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

/** `t` from `a` to `b` as 0 to 1, clamped (the mockup's `seg`). */
export function seg(t: number, a: number, b: number): number {
  'worklet';
  return clamp01((t - a) / (b - a));
}

export function lerp(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}

/** `cubic-bezier(0.23, 1, 0.32, 1)` solved for x, as a browser does (the mockup's `bezier`). */
export function easeOut(x: number): number {
  'worklet';
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const x1 = 0.23;
  const y1 = 1;
  const x2 = 0.32;
  const y2 = 1;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  let u = x;
  for (let i = 0; i < 8; i += 1) {
    const d = ((ax * u + bx) * u + cx) * u - x;
    const slope = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(d) < 1e-5 || slope === 0) break;
    u -= d / slope;
  }
  return ((ay * u + by) * u + cy) * u;
}

/**
 * The ripple's spring without bounce (animate skill › 5): from rest, fastest a tenth of the way,
 * settled at 1. What `withSpring({ dampingRatio: 1 })` does, computed from a clock.
 */
export function spring(p: number): number {
  'worklet';
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  return (1 - (1 + SETTLE * p) * Math.exp(-SETTLE * p)) / (1 - (1 + SETTLE) * Math.exp(-SETTLE));
}

// --- the moments ------------------------------------------------------------------------------

/** The moments that matter outside the drawing: the haptic, the hand-over, the end. */
export interface LaunchMoments {
  /** The frame the drop lands (the haptic), or `NEVER` when there is none (touched before, Reduce Motion). */
  readonly impactAt: number;
  /** From here the first screen answers the finger, and what waits for the water to open starts. */
  readonly leavesAt: number;
  /** Nothing of the launch is left on the screen. */
  readonly endAt: number;
  /**
   * The threshold's water covers the whole screen: what is under it can change (the garden comes).
   * 0 for the launch, which starts covered.
   */
  readonly coveredAt: number;
}

/**
 * The threshold's moments (`THRESHOLD`): covered once the water has risen, the drop landing, the
 * water opening. A touch resolves it in `SKIP_MS`, but never before the water covers the screen:
 * the garden is only put under it then.
 */
function thresholdMoments(plan: LaunchPlan, touchAt: number): LaunchMoments {
  'worklet';
  if (plan.motion === 'reduced') {
    const R = THRESHOLD.reduced;
    const out = R.fadeIn + R.hold;
    if (touchAt < NEVER) {
      const leave = Math.max(Math.min(touchAt, out), R.fadeIn);
      return { impactAt: NEVER, leavesAt: leave, endAt: leave + R.fadeOut, coveredAt: R.fadeIn };
    }
    return { impactAt: NEVER, leavesAt: out, endAt: out + R.fadeOut, coveredAt: R.fadeIn };
  }
  const T = plan.timeline;
  const impactAt = THRESHOLD.dropAt + T.fallMs;
  const frontAt = impactAt + T.frontAfter;
  const naturalEnd = frontAt + T.frontMs;
  const coveredAt = THRESHOLD.riseMs;
  if (touchAt < NEVER) {
    const skipAt = Math.max(touchAt, coveredAt);
    if (skipAt < naturalEnd) {
      return {
        impactAt: skipAt < impactAt ? NEVER : impactAt,
        leavesAt: Math.min(skipAt, frontAt),
        endAt: Math.min(naturalEnd, skipAt + SKIP_MS),
        coveredAt,
      };
    }
  }
  return { impactAt, leavesAt: frontAt, endAt: naturalEnd, coveredAt };
}

/**
 * When the drop lets go, lands, the water opens and the launch ends, for an app ready at
 * `readyAt` and a touch at `touchAt` (`NEVER` for "not yet"). A touch resolves the launch in
 * `SKIP_MS`, but never before the app is ready: until then the drop waits, it is the indicator.
 */
export function launchMoments(plan: LaunchPlan, readyAt: number, touchAt: number): LaunchMoments {
  'worklet';
  if (plan.kind === 'threshold') return thresholdMoments(plan, touchAt);
  if (plan.motion === 'reduced') {
    const out = Math.max(REDUCED_TIMELINE.hold, readyAt);
    if (touchAt < NEVER) {
      const leave = Math.max(Math.min(touchAt, out), readyAt);
      return {
        impactAt: NEVER,
        leavesAt: leave,
        endAt: leave + (leave < out ? SKIP_MS : REDUCED_TIMELINE.fadeOut),
        coveredAt: 0,
      };
    }
    return { impactAt: NEVER, leavesAt: out, endAt: out + REDUCED_TIMELINE.fadeOut, coveredAt: 0 };
  }
  const T = plan.timeline;
  const dropAt = Math.max(T.dropAt, readyAt);
  const impactAt = dropAt + T.fallMs;
  const frontAt = impactAt + T.frontAfter;
  const naturalEnd = frontAt + T.frontMs;
  const skipAt = Math.max(touchAt, readyAt);
  if (touchAt < NEVER && skipAt < naturalEnd) {
    const skipped = skipAt < impactAt;
    return {
      impactAt: skipped ? NEVER : impactAt,
      leavesAt: Math.min(skipAt, frontAt),
      endAt: Math.min(naturalEnd, skipAt + SKIP_MS),
      coveredAt: 0,
    };
  }
  return { impactAt, leavesAt: frontAt, endAt: naturalEnd, coveredAt: 0 };
}

// --- one frame --------------------------------------------------------------------------------

/** The whole launch at one moment. Every value is from 0 to 1 unless it says otherwise. */
export interface LaunchFrame {
  /** How much of each pen stroke is written, in the order of `PEN`. */
  readonly strokes: readonly number[];
  /** How far each dot is set, in the order of `LAUNCH_MARK.drops`. */
  readonly dots: readonly number[];
  readonly leaf: number;
  /** The stroke the nib is on (-1: the pen is lifted) and how far along it. */
  readonly nibStroke: number;
  readonly nibAlong: number;
  /** The drop: how far it has come down (points), how stretched, how visible. */
  readonly dropY: number;
  readonly dropStretch: number;
  readonly dropOpacity: number;
  /** The opening of the water, 0 (closed) to 1 (past the corners of the screen). */
  readonly front: number;
  readonly markOpacity: number;
  readonly markScale: number;
  /** The whole overlay: the last of the water goes. */
  readonly overlayOpacity: number;
  /** The light in the water, which comes as the ink starts. */
  readonly pool: number;
  /** The ring ahead on the water, the ring behind over the first screen, the light at the impact. */
  readonly ringA: number;
  readonly ringC: number;
  readonly bloom: number;
  /**
   * How far the threshold's water has risen from the button, 0 to 1 (1: it covers the screen).
   * Always 1 for the launch, which starts on the water.
   */
  readonly rise: number;
}

const WRITTEN = [1, 1, 1, 1, 1, 1];
const SET = [1, 1, 1];

/** The nib is on the stroke being written; when two are (the kaf), the one nearer its end of the hand. */
const NIB_ORDER = [
  PEN_INDEX.hamza,
  PEN_INDEX.stem,
  PEN_INDEX.bowl,
  PEN_INDEX.ta,
  PEN_INDEX.noon,
  PEN_INDEX.jeem,
];

/** The threshold at `t` (D113, the mockup's `thrStyle`); `touchAt`: `NEVER` for "not yet". */
function thresholdFrame(t: number, plan: LaunchPlan, touchAt: number): LaunchFrame {
  'worklet';
  const moments = launchMoments(plan, 0, touchAt);
  if (plan.motion === 'reduced') {
    const R = THRESHOLD.reduced;
    const shown =
      easeOut(seg(t, 0, R.fadeIn)) * (1 - easeOut(seg(t, moments.leavesAt, moments.endAt)));
    return {
      strokes: WRITTEN,
      dots: SET,
      leaf: 1,
      nibStroke: -1,
      nibAlong: 0,
      dropY: 0,
      dropStretch: 0,
      dropOpacity: shown,
      front: 0,
      markOpacity: shown,
      markScale: 1,
      overlayOpacity: shown,
      pool: 1,
      ringA: 0,
      ringC: 0,
      bloom: 0,
      rise: 1,
    };
  }
  const T = plan.timeline;
  const impactAt = THRESHOLD.dropAt + T.fallMs;
  const frontAt = impactAt + T.frontAfter;
  const touched = touchAt < NEVER;
  const skipAt = touched ? Math.max(touchAt, moments.coveredAt) : NEVER;
  const skipped = moments.impactAt === NEVER;
  const sk = touched ? seg(t, skipAt, skipAt + SKIP_MS) : 0;
  // Slow, fast, slow: the water fills the screen (the mockup's smoothstep).
  const r = seg(t, 0, THRESHOLD.riseMs);
  const rise = r * r * (3 - 2 * r);
  const named = easeOut(seg(t, THRESHOLD.nameFrom, THRESHOLD.nameFrom + THRESHOLD.nameMs));
  const f = seg(t, THRESHOLD.dropAt, impactAt);
  let front = spring(seg(t, frontAt, frontAt + T.frontMs));
  let markOut = easeOut(seg(t, impactAt, impactAt + T.markFadeMs));
  let clear = seg(t, frontAt + T.frontMs - T.clearMs, frontAt + T.frontMs);
  let ringA = seg(t, impactAt, impactAt + T.frontMs * 0.8);
  let ringC = seg(t, frontAt + T.ringTrail, frontAt + T.frontMs - 20);
  let bloom = seg(t, impactAt, impactAt + T.bloomMs);
  let dropOpacity = t >= impactAt ? 0 : named;
  if (touched) {
    front = Math.max(front, easeOut(sk));
    markOut = Math.max(markOut, easeOut(seg(t, skipAt, skipAt + SKIP_MS * 0.5)));
    clear = Math.max(clear, seg(t, skipAt + SKIP_MS * 0.4, skipAt + SKIP_MS));
    if (skipped) {
      dropOpacity = named * (1 - seg(t, skipAt, skipAt + 90));
      ringA = 0;
      ringC = 0;
      bloom = 0;
    }
  }
  return {
    strokes: WRITTEN,
    dots: SET,
    leaf: 1,
    nibStroke: -1,
    nibAlong: 0,
    dropY: T.fall * f * f,
    dropStretch: 0.42 * f,
    dropOpacity,
    front,
    markOpacity: named * (1 - markOut),
    markScale: 1 - 0.04 * markOut,
    overlayOpacity: 1 - clear,
    pool: 1,
    ringA,
    ringC,
    bloom,
    rise,
  };
}

/** The launch at `t` (mockup `stateAt`). `readyAt`, `touchAt`: `NEVER` for "not yet". */
export function launchFrame(
  t: number,
  plan: LaunchPlan,
  readyAt: number,
  touchAt: number,
): LaunchFrame {
  'worklet';
  if (plan.kind === 'threshold') return thresholdFrame(t, plan, touchAt);
  const moments = launchMoments(plan, readyAt, touchAt);
  if (plan.motion === 'reduced') {
    const R = REDUCED_TIMELINE;
    const fadeOut = moments.endAt - moments.leavesAt;
    const shown = easeOut(seg(t, 0, R.fadeIn));
    const left = 1 - easeOut(seg(t, moments.leavesAt, moments.leavesAt + fadeOut));
    return {
      strokes: WRITTEN,
      dots: SET,
      leaf: 1,
      nibStroke: -1,
      nibAlong: 0,
      dropY: 0,
      dropStretch: 0,
      dropOpacity: shown * left,
      front: 0,
      markOpacity: shown * left,
      markScale: 1,
      overlayOpacity: left,
      pool: shown,
      ringA: 0,
      ringC: 0,
      bloom: 0,
      rise: 1,
    };
  }

  const T = plan.timeline;
  const ink = plan.ink;
  const dropAt = Math.max(T.dropAt, readyAt);
  const impactAt = dropAt + T.fallMs;
  const frontAt = impactAt + T.frontAfter;
  const touched = touchAt < NEVER;
  const skipAt = touched ? Math.max(touchAt, readyAt) : NEVER;
  const skipped = moments.impactAt === NEVER;
  const sk = touched ? seg(t, skipAt, skipAt + SKIP_MS) : 0;

  const strokes: number[] = [];
  for (const [start, end] of ink.strokes) {
    strokes.push(seg(t, start, end));
  }
  const dots: number[] = [];
  for (const dotAt of ink.dots) {
    dots.push(easeOut(seg(t, dotAt, dotAt + T.dotMs)));
  }
  const leaf = easeOut(seg(t, ink.leafAt, ink.leafAt + T.leafMs));
  let nibStroke = -1;
  let nibAlong = 0;
  for (const stroke of NIB_ORDER) {
    const p = strokes[stroke] ?? 0;
    if (p > 0 && p < 1) {
      nibStroke = stroke;
      nibAlong = p;
      break;
    }
  }

  // The drop grows heavy at its own time, whatever the app does; if the app is not ready when it
  // should let go, it holds there, heavy, breathing, until it is (it is the indicator).
  const hang = easeOut(seg(t, T.dropAt - T.hangMs, T.dropAt));
  const waited = Math.max(0, Math.min(t, dropAt) - T.dropAt);
  const breath = waited > 0 ? 0.5 - 0.5 * Math.cos((waited / HANG.breathMs) * 2 * Math.PI) : 0;
  const f = seg(t, dropAt, impactAt);
  let dropOpacity = t >= impactAt ? 0 : 1;
  const dropY = T.fall * f * f + HANG.sag * hang + 1.5 * breath;
  const dropStretch = HANG.stretch * hang * (1 - f) + 0.05 * breath + 0.42 * f;

  let front = spring(seg(t, frontAt, frontAt + T.frontMs));
  let markOut = easeOut(seg(t, impactAt, impactAt + T.markFadeMs));
  let clear = seg(t, frontAt + T.frontMs - T.clearMs, frontAt + T.frontMs);
  let ringA = seg(t, impactAt, impactAt + T.frontMs * 0.8);
  let ringC = seg(t, frontAt + T.ringTrail, frontAt + T.frontMs - 20);
  let bloom = seg(t, impactAt, impactAt + T.bloomMs);
  if (touched) {
    // Touched: every value goes to its place at the end, in 0.32 s, never backwards.
    front = Math.max(front, easeOut(sk));
    markOut = Math.max(markOut, easeOut(seg(t, skipAt, skipAt + SKIP_MS * 0.5)));
    clear = Math.max(clear, seg(t, skipAt + SKIP_MS * 0.4, skipAt + SKIP_MS));
    if (skipped) {
      dropOpacity = 1 - seg(t, skipAt, skipAt + 90);
      ringA = 0;
      ringC = 0;
      bloom = 0;
    }
  }
  return {
    strokes,
    dots,
    leaf,
    nibStroke,
    nibAlong,
    dropY,
    dropStretch,
    dropOpacity: Math.min(1, (dots[JEEM_DOT] ?? 0) * 3) * dropOpacity,
    front,
    markOpacity: 1 - markOut,
    markScale: 1 - 0.04 * markOut,
    overlayOpacity: 1 - clear,
    pool: easeOut(seg(t, T.inkStart, T.inkStart + 420)),
    ringA,
    ringC,
    bloom,
    rise: 1,
  };
}

/** What happened between two frames of the launch clock, for the side that is not drawn. */
export interface LaunchStep {
  readonly landed: boolean;
  readonly left: boolean;
  readonly ended: boolean;
  /** The threshold's water has just covered the screen (never for the launch). */
  readonly covered: boolean;
}

/** The frame from `before` to `now`: did the drop land, did the water start to open, is it over. */
export function launchStep(
  before: number,
  now: number,
  plan: LaunchPlan,
  readyAt: number,
  touchAt: number,
): LaunchStep {
  'worklet';
  const m = launchMoments(plan, readyAt, touchAt);
  return {
    landed: m.impactAt < NEVER && before < m.impactAt && now >= m.impactAt,
    left: now >= m.leavesAt,
    ended: now >= m.endAt,
    covered: plan.kind === 'threshold' && before < m.coveredAt && now >= m.coveredAt,
  };
}
