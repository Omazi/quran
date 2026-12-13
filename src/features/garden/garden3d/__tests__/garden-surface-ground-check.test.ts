/**
 * Le diagnostic du sol que le contrôle écrit à chaque photo d'un écran à jardin (D153). Il ne
 * tourne que si la version du contrôle le demande (`diagnosesGround`) : sans lui, rien n'est
 * compté, rien n'est accroché à three.js. Pas de GL ici : un faux contexte dont l'image par défaut
 * a le sol ou non, selon ce que la scène dessine.
 */
import type * as THREE from 'three';

import { readGardenModel } from '../garden-model';
import { GardenSurface } from '../garden-surface';
import { parseGlb } from '../glb';
import { fakeFrames } from '../test-support/fake-frames';
import { shippedGardenBytes } from '../test-support/shipped-model';

/** What the drawing buffer holds: solid where the ground is drawn, clear elsewhere (alpha). */
const buffer = {
  alpha: 0,
  screenDrawsGround: true,
  frames: 0,
  camera: null as THREE.OrthographicCamera | null,
};
let lastRenderer: FakeRenderer | null = null;

interface FakeRenderer {
  autoClear: boolean;
  debug: { checkShaderErrors: boolean; onShaderError: unknown };
  info: { render: { calls: number } };
  properties: { get: (material: unknown) => { currentProgram?: object } };
  shadowMap: { needsUpdate: boolean };
  programmed: Set<unknown>;
  getRenderTarget: () => null;
  setRenderTarget: () => void;
  render: (scene: THREE.Scene) => void;
  resetState: () => void;
  dispose: () => void;
}

const groundOf = (scene: THREE.Scene) => scene.getObjectByName('garden-lake');

jest.mock('../garden-renderer', () => ({
  createGardenRenderer: (): FakeRenderer => {
    const programmed = new Set<unknown>();
    const renderer: FakeRenderer = {
      autoClear: true,
      debug: { checkShaderErrors: true, onShaderError: null },
      info: { render: { calls: 37 } },
      programmed,
      properties: {
        get: (material) => (programmed.has(material) ? { currentProgram: {} } : {}),
      },
      shadowMap: { needsUpdate: false },
      getRenderTarget: () => null,
      setRenderTarget: () => undefined,
      // A probe frame: the ground is drawn when its group is visible.
      render: (scene) => {
        buffer.alpha = groundOf(scene)?.visible === true ? 255 : 0;
      },
      resetState: () => undefined,
      dispose: () => undefined,
    };
    lastRenderer = renderer;
    return renderer;
  },
  // A frame for the screen: drawn with its ground, or, as on the simulator, without it.
  drawFrame: (
    _renderer: unknown,
    _gl: unknown,
    scene: THREE.Scene,
    camera: THREE.OrthographicCamera,
  ) => {
    buffer.frames += 1;
    buffer.camera = camera;
    buffer.alpha = buffer.screenDrawsGround && groundOf(scene)?.visible === true ? 255 : 0;
    return true;
  },
}));

function fakeGl() {
  return {
    FRAMEBUFFER: 1,
    READ_FRAMEBUFFER: 2,
    DRAW_FRAMEBUFFER: 3,
    RENDERBUFFER: 4,
    RGBA8: 5,
    COLOR_ATTACHMENT0: 6,
    COLOR_BUFFER_BIT: 7,
    NEAREST: 8,
    RGBA: 9,
    UNSIGNED_BYTE: 10,
    NO_ERROR: 0,
    drawingBufferWidth: 390,
    drawingBufferHeight: 844,
    pending: [] as number[],
    createFramebuffer: () => ({}),
    createRenderbuffer: () => ({}),
    deleteFramebuffer: () => undefined,
    deleteRenderbuffer: () => undefined,
    bindRenderbuffer: () => undefined,
    renderbufferStorage: () => undefined,
    framebufferRenderbuffer: () => undefined,
    bindFramebuffer: () => undefined,
    blitFramebuffer: () => undefined,
    readPixels(_x: number, _y: number, width: number, height: number, ...rest: unknown[]) {
      const pixels = rest[2] as Uint8Array;
      // The bottom half of the grid is ground, the top half sky (the island is left out here).
      for (let row = 0; row < height / 2; row += 1) {
        for (let x = 0; x < width; x += 1) pixels[(row * width + x) * 4 + 3] = buffer.alpha;
      }
    },
    getError() {
      return this.pending.shift() ?? 0;
    },
  };
}

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));

function surface(diagnosesGround: boolean) {
  const frames = fakeFrames();
  const view = new GardenSurface({
    onReady: () => undefined,
    onFail: (error) => {
      throw error;
    },
    frames: frames.scheduler,
    diagnosesGround,
  });
  view.setSize({ width: 390, height: 844 });
  const gl = fakeGl();
  return { view, frames, gl };
}

beforeEach(() => {
  buffer.alpha = 0;
  buffer.screenDrawsGround = true;
  buffer.frames = 0;
  lastRenderer = null;
});

describe('GardenSurface.diagnoseGround', () => {
  it('ne fait rien hors de la version du contrôle', () => {
    const { view, gl } = surface(false);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    expect(view.diagnoseGround()).toBeNull();
    expect(lastRenderer?.debug.onShaderError).toBeNull();
    view.dispose();
  });

  it('dit « seen » quand l’image de l’écran a le sol que la scène dessine', () => {
    const { view, gl } = surface(true);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    view.settle();
    const diagnosis = view.diagnoseGround();
    expect(diagnosis).toMatchObject({
      expected: 'lake',
      scene: { kind: 'lake', isInScene: true, isGroupVisible: true, isWaterVisible: true },
      drawCalls: 37,
      probeError: null,
      glErrors: [],
    });
    expect(diagnosis?.coverage?.groundPoints).toBeGreaterThan(0);
    expect(diagnosis?.coverage?.onScreen).toBe(1);
    // A third frame with the camera's near plane moved back, then the camera as it was.
    expect(diagnosis?.coverage?.unclippedPoints).toBe(diagnosis?.coverage?.groundPoints);
    view.dispose();
  });

  it('dit que l’écran n’a pas le sol que le GL dessine quand on le lui demande', () => {
    const { view, gl } = surface(true);
    view.setGround('bare');
    buffer.screenDrawsGround = false;
    view.attach(gl as never, MODEL);
    view.settle();
    expect(view.diagnoseGround()?.coverage?.onScreen).toBe(0);
    view.dispose();
  });

  it('redessine l’image de l’écran après ses essais, puisque c’est elle qui sera photographiée', () => {
    const { view, gl } = surface(true);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    view.settle();
    const before = buffer.frames;
    view.diagnoseGround();
    expect(buffer.frames).toBe(before + 1);
    // The scene's ground is shown as it was, the camera's planes are where they were.
    expect(view.diagnoseGround()?.scene?.isGroupVisible).toBe(true);
    expect([buffer.camera?.near, buffer.camera?.far]).toEqual([0.1, 400]);
    view.dispose();
  });

  it('compte les images données au GL depuis que le sol a sa sorte, et repart de zéro quand elle change', () => {
    const { view, gl } = surface(true);
    view.setGround('bare');
    view.attach(gl as never, MODEL);
    view.settle();
    view.settle();
    const counted = view.diagnoseGround()?.framesWithGround ?? 0;
    // attach, two settles (the diagnosis' own redraw comes after it is counted).
    expect(counted).toBe(3);
    view.setGround('lake');
    expect(view.diagnoseGround()?.framesWithGround).toBe(1);
    view.dispose();
  });

  it('garde les erreurs du GL et celles des shaders, que three.js lui passe', () => {
    const { view, gl } = surface(true);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    const onShaderError = lastRenderer?.debug.onShaderError as (...given: unknown[]) => void;
    expect(typeof onShaderError).toBe('function');
    const shaderGl = {
      getProgramInfoLog: () => 'link failed',
      getShaderInfoLog: (shader: string) => (shader === 'fs' ? 'ERROR: 0:3: uSpread' : ''),
    };
    const told = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    onShaderError(shaderGl, 'program', 'vs', 'fs');
    expect(told).toHaveBeenCalledWith(expect.stringContaining('ERROR: 0:3: uSpread'));
    told.mockRestore();
    gl.pending.push(1282);
    const diagnosis = view.diagnoseGround();
    expect(diagnosis?.shaderErrors).toEqual(['link failed / fragment: ERROR: 0:3: uSpread']);
    expect(diagnosis?.glErrors).toEqual([1282]);
    view.dispose();
  });

  it('dit si three.js a fait un programme pour l’eau et pour la terre', () => {
    const { view, gl } = surface(true);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    expect(view.diagnoseGround()?.programs).toEqual({ water: false, earth: false });
    view.dispose();
  });

  it('sans contexte GL, le dit au lieu de mesurer', () => {
    const { view } = surface(true);
    view.setGround('lake');
    expect(view.diagnoseGround()).toMatchObject({
      expected: 'lake',
      scene: null,
      coverage: null,
      probeError: 'no GL context',
    });
    view.dispose();
  });
});

describe('the ground is in every frame handed to the GL, from the first (D153, hypothesis (a))', () => {
  it('the very first frame already holds the ground the screen asked for before the context', () => {
    const { view, gl } = surface(false);
    view.setGround('bare');
    buffer.screenDrawsGround = true;
    view.attach(gl as never, MODEL);
    expect(buffer.frames).toBe(1);
    // The fake drawFrame left the buffer solid only if the ground's group was visible then.
    expect(buffer.alpha).toBe(255);
    view.dispose();
  });

  it('a ground asked after the context is drawn at once, in a frame of its own', () => {
    const { view, gl } = surface(false);
    view.attach(gl as never, MODEL);
    expect(buffer.alpha).toBe(0);
    const before = buffer.frames;
    view.setGround('lake');
    expect(buffer.frames).toBe(before + 1);
    expect(buffer.alpha).toBe(255);
    view.dispose();
  });
});
