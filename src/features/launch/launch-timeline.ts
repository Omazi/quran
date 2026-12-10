/**
 * « La page enluminée » (docs/DECISIONS.md, D140; D139 for the owner's answers): the launch of
 * every opening of the app, on the app's paper (the warm black at night).
 *
 * On the native launch screen's flat paper, the gold settles turning from the top (the medallion,
 * a shamsa, and the page's rule), the paper's grain appears, the name جنتك is written in ink right
 * to left as a hand writes it, with a gold light at the nib (D76's pen); the leaf and the dots are
 * set; the dot of the jim is a drop of water: it falls, the phone answers once, softly, and the page
 * drinks it: an edge of water spreads over the paper and opens it onto the home (D139, 3).
 *
 * Everything is a pure function of the launch's own clock (milliseconds since the overlay's first
 * frame), of when the app was ready and of when the person touched the screen. The instants are
 * the mockup's (gen/accueil-v2/recommandation.md, « Le mouvement »). Marked as worklets: the overlay
 * computes them on the UI thread at every frame; the tests call them as plain functions. No worklet
 * here reads a captured name in a default parameter (D71).
 *
 * Frequency tier (animate skill › 1): once a day in full, then in brief. Purpose (› 2): preventing
 * a jarring change (the native launch screen into the first screen), then delight.
 */
import { motion } from '@/ui';

import { DOT_AFTER, JEEM_DOT, PEN, PEN_INDEX, PEN_LENGTHS, type PenStroke } from './launch-ink';

/**
 * The owner's switches, one constant each.
 * - `form`: `daily` (D139, 4: the full version, 1.7 s, at the first opening of the day, the brief
 *   one, 0.9 s, after), or `full` / `brief` at every opening.
 * - `haptic`: one soft impact on the frame the drop lands.
 */
export const LAUNCH_SETTINGS = {
  form: 'daily',
  haptic: true,
} as const satisfies { form: LaunchForm | 'daily'; haptic: boolean };

export type LaunchForm = 'full' | 'brief';
export type LaunchMotion = 'full' | 'brief' | 'reduced';

/** The curve of what enters and leaves (animate skill › 5: `cubic-bezier(0.23, 1, 0.32, 1)`). */
export const EASE_OUT = motion.curves.out;

export interface GestureTimeline {
  /**
   * The brief version: the page arrives already drawn (D139, 4), fading in from the native screen's
   * flat paper in `pageInMs`; nothing is written, turned or set.
   */
  readonly isDrawn: boolean;
  readonly pageInMs: number;
  /** The gold settles turning from the top, from `goldFrom` in `goldMs`; the paper's grain with it. */
  readonly goldFrom: number;
  readonly goldMs: number;
  /** The pen starts at `inkStart`; its speed on the icon's canvas, milliseconds per unit. */
  readonly inkStart: number;
  readonly penMsPerUnit: number;
  /** The leaf and the dots are set from `setAt`, never while the pen writes (mockup: 0.55 s). */
  readonly setAt: number;
  /** A dot is set `dotAfter` its stroke (and not before `setAt`), in `dotMs`, from `dotScaleFrom`. */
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
  /** The edge of water that opens the page: `frontAfter` the impact, in `frontMs`. */
  readonly frontAfter: number;
  readonly frontMs: number;
  /**
   * The garden's camera, held close on the fountain while the page is still there, steps back to
   * the home `cameraAfter` the water started to open, in `cameraMs` (the mockup: 1.0 s to 1.6 s).
   */
  readonly cameraAfter: number;
  readonly cameraMs: number;
  /**
   * The medallion and the name fade in `markFadeMs` after the impact: the water drinks what the
   * page carried. The mockup's key picture at 1.00 s has nothing of them left.
   */
  readonly markFadeMs: number;
  /** The last of the paper goes in the last `clearMs` of the opening. */
  readonly clearMs: number;
}

/** The mockup's instants (« Le mouvement », D139). */
export const TIMELINES: { readonly full: GestureTimeline; readonly brief: GestureTimeline } = {
  full: {
    isDrawn: false,
    pageInMs: 0,
    goldFrom: 50,
    goldMs: 400,
    inkStart: 100,
    penMsPerUnit: 0.27,
    setAt: 550,
    dotAfter: 0,
    dotMs: 100,
    dotScaleFrom: 0.55,
    leafMs: 100,
    leafFrom: 0.15,
    leafFoldedBy: 24,
    hangMs: 100,
    dropAt: 650,
    fall: 96,
    fallMs: 200,
    frontAfter: 0,
    // A spring without bounce: most of the screen open at 1.15 s, settled at 1.6 s, where the
    // mockup's camera stops stepping back.
    frontMs: 750,
    cameraAfter: 150,
    cameraMs: 600,
    markFadeMs: 180,
    clearMs: 150,
  },
  brief: {
    isDrawn: true,
    pageInMs: 120,
    goldFrom: 0,
    goldMs: 0,
    inkStart: 0,
    penMsPerUnit: 0,
    setAt: 0,
    dotAfter: 0,
    dotMs: 0,
    dotScaleFrom: 0.55,
    leafMs: 0,
    leafFrom: 0.15,
    leafFoldedBy: 24,
    hangMs: 0,
    dropAt: 140,
    fall: 96,
    fallMs: 200,
    frontAfter: 0,
    frontMs: 560,
    cameraAfter: 110,
    cameraMs: 450,
    markFadeMs: 130,
    clearMs: 120,
  },
};

/**
 * Reduce Motion (D139, 4): nothing turns or falls; the page appears (`fadeIn`), stays, and the home
 * comes in a fade of 0.4 s from `hold`; as long as the motion it replaces, in each form.
 */
export const REDUCED_TIMELINES = {
  full: { fadeIn: 300, hold: 1300, fadeOut: 400 },
  brief: { fadeIn: 120, hold: 500, fadeOut: 400 },
} as const;

/** A touch resolves the launch in this time, without a jump (the first drop's same 0.32 s, D61). */
export const SKIP_MS = 320;

/** Hanging, the drop grows 16 % longer and sags 2.5 points; waiting, it breathes every 0.9 s. */
export const HANG = { stretch: 0.16, sag: 2.5, breathMs: 900 } as const;

/** The opening: a spring without bounce, within half a percent of its end at 1 (D76's `SETTLE`). */
const SETTLE = 7.4;

/** The rule of the page dims to this as the page drinks the drop (the mockup's 0.55). */
export const FRAME_DIMMED = 0.55;
/** The rule is gone once the opening is this far: the water reaches it. */
const FRAME_GONE_AT = 0.7;

/** "Not yet": the app is not ready, nobody touched. A finite number, so the arithmetic stays finite. */
export const NEVER = 1e9;

/**
 * The instants the screen check holds the full launch at, to photograph it (`-screenCheckSeed
 * launch-gold`, `launch-page`, `launch-water`): the gold settling (the mockup's 0.35 s), the page
 * drawn just before the drop lets go, the water opening (the mockup's 1.00 s).
 */
export const CHECK_INSTANTS_MS = { gold: 350, page: 640, water: 1000 } as const;
export type LaunchCheckInstant = keyof typeof CHECK_INSTANTS_MS;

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
   * `launch`: « La page enluminée » of every opening (D140). `threshold`: its end, played once more
   * between « Créer mon jardin » and the garden (D113): the paper rises from the button, the page is
   * there, its drop falls, the water opens.
   */
  readonly kind: 'launch' | 'threshold';
  readonly motion: LaunchMotion;
  /** Which of the day's forms (D139, 4); Reduce Motion keeps its length. */
  readonly form: LaunchForm;
  readonly timeline: GestureTimeline;
  readonly ink: InkSchedule;
}

/**
 * The order of the hand (D76): jim, nun, ta one after the other; then the kaf leaves its knot both
 * ways at once (the stroke that rises to the leaf, the bowl that sweeps to the left); the kaf's
 * small sign last. A drawn page has everything written before its first frame.
 */
export function inkSchedule(timeline: GestureTimeline): InkSchedule {
  if (timeline.isDrawn) {
    return {
      strokes: PEN.map(() => [-1, 0] as const),
      dots: DOT_AFTER.map(() => -1),
      leafAt: -1,
      inkEnd: 0,
    };
  }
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
    dots: DOT_AFTER.map((stroke) =>
      Math.max(timeline.setAt, (strokes[stroke]?.[1] ?? 0) + timeline.dotAfter),
    ),
    leafAt: Math.max(timeline.setAt, stem[1] - 20),
    inkEnd: Math.max(stem[1], hamza[1]),
  };
}

/** The launch in one motion and one of the day's forms (the motion's own form when it says one). */
export function launchPlan(motion: LaunchMotion, form?: LaunchForm): LaunchPlan {
  const dayForm: LaunchForm = form ?? (motion === 'brief' ? 'brief' : 'full');
  const timeline = TIMELINES[motion === 'reduced' ? dayForm : motion];
  return { kind: 'launch', motion, form: dayForm, timeline, ink: inkSchedule(timeline) };
}

/**
 * The threshold (D113, mockup `planche-seuil-fr.jpg`, `thrStyle`: 2.1 s in all): the paper rises
 * from the button in `riseMs` and covers the screen (the garden is put under it then); the page,
 * already drawn, appears from `nameFrom` in `nameMs`, its drop with it; the drop lets go at
 * `dropAt`, falls, and the water opens the page. With Reduce Motion: the page fades in, holds, and
 * fades out (`reduced`), nothing rises or falls.
 */
export const THRESHOLD = {
  riseMs: 460,
  nameFrom: 210,
  nameMs: 290,
  dropAt: 684,
  reduced: { fadeIn: 200, hold: 300, fadeOut: 400 },
} as const;

/** The threshold's own pace (D113's values: its fall, its opening), on a page already drawn. */
const THRESHOLD_TIMELINE: GestureTimeline = {
  ...TIMELINES.brief,
  fallMs: 240,
  frontAfter: 40,
  frontMs: 1100,
  cameraAfter: 220,
  cameraMs: 880,
  markFadeMs: 250,
  clearMs: 380,
};

export function thresholdPlan(motion: LaunchMotion): LaunchPlan {
  return {
    kind: 'threshold',
    motion: motion === 'reduced' ? 'reduced' : 'full',
    form: 'full',
    timeline: THRESHOLD_TIMELINE,
    ink: inkSchedule(THRESHOLD_TIMELINE),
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

/** A cubic Bézier easing (x1, y1, x2, y2) solved for x, as a browser does (the mockup's `bezier`). */
export function bezier(x: number, curve: readonly [number, number, number, number]): number {
  'worklet';
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const x1 = curve[0];
  const y1 = curve[1];
  const x2 = curve[2];
  const y2 = curve[3];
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

/** `cubic-bezier(0.23, 1, 0.32, 1)`: what enters and leaves. */
export function easeOut(x: number): number {
  'worklet';
  return bezier(x, EASE_OUT);
}

/**
 * The opening's spring without bounce (animate skill › 5): from rest, fastest a tenth of the way,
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
  /** From here the first screen answers the finger, and what waits for the page to open starts. */
  readonly leavesAt: number;
  /** Nothing of the launch is left on the screen. */
  readonly endAt: number;
  /**
   * The threshold's paper covers the whole screen: what is under it can change (the garden comes).
   * 0 for the launch, which starts covered.
   */
  readonly coveredAt: number;
  /**
   * When the garden's camera starts to step back from the fountain to the home, and how long it
   * takes (D140, second round). `NEVER` and 0 with Reduce Motion: nothing moves.
   */
  readonly cameraAt: number;
  readonly cameraMs: number;
}

/**
 * When the camera leaves the fountain, for an opening that starts at `frontAt` and a launch that
 * is over at `endAt`: `cameraAfter` the water opened, and never so late that it would still be
 * moving once nothing of the page is left. A touch shortens it to the skip's own time.
 */
function cameraOf(
  timeline: GestureTimeline,
  frontAt: number,
  leavesAt: number,
  endAt: number,
): { cameraAt: number; cameraMs: number } {
  'worklet';
  const latest = Math.max(leavesAt, endAt - timeline.cameraMs);
  const cameraAt = Math.min(frontAt + timeline.cameraAfter, latest);
  return { cameraAt, cameraMs: Math.max(0, endAt - cameraAt) };
}

const NO_CAMERA = { cameraAt: NEVER, cameraMs: 0 } as const;

/**
 * The threshold's moments (`THRESHOLD`): covered once the paper has risen, the drop landing, the
 * water opening. A touch resolves it in `SKIP_MS`, but never before the paper covers the screen:
 * the garden is only put under it then.
 */
function thresholdMoments(plan: LaunchPlan, touchAt: number): LaunchMoments {
  'worklet';
  if (plan.motion === 'reduced') {
    const R = THRESHOLD.reduced;
    const out = R.fadeIn + R.hold;
    if (touchAt < NEVER) {
      const leave = Math.max(Math.min(touchAt, out), R.fadeIn);
      return {
        impactAt: NEVER,
        leavesAt: leave,
        endAt: leave + R.fadeOut,
        coveredAt: R.fadeIn,
        ...NO_CAMERA,
      };
    }
    return {
      impactAt: NEVER,
      leavesAt: out,
      endAt: out + R.fadeOut,
      coveredAt: R.fadeIn,
      ...NO_CAMERA,
    };
  }
  const T = plan.timeline;
  const impactAt = THRESHOLD.dropAt + T.fallMs;
  const frontAt = impactAt + T.frontAfter;
  const naturalEnd = frontAt + T.frontMs;
  const coveredAt = THRESHOLD.riseMs;
  if (touchAt < NEVER) {
    const skipAt = Math.max(touchAt, coveredAt);
    if (skipAt < naturalEnd) {
      const leavesAt = Math.min(skipAt, frontAt);
      const endAt = Math.min(naturalEnd, skipAt + SKIP_MS);
      return {
        impactAt: skipAt < impactAt ? NEVER : impactAt,
        leavesAt,
        endAt,
        coveredAt,
        ...cameraOf(T, frontAt, leavesAt, endAt),
      };
    }
  }
  return {
    impactAt,
    leavesAt: frontAt,
    endAt: naturalEnd,
    coveredAt,
    ...cameraOf(T, frontAt, frontAt, naturalEnd),
  };
}

/** Reduce Motion's lengths for a plan's form. */
function reducedOf(plan: LaunchPlan): { fadeIn: number; hold: number; fadeOut: number } {
  'worklet';
  return plan.form === 'brief' ? REDUCED_TIMELINES.brief : REDUCED_TIMELINES.full;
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
    const R = reducedOf(plan);
    const out = Math.max(R.hold, readyAt);
    if (touchAt < NEVER) {
      const leave = Math.max(Math.min(touchAt, out), readyAt);
      return {
        impactAt: NEVER,
        leavesAt: leave,
        endAt: leave + (leave < out ? SKIP_MS : R.fadeOut),
        coveredAt: 0,
        ...NO_CAMERA,
      };
    }
    return { impactAt: NEVER, leavesAt: out, endAt: out + R.fadeOut, coveredAt: 0, ...NO_CAMERA };
  }
  const T = plan.timeline;
  const dropAt = Math.max(T.dropAt, readyAt);
  const impactAt = dropAt + T.fallMs;
  const frontAt = impactAt + T.frontAfter;
  const naturalEnd = frontAt + T.frontMs;
  const skipAt = Math.max(touchAt, readyAt);
  if (touchAt < NEVER && skipAt < naturalEnd) {
    const skipped = skipAt < impactAt;
    const leavesAt = Math.min(skipAt, frontAt);
    const endAt = Math.min(naturalEnd, skipAt + SKIP_MS);
    return {
      impactAt: skipped ? NEVER : impactAt,
      leavesAt,
      endAt,
      coveredAt: 0,
      ...cameraOf(T, frontAt, leavesAt, endAt),
    };
  }
  return {
    impactAt,
    leavesAt: frontAt,
    endAt: naturalEnd,
    coveredAt: 0,
    ...cameraOf(T, frontAt, frontAt, naturalEnd),
  };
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
  /** The drop: how far it has come down (points of the mockup), how stretched, how visible. */
  readonly dropY: number;
  readonly dropStretch: number;
  readonly dropOpacity: number;
  /** How much of the gold has settled, turning clockwise from the top (the mockup's `ornamentP`). */
  readonly sweep: number;
  /** The drawn page (gold, name): 1, or its fade in from the flat paper (brief, Reduce Motion). */
  readonly page: number;
  /** The paper's light at its heart and its grain, which come with the gold. */
  readonly paperLight: number;
  /** The opening of the page, 0 (closed) to 1 (past the corners of the screen). */
  readonly front: number;
  /** The medallion, which fades as the page drinks the drop. */
  readonly medallionOpacity: number;
  /** The gold rule of the page: whole, dimmed when the drop lands, gone as the water reaches it. */
  readonly frameOpacity: number;
  /** The name and its dots. */
  readonly markOpacity: number;
  readonly markScale: number;
  /** The whole overlay: the last of the paper goes. */
  readonly overlayOpacity: number;
  /**
   * How far the threshold's paper has risen from the button, 0 to 1 (1: it covers the screen).
   * Always 1 for the launch, which starts on the paper.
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

/** The rule of the page as the page drinks the drop: dimmed, then gone where the water reaches it. */
function frameAfter(markOut: number, front: number): number {
  'worklet';
  const dimmed = 1 - (1 - FRAME_DIMMED) * markOut;
  return dimmed * (1 - seg(front, FRAME_DIMMED * FRAME_GONE_AT, FRAME_GONE_AT));
}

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
      sweep: 1,
      page: 1,
      paperLight: 1,
      front: 0,
      medallionOpacity: 1,
      frameOpacity: 1,
      markOpacity: 1,
      markScale: 1,
      overlayOpacity: shown,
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
  // Slow, fast, slow: the paper fills the screen (the mockup's smoothstep).
  const r = seg(t, 0, THRESHOLD.riseMs);
  const rise = r * r * (3 - 2 * r);
  const named = easeOut(seg(t, THRESHOLD.nameFrom, THRESHOLD.nameFrom + THRESHOLD.nameMs));
  const f = seg(t, THRESHOLD.dropAt, impactAt);
  let front = spring(seg(t, frontAt, frontAt + T.frontMs));
  let markOut = easeOut(seg(t, impactAt, impactAt + T.markFadeMs));
  let clear = seg(t, frontAt + T.frontMs - T.clearMs, frontAt + T.frontMs);
  let dropOpacity = t >= impactAt ? 0 : named;
  if (touched) {
    front = Math.max(front, easeOut(sk));
    markOut = Math.max(markOut, easeOut(seg(t, skipAt, skipAt + SKIP_MS * 0.5)));
    clear = Math.max(clear, seg(t, skipAt + SKIP_MS * 0.4, skipAt + SKIP_MS));
    if (skipped) dropOpacity = named * (1 - seg(t, skipAt, skipAt + 90));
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
    sweep: 1,
    page: named,
    paperLight: named,
    front,
    medallionOpacity: 1 - markOut,
    frameOpacity: frameAfter(markOut, front),
    markOpacity: named * (1 - markOut),
    markScale: 1 - 0.04 * markOut,
    overlayOpacity: 1 - clear,
    rise,
  };
}

/** The launch at `t`. `readyAt`, `touchAt`: `NEVER` for "not yet". */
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
    const R = reducedOf(plan);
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
      dropOpacity: shown,
      sweep: 1,
      page: shown,
      paperLight: shown,
      front: 0,
      medallionOpacity: 1,
      frameOpacity: 1,
      markOpacity: 1,
      markScale: 1,
      overlayOpacity: left,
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

  let strokes: readonly number[] = WRITTEN;
  let dots: readonly number[] = SET;
  let leaf = 1;
  let nibStroke = -1;
  let nibAlong = 0;
  let sweep = 1;
  let page = 1;
  let paperLight = 1;
  if (T.isDrawn) {
    // The brief version: the page already drawn, fading in from the native screen's flat paper.
    page = easeOut(seg(t, 0, T.pageInMs));
    paperLight = page;
  } else {
    const written: number[] = [];
    for (const [start, end] of ink.strokes) written.push(seg(t, start, end));
    strokes = written;
    const set: number[] = [];
    for (const dotAt of ink.dots) set.push(easeOut(seg(t, dotAt, dotAt + T.dotMs)));
    dots = set;
    leaf = easeOut(seg(t, ink.leafAt, ink.leafAt + T.leafMs));
    for (const stroke of NIB_ORDER) {
      const p = written[stroke] ?? 0;
      if (p > 0 && p < 1) {
        nibStroke = stroke;
        nibAlong = p;
        break;
      }
    }
    // The gold turns at a steady pace (animate skill › 5: constant motion is linear), as the
    // mockup's key picture shows it: three quarters round at 0.35 s.
    sweep = seg(t, T.goldFrom, T.goldFrom + T.goldMs);
    paperLight = easeOut(seg(t, T.goldFrom, T.goldFrom + T.goldMs));
  }

  // The drop grows heavy at its own time, whatever the app does; if the app is not ready when it
  // should let go, it holds there, heavy, breathing, until it is (it is the indicator).
  const hang = T.hangMs > 0 ? easeOut(seg(t, T.dropAt - T.hangMs, T.dropAt)) : 0;
  const waited = Math.max(0, Math.min(t, dropAt) - T.dropAt);
  const breath = waited > 0 ? 0.5 - 0.5 * Math.cos((waited / HANG.breathMs) * 2 * Math.PI) : 0;
  const f = seg(t, dropAt, impactAt);
  let dropOpacity = t >= impactAt ? 0 : 1;
  const dropY = T.fall * f * f + HANG.sag * hang + 1.5 * breath;
  const dropStretch = HANG.stretch * hang * (1 - f) + 0.05 * breath + 0.42 * f;

  let front = spring(seg(t, frontAt, frontAt + T.frontMs));
  let markOut = easeOut(seg(t, impactAt, impactAt + T.markFadeMs));
  let clear = seg(t, frontAt + T.frontMs - T.clearMs, frontAt + T.frontMs);
  if (touched) {
    // Touched: every value goes to its place at the end, in 0.32 s, never backwards.
    front = Math.max(front, easeOut(sk));
    markOut = Math.max(markOut, easeOut(seg(t, skipAt, skipAt + SKIP_MS * 0.5)));
    clear = Math.max(clear, seg(t, skipAt + SKIP_MS * 0.4, skipAt + SKIP_MS));
    if (skipped) dropOpacity = 1 - seg(t, skipAt, skipAt + 90);
  }
  return {
    strokes,
    dots,
    leaf,
    nibStroke,
    nibAlong,
    dropY,
    dropStretch,
    dropOpacity: Math.min(1, (dots[JEEM_DOT] ?? 0) * 3) * dropOpacity * page,
    sweep,
    page,
    paperLight,
    front,
    medallionOpacity: 1 - markOut,
    frameOpacity: frameAfter(markOut, front),
    markOpacity: 1 - markOut,
    markScale: 1 - 0.04 * markOut,
    overlayOpacity: 1 - clear,
    rise: 1,
  };
}

/** What happened between two frames of the launch clock, for the side that is not drawn. */
export interface LaunchStep {
  readonly landed: boolean;
  readonly left: boolean;
  readonly ended: boolean;
  /** The threshold's paper has just covered the screen (never for the launch). */
  readonly covered: boolean;
  /** The camera has just left the fountain for the home (D140); never with Reduce Motion. */
  readonly camera: boolean;
}

/** The frame from `before` to `now`: did the drop land, did the page start to open, is it over. */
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
    camera: m.cameraAt < NEVER && before < m.cameraAt && now >= m.cameraAt,
  };
}
