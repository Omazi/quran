/**
 * Whether the launch animation already played in this run of the app. A cold start is one run of
 * the JavaScript runtime, so a module variable is the right lifetime: a root layout that mounts
 * again (a reload of the routes, a hot refresh) must not play it twice.
 */
let hasPlayed = false;

export function hasLaunchPlayed(): boolean {
  return hasPlayed;
}

export function markLaunchPlayed(): void {
  hasPlayed = true;
}

/**
 * Whether the entrance is on the screen at all, from its first frame to its last (D149). The home
 * garden starts its 3D only once it is gone: the descent never shares the start with the loading
 * of the 3D garden (its model read on the JavaScript thread, its GL context, its shaders), and the
 * still picture it comes down onto is the same garden, so nothing is seen.
 */
let isShown = false;
const goneListeners = new Set<() => void>();

export function isEntranceShown(): boolean {
  return isShown;
}

/** Said by the entrance: when it takes the screen, and when nothing of it is left. */
export function setEntranceShown(shown: boolean): void {
  if (shown === isShown) return;
  isShown = shown;
  if (shown) return;
  for (const listener of [...goneListeners]) listener();
}

/** Calls `listener` once the entrance is gone; returns how to stop listening. */
export function onEntranceGone(listener: () => void): () => void {
  goneListeners.add(listener);
  return () => {
    goneListeners.delete(listener);
  };
}

/**
 * Whether the entrance still covers the first screen. What must start on the screen, and not
 * under the mist (the first moment of the first day, D150), waits for it to leave: the entrance
 * says so here, and the screen listens.
 */
let isCovering = false;
const uncoveredListeners = new Set<() => void>();

export function isLaunchCovering(): boolean {
  return isCovering;
}

/** Said by the launch: when its overlay takes the screen, and when it starts to leave. */
export function setLaunchCovering(covering: boolean): void {
  if (covering === isCovering) return;
  isCovering = covering;
  if (covering) return;
  for (const listener of [...uncoveredListeners]) listener();
}

/** Calls `listener` once the launch starts to leave; returns how to stop listening. */
export function onLaunchUncovered(listener: () => void): () => void {
  uncoveredListeners.add(listener);
  return () => {
    uncoveredListeners.delete(listener);
  };
}

/**
 * The home's own words during the entrance (D149): hidden while the mist and the descent cover the
 * screen ('held'), then coming in a fade of `ms` ('back'), then nothing left to say ('none'). Said
 * by the entrance's hook, heard by the home screen (`useLaunchWords`). This file imports nothing,
 * so the home can listen without loading the entrance.
 */
export type LaunchArrival =
  | { readonly phase: 'none' }
  | { readonly phase: 'held' }
  | {
      readonly phase: 'back';
      readonly ms: number;
      /**
       * CHECK BUILD ONLY: the entrance is held at an instant, so the words stop at this share of
       * their fade (0 to 1), to be photographed.
       */
      readonly stopAt?: number;
    };

const NO_ARRIVAL: LaunchArrival = { phase: 'none' };
let arrival: LaunchArrival = NO_ARRIVAL;
const arrivalListeners = new Set<() => void>();

export function launchArrival(): LaunchArrival {
  return arrival;
}

/** Said by the entrance: the words wait, then come, then nothing is left. */
export function setLaunchArrival(next: LaunchArrival): void {
  if (next.phase === arrival.phase) return;
  arrival = next.phase === 'none' ? NO_ARRIVAL : next;
  for (const listener of [...arrivalListeners]) listener();
}

/** Calls `listener` whenever that changes; returns how to stop listening. */
export function onLaunchArrival(listener: () => void): () => void {
  arrivalListeners.add(listener);
  return () => {
    arrivalListeners.delete(listener);
  };
}

/**
 * The threshold between the introduction and the garden (D113). Since the entrance « On descend
 * dans le jardin » (D149) there is nothing to play again: the introduction already ends on the
 * home, so the garden is put in place at once. Kept as the introduction's way of saying it.
 */
export interface ThresholdAsk {
  /** The centre of « Créer mon jardin », in points of the window; null: the bottom of the screen. */
  readonly from: { readonly x: number; readonly y: number } | null;
  readonly onCovered: () => void;
}

export function askThreshold(ask: ThresholdAsk): void {
  ask.onCovered();
}

/** A point of the window, in points from its top left. */
export interface WindowPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * Where the entrance lands (D149): « l'écran du jardin au repos », whichever it is — the home, or
 * on the first day the first moment of the introduction (D150). That screen says it here once its
 * garden rests where it will stay (laid out, its room measured), and the descent comes down onto
 * exactly that: the island is its still picture, growing to `pictureRect`; the drop falls into
 * `basin`; the light runs to `canals`; the sky and the ground are its own. Everything is in points
 * of the window and in plain `#rrggbb` colours.
 */
export interface LaunchLanding {
  /** Draws the still picture of the garden at rest, filling the box it is given. */
  readonly picture: () => import('react').ReactElement | null;
  /** Where that picture lies at rest. */
  readonly pictureRect: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
  /** Where the drop lands; null: the middle of the picture. */
  readonly basin: WindowPoint | null;
  /** The ends of the canals the light runs to from the basin; none on a bare earth. */
  readonly canals: readonly WindowPoint[];
  /** Where the ground meets the sky at rest, from the top of the window. */
  readonly horizonY: number;
  /** The sky behind the garden, top to bottom (as `SkyGradient` draws it). */
  readonly sky: {
    readonly top: string;
    readonly mid: string;
    readonly low: string;
    readonly bottom: string;
  };
  /** The ground around the island: its colour at the horizon and close to the viewer; water or earth. */
  readonly ground: { readonly far: string; readonly near: string; readonly isWater: boolean };
  /** How much of a night the sky is, 0 to 1: the clouds are velvet past one half. */
  readonly night: number;
  /** The sun and the moon as the screen draws them, if it does. */
  readonly lights?: () => import('react').ReactElement | null;
  /** Puts VoiceOver's focus on the screen's title, once the entrance is gone. */
  readonly focusTitle?: () => void;
}

let landing: LaunchLanding | null = null;
const landingListeners = new Set<() => void>();

export function launchLanding(): LaunchLanding | null {
  return landing;
}

/**
 * Said by the screen at rest (or null when it goes): the entrance may come down onto it. This is
 * the signal « repos atteint »: until it is said, the name waits in the mist.
 */
export function publishLaunchLanding(next: LaunchLanding | null): void {
  if (next === landing) return;
  landing = next;
  for (const listener of [...landingListeners]) listener();
}

/** Calls `listener` whenever the landing changes; returns how to stop listening. */
export function onLaunchLanding(listener: () => void): () => void {
  landingListeners.add(listener);
  return () => {
    landingListeners.delete(listener);
  };
}

/** For tests: a new cold start. */
export function resetLaunchSession(): void {
  hasPlayed = false;
  isCovering = false;
  uncoveredListeners.clear();
  landing = null;
  landingListeners.clear();
  isShown = false;
  goneListeners.clear();
  arrival = NO_ARRIVAL;
  arrivalListeners.clear();
}
