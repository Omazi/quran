/**
 * CHECK BUILD ONLY. A clock the check can stop, given to the home garden in place of the
 * screen's frames to photograph a moment (D117).
 *
 * Everything the 3D garden moves is counted on its frame clock (`FrameScheduler`): the camera's
 * glide, the growth, the wave of light, the wait before the way back, the life. A clock that
 * stops at a chosen instant is a garden that stays at that instant: its frames go on, each
 * drawing the same picture, so the photograph is that instant whatever the time the simulator
 * takes to draw it (ten seconds a frame on the iOS check's). It imports nothing of the app.
 */

/** What the 3D garden asks of a frame clock (`orbit-controller.ts` › `FrameScheduler`). */
export interface Frames {
  now: () => number;
  request: (callback: (time: number) => void) => number;
  cancel: (id: number) => void;
}

export interface HeldClock {
  /** The clock to give the garden. */
  readonly frames: Frames;
  /** Stops the clock `ms` of its own time from now: it runs until then, then stands still. */
  holdAfter(ms: number): void;
  /** Whether the clock stands still at the instant asked. */
  isHeld(): boolean;
}

export function createHeldClock(base: Frames): HeldClock {
  /** The instant the clock stops at, in the base's time; none: it runs. */
  let limit = Number.POSITIVE_INFINITY;
  const now = () => Math.min(base.now(), limit);
  return {
    frames: {
      now,
      // The frame is told the garden's time, not the screen's.
      request: (callback) => base.request(() => callback(now())),
      cancel: (id) => base.cancel(id),
    },
    holdAfter(ms) {
      limit = Math.min(limit, now() + Math.max(0, ms));
    },
    isHeld: () => base.now() >= limit,
  };
}
