/**
 * The reader's drop under the finger (owner's decision of 29 November 2026, D65). Before its page
 * counts, the scroll alone moves the drop: it beads at the end of the page's thread and slides
 * toward the pill as the end of the page nears the screen, and scrolling back undoes it (gestures
 * › Track phase: the element is the finger, no easing, no duration). Once the page counts, gravity
 * finishes the fall from where the drop is, at the speed it had (apple-design › Velocity handoff),
 * on the same path as the time-based drop (`dropFrame`). Accueil's drop is not concerned.
 *
 * Pure worklets: the screen runs them on the UI thread for each scroll event and each frame of the
 * finish, with no React render. Every share and duration is in `READER_CONFIG.drop.scroll`.
 */

import { READER_CONFIG } from './config';
import {
  FORM_FROM_SCALE,
  FORM_SAG_POINTS,
  FRAME_MS,
  type DropFrame,
  type Point,
} from './drop-moment';

/** The way of the scroll over which the drop forms and slides, in points, for a screen's height. */
export function scrollDropRamp(viewportHeight: number): number {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    throw new RangeError(`A screen ${viewportHeight} points high has no room for the drop.`);
  }
  return viewportHeight * READER_CONFIG.drop.scroll.rampScreens;
}

/**
 * How far the scroll has brought the drop of the page ending at `pageEnd` (in the scroll's
 * content): 0 when that end is `ramp` below the bottom of the screen, 1 when it reaches it (where
 * the page counts, `scroll-reading.ts`). Below 0 further away, past 1 once the end is on screen;
 * NaN when no page waits (`pageEnd` NaN).
 */
export function scrollDropProgress(
  pageEnd: number,
  scrollTop: number,
  viewportHeight: number,
  ramp: number,
): number {
  'worklet';
  return 1 - (pageEnd - (scrollTop + viewportHeight)) / ramp;
}

/** The drop for a scroll position: its share of the fall, its size, how visible, its sag. */
export interface ScrollDropPose {
  /** The share of its fall it has travelled, from 0 at the end of the thread to 1 in the pill. */
  readonly s: number;
  readonly scale: number;
  readonly opacity: number;
  /** How far it hangs below the end of the thread while it beads, in points. */
  readonly sag: number;
}

const HIDDEN: ScrollDropPose = { s: 0, scale: FORM_FROM_SCALE, opacity: 0, sag: 0 };
/** The bead fades in over this share of its forming, so it never pops in. */
const FADE_IN_SHARE = 0.25;

export function scrollDropPose(progress: number): ScrollDropPose {
  'worklet';
  const { formShare, travelShare, overshootShare, rubberConstant } = READER_CONFIG.drop.scroll;
  if (!(progress > 0)) return HIDDEN;
  if (progress < formShare) {
    const formed = progress / formShare;
    return {
      s: 0,
      scale: FORM_FROM_SCALE + (1 - FORM_FROM_SCALE) * formed,
      opacity: Math.min(1, formed / FADE_IN_SHARE),
      sag: FORM_SAG_POINTS * formed,
    };
  }
  if (progress <= 1) {
    return {
      s: (travelShare * (progress - formShare)) / (1 - formShare),
      scale: 1,
      opacity: 1,
      sag: FORM_SAG_POINTS,
    };
  }
  // Past the edge: the further, the less it follows (apple-design › Rubber-banding).
  const over = progress - 1;
  const band = (over * rubberConstant) / (1 + over * rubberConstant);
  return {
    s: travelShare + (1 - travelShare) * overshootShare * band,
    scale: 1,
    opacity: 1,
    sag: FORM_SAG_POINTS,
  };
}

/**
 * The point at share `s` of the fall from `from` (the end of the thread) to `to` (the ring): the
 * path of `dropFrame`, down with the share and sideways with an ease-in-out of the time a free fall
 * takes to get there.
 */
export function dropPathPoint(s: number, from: Point, to: Point): Point {
  'worklet';
  const share = Math.min(1, Math.max(0, s));
  const startY = from.y + FORM_SAG_POINTS;
  const sideways = 0.5 - Math.cos(Math.PI * Math.sqrt(share)) / 2;
  return { x: from.x + (to.x - from.x) * sideways, y: startY + (to.y - startY) * share };
}

/**
 * The drop drawn for a pose: on the path once formed, at the end of the thread while it beads,
 * `presence` times its size (1 shown, 0 gone), stretched with its downward speed in points per
 * millisecond as the time-based drop is (none while the finger holds it).
 */
export function scrollDropFrame(
  pose: ScrollDropPose,
  from: Point,
  to: Point,
  presence: number,
  speedPointsPerMs = 0,
): DropFrame {
  'worklet';
  const { maxStretch, stretchPerPointPerFrame } = READER_CONFIG.drop;
  const point = pose.s > 0 ? dropPathPoint(pose.s, from, to) : { x: from.x, y: from.y + pose.sag };
  const stretch =
    1 + Math.min(maxStretch, Math.abs(speedPointsPerMs) * FRAME_MS * stretchPerPointPerFrame);
  const size = pose.scale * presence;
  return { x: point.x, y: point.y, scaleX: size / Math.sqrt(stretch), scaleY: size * stretch };
}

/** The speed of the drop, smoothed: `previous` moved toward `sample` by the time between them. */
export function smoothedVelocity(previous: number, sample: number, elapsedMs: number): number {
  'worklet';
  if (!(elapsedMs > 0)) return previous;
  const weight = 1 - Math.exp(-elapsedMs / READER_CONFIG.drop.scroll.velocitySmoothingMs);
  return previous + (sample - previous) * weight;
}

/** The speed handed to gravity: none when the scroll stopped a while ago. */
export function handoffVelocity(velocity: number, sinceLastSampleMs: number): number {
  'worklet';
  return sinceLastSampleMs > READER_CONFIG.drop.scroll.staleVelocityMs ? 0 : velocity;
}

/** The end of a fall under gravity, from a share and a speed (shares per millisecond). */
export interface DropFinishPlan {
  readonly s0: number;
  readonly v0: number;
  /** Shares per millisecond squared: the gravity of the time-based fall. */
  readonly gravity: number;
  readonly durationMs: number;
}

/**
 * Plans the rest of the fall once the page counted: from share `s0` at speed `v0`, under the
 * gravity of the time-based fall of `fallMs` (which covers the whole way from rest: share =
 * (t / fallMs)²). The speed is the finger's, never backwards and never more than
 * `maxHandoffSpeedRatio` times the speed that fall lands with; the fall only speeds up from there.
 */
export function planDropFinish(s0: number, v0: number, fallMs: number): DropFinishPlan {
  'worklet';
  const gravity = 2 / (fallMs * fallMs);
  const start = Math.min(1, Math.max(0, s0));
  const cap = (READER_CONFIG.drop.scroll.maxHandoffSpeedRatio * 2) / fallMs;
  const speed = v0 > 0 ? Math.min(cap, v0) : 0;
  const left = 1 - start;
  const durationMs =
    left <= 0 ? 0 : (-speed + Math.sqrt(speed * speed + 2 * gravity * left)) / gravity;
  return { s0: start, v0: speed, gravity, durationMs };
}

/** Where the drop is, and how fast it goes, `elapsedMs` after the hand-off. */
export function dropFinishAt(
  elapsedMs: number,
  plan: DropFinishPlan,
): { readonly s: number; readonly velocity: number } {
  'worklet';
  if (plan.durationMs <= 0) return { s: 1, velocity: plan.v0 };
  const t = Math.min(plan.durationMs, Math.max(0, elapsedMs));
  const s = plan.s0 + plan.v0 * t + (plan.gravity * t * t) / 2;
  return { s: t >= plan.durationMs ? 1 : Math.min(1, s), velocity: plan.v0 + plan.gravity * t };
}
