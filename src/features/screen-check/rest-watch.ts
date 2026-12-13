/**
 * CHECK BUILD ONLY. When the home screen may be photographed (D117): the app says it, the check
 * does not guess it from a wait. Pure: what it reads and where it writes are given.
 *
 * - « rest »: the home screen is calm (no moment, no word on glass, the count caught up) and its
 *   garden is at rest (drawn for real, nothing gliding, growing or fading), seen so twice in a
 *   row.
 * - « moment <name> »: the launch asked to see a moment happen; the garden's clock stands still
 *   at the instant chosen (`held-clock.ts`), seen so twice in a row. Or the launch animation
 *   itself, held at an instant (`moment launch-clouds`, D140), under which the home is there.
 *
 * Before the word, the garden is asked to put what it is on the screen (`settle`: it draws once
 * more and waits for its GL): the photograph taken at the word is then that state, whatever the
 * time a frame takes. Counting the frames drawn since was not enough: a garden whose clock
 * stands still draws nothing more by itself, and the word of a moment never came.
 *
 * D153: then, before the word, one line on the garden's ground (`describeGround`: the lake or
 * the earth asked, what the scene holds, whether the frame on the screen has it). When the ground
 * was not seen, the garden is looked at once more `laterLookSteps` looks after the word (after
 * the photograph), and that line is written as `later ground ...`: whether the ground comes with
 * more frames, or never.
 */

import type { GroundDiagnosis } from '@/features/garden';

import type { CheckLaunchMoment, CheckMoment } from './parse';

/** What the home garden tells of itself (`GardenView3D` publishes it, for the living garden). */
export interface GardenRest {
  /** Its first frame is on the screen (or its picture is, for good) and nothing moves in it. */
  isAtRest(): boolean;
  /** Draws the garden as it is now and returns once that frame is on the screen. */
  settle(): void;
  /** CHECK BUILD (D153): what the garden says of its ground (`GardenSurface.diagnoseGround`). */
  diagnose?(): GroundDiagnosis | null;
}

export interface RestWatchSources {
  /** The home screen's own calm, when the screen is there. */
  readonly home: () => (() => boolean) | undefined;
  readonly garden: () => GardenRest | undefined;
  /**
   * The moment the launch asked to see, or none: the state at rest. A garden's moment, or the
   * launch itself held at an instant (D140).
   */
  readonly moment: CheckMoment | CheckLaunchMoment | null;
  /** The garden's clock (or the launch's) stands still at the moment's instant. */
  readonly isHeld: () => boolean;
  /** Told one line, once: `rest`, or `moment <name>`; and the ground's lines (D153). */
  readonly write: (line: string) => void;
  /** D153: the line on the garden's ground, or null when there is none to read. */
  readonly describeGround?: (garden: GardenRest) => string | null;
  /** D153: how many looks after the word the ground not seen is looked at again. */
  readonly laterLookSteps?: number;
}

/** The line of a ground seen in the frame on the screen (`groundDiagnosisLine`). */
const GROUND_SEEN = 'ground seen';

/** How many looks in a row must find the awaited state. */
const LOOKS_IN_A_ROW = 2;

export function createRestWatch({
  home,
  garden,
  moment,
  isHeld,
  write,
  describeGround,
  laterLookSteps = 0,
}: RestWatchSources): {
  /** Looks once; call it at a regular pace. */
  step(): void;
  isDone(): boolean;
} {
  let isDone = false;
  let looks = 0;
  /** After the word: the garden to look at again, and in how many looks. */
  let later: { readonly view: GardenRest; left: number } | null = null;
  return {
    step() {
      if (later !== null) {
        later.left -= 1;
        if (later.left > 0) return;
        const line = describeGround?.(later.view) ?? null;
        later = null;
        if (line !== null) write(`later ${line}`);
        return;
      }
      if (isDone) return;
      const view = garden();
      const isHomeCalm = home();
      const isThere =
        view !== undefined &&
        isHomeCalm !== undefined &&
        (moment === null ? isHomeCalm() && view.isAtRest() : isHeld());
      if (!isThere) {
        looks = 0;
        return;
      }
      looks += 1;
      if (looks < LOOKS_IN_A_ROW) return;
      isDone = true;
      view.settle();
      const ground = describeGround?.(view) ?? null;
      if (ground !== null) write(ground);
      write(moment === null ? 'rest' : `moment ${moment}`);
      if (ground !== null && !ground.startsWith(GROUND_SEEN) && laterLookSteps > 0) {
        later = { view, left: laterLookSteps };
      }
    },
    isDone: () => isDone,
  };
}
