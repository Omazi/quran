import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * Whether the garden's moment is playing on the home (the camera leaves for the drop, « La
 * première eau », the water of a hizb): said by the home, heard by what must not rise over it
 * (the invitation to create an account, D118). `endCount` counts the moments that have ended, so
 * that a listener can tell a moment it has not yet let settle.
 */
let isPlaying = false;
let endCount = 0;
const listeners = new Set<() => void>();

export function noteGardenMoment(playing: boolean): void {
  if (playing === isPlaying) return;
  isPlaying = playing;
  if (!playing) endCount += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** For tests: nothing is playing, nothing has ended. */
export function resetGardenMoment(): void {
  isPlaying = false;
  endCount = 0;
  listeners.clear();
}

/**
 * True while the garden's moment plays and for `settleMs` after it ends, which is how long the
 * words on glass that follow it stay (« La première eau de ton jardin », 2 s each). A moment that
 * ended before the listener appeared is not waited for.
 */
export function useGardenMomentBusy(settleMs: number): boolean {
  const playing = useSyncExternalStore(
    subscribe,
    () => isPlaying,
    () => false,
  );
  const ended = useSyncExternalStore(
    subscribe,
    () => endCount,
    () => 0,
  );
  // The last moment that has settled: it lags behind `ended` for `settleMs` after each end.
  const [settled, setSettled] = useState(ended);
  useEffect(() => {
    if (playing || settled === ended) return undefined;
    const timer = setTimeout(() => setSettled(ended), settleMs);
    return () => clearTimeout(timer);
  }, [playing, ended, settled, settleMs]);
  return playing || settled !== ended;
}
