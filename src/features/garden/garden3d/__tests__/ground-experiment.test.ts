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
import type { FrameAnchor } from '../camera-rig';
import { glStepsField, type CheckFrameScene } from '../ground-check';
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
  /** D157: the water's reflection, stale again when the test says (the app's `setOrbit` does). */
  reflection: { stale: boolean; nested: boolean; redrawn: number };
  /** D157: the reflection's render target. */
  target: { texture: { type: THREE.TextureDataType } };
  /** D158: the camera's frustum (left, right, top, bottom) each time the garden was drawn. */
  frustumAtGarden: number[][];
  /** D158: the caches of the fake programs' uniforms, by material (`ground` only). */
  caches: Map<THREE.Material, { cache: unknown[] }[]>;
  /** D158: called as the garden's render starts, and as the water is drawn (`ground` only). */
  hooks: { gardenStart?: () => void; waterDraw?: () => void };
}

/**
 * `ground` (D158): the ground can be inspected, holds a water mesh that the garden's render draws
 * (its hooks called around `draw water`), and three.js's fake keeps a program per material.
 */
function fakes(options: { canvas?: boolean; ground?: boolean } = {}): Fakes {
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
  const reflection: Fakes['reflection'] = { stale: true, nested: true, redrawn: 0 };
  const reflectionTarget = {
    texture: { type: THREE.HalfFloatType as THREE.TextureDataType },
    dispose: () => log.push(`reflection target disposed, type ${reflectionTarget.texture.type}`),
  };
  const size = new THREE.Vector2(300, 600);
  const frustumAtGarden: number[][] = [];
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(), water);
  const hooks: Fakes['hooks'] = {};
  if (options.ground === true) {
    group.add(waterMesh);
    // As in the app, the water draws its stale reflection itself, from its `onBeforeRender`.
    waterMesh.onBeforeRender = () => {
      if (!reflection.nested || !reflection.stale) return;
      reflection.stale = false;
      reflection.redrawn += 1;
      log.push('reflection drawn nested');
    };
  }
  const caches = new Map<THREE.Material, { cache: unknown[] }[]>();
  /** A fake program per material, its uniforms' caches filled as if three.js had sent them. */
  const programOf = (material: THREE.Material) => {
    let held = caches.get(material);
    if (held === undefined) {
      held = [{ cache: [1] }, { cache: [2, 3] }];
      caches.set(material, held);
    }
    const [first, second] = held;
    // The second hangs in a structure, as three.js's lights do.
    return { getUniforms: () => ({ seq: [first, { seq: [second] }] }) };
  };
  const depth = {
    setTest: (on: boolean) => log.push(`three depth test ${on}`),
    setMask: (on: boolean) => log.push(`three depth mask ${on}`),
    setFunc: (func: number) => log.push(`three depth func ${func}`),
  };
  const renderer = {
    autoClear: true,
    state: { buffers: { depth } },
    properties: {
      get: (material: THREE.Material) =>
        options.ground === true ? { currentProgram: programOf(material) } : {},
    },
    getSize: (into: THREE.Vector2) => into.copy(size),
    setSize: (width: number, height: number) => size.set(width, height),
    render: (scene: THREE.Scene) => {
      const name = scene === sky ? 'sky' : scene === garden ? 'garden' : 'fade';
      log.push(`render ${name}${renderer.autoClear ? ' (clears)' : ''}`);
      if (scene === garden && options.ground !== true && reflection.nested && reflection.stale) {
        // The water draws its reflection itself, in the middle of the garden's render.
        reflection.stale = false;
        reflection.redrawn += 1;
      }
      if (scene === garden) {
        frustumAtGarden.push([camera.left, camera.right, camera.top, camera.bottom]);
        hooks.gardenStart?.();
        if (options.ground === true && group.visible && waterMesh.visible) {
          const given = [renderer, garden, camera, waterMesh.geometry, water, null] as const;
          waterMesh.onBeforeRender(
            ...(given as unknown as Parameters<THREE.Mesh['onBeforeRender']>),
          );
          log.push('draw water');
          hooks.waterDraw?.();
          waterMesh.onAfterRender(...(given as unknown as Parameters<THREE.Mesh['onAfterRender']>));
        }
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
    ground: {
      group,
      ...(options.ground === true
        ? {
            inspect: () => ({
              kind: 'lake' as const,
              isInScene: true,
              isGroupVisible: group.visible,
              isWaterVisible: waterMesh.visible,
              isEarthVisible: false,
              waterShown: 1,
              earthOpacity: 1,
            }),
          }
        : {}),
      materials: () => ({ water, earth }),
      reflection: {
        redrawn: () => reflection.redrawn,
        setNested: (nested: boolean) => {
          reflection.nested = nested;
          log.push(`reflection nested ${nested}`);
        },
        drawNow: () => {
          if (!reflection.stale) return false;
          reflection.stale = false;
          reflection.redrawn += 1;
          log.push('reflection drawn apart');
          return true;
        },
        target: () => reflectionTarget as unknown as THREE.WebGLRenderTarget,
      },
    },
  };
  return {
    log,
    renderer,
    gl: gl as never,
    pending,
    frame,
    water,
    earth,
    atGarden,
    reflection,
    target: reflectionTarget,
    frustumAtGarden,
    caches,
    hooks,
  };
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
      'no-reflection',
      'reflection-first',
      'reflection-8bit',
      'settled-first',
      'settled-first-errors',
      'settled-ground-later',
      'settled-heal-camera',
      'settled-heal-uniforms',
      'settled-heal-dispose',
      'settled-first-no-nudge',
      'settled-hair-once-2',
      'settled-hair-once-3',
      'settled-hair-window',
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

/**
 * D157 : le lac 3D qui n'arrive pas à l'écran. L'eau est un miroir dont le reflet est dessiné en
 * plein milieu du rendu du jardin ; deux variantes l'en sortent.
 */
describe('the variants on the water’s reflection (D157)', () => {
  /** Draws `count` frames, the reflection made stale before each, as the app's `setOrbit` does. */
  function framesWith(variant: GroundVariant, count: number) {
    const f = fakes();
    const frames = createCheckFrames(variant);
    for (let k = 0; k < count; k += 1) {
      f.reflection.stale = true;
      frames.draw(f.renderer, f.gl, f.frame);
    }
    return { ...f, frames };
  }

  it('« normal » never touches the reflection: the water draws it itself, as in the app', () => {
    const check = framesWith('normal', 2);
    expect(check.log.some((call) => call.startsWith('reflection'))).toBe(false);
    expect(check.reflection.redrawn).toBe(2);
  });

  it('« no-reflection »: the water never draws its reflection, and nothing draws it apart', () => {
    const check = framesWith('no-reflection', 2);
    expect(drawn(check.log)).toEqual([
      'wait',
      'reflection nested false',
      'render sky (clears)',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
      'wait',
      'render sky (clears)',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
    ]);
    expect(check.reflection.redrawn).toBe(0);
  });

  it('« reflection-first »: the stale reflection drawn in a pass of its own, before the sky and the garden; none nested', () => {
    const check = framesWith('reflection-first', 2);
    expect(drawn(check.log)).toEqual([
      'wait',
      'reflection nested false',
      'reflection drawn apart',
      'render sky (clears)',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
      'wait',
      'reflection drawn apart',
      'render sky (clears)',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
    ]);
    expect(check.reflection.redrawn).toBe(2);
  });

  it('« reflection-8bit »: the reflection still nested, its target made again once in 8 bits a channel before the first frame', () => {
    const check = framesWith('reflection-8bit', 2);
    expect(drawn(check.log)).toEqual([
      'wait',
      `reflection target disposed, type ${THREE.UnsignedByteType}`,
      'render sky (clears)',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
      'wait',
      'render sky (clears)',
      'clearDepth',
      'render garden',
      'render fade',
      'end',
    ]);
    expect(check.target.texture.type).toBe(THREE.UnsignedByteType);
    expect(check.reflection.nested).toBe(true);
    expect(check.reflection.redrawn).toBe(2);
  });

  it('the other variants leave the reflection’s target as three.js made it', () => {
    for (const variant of GROUND_VARIANTS.filter((name) => name !== 'reflection-8bit')) {
      const check = framesWith(variant, 2);
      expect(check.target.texture.type).toBe(THREE.HalfFloatType);
      expect(check.log.some((call) => call.startsWith('reflection target'))).toBe(false);
    }
  });

  it('« reflection-first » reads the GL’s errors after its own pass in the first frames', () => {
    const f = fakes();
    const frames = createCheckFrames('reflection-first');
    frames.draw(f.renderer, f.gl, f.frame);
    const steps = f.log.join('|').split('reflection drawn apart|')[1]?.split('|') ?? [];
    expect(steps[0]).toBe('getError');
    // before, reflection, sky, clear-depth, garden, fade, present.
    expect(f.log.filter((call) => call === 'getError')).toHaveLength(7);
  });
});

describe('the record of the first frames of each GL context (D157)', () => {
  function clock() {
    let ms = 0;
    return { now: () => ms, at: (seconds: number) => (ms = seconds * 1000) };
  }

  it('says nothing before a frame is drawn', () => {
    expect(createCheckFrames('normal').framesLine()).toBeNull();
  });

  it('notes, for each frame, its time since the context’s first frame and whether the reflection was drawn again', () => {
    const f = fakes();
    const time = clock();
    const frames = createCheckFrames('normal', GARDEN_3D.groundCheck.watchedFrames, time.now);
    time.at(41.25);
    frames.draw(f.renderer, f.gl, f.frame);
    // Nothing moved: the reflection is not stale, the water does not draw it.
    time.at(47.36);
    frames.draw(f.renderer, f.gl, f.frame);
    f.reflection.stale = true;
    time.at(53.46);
    frames.draw(f.renderer, f.gl, f.frame);
    expect(frames.framesLine()).toBe(
      'frames variant=normal ctx=1 t0=41.3 n=3 reflect=101 t=0.0,6.1,12.2 buf=1:300x600',
    );
  });

  it('counts from the first frame asked of the context, even one its empty buffer refused', () => {
    const f = fakes();
    const time = clock();
    const frames = createCheckFrames('reflection-first', 3, time.now);
    const empty = { ...(f.gl as object), drawingBufferWidth: 0 } as never;
    time.at(10);
    expect(frames.draw(f.renderer, empty, f.frame)).toBe(false);
    expect(frames.framesLine()).toBeNull();
    time.at(12.5);
    frames.draw(f.renderer, empty, f.frame);
    // The same context, its buffer sized now.
    Object.assign(empty as object, { drawingBufferWidth: 300 });
    frames.draw(f.renderer, empty, f.frame);
    expect(frames.framesLine()).toBe(
      'frames variant=reflection-first ctx=1 t0=10.0 n=1 reflect=1 t=2.5 buf=1:300x600',
    );
  });

  it('stops noting after the first frames of a context, and starts again with a new context', () => {
    const f = fakes();
    const time = clock();
    const frames = createCheckFrames('no-reflection', 3, time.now);
    const max = GARDEN_3D.groundCheck.recordedFrames;
    for (let k = 0; k < max + 5; k += 1) {
      time.at(k);
      frames.draw(f.renderer, f.gl, f.frame);
    }
    const first = frames.framesLine() ?? '';
    expect(first).toContain(`n=${max} reflect=${'0'.repeat(max)} t=`);
    expect(first.split(' t=')[1]?.split(',')).toHaveLength(max);
    const second = fakes();
    time.at(100);
    frames.draw(second.renderer, second.gl, second.frame);
    expect(frames.framesLine()).toBe(
      'frames variant=no-reflection ctx=2 t0=100.0 n=1 reflect=0 t=0.0 buf=1:300x600',
    );
  });

  it('says « ? » for a frame whose scene has no reflection to count', () => {
    const f = fakes();
    const frames = createCheckFrames('normal', 3, () => 0);
    const { reflection: _gone, ...ground } = f.frame.ground;
    frames.draw(f.renderer, f.gl, { ...f.frame, ground });
    expect(frames.framesLine()).toBe(
      'frames variant=normal ctx=1 t0=0.0 n=1 reflect=? t=0.0 buf=1:300x600',
    );
  });

  it('asks nothing of the GL for it: no error read past the first frames', () => {
    for (const variant of GROUND_VARIANTS) {
      const f = fakes();
      const frames = createCheckFrames(variant);
      for (let k = 0; k < 6; k += 1) frames.draw(f.renderer, f.gl, f.frame);
      const calls = f.log.join('|').split('wait|').slice(1);
      expect(calls.slice(3).join('|')).not.toContain('getError');
      frames.framesLine();
    }
  });

  it('keeps the line within what the check copies (1500 characters)', () => {
    const f = fakes();
    let ms = 0;
    const frames = createCheckFrames('reflection-first', 3, () => ms);
    for (let k = 0; k < 2 * GARDEN_3D.groundCheck.recordedFrames; k += 1) {
      ms += 9_999_000;
      f.reflection.stale = true;
      frames.draw(f.renderer, f.gl, f.frame);
    }
    expect((frames.framesLine() ?? '').length).toBeLessThanOrEqual(1500);
  });
});

/**
 * D158 : le lac manque quand la pièce de l'accueil était mesurée avant la première image du
 * contexte GL, et il est là quand elle l'est après. Les variantes `settled-…` forcent le premier
 * ordre : la première image attend que le cadre de l'accueil n'ait plus bougé ; puis chacune change
 * une seule chose.
 */
const SETTLED_VARIANTS = [
  'settled-first',
  'settled-first-errors',
  'settled-ground-later',
  'settled-heal-camera',
  'settled-heal-uniforms',
  'settled-heal-dispose',
  'settled-first-no-nudge',
  'settled-hair-once-2',
  'settled-hair-once-3',
  'settled-hair-window',
] as const;
const UNMEASURED = { kind: 'stage', widthShare: 0.94, centerYShare: 0.47 } as const;
const MEASURED = { kind: 'stage', widthShare: 0.84, centerYShare: 0.43 } as const;
const SETTLE_S = GARDEN_3D.groundCheck.settledMs / 1000;
const HEAL = GARDEN_3D.groundCheck.healFrame;

/** The fakes with the ground, a clock in seconds, and a frame drawn with the home's frame given. */
function timed(variant: GroundVariant, options: { ground?: boolean } = { ground: true }) {
  const f = fakes(options);
  let ms = 0;
  const frames = createCheckFrames(variant, GARDEN_3D.groundCheck.watchedFrames, () => ms);
  return {
    ...f,
    frames,
    at: (seconds: number) => {
      ms = seconds * 1000;
    },
    draw: (anchor: FrameAnchor = MEASURED, zoom = 1) =>
      frames.draw(f.renderer, f.gl, f.frame, undefined, { anchor, zoom }),
  };
}

/** Draws `count` frames a second apart, from `from` seconds, the first one settled. */
function settledFrames(variant: GroundVariant, count: number, from = 10) {
  const t = timed(variant);
  t.at(from);
  t.draw();
  t.at(from + SETTLE_S);
  for (let k = 0; k < count; k += 1) {
    t.at(from + SETTLE_S + k);
    expect(t.draw()).toBe(true);
  }
  return t;
}

describe('D158: the first frame drawn once the home has settled', () => {
  it('« normal » draws its first frame at once', () => {
    const t = timed('normal');
    t.at(10);
    expect(t.draw(UNMEASURED)).toBe(true);
  });

  it.each(SETTLED_VARIANTS)(
    '« %s » holds the first frame until the home’s frame has not moved for the settling time, drawing and reading nothing meanwhile',
    (variant) => {
      const t = timed(variant);
      t.at(10);
      expect(t.draw(UNMEASURED)).toBe(false);
      // The room measured: the wait starts again from here.
      t.at(12);
      expect(t.draw(MEASURED)).toBe(false);
      t.at(12 + SETTLE_S - 0.1);
      expect(t.draw(MEASURED)).toBe(false);
      expect(t.log).toEqual([]);
      t.at(12 + SETTLE_S);
      expect(t.draw(MEASURED)).toBe(true);
      expect(t.log).toContain('render garden');
      // The context is counted from its first asking; the frame drawn says where it was drawn.
      expect(t.frames.framesLine()).toMatch(
        new RegExp(
          `^frames variant=${variant} ctx=1 t0=10\\.0 n=1 reflect=\\S+ t=${(2 + SETTLE_S).toFixed(1)} `,
        ),
      );
      expect(t.frames.framesLine()).toContain(' anchor=1:0.840/0.430 ');
      expect(t.frames.eventsLine()).toContain(
        `hold@10.0,held:${(2 + SETTLE_S).toFixed(1)}@${(12 + SETTLE_S).toFixed(1)}`,
      );
    },
  );

  it('holds only the first frame of a context: a frame that moves afterwards is drawn at once', () => {
    const t = settledFrames('settled-first', 1);
    t.at(30);
    expect(t.draw(UNMEASURED)).toBe(true);
  });
});

/** The variants that cut the app's hair: the control, and those that wear it their own way. */
const OWN_HAIR = [
  'settled-first-no-nudge',
  'settled-hair-once-2',
  'settled-hair-once-3',
  'settled-hair-window',
] as const;

describe('D160, D161: the camera’s hair, as the check sees it', () => {
  it('the control and the variants with a hair of their own cut the app’s hair; every other keeps it', () => {
    for (const variant of GROUND_VARIANTS) {
      expect(createCheckFrames(variant).cutsHair).toBe(
        (OWN_HAIR as readonly string[]).includes(variant),
      );
    }
  });

  it('notes, frame by frame, whether the frame drawn wore the hair (the app’s), and journals each frame whose frame changed value', () => {
    const t = timed('normal');
    const plain = [-1, 1, 1, -1];
    const wider = plain.map((side) => side * (1 + GARDEN_3D.cameraHair));
    // As the app's `setOrbit` places it: the hair from the second frame on.
    for (let k = 1; k <= 4; k += 1) {
      const sides = k === 1 ? plain : wider;
      [t.frame.camera.left, t.frame.camera.right, t.frame.camera.top, t.frame.camera.bottom] =
        sides as [number, number, number, number];
      t.at(10 + k);
      t.frames.draw(t.renderer, t.gl, t.frame, undefined, {
        anchor: MEASURED,
        zoom: 1,
        hasHair: k > 1,
      });
    }
    expect(t.frames.framesLine()).toContain(' ground=WWWW hair=0111 ');
    expect(t.frames.eventsLine()).toBe('events variant=normal n=1 e=frame:2@12.0');
  });

  it('stamps a change of frame when the frame is composed, not once the GL thread has drawn it', () => {
    // The GL thread takes 13 s for a frame: the first blocking read after its sky waits that long.
    const t = timed('normal');
    let now = 0;
    let busy = false;
    const render = t.renderer.render.bind(t.renderer);
    t.renderer.render = (...given: Parameters<THREE.WebGLRenderer['render']>) => {
      if (given[0] === t.frame.backdrop?.scene) busy = true;
      render(...given);
    };
    const gl = t.gl as unknown as Record<string, (() => unknown) | undefined>;
    for (const name of ['getError', 'flushEXP']) {
      const call = gl[name];
      gl[name] = () => {
        if (busy) {
          busy = false;
          now += 13;
          t.at(now);
        }
        return call?.();
      };
    }
    t.at(now);
    for (let k = 1; k <= 3; k += 1) {
      t.frame.camera.left = k === 2 ? -1.0001 : -1;
      t.frames.draw(t.renderer, t.gl, t.frame, undefined, { anchor: MEASURED, zoom: 1 });
    }
    expect(t.frames.framesLine()).toMatch(/ t=0\.0,13\.0,26\.0 /);
    expect(t.frames.eventsLine()).toBe('events variant=normal n=2 e=frame:2@13.0,frame:3@26.0');
  });

  it('a frame held is not drawn: nothing noted of its frame', () => {
    const t = timed('settled-first');
    t.at(10);
    expect(
      t.frames.draw(t.renderer, t.gl, t.frame, undefined, {
        anchor: MEASURED,
        zoom: 1,
        hasHair: true,
      }),
    ).toBe(false);
    expect(t.frames.eventsLine()).toBe('events variant=settled-first n=1 e=hold@10.0');
  });

  it.each([
    ['settled-hair-once-2', [2]],
    ['settled-hair-once-3', [3]],
  ] as const)(
    '« %s »: the frame a hair wider for that frame’s garden only, then as it was',
    (variant, worn) => {
      const t = settledFrames(variant, 6);
      const nudge = 1 + GARDEN_3D.cameraHair;
      const plain = [-1, 1, 1, -1];
      expect(t.frustumAtGarden).toEqual(
        Array.from({ length: 6 }, (_, k) =>
          (worn as readonly number[]).includes(k + 1) ? plain.map((side) => side * nudge) : plain,
        ),
      );
      expect([t.frame.camera.left, t.frame.camera.right]).toEqual([-1, 1]);
      const hair = Array.from({ length: 6 }, (_, k) =>
        (worn as readonly number[]).includes(k + 1) ? '1' : '0',
      ).join('');
      expect(t.frames.framesLine()).toContain(` hair=${hair} `);
      const at = worn[0];
      expect(t.frames.eventsLine()).toMatch(
        new RegExp(`,frame:${at}@[\\d.]+,frame:${at + 1}@[\\d.]+$`),
      );
    },
  );

  it('« settled-hair-window »: the frame a hair wider one frame in two, from the second to the window’s last; then as it was', () => {
    const window = GARDEN_3D.groundCheck.hairWindowFrames;
    const t = settledFrames('settled-hair-window', window + 4);
    const worn = t.frustumAtGarden.map((sides) => (sides[0] === -1 ? '0' : '1')).join('');
    const expected = Array.from({ length: window + 4 }, (_, k) =>
      k + 1 >= 2 && k + 1 <= window && (k + 1) % 2 === 0 ? '1' : '0',
    ).join('');
    expect(worn).toBe(expected);
    expect(t.frames.framesLine()).toContain(` hair=${expected} `);
    // The frame changes value at every frame from the 2nd to the one after the window's last:
    // the first ones listed, then a count of the rest.
    const listed = GARDEN_3D.groundCheck.frameChangesListed;
    const line = t.frames.eventsLine() ?? '';
    const changes = [...line.matchAll(/[,=]frame:(\d+)@/g)].map((match) => Number(match[1]));
    expect(changes).toEqual(Array.from({ length: listed }, (_, k) => k + 2));
    expect(line).toMatch(new RegExp(`,frame-more:${window - listed}@[\\d.]+$`));
    expect(line.length).toBeLessThanOrEqual(GARDEN_3D.groundCheck.lineMax);
  });

  it('the app’s variants never wear a hair of their own', () => {
    for (const variant of GROUND_VARIANTS.filter(
      (name) => !(OWN_HAIR as readonly string[]).includes(name) && name !== 'settled-heal-camera',
    )) {
      const t = timed(variant);
      for (let k = 0; k < 6; k += 1) {
        t.at(k * 10);
        t.draw();
      }
      if (variant !== 'near-back' && variant !== 'old-camera') {
        expect(new Set(t.frustumAtGarden.map((sides) => sides.join()))).toEqual(
          new Set(['-1,1,1,-1']),
        );
      }
      expect(t.frames.eventsLine() ?? '').not.toMatch(/[,=]frame:/);
    }
  });
});

describe('D158: the ground hidden in the first frame (« settled-ground-later »)', () => {
  it('draws the first frame without the ground, puts it back, and draws it from the second', () => {
    const t = settledFrames('settled-ground-later', 3);
    const garden = drawn(t.log).join('|').split('render garden');
    // The water is drawn in the garden's render of frames 2 and 3 only.
    expect(
      garden.slice(1).map((after) => after.split('|render')[0]?.includes('draw water')),
    ).toEqual([false, true, true]);
    expect(t.frame.ground.group.visible).toBe(true);
    expect(t.frames.framesLine()).toContain(' ground=-WW ');
    expect(t.frames.eventsLine()).toMatch(/ground-hidden@/);
  });
});

describe(`D158: one cure at a time, at frame ${HEAL} of the context`, () => {
  it('« settled-heal-camera »: the camera’s frustum a hair wider for that frame’s garden only, then as it was', () => {
    const t = settledFrames('settled-heal-camera', HEAL + 2);
    const nudge = 1 + GARDEN_3D.groundCheck.healNudge;
    const plain = [-1, 1, 1, -1];
    expect(t.frustumAtGarden).toEqual(
      Array.from({ length: HEAL + 2 }, (_, k) =>
        k + 1 === HEAL ? plain.map((side) => side * nudge) : plain,
      ),
    );
    expect([t.frame.camera.left, t.frame.camera.right]).toEqual([-1, 1]);
    expect(t.frames.eventsLine()).toMatch(/heal:camera@/);
  });

  it('« settled-heal-uniforms »: what three.js believes it sent to the water’s and the earth’s programs, forgotten before that frame', () => {
    const t = timed('settled-heal-uniforms');
    t.at(10);
    t.draw();
    t.at(10 + SETTLE_S);
    for (let k = 1; k < HEAL; k += 1) t.draw();
    // Not touched before.
    expect(t.caches.get(t.water)?.map(({ cache }) => cache.length) ?? [1, 2]).toEqual([1, 2]);
    t.draw();
    for (const material of [t.water, t.earth]) {
      expect(t.caches.get(material)?.map(({ cache }) => cache.length)).toEqual([0, 0]);
    }
    expect(t.frames.eventsLine()).toMatch(/heal:uniforms:4@/);
    // Once.
    for (const material of [t.water, t.earth]) t.caches.get(material)?.[0]?.cache.push(5);
    t.draw();
    expect(t.caches.get(t.water)?.[0]?.cache).toEqual([5]);
  });

  it('« settled-heal-dispose »: the water’s and the earth’s materials let go before that frame’s passes, once', () => {
    const t = timed('settled-heal-dispose');
    for (const [name, material] of [
      ['water', t.water],
      ['earth', t.earth],
    ] as const) {
      material.addEventListener('dispose', () => t.log.push(`dispose ${name}`));
    }
    t.at(10);
    t.draw();
    t.at(10 + SETTLE_S);
    for (let k = 0; k < HEAL + 2; k += 1) t.draw();
    const frames = t.log.join('|').split('wait|').slice(1);
    expect(frames.map((frame) => frame.includes('dispose'))).toEqual(
      Array.from({ length: HEAL + 2 }, (_, k) => k + 1 === HEAL),
    );
    expect(drawn((frames[HEAL - 1] ?? '').split('|')).slice(0, 3)).toEqual([
      'dispose water',
      'dispose earth',
      'render sky (clears)',
    ]);
  });

  it('the other variants never hold, hide or cure', () => {
    for (const variant of GROUND_VARIANTS.filter((name) => !name.startsWith('settled-'))) {
      const t = timed(variant);
      t.water.addEventListener('dispose', () => t.log.push('dispose water'));
      for (let k = 0; k < HEAL + 1; k += 1) {
        t.at(k);
        expect(t.draw()).toBe(true);
      }
      expect(t.log).not.toContain('dispose water');
      expect(t.caches.get(t.water)?.[0]?.cache ?? [1]).toEqual([1]);
      if (variant !== 'near-back' && variant !== 'old-camera') {
        expect(new Set(t.frustumAtGarden.map((sides) => sides.join()))).toEqual(
          new Set(['-1,1,1,-1']),
        );
      }
      expect(t.frames.framesLine()).toContain(` ground=${'W'.repeat(HEAL + 1)} `);
    }
  });
});

describe('D158: the record of each frame, and the journal of what the home told the garden', () => {
  it('notes the ground shown, its kind, the home’s frame, the zoom and the buffer, each as the frames where it changed', () => {
    const t = timed('normal');
    const frames: [FrameAnchor, number][] = [
      [UNMEASURED, 1],
      [MEASURED, 1],
      [MEASURED, 1],
      [MEASURED, 1.2],
    ];
    frames.forEach(([anchor, zoom], k) => {
      t.at(40 + k * 6);
      t.draw(anchor, zoom);
    });
    expect(t.frames.framesLine()).toBe(
      'frames variant=normal ctx=1 t0=40.0 n=4 reflect=1000 t=0.0,6.0,12.0,18.0' +
        ' ground=WWWW hair=0000 kind=1:lake anchor=1:0.940/0.470,2:0.840/0.430 zoom=1:1.000,4:1.200 buf=1:300x600',
    );
  });

  it('leaves out what it cannot know: a scene that cannot be inspected, a frame drawn without the home’s frame', () => {
    const f = fakes();
    const frames = createCheckFrames('normal', 3, () => 0);
    frames.draw(f.renderer, f.gl, f.frame);
    expect(frames.framesLine()).toBe(
      'frames variant=normal ctx=1 t0=0.0 n=1 reflect=1 t=0.0 buf=1:300x600',
    );
  });

  it('says « stage » for the frame of the mockup, before a frame of the home is measured', () => {
    const t = timed('normal');
    t.draw('stage');
    expect(t.frames.framesLine()).toContain(' anchor=1:stage ');
  });

  it('keeps a long list of changes short', () => {
    const t = timed('normal');
    const max = GARDEN_3D.groundCheck.changesMax;
    for (let k = 0; k < max + 5; k += 1)
      t.draw({ kind: 'stage', widthShare: 0.5 + k / 100, centerYShare: 0.4 });
    const anchor = (t.frames.framesLine() ?? '').split(' anchor=')[1]?.split(' ')[0] ?? '';
    expect(anchor.split(',')).toHaveLength(max + 1);
    expect(anchor.endsWith(',+5')).toBe(true);
  });

  it('journals what the home tells the garden, on the app’s clock, the same told again run together', () => {
    const t = timed('normal');
    expect(t.frames.eventsLine()).toBeNull();
    t.at(12.04);
    t.frames.note('ground:lake');
    t.at(12.1);
    t.frames.note('anchor:0.940/0.470');
    t.at(12.2);
    t.frames.note('anchor:0.900/0.450');
    t.at(12.3);
    t.frames.note('anchor:0.840/0.430');
    t.at(40.5);
    t.frames.note('ctx');
    expect(t.frames.eventsLine()).toBe(
      'events variant=normal n=5 e=ground:lake@12.0,anchor*3:0.840/0.430@12.1,ctx@40.5',
    );
  });

  it('keeps the journal and the frames line within what the check copies', () => {
    const t = timed('settled-heal-uniforms');
    const max = GARDEN_3D.groundCheck.eventsMax;
    for (let k = 0; k < max + 7; k += 1) {
      t.at(1000 + k);
      t.frames.note(k % 2 === 0 ? `growth:${k}/0.50` : `sun:0.${k}`);
    }
    const line = t.frames.eventsLine() ?? '';
    expect(line).toMatch(new RegExp(` n=${max + 7} e=`));
    expect(line.endsWith(' dropped=7')).toBe(true);
    expect(line.length).toBeLessThanOrEqual(GARDEN_3D.groundCheck.lineMax);
    // Every frame on a new frame of the home, a new zoom, after a long wait.
    const moving = timed('normal');
    for (let k = 0; k < 2 * GARDEN_3D.groundCheck.recordedFrames; k += 1) {
      moving.at(99_999 + k * 9_999);
      moving.draw(
        { kind: 'stage', widthShare: 0.5 + k / 1000, centerYShare: 0.4 + k / 1000 },
        1 + k,
      );
    }
    const frames = moving.frames.framesLine() ?? '';
    expect(frames).toContain(` n=${GARDEN_3D.groundCheck.recordedFrames} `);
    expect(frames.length).toBeLessThanOrEqual(GARDEN_3D.groundCheck.lineMax);
  });
});

describe('D158: the GL’s errors just before and just after the ground’s own draw (« settled-first-errors » only)', () => {
  it('reads them around the water in the first three frames, and the reflection’s apart when the water drew it', () => {
    const t = timed('settled-first-errors');
    t.at(0);
    t.draw();
    for (let k = 0; k < 4; k += 1) {
      // The app's `setOrbit` makes the reflection stale before frames 1 and 3.
      t.reflection.stale = k % 2 === 0;
      t.at(SETTLE_S + k);
      expect(t.draw()).toBe(true);
    }
    const frames = t.log.join('|').split('wait|').slice(1);
    const reads = frames.map((frame) => frame.split('|').filter((c) => c === 'getError').length);
    // before, sky, clear-depth, before the ground, [the reflection,] the ground, garden, fade, present.
    expect(reads).toEqual([9, 8, 9, 0]);
  });

  it('says whether an error came before the ground, from its reflection, or from its own draw', () => {
    const t = timed('settled-first-errors');
    t.at(0);
    t.draw();
    t.hooks.gardenStart = () => t.pending.push(1281);
    t.hooks.waterDraw = () => t.pending.push(1282);
    t.reflection.stale = true;
    t.at(SETTLE_S);
    t.draw();
    expect(t.frames.glSteps().errors).toEqual([
      { context: 1, frame: 1, step: 'garden.before-ground', codes: [1281] },
      { context: 1, frame: 1, step: 'garden.ground', codes: [1282] },
    ]);
    expect(glStepsField(t.frames.glSteps())).toBe(
      '1.garden.before-ground:1281,1.garden.ground:1282',
    );
  });

  it('every other variant, « normal » first, reads only after each pass, as before D158, and leaves the ground’s hooks alone', () => {
    for (const variant of GROUND_VARIANTS.filter((name) => name !== 'settled-first-errors')) {
      const t = timed(variant);
      const mesh = t.frame.ground.group.children[0];
      const hooks = [mesh?.onBeforeRender, mesh?.onAfterRender];
      t.at(0);
      t.draw();
      for (let k = 0; k < 4; k += 1) {
        t.reflection.stale = true;
        t.at(SETTLE_S + k);
        t.draw();
      }
      const frames = t.log.join('|').split('wait|').slice(1);
      const reads = frames.map((frame) => frame.split('|').filter((c) => c === 'getError').length);
      const passes =
        6 +
        (variant === 'reflection-first' || variant === 'partial-reset' || variant === 'reset-state'
          ? 1
          : 0) -
        (variant === 'one-pass' ? 2 : 0);
      expect([variant, reads]).toEqual([
        variant,
        reads.map((_, k) => (k < GARDEN_3D.groundCheck.watchedFrames ? passes : 0)),
      ]);
      expect([mesh?.onBeforeRender, mesh?.onAfterRender]).toEqual(hooks);
    }
  });
});
