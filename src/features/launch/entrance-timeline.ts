/**
 * « On descend dans le jardin » (docs/DECISIONS.md, D149): every number of the entrance at an
 * instant, from its clock and from what it has been told (the app and its garden at rest are
 * there; the person touched). Pure and worklet-safe: the overlay computes one frame per screen
 * refresh on the UI thread, and every layer reads it. The curves are the validated mockup's own
 * (gen/entree-v3/jardin/proto/scene.js, `launchState`), with its times in `config.ts`.
 *
 * - The descent is a camera move in the garden's world: the garden's camera is orthographic, so
 *   coming down onto the island is the still picture of the garden at rest, growing (`islandScale`).
 * - Ready late, the name stays written in the mist (`ENTRANCE.holdAt`) and the rest follows when
 *   the garden at rest is there: nothing falls onto a screen that is not laid out. The 3D garden
 *   is never waited for (D149).
 * - A touch makes everything left go in 0.25 s (motion.md › Let people cancel motion).
 * - Reduce Motion: no descent; the mist is the launch screen's flat colour and leaves in a fade of
 *   0.3 s over the home already in place (accessibility.md › Reduce Motion: no zooming, scaling).
 */
import { ENTRANCE } from './config';

/** "Not yet": the app is not ready, nobody touched. A finite number, so the arithmetic stays finite. */
export const NEVER = 1e9;

/** The full entrance, or the still mist of Reduce Motion. */
export type EntranceMotion = 'full' | 'reduced';

/**
 * The instants the screen check holds the entrance at, to photograph it (`-screenCheckSeed
 * launch-name`, `launch-clouds`, `launch-arrival`): the name written in the mist, the clouds
 * opening on the island, the drop touching the fountain as the home's words arrive.
 */
export const CHECK_INSTANTS_MS = { name: 360, clouds: 720, arrival: 1300 } as const;
export type EntranceCheckInstant = keyof typeof CHECK_INSTANTS_MS;

/** Everything the layers of the entrance need at one instant. Plain numbers. */
export interface EntranceFrame {
  /** The whole overlay's opacity: 1 until the home's words come, 0 once it is over. */
  readonly overlay: number;
  /** How much of the cloud's relief shows over the flat mist (0: the launch screen's colour). */
  readonly relief: number;
  /** The threshold of the clouds' opening: below its start nothing is open, above 1 all is. */
  readonly cloudOpen: number;
  /** How much the clouds are zoomed around their centre: they spread as they are crossed. */
  readonly cloudZoom: number;
  /** What is left of the clouds, 1 to 0 at the end. */
  readonly cloudCover: number;
  /** The island's scale, from `ENTRANCE.descent.startScale` to 1 (its size at rest). */
  readonly islandScale: number;
  /** The descent, 0 to 1 (ease-out): how far the island's centre has come to its place. */
  readonly descent: number;
  /** How far the horizon has come down to its place at rest, 0 to 1. */
  readonly horizon: number;
  readonly nameOpacity: number;
  /** How much of the name is written, right to left, 0 to 1. */
  readonly nameReveal: number;
  /** Where the light on the gold is, along the word's diagonal (gradient offset). */
  readonly nameSheen: number;
  /** The name's scale as the camera passes through it. */
  readonly nameGrow: number;
  /** The jim's dot, drawn as a drop of water in the name until it lets go. */
  readonly jimOpacity: number;
  /** The fall, 0 to 1; below 0, not falling yet. */
  readonly fall: number;
  readonly dropOpacity: number;
  /** The splash on the basin, 0 to 1; below 0, not yet. */
  readonly splash: number;
  /** How far the light has run along the canals, 0 to 1. */
  readonly canalReach: number;
  readonly canalOpacity: number;
  /** The home's own words, 0 to 1. */
  readonly words: number;
}

/** What happened between two frames: the haptic, the words to bring, the end. */
export interface EntranceStep {
  readonly landed: boolean;
  readonly words: boolean;
  readonly ended: boolean;
}

export interface EntranceMoments {
  /** The frame the drop touches the basin (the haptic), or `NEVER` (touched before, Reduce Motion). */
  readonly landsAt: number;
  /** When the home's words start to come. */
  readonly wordsAt: number;
  /** When nothing of the entrance is left. */
  readonly endAt: number;
}

function clamp01(x: number): number {
  'worklet';
  return Math.max(0, Math.min(1, x));
}

function along(t: number, from: number, to: number): number {
  'worklet';
  return clamp01((t - from) / (to - from));
}

function smooth(t: number, from: number, to: number): number {
  'worklet';
  const x = along(t, from, to);
  return x * x * (3 - 2 * x);
}

/** Ease-out (the cube): the descent comes to rest. */
function easeOut3(x: number): number {
  'worklet';
  return 1 - (1 - x) ** 3;
}

function easeOut5(x: number): number {
  'worklet';
  return 1 - (1 - x) ** 5;
}

/** Ease-in-out (the cube): the clouds' opening moves on the screen. */
function easeInOut3(x: number): number {
  'worklet';
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** Ease-in: only the fall (gravity) and the zoom through the clouds (D149, deviation 550). */
function easeIn2(x: number): number {
  'worklet';
  return x * x;
}

/** When a touch takes effect: never before the app is ready. */
function touchTakesEffect(readyAt: number, touchAt: number): number {
  'worklet';
  return touchAt >= NEVER || readyAt >= NEVER ? NEVER : Math.max(touchAt, readyAt);
}

/**
 * The time of the mockup's timeline at the clock's `t`: it runs, stops at `holdAt` until the app
 * is ready, then runs on.
 */
function storyTime(t: number, readyAt: number): number {
  'worklet';
  const { holdAt } = ENTRANCE;
  if (t <= holdAt) return t;
  if (readyAt >= NEVER) return holdAt;
  return t - Math.max(0, Math.min(t, readyAt) - holdAt);
}

/** The clock's time at which the timeline reaches `story` (the inverse of `storyTime`). */
function clockTime(story: number, readyAt: number): number {
  'worklet';
  if (story <= ENTRANCE.holdAt) return story;
  if (readyAt >= NEVER) return NEVER;
  return story + Math.max(0, readyAt - ENTRANCE.holdAt);
}

const STILL: Omit<EntranceFrame, 'overlay' | 'words'> = {
  relief: 0,
  cloudOpen: ENTRANCE.open.threshold[0],
  cloudZoom: 1,
  cloudCover: 1,
  islandScale: 1,
  descent: 1,
  horizon: 1,
  nameOpacity: 0,
  nameReveal: 0,
  nameSheen: ENTRANCE.name.sheenPath[0],
  nameGrow: 1,
  jimOpacity: 0,
  fall: -1,
  dropOpacity: 0,
  splash: -1,
  canalReach: 0,
  canalOpacity: 0,
};

/** The entrance at the clock's `t` (ms since its first frame). */
export function entranceFrame(
  t: number,
  motion: EntranceMotion,
  readyAt: number,
  touchAt: number,
): EntranceFrame {
  'worklet';
  if (motion === 'reduced') {
    const fade = readyAt >= NEVER ? 0 : along(t, readyAt, readyAt + ENTRANCE.reducedFadeMs);
    return { ...STILL, overlay: 1 - fade, words: 1 };
  }
  const s = storyTime(t, readyAt);
  const { open, zoom, cover, descent, name, drop, splash, canal, words } = ENTRANCE;
  const k = easeOut3(along(s, descent.from, descent.to));
  const nameIn = along(s, name.writeFrom, name.writeTo);
  const nameOut = along(s, name.leaveFrom, name.leaveTo);
  // Held at `holdAt` (the fall's start), the jim is still a dot in the name: nothing falls yet.
  const fall = s <= drop.from ? -1 : along(s, drop.from, drop.to);
  const touched = s >= splash.from;
  let overlay = 1 - smooth(s, words.from, words.to);
  let shownWords = smooth(s, words.from, words.to);
  const touch = touchTakesEffect(readyAt, touchAt);
  if (t >= touch) {
    const leaving = along(t, touch, touch + ENTRANCE.touchMs);
    overlay = Math.min(overlay, 1 - leaving);
    shownWords = Math.max(shownWords, leaving);
  }
  return {
    overlay,
    relief: smooth(s, ENTRANCE.relief.from, ENTRANCE.relief.to),
    cloudOpen:
      open.threshold[0] +
      (open.threshold[1] - open.threshold[0]) * easeInOut3(along(s, open.from, open.to)),
    cloudZoom: 1 + zoom.by * easeIn2(along(s, zoom.from, zoom.to)),
    cloudCover: 1 - smooth(s, cover.from, cover.to),
    islandScale: descent.startScale ** (1 - k),
    descent: k,
    horizon: easeOut5(along(s, descent.from, descent.to)),
    nameOpacity:
      clamp01(nameIn / name.showWithin) ** 2 *
      (3 - 2 * clamp01(nameIn / name.showWithin)) *
      (1 - easeIn2(nameOut)),
    nameReveal: easeOut3(nameIn),
    nameSheen:
      name.sheenPath[0] +
      (name.sheenPath[1] - name.sheenPath[0]) * along(s, name.sheenFrom, name.sheenTo),
    nameGrow: 1 + name.grow * easeOut3(nameOut),
    jimOpacity: fall < 0 ? 1 : 0,
    fall,
    dropOpacity: fall < 0 || s >= drop.goneAt ? 0 : 1 - smooth(fall, drop.vanishFrom, 1),
    splash: touched ? along(s, splash.from, splash.to) : -1,
    canalReach: easeOut3(along(s, canal.from, canal.to)),
    canalOpacity: s < canal.from ? 0 : 1 - smooth(s, canal.fadeFrom, canal.fadeTo),
    words: shownWords,
  };
}

/** When the drop lands, the words come and the entrance is over, from what it has been told. */
export function entranceMoments(
  motion: EntranceMotion,
  readyAt: number,
  touchAt: number,
): EntranceMoments {
  'worklet';
  if (motion === 'reduced') {
    return {
      landsAt: NEVER,
      wordsAt: readyAt,
      endAt: readyAt >= NEVER ? NEVER : readyAt + ENTRANCE.reducedFadeMs,
    };
  }
  const natural = {
    landsAt: clockTime(ENTRANCE.drop.to, readyAt),
    wordsAt: clockTime(ENTRANCE.words.from, readyAt),
    endAt: clockTime(ENTRANCE.endAt, readyAt),
  };
  const touch = touchTakesEffect(readyAt, touchAt);
  if (touch >= natural.endAt) return natural;
  return {
    landsAt: touch <= natural.landsAt ? NEVER : natural.landsAt,
    wordsAt: Math.min(natural.wordsAt, touch),
    endAt: touch + ENTRANCE.touchMs,
  };
}

/** What happened between the frame at `before` and the frame at `now`. */
export function entranceStep(
  before: number,
  now: number,
  motion: EntranceMotion,
  readyAt: number,
  touchAt: number,
): EntranceStep {
  'worklet';
  const { landsAt, wordsAt, endAt } = entranceMoments(motion, readyAt, touchAt);
  // Each moment is said on the one frame that passes it (a moment exactly at `before` included).
  const crossed = (at: number) => at < NEVER && before <= at && now > at;
  return {
    landed: crossed(landsAt),
    words: crossed(wordsAt),
    ended: endAt < NEVER && now >= endAt,
  };
}
