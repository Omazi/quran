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

/** For tests: a new cold start. */
export function resetLaunchSession(): void {
  hasPlayed = false;
  isCovering = false;
  uncoveredListeners.clear();
  gardenDrawn = false;
  gardenListeners.clear();
}
