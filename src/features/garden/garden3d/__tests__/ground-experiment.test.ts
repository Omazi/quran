/**
 * L'essai à variantes du sol manquant (D155) : dans la version du contrôle seulement, une image du
 * jardin peut être composée autrement que par le chemin de l'appli, pour que UN passage au
 * simulateur départage les causes. Ici, ce que chaque variante fait vraiment dans l'image, avec un
 * faux renderer qui note ses appels ; et les erreurs du GL lues après chaque étape des trois
 * premières images.
 */
import * as THREE from 'three';

import { GARDEN_3D } from '../config';
import { drawFrame } from '../garden-renderer';
import type { CheckFrameScene } from '../ground-check';
import {
  createCheckFrames,
  GROUND_VARIANTS,
  parseGroundVariant,
  type GroundVariant,
} from '../ground-experiment';

interface Fakes {
  log: string[];
  renderer: THREE.WebGLRenderer;
  gl: never;
  pending: number[];
  frame: CheckFrameScene;
  water: THREE.Material;
  earth: THREE.Material;
  /** What the camera and the ground were while the garden was drawn. */
  atGarden: { near: number; far: number; distance: number; scale: number }[];
}

function fakes(options: { canvas?: boolean } = {}): Fakes {
  const log: string[] = [];
  const pending: number[] = [];
  const sky = new THREE.Scene();
  const garden = new THREE.Scene();
  const fadeScene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  const target = new THREE.Vector3(0, 0, 0);
  camera.position.set(0, 0, GARDEN_3D.camera.distance);
  camera.lookAt(target);
  const group = new THREE.Group();
  const water = new THREE.ShaderMaterial({ transparent: true });
  const earth = new THREE.MeshLambertMaterial({ transparent: true });
  const atGarden: Fakes['atGarden'] = [];
  const size = new THREE.Vector2(300, 600);
  const depth = {
    setTest: (on: boolean) => log.push(`three depth test ${on}`),
    setMask: (on: boolean) => log.push(`three depth mask ${on}`),
    setFunc: (func: number) => log.push(`three depth func ${func}`),
  };
  const renderer = {
    autoClear: true,
    state: { buffers: { depth } },
    getSize: (into: THREE.Vector2) => into.copy(size),
    setSize: (width: number, height: number) => size.set(width, height),
    render: (scene: THREE.Scene) => {
      const name = scene === sky ? 'sky' : scene === garden ? 'garden' : 'fade';
      log.push(`render ${name}${renderer.autoClear ? ' (clears)' : ''}`);
      if (scene === garden) {
        atGarden.push({
          near: camera.near,
          far: camera.far,
          distance: camera.position.distanceTo(target),
          scale: group.scale.x,
        });
      }
    },
    clearDepth: () => log.push('clearDepth'),
    clear: (color: boolean, depthBit: boolean, stencil: boolean) =>
      log.push(`clear ${color} ${depthBit} ${stencil}`),
    resetState: () => {
      // three.js reads `gl.canvas.width` in its reset (WebGLState.reset).
      const canvas = (gl as { canvas?: { width: number } }).canvas;
      log.push(`resetState ${canvas === undefined ? 'without canvas' : `canvas ${canvas.width}`}`);
      if (canvas === undefined) throw new TypeError("Cannot read property 'width' of undefined");
    },
  } as unknown as THREE.WebGLRenderer;
  const gl: Record<string, unknown> = {
    NO_ERROR: 0,
    DEPTH_TEST: 2929,
    LEQUAL: 515,
    drawingBufferWidth: 300,
    drawingBufferHeight: 600,
    endFrameEXP: () => log.push('end'),
    flushEXP: () => log.push('wait'),
    getError: () => {
      log.push('getError');
      return pending.shift() ?? 0;
    },
    enable: (cap: number) => log.push(`gl enable ${cap}`),
    depthMask: (on: boolean) => log.push(`gl depthMask ${on}`),
    depthFunc: (func: number) => log.push(`gl depthFunc ${func}`),
  };
  if (options.canvas === true) gl.canvas = { width: 300, height: 600 };
  const overlay = (scene: THREE.Scene) => ({
    scene,
    camera: new THREE.OrthographicCamera(),
    isVisible: () => true,
  });
  const frame: CheckFrameScene = {
    scene: garden,
    camera,
    fade: overlay(fadeScene),
    backdrop: overlay(sky),
    ground: { group, materials: () => ({ water, earth }) },
  };
  return { log, renderer, gl: gl as never, pending, frame, water, earth, atGarden };
}

const drawn = (log: readonly string[]) => log.filter((call) => call !== 'getError');

function drawWith(variant: GroundVariant, count = 1, options: { canvas?: boolean } = {}) {
  const f = fakes(options);
  const frames = createCheckFrames(variant);
  for (let k = 0; k < count; k += 1) frames.draw(f.renderer, f.gl, f.frame);
  return { ...f, frames };
}

describe('parseGroundVariant', () => {
  it('reads a known variant, and the app’s own way otherwise', () => {
    expect(parseGroundVariant('one-pass')).toBe('one-pass');
    expect(parseGroundVariant(['old-camera'])).toBe('old-camera');
    expect(parseGroundVariant(undefined)).toBe('normal');
    expect(parseGroundVariant('everything')).toBe('normal');
  });

  it('knows every variant of the experiment', () => {
    expect(GROUND_VARIANTS).toEqual([
      'normal',
      'one-pass',
      'depth-state',
      'clear-depth-stencil',
      'reset-state',
      'partial-reset',
      'opaque-ground',
      'blend-replace',
      'double-side',
      'near-back',
      'old-camera',
    ]);
  });
});

describe('the check composes each frame as its variant says (D155)', () => {
  it('« normal » is the app’s own frame, call for call', () => {
    const app = fakes();
    const { scene, camera, fade, backdrop } = app.frame;
    drawFrame(app.renderer, app.gl, scene, camera, fade, backdrop);
    const check = drawWith('normal');
    expect(drawn(check.log)).toEqual(app.log);
    expect(app.log).toEqual([
      'wait',
      'render sky (clears)',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
    ]);
  });

  it('« one-pass »: the garden alone, cleared, without the sky’s pass', () => {
    expect(drawn(drawWith('one-pass').log)).toEqual([
      'wait',
      'render garden (clears)',
      'render fade',
      'end',
    ]);
  });

  it('« depth-state »: the depth state put in the GL itself before the depth is cleared', () => {
    expect(drawn(drawWith('depth-state').log)).toEqual([
      'wait',
      'render sky (clears)',
      'gl enable 2929',
      'gl depthMask true',
      'gl depthFunc 515',
      'three depth test true',
      'three depth mask true',
      `three depth func ${THREE.LessEqualDepth}`,
      'clearDepth',
      'render garden',
      'render fade',
      'end',
    ]);
  });

  it('« clear-depth-stencil »: depth and stencil cleared together between the passes', () => {
    expect(drawn(drawWith('clear-depth-stencil').log)).toEqual([
      'wait',
      'render sky (clears)',
      'clear false true true',
      'render garden',
      'render fade',
      'end',
    ]);
  });

  it('« reset-state »: three.js’s whole reset between the passes, the context given a canvas', () => {
    const check = drawWith('reset-state');
    expect(drawn(check.log)).toEqual([
      'wait',
      'render sky (clears)',
      'resetState canvas 300',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
    ]);
    expect(check.frames.errors()).toEqual([]);
  });

  it('« reset-state » keeps a canvas the context already has (a browser)', () => {
    const check = drawWith('reset-state', 1, { canvas: true });
    expect(drawn(check.log)).toContain('resetState canvas 300');
  });

  it('« partial-reset »: what the probe did by accident, at the start of every frame', () => {
    const check = drawWith('partial-reset', 2);
    expect(drawn(check.log)).toEqual([
      'wait',
      'resetState without canvas',
      'render sky (clears)',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
      'wait',
      'resetState without canvas',
      'render sky (clears)',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
    ]);
    // The reset stopping half way is the point: nothing reports it as a failure.
    expect(check.frames.errors()).toEqual([]);
  });

  it('« opaque-ground »: the water and the earth opaque, their programs made again once', () => {
    const check = drawWith('opaque-ground', 2);
    for (const material of [check.water, check.earth]) {
      expect(material.transparent).toBe(false);
      expect(material.version).toBe(1);
    }
    expect(drawn(check.log).slice(0, 6)).toEqual(drawn(drawWith('normal').log));
  });

  it('« blend-replace »: still transparent, drawn where it was, but written without blending', () => {
    const check = drawWith('blend-replace');
    for (const material of [check.water, check.earth]) {
      expect(material.transparent).toBe(true);
      expect(material.blending).toBe(THREE.CustomBlending);
      expect([material.blendSrc, material.blendDst]).toEqual([THREE.OneFactor, THREE.ZeroFactor]);
      expect([material.blendSrcAlpha, material.blendDstAlpha]).toEqual([
        THREE.OneFactor,
        THREE.ZeroFactor,
      ]);
    }
  });

  it('« double-side »: the ground never culled', () => {
    const check = drawWith('double-side');
    expect(check.water.side).toBe(THREE.DoubleSide);
    expect(check.earth.side).toBe(THREE.DoubleSide);
  });

  it('« near-back »: the near and far planes around the whole ground while the garden is drawn', () => {
    const check = drawWith('near-back');
    const [during] = check.atGarden;
    expect(during?.near).toBeLessThan(-GARDEN_3D.lake.size);
    expect(during?.far).toBeGreaterThan(GARDEN_3D.lake.size + GARDEN_3D.camera.distance);
    expect([check.frame.camera.near, check.frame.camera.far]).toEqual([0.1, 400]);
  });

  it('« old-camera »: the camera and the ground plane as before D152 while the garden is drawn', () => {
    const check = drawWith('old-camera');
    const [during] = check.atGarden;
    const { cameraDistance, groundSize } = GARDEN_3D.groundCheck.beforeD152;
    expect(during?.distance).toBeCloseTo(cameraDistance, 6);
    expect(during?.scale).toBeCloseTo(groundSize / GARDEN_3D.lake.size, 6);
    expect(check.frame.camera.position.length()).toBeCloseTo(GARDEN_3D.camera.distance, 6);
    expect(check.frame.ground.group.scale.toArray()).toEqual([1, 1, 1]);
  });

  it('changes no material in the app’s own way', () => {
    const check = drawWith('normal', 2);
    expect(check.water.version).toBe(0);
    expect(check.earth.version).toBe(0);
  });
});

describe('the GL’s errors after each step of the first frames (D155)', () => {
  it('reads them after every step of the first three frames, then no more', () => {
    const check = drawWith('normal', 4);
    const frames = check.log.join('|').split('wait|').slice(1);
    const reads = frames.map((frame) => frame.split('|').filter((c) => c === 'getError').length);
    // before, sky, clear-depth, garden, fade, present: one read each when nothing is wrong.
    expect(reads).toEqual([6, 6, 6, 0]);
    expect(check.frames.glSteps()).toEqual({ watched: 3, errors: [] });
  });

  it('says which step of which frame raised an error', () => {
    const f = fakes();
    const frames = createCheckFrames('normal');
    // Pending before the first frame (the context made, three.js set up): read at `before`.
    f.pending.push(1282);
    frames.draw(f.renderer, f.gl, f.frame);
    expect(frames.glSteps().errors).toEqual([
      { context: 1, frame: 1, step: 'before', codes: [1282] },
    ]);
  });

  it('counts the frames of each GL context apart', () => {
    const first = fakes();
    const second = fakes();
    const frames = createCheckFrames('normal');
    frames.draw(first.renderer, first.gl, first.frame);
    second.pending.push(1286);
    frames.draw(second.renderer, second.gl, second.frame);
    expect(frames.glSteps()).toEqual({
      watched: 2,
      errors: [{ context: 2, frame: 1, step: 'before', codes: [1286] }],
    });
  });

  it('draws nothing into an empty buffer, and reads nothing', () => {
    const f = fakes();
    const gl = { ...(f.gl as object), drawingBufferWidth: 0 } as never;
    const frames = createCheckFrames('normal');
    expect(frames.draw(f.renderer, gl, f.frame)).toBe(false);
    expect(f.log).toEqual([]);
  });
});
