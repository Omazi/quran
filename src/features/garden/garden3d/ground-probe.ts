/**
 * CHECK BUILD ONLY: reads the ground back from the GL at the photograph (D153, `ground-check.ts`).
 *
 * - `readShownFrame`: the frame in the drawing buffer, the one handed to the screen. On a phone
 *   expo-gl draws into a multisampled framebuffer, which cannot be read as it is: it is resolved
 *   into a buffer of its own size first, then reduced to the small grid and read.
 * - `drawGroundProbes`: the same scene drawn again into the drawing buffer, with its ground and
 *   without it, each read the same way. With the same programs as the screen's (no render target:
 *   a render target would ask three.js for other programs). Nothing is handed to the screen
 *   (no `endFrameEXP`): the caller draws a real frame after.
 *
 * Every GL object made here is deleted, the bindings are put back to the drawing buffer, and
 * three.js is told its cached state is stale.
 */

import type * as THREE from 'three';

/** What is used of a WebGL2 context (expo-gl's on a phone, the canvas's in a browser). */
export type ProbeGl = Pick<
  WebGL2RenderingContext,
  | 'FRAMEBUFFER'
  | 'READ_FRAMEBUFFER'
  | 'DRAW_FRAMEBUFFER'
  | 'RENDERBUFFER'
  | 'RGBA8'
  | 'COLOR_ATTACHMENT0'
  | 'COLOR_BUFFER_BIT'
  | 'NEAREST'
  | 'RGBA'
  | 'UNSIGNED_BYTE'
  | 'NO_ERROR'
  | 'createFramebuffer'
  | 'createRenderbuffer'
  | 'deleteFramebuffer'
  | 'deleteRenderbuffer'
  | 'bindRenderbuffer'
  | 'renderbufferStorage'
  | 'framebufferRenderbuffer'
  | 'bindFramebuffer'
  | 'blitFramebuffer'
  | 'readPixels'
  | 'getError'
>;

export interface ProbeScene {
  readonly renderer: Pick<
    THREE.WebGLRenderer,
    'render' | 'setRenderTarget' | 'getRenderTarget' | 'resetState' | 'autoClear'
  >;
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  /** The ground's group: hidden for the frame without it, then shown as it was. */
  readonly ground: { visible: boolean };
  /**
   * Moves the camera's near plane back, so that no triangle of the ground crosses it, and returns
   * what puts it back: a third frame is then drawn with the ground (`unclipped`). None: no third.
   */
  readonly unclip?: () => () => void;
}

export interface PixelSize {
  readonly width: number;
  readonly height: number;
}

/** A lost context answers an error forever: never more than this many are read. */
const MAX_PENDING_ERRORS = 8;

/** Every error the GL has pending (`getError` clears one at a time). */
export function pendingGlErrors(gl: Pick<ProbeGl, 'getError' | 'NO_ERROR'>): number[] {
  const errors: number[] = [];
  for (let k = 0; k < MAX_PENDING_ERRORS; k += 1) {
    const error = gl.getError();
    if (error === gl.NO_ERROR) break;
    errors.push(error);
  }
  return errors;
}

interface ColorBuffer {
  readonly framebuffer: WebGLFramebuffer | null;
  readonly color: WebGLRenderbuffer | null;
}

function colorBuffer(gl: ProbeGl, size: PixelSize): ColorBuffer {
  const framebuffer = gl.createFramebuffer();
  const color = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, color);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, size.width, size.height);
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
  return { framebuffer, color };
}

function release(gl: ProbeGl, buffers: readonly ColorBuffer[]): void {
  // Back to the drawing buffer (expo-gl maps null to its own).
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  for (const buffer of buffers) {
    gl.deleteFramebuffer(buffer.framebuffer);
    gl.deleteRenderbuffer(buffer.color);
  }
}

/**
 * The frame in the drawing buffer, reduced to `grid`: RGBA rows from the bottom. Throws when the
 * GL refuses the reading (a wrong image would be worse than none). The caller reads the errors
 * pending before (`pendingGlErrors`): those are the app's, not this reading's.
 */
export function readShownFrame(gl: ProbeGl, buffer: PixelSize, grid: PixelSize): Uint8Array {
  const made: ColorBuffer[] = [];
  try {
    const whole = colorBuffer(gl, buffer);
    made.push(whole);
    const small = colorBuffer(gl, grid);
    made.push(small);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, whole.framebuffer);
    gl.blitFramebuffer(
      0,
      0,
      buffer.width,
      buffer.height,
      0,
      0,
      buffer.width,
      buffer.height,
      gl.COLOR_BUFFER_BIT,
      gl.NEAREST,
    );
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, whole.framebuffer);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, small.framebuffer);
    gl.blitFramebuffer(
      0,
      0,
      buffer.width,
      buffer.height,
      0,
      0,
      grid.width,
      grid.height,
      gl.COLOR_BUFFER_BIT,
      gl.NEAREST,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, small.framebuffer);
    const pixels = new Uint8Array(grid.width * grid.height * 4);
    gl.readPixels(0, 0, grid.width, grid.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const errors = pendingGlErrors(gl);
    if (errors.length > 0) throw new Error(`GL error ${errors.join(',')} while reading back`);
    return pixels;
  } finally {
    release(gl, made);
  }
}

/** The scene drawn again into the drawing buffer with its ground, then without it, each read. */
export function drawGroundProbes(
  gl: ProbeGl,
  probe: ProbeScene,
  buffer: PixelSize,
  grid: PixelSize,
): {
  readonly withGround: Uint8Array;
  readonly withoutGround: Uint8Array;
  readonly unclipped?: Uint8Array;
} {
  const { renderer, scene, camera, ground, unclip } = probe;
  const wasVisible = ground.visible;
  const wasClearing = renderer.autoClear;
  const target = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(null);
    renderer.autoClear = true;
    ground.visible = true;
    renderer.render(scene, camera);
    const withGround = readShownFrame(gl, buffer, grid);
    ground.visible = false;
    renderer.render(scene, camera);
    const withoutGround = readShownFrame(gl, buffer, grid);
    if (unclip === undefined) return { withGround, withoutGround };
    ground.visible = true;
    const putBack = unclip();
    try {
      renderer.render(scene, camera);
    } finally {
      putBack();
    }
    const unclipped = readShownFrame(gl, buffer, grid);
    return { withGround, withoutGround, unclipped };
  } finally {
    ground.visible = wasVisible;
    renderer.autoClear = wasClearing;
    renderer.setRenderTarget(target);
    renderer.resetState();
  }
}
