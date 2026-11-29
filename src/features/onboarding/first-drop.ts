/**
 * The first drop: the moment of the first page of the first launch (maquette « La première
 * goutte », renders 01 to 06, approved by the owner on 29 November 2026; docs/DECISIONS.md, D61).
 *
 * The water of the launch stays: it is the night of the first page. The basmala is written on it
 * in gold ink, as a hand writes it: the strokes of the letters word by word from the right, the
 * dots of each word, then the vowel signs, then the ornament. A drop forms under the line, holds,
 * and falls slowly on the dark earth. Where it lands, the phone answers (a sound and a haptic on
 * that frame), a ring of light crosses the ground, and in its wake the complete garden shows for
 * a second and a half, as a mirage. Then the dawn has risen: the bare earth, the plan of the
 * garden traced in gold, a sprout, and « Une terre nue. ».
 *
 * Everything here is a pure function of the moment's own clock (milliseconds since it started) and
 * of `skip`, which goes from 0 to 1 when the person touches the screen or turns the page: every
 * value then goes to its place in the dawn state, without a jump (apple-design skill ›
 * Interruptibility: never lock out input during a transition). Marked as worklets: the stage
 * computes them on the UI thread at every frame; the tests call them as plain functions.
 *
 * The values are the maquette's (`interactive/js/first.js`, `M.hero`), in one place below.
 */

import type { InkVerse } from './basmala-ink';
import { clamp, easeOut, mix, ramp } from './story-math';

export const FIRST_DROP = {
  /** The pen starts 260 ms after the moment does: the launch's mark has just left. */
  inkStartMs: 260,
  /** The pen's speed: 0.2 ms per unit of the font (1000 units an em); lifted 95 ms between words. */
  penMsPerUnit: 0.2,
  penLiftMs: 95,
  /** The soft edge of the ink at the pen, in units of the font, drawn in three steps. */
  penSoft: 150,
  /** The ink shines 430 ms behind the pen, then the light at the nib goes. */
  wetMs: 430,
  /** A dot is set 20 ms after its word's strokes, in 160 ms, 55 ms apart, from 55 % of its size. */
  dotAfterMs: 20,
  dotMs: 160,
  dotStaggerMs: 55,
  dotScaleFrom: 0.55,
  /** The vowel signs: from 260 ms before the last stroke ends, 26 ms apart, 210 ms each, 70 units down. */
  marksLeadMs: 260,
  markMs: 210,
  markStaggerMs: 26,
  markRise: 70,
  /** The ornament: 60 ms before the last sign would start, in 380 ms, from 82 % and 14 degrees. */
  ayahLeadMs: 60,
  ayahMs: 380,
  ayahScaleFrom: 0.82,
  ayahTurn: -14,
  /** The earth comes out of the shadow, to 30 % under the night, and is lit in 0.9 s by the impact. */
  earthIn: [700, 1700],
  earthNight: 0.3,
  earthLitMs: 900,
  /**
   * The drop: it forms as the last word is nearly written (120 ms before, and never sooner than
   * 500 ms after the earth starts to show), swells in 520 ms from 30 % of its size, holds 260 ms,
   * then falls under 600 points per second squared: slowly (owner: « au ralenti »).
   */
  dropBeforeInkEndMs: 120,
  dropAfterEarthMs: 500,
  swellMs: 520,
  hangMs: 260,
  dropScaleFrom: 0.3,
  gravity: 600,
  /** Hanging, it grows 16 % longer and sags 2.5 points; falling, it stretches with its speed. */
  hangStretch: 0.16,
  hangSag: 2.5,
  stretchPerSpeed: 1 / 1900,
  /** The second, softer haptic: the ring leaving, 110 ms after the impact. */
  waveAfterMs: 110,
  /** The ring of light: from 5 % of the earth's half-width to past its corners, in 1.25 s. */
  ringMs: 1250,
  ringFrom: 0.05,
  ringReach: 1.1,
  /** The warm light under the earth at the impact, 1.5 s. */
  bloomMs: 1500,
  bloomPeak: 0.9,
  /** The dawn rises in 2.1 s. */
  dawnMs: 2100,
  /** The mirage: 60 ms after the impact, there in 380 ms, held 700 ms, gone in 1 s. */
  mirageDelayMs: 60,
  mirageInMs: 380,
  mirageHoldMs: 700,
  mirageOutMs: 1000,
  miragePeak: 0.93,
  /** The sprout: 380 ms after the impact, in 560 ms, from a quarter of its size. */
  sproutDelayMs: 380,
  sproutMs: 560,
  sproutScaleFrom: 0.25,
  /** The plan of the garden is traced from 0.7 s to 2.3 s after the impact, shown in 300 ms. */
  plan: [700, 2300],
  planFadeMs: 300,
  /** Each line of the plan starts 7 % of the way after the one before (`drawPlan`). */
  planStagger: 0.07,
  planOverlap: 1.35,
  /** The words, after the impact: the title at 1.5 s, the sentence, the dots, the hint to swipe. */
  titleDelayMs: 1500,
  textDelayMs: 1950,
  dotsDelayMs: 2300,
  hintDelayMs: 2900,
  wordMs: 560,
  /** The camera takes its place around the garden once the mirage has gone, in 1.4 s. */
  turnMs: 1400,
  /** A touch, or the page turned: the moment resolves into the dawn in 320 ms. */
  skipMs: 320,
  /**
   * With Reduce Motion: the basmala fades in whole, there is no drop, no ring and no mirage; at
   * 0.9 s the night crossfades into the dawn in 0.6 s and the words follow four times sooner.
   * The sound and the haptic stay, on the frame the dawn starts.
   */
  reduced: { inkFade: [200, 650], impactMs: 900, dawnMs: 600, wordsRate: 0.25, signMs: 300 },
} as const;

/** One word's strokes: the pen goes from `from` to `to` (units, leftwards) between two times. */
export interface InkStroke {
  readonly from: number;
  readonly to: number;
  readonly start: number;
  readonly end: number;
}

/** When each piece of the line is written, in milliseconds of the moment's clock. */
export interface InkPlan {
  readonly strokes: readonly InkStroke[];
  /** The start of each dot and of each vowel sign, in the order of the verse's lists. */
  readonly dots: readonly number[];
  readonly marks: readonly number[];
  readonly ayah: number;
  /** The last stroke ends; everything is written. */
  readonly rasmEnd: number;
  readonly end: number;
  /** Where the pen waits before the first word: right of all the ink. */
  readonly restAt: number;
}

/** The order and the times of the writing (the maquette's `planInk`). */
export function inkPlan(verse: InkVerse): InkPlan {
  const m = FIRST_DROP;
  const strokes: InkStroke[] = [];
  const dots: number[] = verse.dots.map(() => 0);
  let t: number = m.inkStartMs;
  verse.words.forEach((word, index) => {
    const [left, , right] = word.rasmBox;
    const end = t + (right - left) * m.penMsPerUnit;
    // The pen starts half a soft edge to the right of the word and ends a whole one past it.
    strokes.push({ from: right + m.penSoft / 2, to: left - m.penSoft, start: t, end });
    let placed = 0;
    verse.dots.forEach((dot, k) => {
      if (dot.word !== index) return;
      dots[k] = end + m.dotAfterMs + placed * m.dotStaggerMs;
      placed += 1;
    });
    t = end + m.penLiftMs;
  });
  const rasmEnd = t - m.penLiftMs;
  const marksStart = rasmEnd - m.marksLeadMs;
  const marks = verse.marks.map((_, index) => marksStart + index * m.markStaggerMs);
  const ayah = marksStart + verse.marks.length * m.markStaggerMs - m.ayahLeadMs;
  return {
    strokes,
    dots,
    marks,
    ayah,
    rasmEnd,
    end: Math.max(ayah + m.ayahMs, rasmEnd + 200),
    restAt: verse.ink[2] + m.penSoft,
  };
}

/**
 * Where the pen is at `t`, in units of the font: everything to its right is written. It only
 * moves leftwards; between two words it waits where the word ended (there is no ink in between).
 */
export function penAt(t: number, plan: InkPlan): number {
  'worklet';
  let pen = plan.restAt;
  for (const stroke of plan.strokes) {
    if (t < stroke.start) break;
    pen = Math.min(pen, mix(stroke.from, stroke.to, ramp(t, stroke.start, stroke.end)));
  }
  return pen;
}

/** The moment, once the size of the screen says how far the drop falls. */
export interface FirstDropPlan {
  readonly ink: InkPlan;
  readonly reduced: boolean;
  /** The drop starts to form, is released, lands. With Reduce Motion: only `impactAt`. */
  readonly dropAt: number;
  readonly releaseAt: number;
  readonly impactAt: number;
  readonly fallMs: number;
  /** How far it falls, in points. */
  readonly fall: number;
  /** The last of the mirage: its picture can be let go. */
  readonly mirageGoneAt: number;
  /** Everything has arrived: the page rests in its dawn state. */
  readonly endAt: number;
}

export function firstDropPlan(ink: InkPlan, fall: number, reduced: boolean): FirstDropPlan {
  const m = FIRST_DROP;
  if (!(fall > 0)) throw new RangeError(`The drop falls a positive distance, received ${fall}.`);
  if (reduced) {
    const impactAt = m.reduced.impactMs;
    return {
      ink,
      reduced,
      dropAt: Number.POSITIVE_INFINITY,
      releaseAt: Number.POSITIVE_INFINITY,
      impactAt,
      fallMs: 0,
      fall,
      mirageGoneAt: impactAt,
      endAt: impactAt + m.hintDelayMs * m.reduced.wordsRate + m.wordMs,
    };
  }
  const dropAt = Math.max(ink.rasmEnd - m.dropBeforeInkEndMs, m.earthIn[0] + m.dropAfterEarthMs);
  const releaseAt = dropAt + m.swellMs + m.hangMs;
  const fallMs = Math.sqrt((2 * fall) / m.gravity) * 1000;
  const impactAt = releaseAt + fallMs;
  return {
    ink,
    reduced,
    dropAt,
    releaseAt,
    impactAt,
    fallMs,
    fall,
    mirageGoneAt: impactAt + m.mirageDelayMs + m.mirageInMs + m.mirageHoldMs + m.mirageOutMs,
    endAt: impactAt + m.hintDelayMs + m.wordMs + m.turnMs,
  };
}

/** Slow, fast, slow, as a sine (the maquette's `inOutSine`). */
function inOutSine(value: number): number {
  'worklet';
  return 0.5 - 0.5 * Math.cos(Math.PI * clamp(value));
}

/** A little past the end and back (the maquette's `outBack`, constant 1.9). */
function outBack(value: number): number {
  'worklet';
  const back = 1.9;
  const u = clamp(value) - 1;
  return 1 + (back + 1) * u * u * u + back * u * u;
}

/** How far the dawn has risen, 0 to 1 (not resolved by a skip: see `nightAt`). */
export function dawnAt(t: number, plan: FirstDropPlan): number {
  'worklet';
  const m = FIRST_DROP;
  return inOutSine((t - plan.impactAt) / (plan.reduced ? m.reduced.dawnMs : m.dawnMs));
}

/** How much of the night is left over the sky of the dawn. */
export function nightAt(t: number, plan: FirstDropPlan, skip: number): number {
  'worklet';
  return mix(1 - dawnAt(t, plan), 0, skip);
}

/**
 * The two layers the night is made of, for how much of it is left: the launch's water, gone by
 * the middle of the dawn, and under it the dawn's own colours in a low light, which stay to the
 * end. So the night becomes the dawn through a darker dawn, never through grey.
 */
export function nightLayers(night: number): { readonly water: number; readonly preDawn: number } {
  'worklet';
  return { water: ramp(night, 0.45, 1), preDawn: ramp(night, 0, 0.6) };
}

/** How much the earth shows: out of the shadow before the drop, lit by the impact. */
export function earthAt(t: number, plan: FirstDropPlan, skip: number): number {
  'worklet';
  const m = FIRST_DROP;
  const after = t - plan.impactAt;
  if (plan.reduced) return mix(dawnAt(t, plan), 1, skip);
  const shown = inOutSine(ramp(t, m.earthIn[0], m.earthIn[1]));
  const lit = easeOut(after / m.earthLitMs);
  return mix(shown * mix(m.earthNight, 1, lit), 1, skip);
}

/** The whole skeleton laid over the strokes: with Reduce Motion (it fades in), and by a skip. */
export function inkWholeAt(t: number, plan: FirstDropPlan, skip: number): number {
  'worklet';
  const m = FIRST_DROP;
  if (plan.reduced)
    return mix(easeOut(ramp(t, m.reduced.inkFade[0], m.reduced.inkFade[1])), 1, skip);
  return t >= plan.ink.rasmEnd ? 1 : skip;
}

/** The light at the nib: there while the pen writes, gone 430 ms after the last stroke. */
export function nibAt(t: number, plan: FirstDropPlan, skip: number): number {
  'worklet';
  const m = FIRST_DROP;
  if (plan.reduced || t < m.inkStartMs) return 0;
  return (1 - ramp(t, plan.ink.rasmEnd, plan.ink.rasmEnd + m.wetMs)) * (1 - skip);
}

export type InkSignKind = 'dot' | 'mark' | 'ayah';

/** A sign of the line: `rise` is how far above its place it still is, in units of the font. */
export interface SignLook {
  readonly opacity: number;
  readonly scale: number;
  readonly rise: number;
  /** Degrees. */
  readonly turn: number;
}

/**
 * A dot (set down, a little past its size and back), a vowel sign (it comes down 70 units), or
 * the ornament (it turns into place), `start` being when it is written. Never from nothing: a
 * smaller size or a short way, with the opacity (animate skill › Pick the properties).
 */
export function signLook(t: number, start: number, kind: InkSignKind, skip: number): SignLook {
  'worklet';
  const m = FIRST_DROP;
  if (kind === 'dot') {
    const p = ramp(t, start, start + m.dotMs);
    return {
      opacity: mix(clamp(p * 2.5), 1, skip),
      scale: mix(mix(m.dotScaleFrom, 1, outBack(p)), 1, skip),
      rise: 0,
      turn: 0,
    };
  }
  if (kind === 'mark') {
    const e = easeOut(ramp(t, start, start + m.markMs));
    return { opacity: mix(e, 1, skip), scale: 1, rise: m.markRise * (1 - e) * (1 - skip), turn: 0 };
  }
  const e = easeOut(ramp(t, start, start + m.ayahMs));
  return {
    opacity: mix(e, 1, skip),
    scale: mix(mix(m.ayahScaleFrom, 1, e), 1, skip),
    rise: 0,
    // `+ 0`: never −0 at rest.
    turn: m.ayahTurn * (1 - e) * (1 - skip) + 0,
  };
}

/** The signs with Reduce Motion: they fade in with the letters. */
export function signFadeAt(t: number, plan: FirstDropPlan, skip: number): number {
  'worklet';
  return inkWholeAt(t, plan, skip);
}

/** The drop: where it is under its start (points), and how it is stretched. */
export interface DropLook {
  readonly opacity: number;
  readonly y: number;
  readonly scaleX: number;
  readonly scaleY: number;
}

const NO_DROP: DropLook = { opacity: 0, y: 0, scaleX: 1, scaleY: 1 };

/**
 * The drop at `t`: it swells, holds (longer, sagging a little), then falls under gravity,
 * stretched by its speed, and is gone on the frame it lands (the maquette's `drawDrop`). The one
 * motion of the app that starts slowly: it is a thing that falls, not an element that enters
 * (deviation 230).
 */
export function dropLook(t: number, plan: FirstDropPlan, skip: number): DropLook {
  'worklet';
  const m = FIRST_DROP;
  if (plan.reduced || t < plan.dropAt || t >= plan.impactAt) return NO_DROP;
  const since = t - plan.dropAt;
  const fade = 1 - skip;
  if (since < m.swellMs) {
    const p = since / m.swellMs;
    const scale = mix(m.dropScaleFrom, 1, outBack(p));
    return { opacity: clamp(p * 3) * fade, y: 0, scaleX: scale, scaleY: scale };
  }
  if (t < plan.releaseAt) {
    const p = (since - m.swellMs) / m.hangMs;
    return {
      opacity: fade,
      y: m.hangSag * p * p,
      scaleX: 1 - 0.07 * p * p,
      scaleY: 1 + m.hangStretch * p * p,
    };
  }
  const seconds = (t - plan.releaseAt) / 1000;
  const fallen = 0.5 * m.gravity * seconds * seconds;
  const scaleY = 1 + m.hangStretch + m.gravity * seconds * m.stretchPerSpeed;
  return {
    opacity: fade,
    // From where it hung to the earth, in the time gravity gives it.
    y: m.hangSag + (fallen / plan.fall) * (plan.fall - m.hangSag),
    scaleX: 1 / Math.sqrt(scaleY),
    scaleY,
  };
}

/** The ring of light: its radius as a share of the earth's half-width, and its opacity. */
export function ringLook(
  t: number,
  plan: FirstDropPlan,
  skip: number,
): { readonly scale: number; readonly opacity: number } {
  'worklet';
  const m = FIRST_DROP;
  const after = t - plan.impactAt;
  const p = clamp(after / m.ringMs);
  const scale = m.ringFrom + m.ringReach * easeOut(p);
  if (plan.reduced || after < 0) return { scale, opacity: 0 };
  return { scale, opacity: clamp(p * 8) * Math.pow(1 - p, 1.1) * (1 - skip) };
}

/** The warm light under the earth at the impact. */
export function bloomAt(t: number, plan: FirstDropPlan, skip: number): number {
  'worklet';
  const m = FIRST_DROP;
  const after = t - plan.impactAt;
  if (plan.reduced || after < 0) return 0;
  const p = clamp(after / m.bloomMs);
  return clamp(p * 9) * Math.pow(1 - p, 1.6) * m.bloomPeak * (1 - skip);
}

/**
 * The mirage: the complete garden in the wake of the ring (`scale`, the same share of the earth's
 * half-width, just inside the ring), there in 0.4 s, held 0.7 s, gone in 1 s.
 */
export function mirageLook(
  t: number,
  plan: FirstDropPlan,
  skip: number,
): { readonly scale: number; readonly opacity: number } {
  'worklet';
  const m = FIRST_DROP;
  const after = t - plan.impactAt;
  const scale = ringLook(t, plan, 0).scale * 0.97;
  if (plan.reduced || after < m.mirageDelayMs) return { scale, opacity: 0 };
  const shown = easeOut(ramp(after, m.mirageDelayMs, m.mirageDelayMs + m.mirageInMs));
  const leaveFrom = m.mirageDelayMs + m.mirageInMs + m.mirageHoldMs;
  const left = inOutSine(ramp(after, leaveFrom, leaveFrom + m.mirageOutMs));
  return { scale, opacity: shown * (1 - left) * m.miragePeak * (1 - skip) };
}

/** The plan of the garden on the earth: how much of its lines is traced, and its opacity. */
export function planLook(
  t: number,
  plan: FirstDropPlan,
  skip: number,
): { readonly draw: number; readonly opacity: number } {
  'worklet';
  const m = FIRST_DROP;
  const after = t - plan.impactAt;
  if (plan.reduced) return { draw: 1, opacity: mix(dawnAt(t, plan), 1, skip) };
  return {
    draw: mix(ramp(after, m.plan[0], m.plan[1]), 1, skip),
    opacity: mix(ramp(after, m.plan[0], m.plan[0] + m.planFadeMs), 1, skip),
  };
}

/** How much of line `index` of the plan is traced for a `draw` of the whole (`drawPlan`). */
export function planLineDrawn(draw: number, index: number): number {
  'worklet';
  const m = FIRST_DROP;
  return inOutSine(clamp(draw * m.planOverlap - index * m.planStagger));
}

/** The sprout where the drop fell. */
export function sproutLook(
  t: number,
  plan: FirstDropPlan,
  skip: number,
): { readonly opacity: number; readonly scale: number } {
  'worklet';
  const m = FIRST_DROP;
  if (plan.reduced) return { opacity: mix(dawnAt(t, plan), 1, skip), scale: 1 };
  const p = ramp(t - plan.impactAt, m.sproutDelayMs, m.sproutDelayMs + m.sproutMs);
  return {
    opacity: mix(clamp(p * 3), 1, skip),
    scale: mix(mix(m.sproutScaleFrom, 1, outBack(p)), 1, skip),
  };
}

export type FirstDropWords = 'title' | 'text' | 'dots' | 'hint';

/** How far a piece of the page's words has arrived, 0 to 1: after the impact, one after the other. */
export function wordsArrival(
  piece: FirstDropWords,
  t: number,
  plan: FirstDropPlan,
  skip: number,
): number {
  'worklet';
  const m = FIRST_DROP;
  const delay =
    piece === 'title'
      ? m.titleDelayMs
      : piece === 'text'
        ? m.textDelayMs
        : piece === 'dots'
          ? m.dotsDelayMs
          : m.hintDelayMs;
  const from = plan.impactAt + delay * (plan.reduced ? m.reduced.wordsRate : 1);
  return mix(easeOut(ramp(t, from, from + m.wordMs)), 1, skip);
}

/**
 * How much of its turn around the garden the camera has taken (pages.ts, `turn`): none while the
 * mirage is masked on the picture (a mask on a view turned in 3D is expensive: garden-stage.tsx),
 * then it walks to its place in 1.4 s.
 */
export function turnAt(t: number, plan: FirstDropPlan, skip: number): number {
  'worklet';
  const m = FIRST_DROP;
  if (plan.reduced) return 1;
  const from = Math.max(plan.mirageGoneAt, plan.impactAt + m.hintDelayMs + m.wordMs - m.turnMs);
  return mix(inOutSine(ramp(t, from, from + m.turnMs)), 1, skip);
}

/**
 * Where the moment is, for the hook that runs it (use-first-drop.ts):
 * - `absent`: this opening of the introduction has no first drop (it opened on another page);
 * - `waiting`: the launch's water still covers the page, the clock has not started;
 * - `playing`; `resolving`: touched or the page turned, it goes to the dawn state in 320 ms;
 * - `done`: the page rests in its dawn state, for good.
 */
export type FirstDropPhase = 'absent' | 'waiting' | 'playing' | 'resolving' | 'done';

export type FirstDropEvent = 'uncovered' | 'touched' | 'page-left' | 'ended';

/** The moment only goes forwards: once over, nothing plays it again in this opening. */
export function advanceFirstDrop(phase: FirstDropPhase, event: FirstDropEvent): FirstDropPhase {
  switch (phase) {
    case 'absent':
    case 'done':
      return phase;
    case 'waiting':
      return event === 'uncovered' ? 'playing' : phase;
    case 'playing':
      if (event === 'ended') return 'done';
      return event === 'touched' || event === 'page-left' ? 'resolving' : phase;
    case 'resolving':
      return event === 'ended' ? 'done' : phase;
  }
}

/**
 * Whether this opening of the introduction has the first drop: only when it opens on its first
 * page, which is the first launch, and the introduction opened again from Réglages › Présentation.
 * Coming back to the first page later, or opening another page (the iOS check), never plays it.
 */
export function opensWithFirstDrop({
  initialPage,
  isLaunchCovering,
}: {
  initialPage: number;
  isLaunchCovering: boolean;
}): FirstDropPhase {
  if (initialPage !== 0) return 'absent';
  return isLaunchCovering ? 'waiting' : 'playing';
}
