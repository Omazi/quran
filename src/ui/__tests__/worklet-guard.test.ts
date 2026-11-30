/**
 * The guard of the UI thread's frames (D71), on a frame queue built as react-native-worklets 0.13
 * builds its own (runLoop/uiRuntime/requestAnimationFrame.ts): each native frame runs the queued
 * callbacks, then the finalizers, then asks for the next frame; an error anywhere ends the frame
 * there, and on a device the app.
 */
import {
  describeThrown,
  guardFrames,
  noteWorkletError,
  setWorkletErrorSink,
  type FrameGlobals,
} from '../worklet-guard';
import { onUiRuntime } from '../test-support/ui-runtime';

/** A runtime's frame loop as Worklets sets it up, with a native display link the test ticks. */
function frameLoop() {
  let queued: ((t: number) => void)[] = [];
  let finalizers: (() => void)[] = [];
  let nativeWaiting: ((t: number) => void)[] = [];
  const g: FrameGlobals = {
    requestAnimationFrame: (callback) => queued.push(callback),
    requestAnimationFrameFinalizer: (callback) => {
      finalizers.push(callback);
    },
    __nativeRequestAnimationFrame: (callback) => {
      nativeWaiting.push(callback);
    },
  };
  function nativeFlushQueue(timestamp: number) {
    g.__frameTimestamp = timestamp;
    const callbacks = queued;
    queued = [];
    for (const callback of callbacks) callback(timestamp);
    const ending = finalizers;
    finalizers = [];
    for (const finalizer of ending) finalizer();
    g.__frameTimestamp = undefined;
    g.__nativeRequestAnimationFrame?.(nativeFlushQueue);
  }
  g.__nativeRequestAnimationFrame?.(nativeFlushQueue);
  /** One frame of the display; returns what the display link threw, as the app would abort on it. */
  const tick = (timestamp: number): unknown => {
    const waiting = nativeWaiting;
    nativeWaiting = [];
    try {
      waiting.forEach((callback) => callback(timestamp));
      return undefined;
    } catch (error) {
      return error;
    }
  };
  return { g, tick, waiting: () => nativeWaiting.length };
}

describe('the frame guard (D71)', () => {
  it('without it, one callback that throws ends the frame and the frame loop: the app aborts', () => {
    const { g, tick, waiting } = frameLoop();
    const ran: string[] = [];
    g.requestAnimationFrame?.(() => {
      throw new ReferenceError('PROJECTED_PAGING is not defined');
    });
    g.requestAnimationFrame?.(() => ran.push('next'));
    expect(tick(16)).toBeInstanceOf(ReferenceError);
    expect(ran).toEqual([]);
    expect(waiting()).toBe(0);
  });

  it('runs the other callbacks of the frame and reports the one that threw', () => {
    const { g, tick } = frameLoop();
    const reports: string[] = [];
    guardFrames(g, (where, error) => reports.push(`${where}: ${describeThrown(error)}`));
    // From the next frame on: the guard wraps the loop when it asks for its next frame.
    expect(tick(16)).toBeUndefined();
    const ran: string[] = [];
    g.requestAnimationFrame?.(() => {
      throw new ReferenceError('PROJECTED_PAGING is not defined');
    });
    g.requestAnimationFrame?.(() => ran.push('next'));
    expect(tick(32)).toBeUndefined();
    expect(ran).toEqual(['next']);
    expect(reports).toEqual([
      expect.stringMatching(/^frame callback: ReferenceError: PROJECTED_PAGING is not defined/),
    ]);
  });

  it('catches what escapes the frame, keeps the frame loop and starts the animated styles again', () => {
    const { g, tick, waiting } = frameLoop();
    const reports: string[] = [];
    let mapperRuns = 0;
    g.__mapperRun = () => {
      mapperRuns += 1;
    };
    guardFrames(g, (where, error) => reports.push(`${where}: ${describeThrown(error)}`));
    tick(16);
    // Reanimated's loop of animated styles is a finalizer that asks for itself again: it throws.
    g.requestAnimationFrameFinalizer?.(() => {
      throw new TypeError("Cannot read property 'x' of undefined");
    });
    expect(tick(32)).toBeUndefined();
    expect(reports).toEqual([expect.stringMatching(/^frame: TypeError: Cannot read property/)]);
    expect(g.__frameTimestamp).toBeUndefined();
    expect(waiting()).toBe(1);
    // The next frames run the animated styles again, and frames go on.
    tick(48);
    tick(64);
    expect(mapperRuns).toBe(2);
    const later: number[] = [];
    g.requestAnimationFrame?.((t) => later.push(t));
    tick(80);
    expect(later).toEqual([80]);
  });

  it('changes nothing where there is no native frame loop (Jest, the web), nor a second time', () => {
    const plain: FrameGlobals = { requestAnimationFrame: () => 0 };
    const queue = plain.requestAnimationFrame;
    guardFrames(plain, () => undefined);
    expect(plain.requestAnimationFrame).toBe(queue);
    expect(plain.__isFrameGuarded).toBeUndefined();

    const { g } = frameLoop();
    guardFrames(g, () => undefined);
    const once = g.requestAnimationFrame;
    guardFrames(g, () => undefined);
    expect(g.requestAnimationFrame).toBe(once);
  });
});

describe('an error a frame callback catches (D71)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    setWorkletErrorSink(() => undefined);
    delete (globalThis as FrameGlobals).__workletErrorCounts;
    jest.useRealTimers();
  });

  it('skips the frame that throws, reports it, and goes on with the next', () => {
    const seen: string[] = [];
    setWorkletErrorSink((where, message, count) => seen.push(`${where} ${count}: ${message}`));
    let frames = 0;
    // The shape of the introduction's frame callbacks (use-story-clock.ts and the others).
    const onFrame = (frame: { n: number }) => {
      'worklet';
      try {
        if (frame.n === 2) throw new RangeError('out of range');
        frames += 1;
      } catch (error) {
        noteWorkletError('story clock', error);
      }
    };
    [1, 2, 3].forEach((n) => onFrame({ n }));
    jest.runAllTimers();
    expect(frames).toBe(2);
    expect(seen).toEqual([expect.stringMatching(/^story clock 1: RangeError: out of range/)]);
  });

  it('writes to the device log at once, the first three of a place, then one in 600', () => {
    const logged: string[] = [];
    const g = globalThis as FrameGlobals;
    g.nativeLoggingHook = (message, level) => logged.push(`${level} ${message}`);
    try {
      for (let k = 0; k < 1200; k += 1) noteWorkletError('frame', new Error('again'));
    } finally {
      delete g.nativeLoggingHook;
    }
    expect(logged).toHaveLength(5);
    expect(logged[0]).toMatch(/^3 \[Jannatuk\] UI thread error caught \(frame, 1x\): Error: again/);
    expect(logged[4]).toMatch(/\(frame, 1200x\)/);
  });
});

/** The error react-native-worklets 0.13 throws on a device (remoteFunctionUnpacker.native.ts). */
function deviceRemoteFunctionError(name: string): Error {
  const error = new Error(
    `[Worklets] Tried to synchronously call a Remote Function. Called "${name}" on the UI Runtime.\n` +
      'See https://docs.swmansion.com/react-native-worklets/docs/guides/troubleshooting#tried-to-synchronously-call-a-remote-function for more details.',
  );
  error.stack =
    `Error: ${error.message}\n` +
    '    at remoteFunctionGuard (native)\n' +
    '    at scrollDropOverlayTsx3 (unknown)\n' +
    '    at step (unknown)';
  return error;
}

describe('the line an error of the UI thread leaves in the journal (D92)', () => {
  it('names the remote function called and the worklet that called it, first, in a short line', () => {
    const line = describeThrown(deviceRemoteFunctionError('splashTiming'));
    expect(line).toBe(
      'Remote function "splashTiming" called on the UI runtime (at scrollDropOverlayTsx3 (unknown))',
    );
    // The same on the UI runtime, where the guard calls it.
    expect(onUiRuntime(describeThrown)(deviceRemoteFunctionError('splashTiming'))).toBe(line);
  });

  it('names an anonymous remote function too, and keeps any other error as it was', () => {
    expect(describeThrown(deviceRemoteFunctionError('anonymous'))).toMatch(
      /^Remote function "anonymous" called on the UI runtime/,
    );
    const other = new ReferenceError('PROJECTED_PAGING is not defined');
    other.stack = 'ReferenceError: PROJECTED_PAGING is not defined\n    at rubberBand (unknown)';
    expect(describeThrown(other)).toBe(
      'ReferenceError: PROJECTED_PAGING is not defined (at rubberBand (unknown))',
    );
  });
});
