/**
 * An error on the UI thread no longer closes the app, and says what it was (D71).
 *
 * On a device, Reanimated runs the app's worklets on the UI runtime, at each frame of the display:
 * animated styles, derived values, reactions, frame callbacks, animation steps. In a release build
 * an error thrown there is not caught: the frame's call into the runtime throws, the main thread
 * has no handler and the app aborts (SIGABRT), without a word in any log (react-native-worklets
 * 0.13, `WorkletRuntime::invoke` catches only in debug builds). The crash hunt died that way twice
 * before the cause was found (a default parameter of the pager's rubber band, swipe-paging.ts).
 *
 * Two layers, neither of which changes what is drawn:
 * - the app's frame callbacks catch their own errors (`noteWorkletError`): one that throws skips
 *   that frame (one bad callback would otherwise stop all of them: Reanimated runs them in one
 *   loop);
 * - `installFrameGuard`: once, at start, on the UI runtime. Each callback of the frame queue is
 *   called on its own, so one that throws no longer takes the frame down; what still escapes the
 *   frame (an animated style, the props sent to the views) is caught at its end, the frame loop
 *   and the loop of animated styles are started again, and the error is recorded.
 *
 * Each error is written at once to the device's log (`nativeLoggingHook`, synchronous: the crash
 * hunt's simulator log carries it) and handed to the JavaScript side (the diagnostics' journal:
 * start-diagnostics.ts). The first three of each place, then one in 600 (ten seconds of frames).
 */
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

/** Where an error was caught, what it said, how many times there so far. */
export type WorkletErrorSink = (where: string, message: string, count: number) => void;

let sink: WorkletErrorSink = () => undefined;

/** Called on the JavaScript side with each error the UI thread caught and reported. */
export function setWorkletErrorSink(next: WorkletErrorSink): void {
  sink = next;
}

function deliver(where: string, message: string, count: number): void {
  try {
    sink(where, message, count);
  } catch {
    // The record is a help, never a cause.
  }
}

/** The first errors of a place are all reported, then one in this many. */
const REPORT_EVERY = 600;
const REPORT_FIRST = 3;
const MESSAGE_LENGTH = 300;

/**
 * What a worklet calling a plain JavaScript function throws on the UI runtime (react-native-worklets
 * 0.13, remoteFunctionUnpacker.native.ts): the function's name is in it, after 70 characters of
 * boilerplate and before a link. Plain strings: what a worklet captures is copied to the UI runtime.
 */
const REMOTE_FUNCTION_CALLED = 'Tried to synchronously call a Remote Function. Called "';
/** The frame of the remote function's own guard, in the stack: the caller is the next one. */
const REMOTE_FUNCTION_GUARD = 'remoteFunctionGuard';

/**
 * An error as one short line: its kind, its message, the first place of its stack. A remote
 * function called on the UI runtime is told by its name and the worklet that called it, first, so
 * that the journal's line keeps them (D92).
 */
export function describeThrown(error: unknown): string {
  'worklet';
  if (error instanceof Error) {
    const at = (error.stack ?? '')
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line.startsWith('at ') && !line.includes(REMOTE_FUNCTION_GUARD));
    const where = at === undefined ? '' : ` (${at})`;
    const { message } = error;
    const called = message.indexOf(REMOTE_FUNCTION_CALLED);
    const nameStart = called + REMOTE_FUNCTION_CALLED.length;
    const nameEnd = message.indexOf('"', nameStart);
    const name = message.slice(nameStart, nameEnd < 0 ? undefined : nameEnd);
    const what =
      called < 0
        ? `${error.name}: ${message}`
        : `Remote function "${name}" called on the UI runtime`;
    return `${what}${where}`.slice(0, MESSAGE_LENGTH);
  }
  return String(error).slice(0, MESSAGE_LENGTH);
}

/** The globals of the runtime the guard needs, all optional: absent, nothing is changed. */
export interface FrameGlobals {
  requestAnimationFrame?: (callback: (timestamp: number) => void) => number;
  requestAnimationFrameFinalizer?: (callback: () => void) => void;
  __nativeRequestAnimationFrame?: (callback: (timestamp: number) => void) => void;
  __mapperRun?: () => void;
  __frameTimestamp?: number;
  nativeLoggingHook?: (message: string, level: number) => void;
  __workletErrorCounts?: Record<string, number>;
  __isFrameGuarded?: boolean;
}

/** The level `nativeLoggingHook` takes for an error (React Native's `console.error`). */
const LOG_ERROR = 3;

/**
 * Records an error caught on the UI thread: the device's log at once, the JavaScript side after.
 * Never throws.
 */
export function noteWorkletError(where: string, error: unknown): void {
  'worklet';
  try {
    const g = globalThis as unknown as FrameGlobals;
    const counts = g.__workletErrorCounts ?? {};
    g.__workletErrorCounts = counts;
    const count = (counts[where] ?? 0) + 1;
    counts[where] = count;
    if (count > REPORT_FIRST && count % REPORT_EVERY !== 0) return;
    const message = describeThrown(error);
    g.nativeLoggingHook?.(
      `[Jannatuk] UI thread error caught (${where}, ${count}x): ${message}`,
      LOG_ERROR,
    );
    scheduleOnRN(deliver, where, message, count);
  } catch {
    // Reporting must not become the error.
  }
}

/**
 * Puts the guard on a runtime's frame queue (see the top of the file). Does nothing on a runtime
 * without a native frame loop (Jest, the web) or a second time. `report` is given, not defaulted:
 * a worklet's default parameter cannot read what it captured (D71).
 */
export function guardFrames(
  g: FrameGlobals,
  report: (where: string, error: unknown) => void,
): void {
  'worklet';
  const nativeFrame = g.__nativeRequestAnimationFrame;
  const queue = g.requestAnimationFrame;
  if (g.__isFrameGuarded === true || typeof nativeFrame !== 'function') return;
  if (typeof queue !== 'function') return;
  g.__isFrameGuarded = true;

  // Each callback of the frame on its own.
  g.requestAnimationFrame = (callback) =>
    queue((timestamp) => {
      try {
        callback(timestamp);
      } catch (error) {
        report('frame callback', error);
      }
    });

  // What escapes the frame (its finalizers: the animated styles and the props sent to the views).
  let mappersRestarted = false;
  const restartMappers = () => {
    const finalize = g.requestAnimationFrameFinalizer;
    const run = g.__mapperRun;
    if (mappersRestarted || typeof finalize !== 'function' || typeof run !== 'function') return;
    mappersRestarted = true;
    // Reanimated's own loop of animated styles was a finalizer of the frame that threw: it may be
    // gone. This one runs them again at each frame; with the first still alive, a second run in
    // the same frame finds nothing to do.
    const again = () => {
      try {
        run();
      } finally {
        finalize(again);
      }
    };
    finalize(again);
  };
  const guarded = (flush: (timestamp: number) => void) =>
    nativeFrame((timestamp) => {
      try {
        flush(timestamp);
      } catch (error) {
        report('frame', error);
        g.__frameTimestamp = undefined;
        // The frame loop asks for its next frame at its end, which it did not reach.
        guarded(flush);
        restartMappers();
      }
    });
  g.__nativeRequestAnimationFrame = guarded;
}

/** Once, as the app starts: the guard on the UI runtime, its reports to `onError`. */
export function installFrameGuard(onError: WorkletErrorSink): void {
  setWorkletErrorSink(onError);
  scheduleOnUI(() => {
    'worklet';
    guardFrames(globalThis as unknown as FrameGlobals, noteWorkletError);
  });
}
