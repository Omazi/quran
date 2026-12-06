/**
 * expo-gl's own GL thread. On a phone a GL call only queues a command and returns; the commands
 * are run later, on a thread of expo-gl's. `endFrameEXP` therefore says nothing of what is on the
 * screen: a frame « drawn » may still be waiting, with every shader left to compile. `flushEXP`
 * is expo-gl's blocking no-op: it returns once the GL thread has run everything queued before it.
 * A browser has neither: its WebGL draws when asked.
 */

import type { ExpoWebGLRenderingContext } from 'expo-gl';

type Queued = { flushEXP?: () => void };

/** Whether the context queues its frames for a GL thread (expo-gl on a phone). */
export function queuesFrames(gl: ExpoWebGLRenderingContext): boolean {
  return typeof (gl as Queued).flushEXP === 'function';
}

/**
 * Waits until the GL thread has run every command queued so far; returns at once in a browser.
 * Blocks the caller for as long as the GL thread needs: the time of the frames still queued.
 */
export function waitForGlThread(gl: ExpoWebGLRenderingContext): void {
  const flush = (gl as Queued).flushEXP;
  if (typeof flush === 'function') flush.call(gl);
}
