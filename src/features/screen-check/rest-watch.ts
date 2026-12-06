/**
 * CHECK BUILD ONLY. When the home screen may be photographed (D117): the app says it, the check
 * does not guess it from a wait. Pure: what it reads and where it writes are given.
 *
 * - « rest »: the home screen is calm (no moment, no word on glass, the count caught up) and its
 *   garden is at rest (drawn for real, nothing gliding, growing or fading), and that state is on
 *   the screen: two frames were drawn since it was first seen at rest (the second one is only
 *   started once the first is done: garden-renderer.ts), or, for a garden that draws only when
 *   something changes, it was seen at rest twice.
 * - « moment <name> »: the launch asked to see a moment happen; the garden's clock stands still
 *   at the instant chosen (`held-clock.ts`), and that instant is on the screen (two frames).
 */

import type { CheckMoment } from './parse';

/** What the home garden tells of itself (`GardenView3D` publishes it, for the living garden). */
export interface GardenRest {
  /** Its first frame is on the screen (or its picture is, for good) and nothing moves in it. */
  isAtRest(): boolean;
  /** Frames handed to the GL since the garden was made. */
  framesDrawn(): number;
  /** Whether it draws by itself, frame after frame (alive), or only when something changes. */
  isLooping(): boolean;
}

export interface RestWatchSources {
  /** The home screen's own calm, when the screen is there. */
  readonly home: () => (() => boolean) | undefined;
  readonly garden: () => GardenRest | undefined;
  /** The moment the launch asked to see, or none: the state at rest. */
  readonly moment: CheckMoment | null;
  /** The garden's clock stands still at the moment's instant. */
  readonly isHeld: () => boolean;
  /** Told one line, once: `rest`, or `moment <name>`. */
  readonly write: (line: string) => void;
}

/** Frames drawn after a state before it is surely the one on the screen. */
const FRAMES_TO_SHOW = 2;

export function createRestWatch({ home, garden, moment, isHeld, write }: RestWatchSources): {
  /** Looks once; call it at a regular pace. */
  step(): void;
  isDone(): boolean;
} {
  let isDone = false;
  /** The frames drawn when the awaited state was first seen, and how often it was seen since. */
  let seen: { readonly frames: number; polls: number } | null = null;
  return {
    step() {
      if (isDone) return;
      const view = garden();
      const isHomeCalm = home();
      if (view === undefined || isHomeCalm === undefined) {
        seen = null;
        return;
      }
      const isThere = moment === null ? isHomeCalm() && view.isAtRest() : isHeld();
      if (!isThere) {
        seen = null;
        return;
      }
      if (seen === null) {
        seen = { frames: view.framesDrawn(), polls: 1 };
        return;
      }
      seen.polls += 1;
      const isShown = view.isLooping()
        ? view.framesDrawn() - seen.frames >= FRAMES_TO_SHOW
        : seen.polls >= FRAMES_TO_SHOW;
      if (!isShown) return;
      isDone = true;
      write(moment === null ? 'rest' : `moment ${moment}`);
    },
    isDone: () => isDone,
  };
}
