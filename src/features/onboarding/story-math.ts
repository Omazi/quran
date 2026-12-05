/**
 * The arithmetic of the first launch: what each piece of the stage looks like at a position of the
 * pager, as the owner's chosen prototype computes it in its `frame()`
 * (docs/design/premier-lancement-voix/index.html). Pure functions, marked as worklets so that the
 * stage computes them on the UI thread at every frame, and plain functions in the tests.
 *
 * Everything is a function of the position (and, for the two demonstrations, of their own clock):
 * nothing is remembered from one frame to the next here, so scrubbing back with the finger plays
 * every change backwards, exactly (gestures skill, "Linked values").
 */

import { EASE_OUT_POWER, STORY_MOTION } from './config';
import { GROWS_FROM, type OnboardingPage, type StageGarden, type StageSky } from './pages';

export function clamp(value: number, min = 0, max = 1): number {
  'worklet';
  return Math.max(min, Math.min(max, value));
}

/** The prototype's `smooth`: slow at both ends, so a page rests clean. */
export function smooth(value: number): number {
  'worklet';
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

export function mix(from: number, to: number, amount: number): number {
  'worklet';
  return from + (to - from) * amount;
}

/** The strong ease-out (`--ease-out`), as the prototype computes it: `1 − (1 − t)³`. */
export function easeOut(value: number): number {
  'worklet';
  return 1 - Math.pow(1 - clamp(value), EASE_OUT_POWER);
}

/**
 * An ease-out that goes a little past its end and comes back (a soft spring): the cubic "back"
 * ease of constant `back`, which passes its end by `4·back³ / 27(back + 1)²` of the way (4 % for
 * 1.04). For what grows out of the ground.
 */
export function softSpring(value: number, back: number): number {
  'worklet';
  const u = clamp(value) - 1;
  return 1 + (back + 1) * u * u * u + back * u * u;
}

/** `v` from `a` to `b` as 0 to 1, clamped (the motion spec's `ramp`). */
export function ramp(value: number, from: number, to: number): number {
  'worklet';
  return clamp((value - from) / (to - from));
}

/** Slow, fast, slow (`Easing.inOut(Easing.cubic)`). */
export function inOutCubic(value: number): number {
  'worklet';
  const t = clamp(value);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** `Easing.out(Easing.quad)`. */
export function easeOutQuad(value: number): number {
  'worklet';
  const t = clamp(value);
  return 1 - (1 - t) * (1 - t);
}

/**
 * A critically damped spring released from rest, as a function of time (seconds), for a response
 * of `response` seconds: what `withSpring({ dampingRatio: 1 })` does, computed from a clock so the
 * demonstrations stay pure functions of their time (motion spec §0).
 */
export function springT(seconds: number, response: number): number {
  'worklet';
  if (seconds <= 0) return 0;
  const w = (2 * Math.PI) / response;
  return 1 - (1 + w * seconds) * Math.exp(-w * seconds);
}

/** The two pages around a position, how far along (`f`), and the eased amount (`s`). */
export interface Segment {
  readonly from: number;
  readonly to: number;
  readonly along: number;
  readonly eased: number;
}

export function segmentAt(position: number, pageCount: number): Segment {
  'worklet';
  const last = pageCount - 1;
  const clamped = clamp(position, 0, last);
  const from = clamp(Math.floor(clamped), 0, Math.max(0, last - 1));
  const to = Math.min(from + 1, last);
  const along = clamped - from;
  return { from, to, along, eased: smooth(along) };
}

/** How present a page's own visual is: it leaves before the next arrives (`presence`). */
export function presence(position: number, page: number): number {
  'worklet';
  return smooth(1 - Math.abs(position - page) * STORY_MOTION.presenceRate);
}

/** A value of each page, mixed between the two pages around the position with the eased amount. */
export function pageValue(values: readonly number[], position: number): number {
  'worklet';
  const { from, to, eased } = segmentAt(position, values.length);
  return mix(values[from] ?? 0, values[to] ?? 0, eased);
}

/** The sky at a position: how grey, how dusky, how plain (`bg`). */
export function skyAt(skies: readonly StageSky[], position: number): StageSky {
  'worklet';
  const { from, to, eased } = segmentAt(position, skies.length);
  const a = skies[from] ?? { grey: 0, dusk: 0, plain: 0 };
  const b = skies[to] ?? a;
  return {
    grey: mix(a.grey, b.grey, eased),
    dusk: mix(a.dusk, b.dusk, eased),
    plain: mix(a.plain, b.plain, eased),
  };
}

/**
 * The place of a page the story does not have (the short track of D113 has no voice, Reconnaître,
 * friends or reminders): past every position, so that no piece of those pages is ever mounted or
 * reached. The looks that read those marks ask `hasFeatures` first.
 */
export const NO_PAGE = Number.POSITIVE_INFINITY;

/** Where the story's pages stand: the indices the stage needs, read once from the pages. */
export interface StoryMarks {
  /**
   * True for the story of sixteen (the voice, Reconnaître and the friends between the revival and
   * the goal); false for the short track of the first launch (D113), where the garden stays on
   * screen from the revival to the goal.
   */
  readonly hasFeatures: boolean;
  /** The complete garden, the dead one, and the page of the revival. */
  readonly complete: number;
  readonly dead: number;
  readonly revival: number;
  readonly voice: number;
  readonly recognition: number;
  readonly friends: number;
  readonly goal: number;
  readonly reminders: number;
}

export function storyMarks(pages: readonly OnboardingPage[]): StoryMarks {
  const find = (kind: OnboardingPage['kind'], id?: string) =>
    pages.findIndex((p) => p.kind === kind && (id === undefined || p.id === id));
  const at = (kind: OnboardingPage['kind'], id?: string) => {
    const index = find(kind, id);
    if (index < 0) throw new RangeError(`The first launch has no ${id ?? kind} page.`);
    return index;
  };
  const hasFeatures = find('voice') >= 0;
  // The short track has none of them; the long one must have them all.
  const feature = (kind: OnboardingPage['kind']) => (hasFeatures ? at(kind) : NO_PAGE);
  return {
    hasFeatures,
    complete: at('story', 'hizb60'),
    dead: at('story', 'dead'),
    revival: at('story', 'revival'),
    voice: feature('voice'),
    recognition: feature('recognition'),
    friends: feature('friends'),
    goal: at('goal'),
    reminders: feature('reminders'),
  };
}

/**
 * How visible the garden is (`gPres`): whole over the story, gone over the two voice pages and
 * friends, back over the second half of the way to the goal.
 */
export function gardenPresence(position: number, marks: StoryMarks): number {
  'worklet';
  // The short track (D113): the garden stays, from its story to its place above the goal.
  if (!marks.hasFeatures) return 1;
  const { revival, voice, friends, goal } = marks;
  if (position <= revival) return 1;
  if (position < voice) return 1 - smooth((position - revival) * STORY_MOTION.presenceRate);
  if (position < friends) return 0;
  if (position < goal) {
    return smooth(
      (position - friends) * STORY_MOTION.presenceRate - STORY_MOTION.previewReturnShift,
    );
  }
  return 1;
}

/** The garden's place on a page: how far it is moved down and how much it is scaled (`GT`). */
export interface GardenPlace {
  readonly translateY: number;
  readonly scale: number;
}

/** The two places of the garden over the settings, from the stage layout. */
export interface PreviewPlaces {
  /** From the garden's place on the story pages to its place above the settings. */
  readonly lift: number;
  readonly goalScale: number;
  readonly remindersScale: number;
}

export function gardenPlaceOf(
  page: number,
  marks: StoryMarks,
  preview: PreviewPlaces,
): GardenPlace {
  'worklet';
  if (page <= marks.revival) return { translateY: 0, scale: 1 };
  if (page === marks.goal) return { translateY: preview.lift, scale: preview.goalScale };
  // Past the goal: the reminders' page of the long story.
  if (page > marks.goal) return { translateY: preview.lift, scale: preview.remindersScale };
  if (page < marks.friends) {
    return { translateY: STORY_MOTION.featureLift, scale: STORY_MOTION.featureScale };
  }
  if (page === marks.friends) {
    return {
      translateY: preview.lift + STORY_MOTION.friendsPreviewDrop,
      scale: preview.goalScale * STORY_MOTION.friendsPreviewScale,
    };
  }
  return { translateY: preview.lift, scale: preview.goalScale };
}

/**
 * The garden's transform and opacity at a position. With "reduce motion" it does not travel:
 * it fades out, jumps, and fades in (the prototype's reduced branch).
 */
export function gardenLook(
  position: number,
  pages: readonly OnboardingPage[],
  marks: StoryMarks,
  preview: PreviewPlaces,
  reducedMotion: boolean,
): { translateY: number; scale: number; turn: number; opacity: number } {
  'worklet';
  const { from, to, along, eased } = segmentAt(position, pages.length);
  const a = gardenPlaceOf(from, marks, preview);
  const b = gardenPlaceOf(to, marks, preview);
  const moves = a.translateY !== b.translateY || a.scale !== b.scale;
  let translateY = mix(a.translateY, b.translateY, eased);
  let scale = mix(a.scale, b.scale, eased);
  let opacity = gardenPresence(position, marks);
  if (reducedMotion && moves) {
    translateY = along < 0.5 ? a.translateY : b.translateY;
    scale = along < 0.5 ? a.scale : b.scale;
    opacity *= Math.abs(1 - 2 * along);
  }
  const turnA = pages[from]?.turn ?? 0;
  const turnB = pages[to]?.turn ?? 0;
  return { translateY, scale, turn: reducedMotion ? 0 : mix(turnA, turnB, eased), opacity };
}

/** What a layer of the garden shows at a position: its opacity, and for a rising layer its lift. */
export interface LayerLook {
  readonly opacity: number;
  readonly translateY: number;
  readonly scaleY: number;
}

const HIDDEN: LayerLook = { opacity: 0, translateY: 0, scaleY: 1 };
const SHOWN: LayerLook = { opacity: 1, translateY: 0, scaleY: 1 };

/**
 * One garden layer of the stage (`gardenShow`). `layer` is a stage garden, or `rise:<garden>` for
 * what that garden adds, or `revival` for the green that spreads from the fountain.
 *
 * - The same garden on both pages: shown.
 * - A garden that grows from the one before: the earlier one stays whole, what the new one adds
 *   rises from the ground (26 points, from 90 % of its height, with a soft spring), then the whole
 *   picture settles over the last 28 % of the way.
 * - The dead garden to the complete one: the green spreads from the fountain (`revival`).
 * - Anything else: the earlier picture stays whole while the next one arrives, no see-through dip.
 *
 * With "reduce motion", only crossfades.
 */
export function gardenLayerLook(
  layer: string,
  gardens: readonly (StageGarden | null)[],
  position: number,
  riseTravel: number,
  reducedMotion: boolean,
): LayerLook {
  'worklet';
  const { from, to, along, eased } = segmentAt(position, gardens.length);
  const a = gardens[from] ?? null;
  const b = gardens[to] ?? null;
  if (b === null || a === b) return layer === (a ?? b) ? SHOWN : HIDDEN;
  if (a === null) return layer === b ? SHOWN : HIDDEN;
  if (!reducedMotion && GROWS_FROM[b] === a) {
    if (layer === a) return SHOWN;
    if (layer === b) {
      return {
        opacity: smooth((along - STORY_MOTION.settleFrom) / (1 - STORY_MOTION.settleFrom)),
        translateY: 0,
        scaleY: 1,
      };
    }
    if (layer === `rise:${b}`) {
      // Out of the ground with a soft spring: a little past its height, then back.
      const rise = softSpring(along / STORY_MOTION.riseSpan, STORY_MOTION.riseBack);
      return {
        opacity: smooth(along / STORY_MOTION.riseFade),
        translateY: (1 - rise) * riseTravel,
        scaleY: STORY_MOTION.riseScaleFrom + (1 - STORY_MOTION.riseScaleFrom) * rise,
      };
    }
    return HIDDEN;
  }
  if (!reducedMotion && a === 'd14' && b === 'g60') {
    if (layer === 'd14' || layer === 'revival') return SHOWN;
    return HIDDEN;
  }
  if (layer === a) return { opacity: eased < 0.5 ? 1 : 2 * (1 - eased), translateY: 0, scaleY: 1 };
  if (layer === b) return { opacity: eased < 0.5 ? 2 * eased : 1, translateY: 0, scaleY: 1 };
  return HIDDEN;
}

/**
 * The revival at a position: how far the green has spread (a share of the picture's own ellipse,
 * past 1 it covers it), and the two rings of water that leave the fountain. Null outside it.
 */
export function revivalLook(
  gardens: readonly (StageGarden | null)[],
  position: number,
  reducedMotion: boolean,
): {
  reach: number;
  ring: number;
  ringOpacity: number;
  ring2: number;
  ring2Opacity: number;
} | null {
  'worklet';
  if (reducedMotion) return null;
  const { from, to, along } = segmentAt(position, gardens.length);
  if (gardens[from] !== 'd14' || gardens[to] !== 'g60') return null;
  // Nothing at the very start: a dot of green would show on the dead earth (motion spec §5).
  if (along <= 0.002) return null;
  const m = STORY_MOTION;
  const reach = m.revivalReach * smooth(along * 0.5 + 0.5) * along * m.revivalOvershoot;
  const second = clamp((along - m.ringSecondDelay) / (1 - m.ringSecondDelay));
  return {
    reach,
    ring: m.ringStart + m.ringGrowth * along,
    ringOpacity: Math.sin(Math.PI * clamp(along)) * m.ringOpacity,
    ring2: m.ringStart + m.ringSecondGrowth * easeOut(second),
    ring2Opacity: Math.sin(Math.PI * second) * m.ringSecondOpacity,
  };
}

/**
 * The caption of a set of pages (pages that share the same words share one caption): how visible
 * it is. The words of one page fade out over the first half of the way and the next page's fade in
 * over the second, so two captions never overlap (`.cap`).
 */
export function captionOpacity(
  pages: readonly number[],
  pageCount: number,
  position: number,
): number {
  'worklet';
  const { from, to, eased } = segmentAt(position, pageCount);
  const inA = pages.includes(from);
  const inB = pages.includes(to);
  if (inA && inB) return 1;
  if (inA) return eased < 0.5 ? 1 - 2 * eased : 0;
  if (inB) return eased < 0.5 ? 0 : 2 * eased - 1;
  return 0;
}

/**
 * How many words of Al-Fatiha are lit on a place of the story: piecewise linear through the spec's
 * stops over the five growing pages (each page rests in the middle of a line), all of them from
 * page 5. The recited line reads it for the page chosen, and lights its words on its own clock
 * (story-clock.ts, `stepVerse`).
 */
export function litWords(position: number, total: number): number {
  'worklet';
  const stops = STORY_MOTION.lineStops;
  const last = stops.length - 1;
  const full = stops[last] ?? 1;
  const at = clamp(position, 0, last);
  const from = Math.min(Math.floor(at), last - 1);
  const value = mix(stops[from] ?? 0, stops[from + 1] ?? full, at - from);
  return (value / full) * total;
}

/**
 * One line of the recited verse under the garden (one verse, or half of the long seventh): shown
 * when it is the line of the verse's clock (story-clock.ts, `stepVerse`), as visible as the clock
 * says, and 8 points lower while it arrives (none with "reduce motion").
 */
export function verseLineLook(
  index: number,
  line: number,
  shown: number,
  reducedMotion: boolean,
): { opacity: number; translateY: number } {
  'worklet';
  if (index !== line) return { opacity: 0, translateY: 0 };
  const eased = smooth(shown);
  return { opacity: eased, translateY: reducedMotion ? 0 : (1 - eased) * STORY_MOTION.lineDrift };
}

/** A word of the recited line: faint until it is reached, lit as the voice reaches it. */
export function verseWordOpacity(lit: number, index: number, voice: number): number {
  'worklet';
  return STORY_MOTION.wordFloor + (1 - STORY_MOTION.wordFloor) * clamp(lit - index) * voice;
}

/**
 * The gold pill behind the word being recited on a line: which word it sits on (fractional while
 * it moves to the next), and how visible it is. `boxes` are the words' [x, width] on the line.
 */
export function versePillLook(
  lit: number,
  start: number,
  boxes: readonly (readonly [number, number])[],
  voice: number,
  pad: number,
): { x: number; width: number; opacity: number } {
  'worklet';
  const count = boxes.length;
  const along = lit - start;
  if (count === 0 || along <= 0 || along >= count + 0.5) return { x: 0, width: 0, opacity: 0 };
  const word = Math.min(count - 1, Math.floor(clamp(along, 0, count - 0.001)));
  const within = along - word;
  const moving =
    word < count - 1
      ? smooth((within - STORY_MOTION.pillMoveFrom) / (1 - STORY_MOTION.pillMoveFrom))
      : 0;
  const here = boxes[word] ?? [0, 0];
  const next = boxes[Math.min(count - 1, word + 1)] ?? here;
  return {
    x: mix(here[0], next[0], moving) - pad,
    width: mix(here[1], next[1], moving) + 2 * pad,
    opacity: clamp(along * 4) * clamp((count - along) * 3 + (word < count - 1 ? 1 : 0)) * voice,
  };
}

/**
 * The level the voice shows: the loudest of the finger's speed, the simulated reciter and the
 * breath at rest, times how alive the page's voice is. A still line with "reduce motion".
 */
export function voiceLevel(
  speed: number,
  pulse: number,
  clockS: number,
  position: number,
  alive: number,
  reducedMotion: boolean,
): number {
  'worklet';
  const m = STORY_MOTION;
  if (reducedMotion) return m.reducedLevel * alive;
  const idle =
    (m.idleLevel + m.idleSwing * Math.sin(clockS * m.idleRate)) *
    (position < m.idleQuietFrom ? 1 : m.idleQuiet);
  return clamp(Math.max(speed, pulse, idle) * alive);
}

/** The water flows with the voice (`flow`). */
export function waterFlow(level: number): number {
  'worklet';
  return clamp(STORY_MOTION.flowBase + level * STORY_MOTION.flowGain);
}

/**
 * Where the thread of the voice is (motion spec §7), one object from page 0 to page 12: `inBar`
 * from the line under the garden (0) into the bar under the mushaf page (1); `inRing` from that bar
 * to the ring round the rosette (1); `shrink`, its bars' length; `opacity`, gone as the rosette
 * lights. With "reduce motion", the morphs are crossfades at the middle of the way.
 */
export function threadLook(
  position: number,
  marks: StoryMarks,
  reducedMotion: boolean,
): { inBar: number; inRing: number; shrink: number; opacity: number } {
  'worklet';
  const m = STORY_MOTION;
  const { revival, voice, recognition } = marks;
  if (position <= revival) return { inBar: 0, inRing: 0, shrink: 1, opacity: 1 };
  // The short track (D113) has no mushaf to go into: the thread leaves with the verse.
  if (!marks.hasFeatures) {
    return {
      inBar: 0,
      inRing: 0,
      shrink: 1,
      opacity: 1 - smooth((position - revival) * m.presenceRate),
    };
  }
  if (position < voice) {
    const f = position - revival;
    const inBar = reducedMotion
      ? f < 0.5
        ? 0
        : 1
      : inOutCubic(ramp(f, m.threadIntoBar[0], m.threadIntoBar[1]));
    const opacity = reducedMotion ? Math.abs(1 - 2 * f) : 1;
    return { inBar, inRing: 0, shrink: 1, opacity };
  }
  if (position < recognition) {
    const f = position - voice;
    if (reducedMotion) return { inBar: 1, inRing: 0, shrink: 1, opacity: f < 0.5 ? 1 - 2 * f : 0 };
    return {
      inBar: 1,
      inRing: inOutCubic(ramp(f, m.threadIntoRing[0], m.threadIntoRing[1])),
      shrink: 1 - (1 - m.threadShrinkTo) * smooth(ramp(f, m.threadShrink[0], m.threadShrink[1])),
      opacity: 1 - smooth(ramp(f, m.threadFade[0], m.threadFade[1])),
    };
  }
  return { inBar: 1, inRing: 1, shrink: m.threadShrinkTo, opacity: 0 };
}

/**
 * The bar under the mushaf page, where the thread rests: how far it is from its place (it trails
 * the page in, 110 points a page, and leaves upwards, 60 a page).
 */
export function followBarOffset(
  position: number,
  voicePage: number,
  reducedMotion: boolean,
): number {
  'worklet';
  if (reducedMotion) return 0;
  const d = position - voicePage;
  return d < 0 ? -d * STORY_MOTION.followArriveTravel : -d * STORY_MOTION.followLeaveTravel;
}

/**
 * The night of the two voice pages (motion spec §4): `offset` is the curtain's translation as a
 * share of its own height (−1 hidden above, 0 down), `night` how dark the sky is (0 to 1), and
 * whether the curtain is drawn at all. It comes down from the top and leaves upwards like dawn.
 */
export function nightLook(
  position: number,
  marks: StoryMarks,
): { offset: number; night: number; visible: boolean } {
  'worklet';
  const { revival, voice, recognition, friends } = marks;
  if (!marks.hasFeatures || position <= revival || position >= friends) {
    return { offset: -1, night: 0, visible: false };
  }
  if (position < voice) {
    const f = position - revival;
    return { offset: -(1 - easeOutQuad(f)), night: f, visible: true };
  }
  if (position <= recognition) return { offset: 0, night: 1, visible: true };
  const f = position - recognition;
  return { offset: -easeOutQuad(f), night: 1 - f, visible: true };
}

/** The name at the top is light while the night is over it (it reaches the top first). */
export function isNameOnNight(position: number, marks: StoryMarks): boolean {
  'worklet';
  // The short track (D113) has no night.
  if (!marks.hasFeatures) return false;
  return position > STORY_MOTION.nameNightFrom && position < STORY_MOTION.nameNightTo;
}

/** The envelope of the thread: tall in the middle, low at its ends. */
export function barEnvelope(index: number, count: number): number {
  'worklet';
  const middle = (count - 1) / 2;
  const d = (index - middle) / middle;
  return (
    STORY_MOTION.envelopeFloor +
    (1 - STORY_MOTION.envelopeFloor) * Math.exp(-(d * d) / STORY_MOTION.envelopeWidth)
  );
}

/**
 * The heart that leaves the friend who recites and lands on the thirsty friend: how far along its
 * arc it is (0 to 1), or -1 before it leaves.
 */
export function heartProgress(position: number, friendsPage: number): number {
  'worklet';
  const from = friendsPage - STORY_MOTION.heartLead;
  const progress = clamp((position - from) / STORY_MOTION.heartSpan);
  return position <= from ? -1 : progress;
}

/** A point on the heart's arc: a quadratic curve from `start` to `end`, rising over both. */
export function heartPoint(
  progress: number,
  start: readonly [number, number],
  end: readonly [number, number],
  arc: number,
  reducedMotion: boolean,
): { x: number; y: number; scale: number; rotate: number } {
  'worklet';
  const m = STORY_MOTION;
  const u = reducedMotion ? 1 : easeOut(progress);
  const cx = (start[0] + end[0]) / 2;
  const cy = Math.min(start[1], end[1]) - arc;
  const iu = 1 - u;
  const x = iu * iu * start[0] + 2 * iu * u * cx + u * u * end[0];
  const y = iu * iu * start[1] + 2 * iu * u * cy + u * u * end[1];
  const pop = progress < 1 ? 1 + m.heartPop * Math.sin(Math.PI * progress) : 1;
  return { x, y, scale: pop * (progress >= 1 ? m.heartRest : 1), rotate: (1 - u) * -m.heartTilt };
}

/**
 * How far a piece of the first page has arrived (motion spec §2): the 0.9 s critically damped
 * spring, started `delayMs` after the first frame. 1 with "reduce motion".
 */
export function introArrival(introMs: number, delayMs: number, reducedMotion: boolean): number {
  'worklet';
  if (reducedMotion) return 1;
  return springT((introMs - delayMs) / 1000, STORY_MOTION.introResponseS);
}
