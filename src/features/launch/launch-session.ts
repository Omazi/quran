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

/** For tests: a new cold start. */
export function resetLaunchSession(): void {
  hasPlayed = false;
  isCovering = false;
  uncoveredListeners.clear();
}
