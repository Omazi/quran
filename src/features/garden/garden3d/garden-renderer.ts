/**
 * three.js on the GL context of expo-gl. On a phone the context has no canvas: three.js gets a
 * stand-in with the size of the drawing buffer. In a browser it gets the real canvas.
 */

import type { ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';

interface CanvasStandIn {
  width: number;
  height: number;
  style: Record<string, string>;
  addEventListener: () => void;
  removeEventListener: () => void;
  getContext: () => ExpoWebGLRenderingContext;
}

function canvasOf(gl: ExpoWebGLRenderingContext): HTMLCanvasElement | CanvasStandIn {
  const canvas = (gl as { canvas?: unknown }).canvas;
  if (typeof HTMLCanvasElement !== 'undefined' && canvas instanceof HTMLCanvasElement)
    return canvas;
  return {
    width: gl.drawingBufferWidth,
    height: gl.drawingBufferHeight,
    style: {},
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    getContext: () => gl,
  };
}

/**
 * A renderer for the garden: transparent (the garden sits on the screen's own background, as the
 * pictures do), the pictures' shadows, no tone mapping. The shadow map is drawn only when asked:
 * the sun and the garden do not move when the camera turns.
 */
export function createGardenRenderer(gl: ExpoWebGLRenderingContext): THREE.WebGLRenderer {
  const renderer = new THREE.WebGLRenderer({
    // The stand-in has what three.js reads of a canvas.
    canvas: canvasOf(gl) as HTMLCanvasElement,
    context: gl,
    alpha: true,
    antialias: true,
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  return renderer;
}

/** A scene drawn before or after the garden's, in the same frame. */
export interface Overlay {
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly isVisible: () => boolean;
}

/** How a frame waits for the one before it: the clock, and who is told how long it waited. */
export interface FrameTiming {
  /** Milliseconds; `Date.now` if not given. */
  readonly now?: () => number;
  readonly onWait?: (ms: number) => void;
}

/**
 * Waits until expo-gl's GL thread has run every command queued so far (D51). `endFrameEXP` only
 * queues a frame and returns; a render loop that queues frames faster than the GPU draws them
 * makes expo-gl's queue grow without limit, in memory, until iOS ends the app. `flushEXP` is
 * expo-gl's blocking no-op: it returns once the GL thread has reached it. When the GL thread keeps
 * up, the previous frame is long done and the wait is a round trip; when it falls behind, the loop
 * slows to the GPU's pace instead of piling frames up. Absent in a browser (real WebGL).
 */
function waitForPreviousFrame(gl: ExpoWebGLRenderingContext, timing: FrameTiming | undefined) {
  const flush = (gl as { flushEXP?: () => void }).flushEXP;
  if (typeof flush !== 'function') return;
  const now = timing?.now ?? Date.now;
  const start = now();
  flush.call(gl);
  timing?.onWait?.(now() - start);
}

/**
 * Draws one frame at the size of the drawing buffer, which expo-gl keeps at the view's size in
 * pixels, then hands it to the screen. Returns false, having drawn nothing, while the buffer is
 * empty (a context made before its view had a size): such a frame shows nothing, and must not
 * count as the first one. Never more than one frame waits for the GL thread
 * (`waitForPreviousFrame`).
 */
export function drawFrame(
  renderer: THREE.WebGLRenderer,
  gl: ExpoWebGLRenderingContext,
  scene: THREE.Scene,
  camera: THREE.Camera,
  fade?: Overlay,
  backdrop?: Overlay,
  timing?: FrameTiming,
): boolean {
  if (gl.drawingBufferWidth === 0 || gl.drawingBufferHeight === 0) return false;
  waitForPreviousFrame(gl, timing);
  const size = renderer.getSize(new THREE.Vector2());
  if (size.x !== gl.drawingBufferWidth || size.y !== gl.drawingBufferHeight) {
    renderer.setSize(gl.drawingBufferWidth, gl.drawingBufferHeight, false);
  }
  if (backdrop?.isVisible()) {
    // The sky's lights first, then the garden over them, without clearing them.
    renderer.render(backdrop.scene, backdrop.camera);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = true;
  } else {
    renderer.render(scene, camera);
  }
  if (fade?.isVisible()) {
    // Over the garden, without clearing it: the edges dissolve into the page.
    renderer.autoClear = false;
    renderer.render(fade.scene, fade.camera);
    renderer.autoClear = true;
  }
  gl.endFrameEXP();
  return true;
}
