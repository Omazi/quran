/**
 * The clock of the stage's story (owner, 28 November 2026: « si je glisse lentement, je vois
 * l'arbre, le mur monter ; si c'est rapide, c'est brusque », and by fast he means the ordinary
 * flick to the next page, as in every introduction).
 *
 * Until then the stage was drawn at the place the finger had reached: a flick walked the garden
 * through two or three states of its story in the 200 ms the page takes to arrive. Now two places
 * are kept apart:
 *
 * - `linked`, where the pages are under the finger (story-track.ts). What slides or fades with a
 *   page reads it, one for one: the words, each page's own demonstration, the sky, the garden's
 *   presence and its camera, and a light parallax (gestures skill › Linked values).
 * - `scene`, what the garden has become. It never follows the finger. When a page is chosen (the
 *   finger lifts and the pager knows its page, or a screen reader asks for one), the scene walks
 *   to that page's place in the story at its own pace, about a second, whatever the speed of the
 *   swipe: the walls rise, then the gates, then the trees; the garden dries; the water comes back.
 *
 * The walk is a speed, not a curve with a start and an end: it gathers speed, cruises, and brakes
 * onto its target. A new page chosen on the way only changes the target and the cruising speed:
 * the scene goes on from where it is, at the speed it has (animate skill › Interruption: "Springs
 * for gestures, because they carry velocity through an interruption"; a fixed curve would start
 * again from zero). Going back plays the same walk backwards. It never jumps.
 *
 * Pure, and worklets: stepped at every frame on the UI thread (use-story-clock.ts).
 */

import { STORY_MOTION } from './config';
import type { StoryMarks } from './story-math';

function clamp(value: number, min: number, max: number): number {
  'worklet';
  return Math.max(min, Math.min(max, value));
}

/** A value and how fast it changes, per second. */
export interface Moving {
  readonly value: number;
  readonly velocity: number;
}

/** How a walk is paced: its cruising speed and how fast it gathers or sheds speed, per second. */
export interface Pace {
  readonly cruise: number;
  readonly accel: number;
}

/**
 * How long the scene takes to walk `distance` pages of the story, in seconds: 0.8 s plus 0.15 s a
 * page (one page of the story in 0.95 s, the three of the walls, the gates and the complete garden
 * in 1.25 s), never more than 1.6 s, and at least 1.3 s when the water comes back to the dead
 * garden: the one moment that is the whole point of its page.
 */
export function momentSeconds(distance: number, crossesRevival: boolean): number {
  'worklet';
  const m = STORY_MOTION;
  const plain = Math.min(m.momentMaxS, m.momentBaseS + m.momentPerPageS * Math.abs(distance));
  return crossesRevival ? Math.max(plain, m.momentRevivalS) : plain;
}

/**
 * The pace of a walk of `distance` pages that takes `seconds`: it gathers speed over
 * `momentRampS`, cruises, and brakes over the same time (a trapezoid: `seconds = distance / cruise
 * + ramp`). A walk shorter than a tenth of a page keeps the pace of that tenth: it ends at once.
 * `speed` is how fast the scene already goes when the walk is chosen: a scene sent back while it
 * runs sheds that speed over the same ramp, so it turns round as promptly as it started.
 */
export function paceFor(distance: number, seconds: number, speed = 0): Pace {
  'worklet';
  const ramp = STORY_MOTION.momentRampS;
  const cruise = Math.max(Math.abs(distance), 0.1) / Math.max(seconds - ramp, ramp);
  return { cruise, accel: Math.max(cruise, Math.abs(speed)) / ramp };
}

/** Closer than this, at less than this speed, the walk is over (a thousandth of a page). */
const ARRIVED = 0.001;

/**
 * One frame of the walk: from `now` towards `target`, `dt` seconds later. The speed asked is the
 * cruising speed, or less near the target: the fastest from which a steady braking still stops on
 * it, counted frame by frame (after this frame's step, the way left must still hold the braking:
 * `v·dt + v² / 2a ≤ d`). The speed changes by `accel × dt` at most, so neither the place nor the
 * speed ever jumps, whenever the target changes; and the last step lands on the target.
 */
export function stepWalk(now: Moving, target: number, pace: Pace, dt: number): Moving {
  'worklet';
  const left = target - now.value;
  const distance = Math.abs(left);
  const step = pace.accel * dt;
  if (distance < ARRIVED && Math.abs(now.velocity) <= 2 * step) {
    return { value: target, velocity: 0 };
  }
  const direction = left < 0 ? -1 : 1;
  const brake = -step + Math.sqrt(step * step + 2 * pace.accel * distance);
  const wanted = direction * Math.min(pace.cruise, brake);
  const velocity = now.velocity + clamp(wanted - now.velocity, -step, step);
  const value = now.value + velocity * dt;
  // The last step lands on the target instead of crossing it by a hair.
  if ((target - value) * direction <= 0 && Math.abs(velocity) <= 2 * step) {
    return { value: target, velocity: 0 };
  }
  return { value, velocity };
}

/** The scene on its clock: where it is, how it walks, and how much of it shows. */
export interface SceneState extends Moving, Pace {
  /**
   * How much the scene's own pieces show (the garden's pictures, its caption, the thread, the
   * recited line): 1, but for the instant the scene is set on another state without walking.
   */
  readonly veil: number;
  /** The state the scene is about to be set on, once it has faded out; `NaN` when it walks. */
  readonly jumpTo: number;
  /**
   * Where the moment the scene was playing ends, when another page was chosen meanwhile: up to
   * there the scene hurries at `hurry` pages a second; `NaN` when it has nothing to finish.
   */
  readonly hurryTo: number;
  readonly hurry: number;
}

/** A scene at rest on a place of the story. */
export function sceneAt(value: number): SceneState {
  'worklet';
  return {
    value,
    velocity: 0,
    cruise: 1,
    accel: 1,
    veil: 1,
    jumpTo: Number.NaN,
    hurryTo: Number.NaN,
    hurry: 0,
  };
}

/**
 * The state a page's moment starts from: the place in the story of the page before it when the
 * scene comes from before, of the page after it when it comes back. An ordinary flick finds the
 * scene there already.
 */
export function momentStart(stops: readonly number[], page: number, from: number): number {
  'worklet';
  const goal = stops[page] ?? 0;
  if (from <= goal) return stops[Math.max(0, page - 1)] ?? goal;
  return stops[Math.min(stops.length - 1, page + 1)] ?? goal;
}

/** True when the way from the scene to `goal` plays the water coming back to the dead garden. */
function crossesRevival(from: number, goal: number, marks: StoryMarks): boolean {
  'worklet';
  return goal > from && from < marks.revival && goal > marks.dead;
}

/**
 * How long the walk from `from` to `goal` takes, in seconds (`momentSeconds`). On the short track
 * of the first launch (D113) two moments have their own pace: the garden that grows alone to the
 * complete garden on page 2 (2.2 s from the bare earth, the share of it from further on, never
 * faster than an ordinary walk), and the water coming back at a touch (0.9 s at least instead of
 * 1.3 s). The story of sixteen keeps its pace.
 */
export function walkSeconds(from: number, goal: number, marks: StoryMarks): number {
  'worklet';
  const m = STORY_MOTION;
  const way = goal - from;
  const revives = crossesRevival(from, goal, marks);
  if (marks.hasFeatures) return momentSeconds(way, revives);
  const plain = momentSeconds(way, false);
  if (goal > from && from < marks.complete && goal >= marks.complete) {
    const grown = clamp((marks.complete - from) / marks.complete, 0, 1);
    return Math.max(plain, m.growAloneS * grown);
  }
  return revives ? Math.max(plain, m.momentRevivalShortS) : plain;
}

/**
 * A page is chosen: the scene's new way, from where it is (`before` is where it was going).
 *
 * - It walks there at the pace of the way left (`start` is the state the page's moment starts
 *   from, `momentStart`).
 * - When it was still playing the page before, on the same way, it first finishes that moment in a
 *   quarter of a second, then walks the new page's own way at its own pace.
 * - When the page is further than its own moment, it fades out first and is set on `start`
 *   (`stepScene`), so that the pages flicked past are not played.
 */
export function chooseGoal(
  now: SceneState,
  goal: number,
  start: number,
  marks: StoryMarks,
  before: number = now.value,
  jumps = false,
): SceneState {
  'worklet';
  const m = STORY_MOTION;
  // With Reduce Motion on the short track (D113): no walk, the final state behind a fade.
  if (jumps && goal !== now.value) return { ...now, jumpTo: goal, hurryTo: Number.NaN, hurry: 0 };
  const isFar =
    goal > now.value ? now.value < start - m.sceneFarBy : now.value > start + m.sceneFarBy;
  if (isFar && goal !== now.value) return { ...now, jumpTo: start };
  const left = before - now.value;
  const isOnTheWay = left !== 0 && (goal - before) * left > 0;
  const from = isOnTheWay ? before : now.value;
  const way = goal - from;
  const pace = paceFor(way, walkSeconds(from, goal, marks), now.velocity);
  if (!isOnTheWay) return { ...now, ...pace, jumpTo: Number.NaN, hurryTo: Number.NaN, hurry: 0 };
  const hurry = Math.max(pace.cruise, Math.abs(left) / m.momentHurryS);
  return {
    ...now,
    cruise: pace.cruise,
    // Enough to reach the hurried speed within the usual ramp.
    accel: Math.max(pace.accel, hurry / m.momentRampS),
    jumpTo: Number.NaN,
    hurryTo: before,
    hurry,
  };
}

/**
 * A touch skips the moment the scene is playing (D113: « un toucher saute le mouvement en cours »):
 * what is left of its walk is played in a quarter of a second, from where it is and at the speed
 * it has, so it never jumps (as a page turned during a moment, `chooseGoal`). A scene at rest, or
 * about to be set on another state, is left as it is.
 */
export function hurryScene(now: SceneState, goal: number): SceneState {
  'worklet';
  if (!Number.isNaN(now.jumpTo) || now.value === goal) return now;
  const m = STORY_MOTION;
  const hurry = Math.max(now.cruise, Math.abs(goal - now.value) / m.momentHurryS);
  return {
    ...now,
    cruise: hurry,
    accel: Math.max(now.accel, hurry / m.momentRampS),
    hurryTo: Number.NaN,
    hurry: 0,
  };
}

/**
 * One frame of the scene towards `goal`. While it is to be set on another state, it fades out,
 * still drifting at the speed it had; once out of sight it is set there, at rest, with the pace
 * of that page's moment. Otherwise it fades back in (if it was out) and walks (`stepWalk`),
 * hurrying while it finishes the moment it was playing.
 */
export function stepScene(
  now: SceneState,
  goal: number,
  marks: StoryMarks,
  dt: number,
): SceneState {
  'worklet';
  const m = STORY_MOTION;
  if (!Number.isNaN(now.jumpTo)) {
    const veil = Math.max(0, now.veil - dt / m.sceneFadeOutS);
    if (veil > 0) return { ...now, value: now.value + now.velocity * dt, veil };
    const way = goal - now.jumpTo;
    const pace = paceFor(way, walkSeconds(now.jumpTo, goal, marks));
    return {
      value: now.jumpTo,
      velocity: 0,
      ...pace,
      veil: 0,
      jumpTo: Number.NaN,
      hurryTo: Number.NaN,
      hurry: 0,
    };
  }
  const isHurrying =
    !Number.isNaN(now.hurryTo) && (now.hurryTo - now.value) * (goal - now.value) > 0;
  const pace = { cruise: isHurrying ? now.hurry : now.cruise, accel: now.accel };
  const walked = stepWalk(now, goal, pace, dt);
  return {
    ...now,
    ...walked,
    veil: Math.min(1, now.veil + dt / m.sceneFadeInS),
    hurryTo: isHurrying ? now.hurryTo : Number.NaN,
  };
}

/**
 * The place the garden's pictures are drawn at. They follow the scene over the story (bare earth
 * to the revival) and stay on the revival past it: there the garden leaves and comes back with
 * its page (`gardenPresence`, linked), and what it shows must not change behind that. From the
 * friends page on (where it is hidden) it is the garden of the chosen goal.
 */
export function gardenScene(scene: number, linked: number, marks: StoryMarks): number {
  'worklet';
  // The short track (D113): the garden stays on screen, the complete one becomes the goal's.
  if (!marks.hasFeatures) return clamp(scene, 0, marks.goal);
  if (linked >= marks.friends) return marks.goal;
  return clamp(scene, 0, marks.revival);
}

/**
 * The pages of the story whose pictures the garden may show now, both ends included: while the
 * scene walks, from where it is to where it goes; at rest, its page and the one on each side, so
 * that the first picture of the next walk is already there when a page is chosen. Only these are
 * mounted (a decoded picture is about 4 MB).
 */
export function sceneSpan(scene: number, target: number, marks: StoryMarks): [number, number] {
  'worklet';
  const from = clamp(Math.min(scene, target), 0, marks.revival);
  const to = clamp(Math.max(scene, target), 0, marks.revival);
  if (to - from < ARRIVED) {
    const page = Math.round(from);
    return [Math.max(0, page - 1), Math.min(marks.revival, page + 1)];
  }
  return [Math.floor(from + ARRIVED), Math.ceil(to - ARRIVED)];
}

/**
 * How far a layer of the world drifts as the pages pass, in points: with the page for the first
 * quarter of the way, back in place halfway, then in from the other side, and still on every page
 * (`depth × width × sin(2π·along) / 2π`: its slope under a finger that starts is `depth`, the
 * share of the finger's travel the layer takes). The sky takes the least, the garden more, the
 * recited line and the thread more still, and the words slide with the page: the layers part as
 * the page turns (apple-design skill › Materials & depth). None with "reduce motion".
 */
export function parallaxShift(
  pagerPosition: number,
  depth: number,
  width: number,
  isRightToLeft: boolean,
  reducedMotion: boolean,
): number {
  'worklet';
  if (reducedMotion) return 0;
  const along = pagerPosition - Math.floor(pagerPosition);
  const shift = (-depth * width * Math.sin(2 * Math.PI * along)) / (2 * Math.PI);
  return (isRightToLeft ? -shift : shift) + 0;
}

/**
 * How far the title and the sentence of a page trail it as it slides, in points: nothing at rest,
 * `trail × width` a page away. The sentence trails more than the title, so the two arrive one
 * after the other and settle together, with the finger and never on a clock: caught mid-way, they
 * stay where the finger holds them.
 */
export function copyTrail(
  position: number,
  page: number,
  trail: number,
  width: number,
  isRightToLeft: boolean,
  reducedMotion: boolean,
): number {
  'worklet';
  if (reducedMotion) return 0;
  const offset = (page - position) * trail * width;
  return (isRightToLeft ? -offset : offset) + 0;
}

/** The recited line under the garden: which line shows, how visible it is, how many words are lit. */
export interface VerseState {
  /** The words of Al-Fatiha lit so far, in reading order (fractional while a word lights). */
  readonly lit: number;
  /** The index of the line shown. */
  readonly line: number;
  /** How visible that line is, 0 to 1. */
  readonly shown: number;
}

/** The first word of each line and how many words it has. */
export type VerseLines = readonly (readonly [start: number, count: number])[];

/** The line that holds the word being recited when `lit` words are lit. */
export function verseLineAt(lit: number, lines: VerseLines): number {
  'worklet';
  let found = 0;
  for (let index = 0; index < lines.length; index += 1) {
    const start = lines[index]?.[0] ?? 0;
    if (lit > start) found = index;
  }
  return found;
}

/**
 * One frame of the recited line, towards `targetLit` words lit (the page's place in the surah).
 *
 * The verse is read on a clock too. When the page chosen rests on another line, the line shown
 * fades out (160 ms), the new one fades in (240 ms), and its words light one after the other at
 * the pace of a calm recitation (4 words a second), from its first word: on « Lis, et l'eau coule »
 * the line is «مَٰلِكِ يَوۡمِ ٱلدِّينِ», the first word lights, then the pill glides to the second.
 * The lines in between are never shown: a flick does not read three verses in a second. Going
 * back, the earlier line comes as it rests. Nothing jumps on screen: the count of lit words only
 * changes line while no line is visible.
 */
export function stepVerse(
  now: VerseState,
  targetLit: number,
  lines: VerseLines,
  dt: number,
): VerseState {
  'worklet';
  const m = STORY_MOTION;
  const targetLine = verseLineAt(targetLit, lines);
  if (now.line !== targetLine) {
    const shown = Math.max(0, now.shown - dt / m.verseLineOutS);
    if (shown > 0) return { lit: now.lit, line: now.line, shown };
    const start = lines[targetLine]?.[0] ?? 0;
    // Forwards, the new line is read from its first word; backwards, it comes as it rests.
    return {
      lit: targetLit > now.lit ? Math.max(start, now.lit) : targetLit,
      line: targetLine,
      shown: 0,
    };
  }
  const shown = Math.min(1, now.shown + dt / m.verseLineInS);
  // The words wait for their line: nothing lights on a line still half there.
  if (shown < m.verseReadFrom) return { lit: now.lit, line: now.line, shown };
  const left = targetLit - now.lit;
  const step = m.verseWordsPerS * dt;
  const lit = Math.abs(left) <= step ? targetLit : now.lit + Math.sign(left) * step;
  return { lit, line: now.line, shown };
}
