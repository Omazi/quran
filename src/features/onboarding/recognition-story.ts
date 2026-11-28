/**
 * The recognition page told as a story (owner, 27 November 2026; maquette-wow MOTION-SPEC.md §3):
 * a cue to tap "Écouter", the finger taps, the rosette listens with its heartbeat, it blooms in
 * gold with « Trouvé », and only then the card of the passage rises, into the room the button had.
 * Once per visit, then it rests on the card. Pure functions of the milliseconds since the page was
 * reached (worklets).
 */

export const RECOGNITION_STORY = {
  tapMs: 700,
  listenMs: 950,
  foundMs: 4300,
  cardMs: 5050,
  /** The finger comes in 450 ms (ease-out); the ring pulses every 1200 ms, 0.92 → 1.25. */
  fingerMs: 450,
  ringLoopMs: 1200,
  ringFrom: 0.92,
  ringTo: 1.25,
  ringOpacity: 0.9,
  /** The press: 0.95 in 140 ms (ease-out); the button goes in 300 ms. */
  pressMs: 140,
  pressScale: 0.95,
  buttonFadeMs: 300,
  buttonGoneScale: 0.9,
  /** The card: 520 ms on the drawer curve from 40 pt lower and 0.98, its opacity in 300 ms. */
  cardRiseMs: 520,
  cardFadeMs: 300,
  cardTravel: 40,
  cardScaleFrom: 0.98,
} as const;

export type StoryState = 'tap' | 'listening' | 'found' | 'where';

export interface StoryLook {
  /** What the line under the rosette says. */
  readonly state: StoryState;
  /** The button "Écouter": how visible (0 gone), how pressed (0 to 1). */
  readonly button: number;
  readonly press: number;
  /** The cue: the finger's approach (0 to 1) and the ring's pulse (its phase, 0 when none). */
  readonly finger: number;
  readonly ring: number;
  /** The rosette beats. */
  readonly listening: boolean;
  /** Milliseconds since the bloom started, −1 before. */
  readonly bloomSince: number;
  /** The card's rise, 0 to 1. */
  readonly card: number;
}

function clamp01(value: number): number {
  'worklet';
  return Math.min(1, Math.max(0, value));
}

function easeOut(t: number): number {
  'worklet';
  return 1 - Math.pow(1 - clamp01(t), 3);
}

/** The iOS drawer curve, cubic-bezier(0.32, 0.72, 0, 1), solved for x by bisection. */
export function drawerCurve(t: number): number {
  'worklet';
  const x = clamp01(t);
  if (x === 0 || x === 1) return x;
  const bezier = (u: number, a: number, b: number) =>
    3 * (1 - u) * (1 - u) * u * a + 3 * (1 - u) * u * u * b + u * u * u;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (low + high) / 2;
    if (bezier(mid, 0.32, 0) < x) low = mid;
    else high = mid;
  }
  return bezier((low + high) / 2, 0.72, 1);
}

/** The story at `ms` since the page was reached. With reduce motion, its end at once. */
export function recognitionStory(ms: number, reducedMotion: boolean): StoryLook {
  'worklet';
  const S = RECOGNITION_STORY;
  if (reducedMotion) {
    return {
      state: 'where',
      button: 0,
      press: 0,
      finger: 0,
      ring: 0,
      listening: false,
      bloomSince: -1,
      card: 1,
    };
  }
  const t = Math.max(0, ms);
  const isCue = t < S.listenMs;
  const card = t < S.cardMs ? 0 : drawerCurve((t - S.cardMs) / S.cardRiseMs);
  let state: StoryState = 'tap';
  if (t >= S.listenMs) state = 'listening';
  if (t >= S.foundMs) state = 'found';
  if (t >= S.cardMs + S.cardRiseMs) state = 'where';
  return {
    state,
    button: t < S.listenMs ? 1 : 1 - clamp01((t - S.listenMs) / S.buttonFadeMs),
    press: t < S.tapMs ? 0 : easeOut((t - S.tapMs) / S.pressMs),
    finger: isCue ? easeOut(t / S.fingerMs) : 0,
    ring: isCue ? (t % S.ringLoopMs) / S.ringLoopMs || 0.0001 : 0,
    listening: t >= S.listenMs && t < S.foundMs,
    bloomSince: t >= S.foundMs ? t - S.foundMs : -1,
    card,
  };
}

export type StoryEvent = 'tap' | 'found';

/** The moments felt in the hand between two clock readings: the tap, then the found. */
export function storyEventsBetween(from: number, to: number): StoryEvent[] {
  'worklet';
  const S = RECOGNITION_STORY;
  const events: StoryEvent[] = [];
  if (from < S.tapMs && to >= S.tapMs) events.push('tap');
  if (from < S.foundMs && to >= S.foundMs) events.push('found');
  return events;
}
