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
 * the earth asked, what the scene holds, the frames drawn, the GL's errors). D155: nothing is
 * looked at again after the word (the probe's second look is gone with it). And when the word is
 * long in coming (`waitingLookSteps` looks), the line is written once all the same, followed by
 * what holds the rest back (`rest=not-yet home=… garden=…`): on the photographs of `ecdfba8a` the
 * mature garden had no line at all, its word coming after the check's wait, or never.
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
  /** CHECK BUILD (D155): what keeps it from rest, as `name:yes|no` pairs joined by commas. */
  whyNotAtRest?(): string;
  /** CHECK BUILD (D162): turns the garden by `angle` radians, as a finger or VoiceOver does. */
  turnBy?(angle: number): void;
}

/**
 * D162: the second picture of a friend's page shows its garden turned. Calm once the screen is,
 * its garden has rested once, been turned by `angle`, and (the rest watch looks again) rests.
 */
export function turnedOnceCalm(
  calm: () => boolean,
  garden: () => GardenRest | undefined,
  angle: number,
): () => boolean {
  let hasTurned = false;
  return () => {
    if (!calm()) return false;
    if (hasTurned) return true;
    const view = garden();
    if (view === undefined || !view.isAtRest()) return false;
    view.turnBy?.(angle);
    hasTurned = true;
    return false;
  };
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
  /** D162: the line written while waiting when no garden is there yet; `ground no-garden` else. */
  readonly describeAbsent?: () => string | null;
  /**
   * D155: after this many looks without the word, the ground's line is written once all the same,
   * with what holds the rest back. None: never.
   */
  readonly waitingLookSteps?: number;
  /**
   * D166: the same line once this many milliseconds have passed since the watch began, on `now`,
   * however few the looks were: on the check's simulator a frame of the garden holds the JS thread
   * for seconds (it waits for the GL thread, `waitForPreviousFrame`), and the looks with it.
   */
  readonly waitingAfterMs?: number;
  /** Milliseconds, for `waitingAfterMs`. */
  readonly now?: () => number;
}

/** How many looks in a row must find the awaited state. */
const LOOKS_IN_A_ROW = 2;

export function createRestWatch({
  home,
  garden,
  moment,
  isHeld,
  write,
  describeGround,
  describeAbsent,
  waitingLookSteps,
  waitingAfterMs,
  now,
}: RestWatchSources): {
  /** Looks once; call it at a regular pace. */
  step(): void;
  isDone(): boolean;
} {
  let isDone = false;
  let looks = 0;
  let steps = 0;
  let hasToldWaiting = false;
  const startedAt = now?.() ?? 0;
  const isLongInComing = () =>
    (waitingLookSteps !== undefined && steps >= waitingLookSteps) ||
    (waitingAfterMs !== undefined && now !== undefined && now() - startedAt >= waitingAfterMs);

  /** What holds the word back, for the line written while waiting. */
  const waitingFor = (view: GardenRest | undefined, isHomeCalm: (() => boolean) | undefined) => {
    const homePart = isHomeCalm === undefined ? 'absent' : isHomeCalm() ? 'calm' : 'busy';
    let gardenPart = 'absent';
    if (view !== undefined) {
      const isStill = moment === null ? view.isAtRest() : isHeld();
      const why = view.whyNotAtRest?.();
      gardenPart = `${isStill ? 'still' : 'moving'}${why === undefined ? '' : `(${why})`}`;
    }
    return `rest=not-yet home=${homePart} garden=${gardenPart}`;
  };

  return {
    step() {
      if (isDone) return;
      steps += 1;
      const view = garden();
      const isHomeCalm = home();
      const isThere =
        view !== undefined &&
        isHomeCalm !== undefined &&
        (moment === null ? isHomeCalm() && view.isAtRest() : isHeld());
      if (!isThere && !hasToldWaiting && describeGround !== undefined && isLongInComing()) {
        hasToldWaiting = true;
        const ground =
          view === undefined ? (describeAbsent?.() ?? 'ground no-garden') : describeGround(view);
        if (ground !== null) write(`${ground} ${waitingFor(view, isHomeCalm)}`);
      }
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
    },
    isDone: () => isDone,
  };
}
