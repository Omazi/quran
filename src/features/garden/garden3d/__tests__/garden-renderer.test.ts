/**
 * One frame in flight at most (D52). expo-gl's `endFrameEXP` only queues the frame's commands for
 * its GL thread and returns: nothing stops a render loop from queuing frames faster than the GPU
 * draws them, and the queue (expo-gl's `backlog`) then grows without limit, in memory. So each
 * frame first waits for the GL thread to have run the previous one (`flushEXP`, expo-gl's blocking
 * no-op), and says how long it waited.
 */
import * as THREE from 'three';

import { drawFrame } from '../garden-renderer';

function fakeGl(log: string[], { flush = true } = {}) {
  return {
    drawingBufferWidth: 300,
    drawingBufferHeight: 600,
    endFrameEXP: () => log.push('end'),
    ...(flush ? { flushEXP: () => log.push('wait') } : {}),
  } as never;
}

function fakeRenderer(log: string[]) {
  const size = new THREE.Vector2(300, 600);
  return {
    autoClear: true,
    getSize: (target: THREE.Vector2) => target.copy(size),
    setSize: (width: number, height: number) => size.set(width, height),
    render: () => log.push('render'),
    clearDepth: () => undefined,
  } as unknown as THREE.WebGLRenderer;
}

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera();

describe('drawFrame keeps at most one frame queued for the GL thread', () => {
  it('waits for the previous frame before it queues the next one', () => {
    const log: string[] = [];
    drawFrame(fakeRenderer(log), fakeGl(log), scene, camera);
    drawFrame(fakeRenderer(log), fakeGl(log), scene, camera);
    expect(log).toEqual(['wait', 'render', 'end', 'wait', 'render', 'end']);
  });

  it('says how long it waited, from the clock it is given', () => {
    const log: string[] = [];
    const times = [1000, 1042];
    const waits: number[] = [];
    drawFrame(fakeRenderer(log), fakeGl(log), scene, camera, undefined, undefined, {
      now: () => times.shift() ?? 0,
      onWait: (ms) => waits.push(ms),
    });
    expect(waits).toEqual([42]);
  });

  it('draws without waiting where there is no such call (the browser)', () => {
    const log: string[] = [];
    const waits: number[] = [];
    expect(
      drawFrame(
        fakeRenderer(log),
        fakeGl(log, { flush: false }),
        scene,
        camera,
        undefined,
        undefined,
        {
          onWait: (ms) => waits.push(ms),
        },
      ),
    ).toBe(true);
    expect(log).toEqual(['render', 'end']);
    expect(waits).toEqual([]);
  });

  it('expo-gl froze a 0×0 size at preparation: draws at the size it is given instead (D52)', () => {
    const log: string[] = [];
    const renderer = fakeRenderer(log);
    const gl = {
      ...(fakeGl(log) as object),
      drawingBufferWidth: 0,
      drawingBufferHeight: 0,
    } as never;
    expect(
      drawFrame(renderer, gl, scene, camera, undefined, undefined, {
        fallbackSize: { width: 780, height: 1688 },
      }),
    ).toBe(true);
    expect(renderer.getSize(new THREE.Vector2()).toArray()).toEqual([780, 1688]);
    expect(log).toEqual(['wait', 'render', 'end']);
  });

  it('neither waits nor draws into an empty buffer', () => {
    const log: string[] = [];
    const gl = { ...(fakeGl(log) as object), drawingBufferWidth: 0 } as never;
    expect(drawFrame(fakeRenderer(log), gl, scene, camera)).toBe(false);
    expect(log).toEqual([]);
  });
});
