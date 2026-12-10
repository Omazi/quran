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
 * Whether the launch's water still covers the first screen. The first page of the first launch
 * waits for it to leave before it starts its own moment, written on the same water (the first
 * drop, docs/DECISIONS.md D61): the launch says so here, and the page listens.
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
 * Whether the 3D home garden has drawn its first frame in this run (or given up and kept its
 * picture). The launch's water opens only on a garden that is there (D76): before its first
 * frame, the home shows a still picture that the 3D garden then fades over. Said by the garden
 * (garden-view-3d.tsx), heard by the launch. This file imports nothing, so the garden can say it
 * without loading the launch.
 */
let gardenDrawn = false;
const gardenListeners = new Set<() => void>();

export function hasGardenDrawn(): boolean {
  return gardenDrawn;
}

export function noteGardenDrawn(): void {
  if (gardenDrawn) return;
  gardenDrawn = true;
  for (const listener of [...gardenListeners]) listener();
}

/** Calls `listener` once the home garden has drawn its first frame; returns how to stop listening. */
export function onGardenDrawn(listener: () => void): () => void {
  gardenListeners.add(listener);
  return () => {
    gardenListeners.delete(listener);
  };
}

/**
 * How the home garden arrives from the launch (D140, second round; mockup `lancement3.js`, k=3 to
 * k=4): while the page is still there the camera is held close on the fountain, so that the water
 * opens on it like a jewel; then it steps back to the home's own view in `ms`, and the home's own
 * words come with the end of that move. Said by the launch's hook, heard by the garden and by the
 * home screen. This file imports nothing, so either can listen without loading the launch.
 */
export type LaunchArrival =
  | { readonly phase: 'none' }
  /** `at`: where the drop fell, across and down the window (0 to 1): the fountain goes there. */
  | { readonly phase: 'held'; readonly at: { readonly x: number; readonly y: number } }
  | {
      readonly phase: 'back';
      readonly ms: number;
      /**
       * CHECK BUILD ONLY: the launch is held at an instant, so the camera goes to this much of
       * its way (0 to 1) at once and waits there, to be photographed.
       */
      readonly stopAt?: number;
    };

const NO_ARRIVAL: LaunchArrival = { phase: 'none' };
let arrival: LaunchArrival = NO_ARRIVAL;
const arrivalListeners = new Set<() => void>();

export function launchArrival(): LaunchArrival {
  return arrival;
}

/** Said by the launch: the camera waits on the fountain, then comes home, then nothing is left. */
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
 * The threshold between the introduction and the garden (D113): the end of the launch, played
 * once more. The introduction asks for it with where its button is (the water rises from there)
 * and what to do once the water covers the screen (put the garden under it). The launch's hook
 * listens; with nothing listening (no launch on screen to draw it), it goes straight on.
 */
export interface ThresholdAsk {
  /** The centre of « Créer mon jardin », in points of the window; null: the bottom of the screen. */
  readonly from: { readonly x: number; readonly y: number } | null;
  readonly onCovered: () => void;
}

let thresholdListener: ((ask: ThresholdAsk) => void) | null = null;
let lastThreshold: ThresholdAsk | null = null;

export function askThreshold(ask: ThresholdAsk): void {
  lastThreshold = ask;
  if (thresholdListener === null) ask.onCovered();
  else thresholdListener(ask);
}

/** Where the last threshold asked rises from: the overlay draws it there. */
export function thresholdFrom(): ThresholdAsk['from'] {
  return lastThreshold?.from ?? null;
}

/** Said by the launch's hook: it draws the threshold. Returns how to stop listening. */
export function onThresholdAsked(listener: (ask: ThresholdAsk) => void): () => void {
  thresholdListener = listener;
  return () => {
    if (thresholdListener === listener) thresholdListener = null;
  };
}

/** For tests: a new cold start. */
export function resetLaunchSession(): void {
  hasPlayed = false;
  isCovering = false;
  uncoveredListeners.clear();
  gardenDrawn = false;
  gardenListeners.clear();
  thresholdListener = null;
  lastThreshold = null;
  arrival = NO_ARRIVAL;
  arrivalListeners.clear();
}
