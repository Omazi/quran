import { useEffect, useState } from 'react';

export interface ListenCountdown {
  /** Whole seconds left before the engine ends the listening by itself, at least 0. */
  readonly secondsLeft: number;
  /** The share of the listening's time spent, 0 to 1. */
  readonly spent: number;
}

/** How often the count is read again: once a second, the unit it shows. */
const TICK_MS = 1000;

/**
 * The time left before the engine ends a listening by itself (D89; the mockup's « Encore 11
 * secondes » over a thread of water). It counts from the moment the microphone is open (`isLive`),
 * against the engine's own limit (`limitMs`, the search mode's `maxListenMs`): an upper bound that
 * is true, since the engine may answer sooner, never later. Read only: nothing here changes when a
 * listening ends. Without a limit, there is nothing to count: null.
 */
export function useListenCountdown(
  limitMs: number | undefined,
  isLive: boolean,
): ListenCountdown | null {
  const [clock, setClock] = useState<{ startedAt: number; now: number } | null>(null);
  useEffect(() => {
    if (!isLive || limitMs === undefined) return undefined;
    const startedAt = Date.now();
    const tick = () => setClock({ startedAt, now: Date.now() });
    // The first reading at once, then once a second.
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, TICK_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [isLive, limitMs]);
  if (limitMs === undefined || !isLive || clock === null) return null;
  const elapsed = Math.max(0, clock.now - clock.startedAt);
  return {
    secondsLeft: Math.max(0, Math.ceil((limitMs - elapsed) / 1000)),
    spent: Math.min(1, elapsed / limitMs),
  };
}
