/**
 * La ligne du sol que le contrôle écrit à chaque photo d'un écran à jardin (D153, passive depuis
 * D155). Elle ne tourne que si la version du contrôle le demande (`diagnosesGround`) : sans elle,
 * rien n'est compté, rien n'est accroché à three.js. Elle ne dessine rien et ne relit rien : la
 * sonde de D153 le faisait, et abîmait les photos. Et, dans la version du contrôle, les images du
 * jardin sont dessinées par celles du contrôle (`checkFrames`, l'essai à variantes de D155).
 */
import type * as THREE from 'three';

import { readGardenModel } from '../garden-model';
import { GardenSurface } from '../garden-surface';
import { parseGlb } from '../glb';
import type { CheckFrames } from '../ground-check';
import { fakeFrames } from '../test-support/fake-frames';
import { shippedGardenBytes } from '../test-support/shipped-model';

/** What was drawn: the frames, the app's own among them, the renders and resets of three.js. */
const buffer = {
  alpha: 0,
  frames: 0,
  appFrames: 0,
  renders: 0,
  resets: 0,
};
let lastRenderer: FakeRenderer | null = null;

interface FakeRenderer {
  autoClear: boolean;
  debug: { checkShaderErrors: boolean; onShaderError: unknown };
  info: { render: { calls: number } };
  properties: { get: (material: unknown) => { currentProgram?: object } };
  shadowMap: { needsUpdate: boolean };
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
      properties: {
        get: (material) => (programmed.has(material) ? { currentProgram: {} } : {}),
      },
      shadowMap: { needsUpdate: false },
      render: () => {
        buffer.renders += 1;
      },
      resetState: () => {
        buffer.resets += 1;
      },
      dispose: () => undefined,
    };
    lastRenderer = renderer;
    return renderer;
  },
  // A frame for the screen, the app's own way: it holds the ground when its group is visible.
  drawFrame: (_renderer: unknown, _gl: unknown, scene: THREE.Scene) => {
    buffer.frames += 1;
    buffer.appFrames += 1;
    buffer.alpha = groundOf(scene)?.visible === true ? 255 : 0;
    return true;
  },
}));

function fakeGl() {
  return {
    NO_ERROR: 0,
    drawingBufferWidth: 390,
    drawingBufferHeight: 844,
    pending: [] as number[],
    /** Anything but `getError` asked of the GL (the probe read the screen back). */
    reads: [] as string[],
    readPixels() {
      this.reads.push('readPixels');
    },
    blitFramebuffer() {
      this.reads.push('blitFramebuffer');
    },
    getError(): number {
      return this.pending.shift() ?? 0;
    },
  };
}

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));

function surface(diagnosesGround: boolean, checkFrames?: CheckFrames) {
  const frames = fakeFrames();
  const view = new GardenSurface({
    onReady: () => undefined,
    onFail: (error) => {
      throw error;
    },
    frames: frames.scheduler,
    diagnosesGround,
    checkFrames,
  });
  view.setSize({ width: 390, height: 844 });
  const gl = fakeGl();
  return { view, frames, gl };
}

beforeEach(() => {
  buffer.alpha = 0;
  buffer.frames = 0;
  buffer.appFrames = 0;
  buffer.renders = 0;
  buffer.resets = 0;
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

  it('dit ce que la scène tient du sol, sans rien redessiner ni relire (D155)', () => {
    const { view, gl } = surface(true);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    view.settle();
    const frames = buffer.frames;
    const renders = buffer.renders;
    const diagnosis = view.diagnoseGround();
    expect(diagnosis).toMatchObject({
      expected: 'lake',
      scene: { kind: 'lake', isInScene: true, isGroupVisible: true, isWaterVisible: true },
      drawCalls: 37,
      variant: null,
      glErrors: [],
      glSteps: null,
      variantErrors: [],
    });
    // Nothing drawn for the diagnosis: no frame, no render of its own, no reset of three.js.
    expect(buffer.frames).toBe(frames);
    expect(buffer.renders).toBe(renders);
    expect(buffer.resets).toBe(0);
    expect(gl.reads).toEqual([]);
    view.dispose();
  });

  it('compte les images données au GL depuis que le sol a sa sorte, et repart de zéro quand elle change', () => {
    const { view, gl } = surface(true);
    view.setGround('bare');
    view.attach(gl as never, MODEL);
    view.settle();
    view.settle();
    // attach, two settles.
    expect(view.diagnoseGround()?.framesWithGround).toBe(3);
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

  it('dit « ? » plutôt que d’inventer quand les erreurs du GL ne se lisent pas', () => {
    const { view, gl } = surface(true);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    gl.getError = () => {
      throw new Error('context lost');
    };
    expect(view.diagnoseGround()?.glErrors).toBeNull();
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
      programs: null,
      glErrors: [],
    });
    view.dispose();
  });
});

describe('the check’s own frames (D155)', () => {
  function checkFrames() {
    const drawn: string[] = [];
    const frames: CheckFrames = {
      variant: 'one-pass',
      cutsHair: false,
      draw: (_renderer, _gl, frame) => {
        drawn.push(frame.ground.group.name);
        buffer.frames += 1;
        return true;
      },
      glSteps: () => ({
        watched: 3,
        errors: [{ context: 1, frame: 1, step: 'before', codes: [1282] }],
      }),
      errors: () => ['canvas refused'],
      framesLine: () => null,
      note: () => undefined,
      eventsLine: () => null,
    };
    return { frames, drawn };
  }

  it('draws every frame of the home garden through them, given its ground', () => {
    const { frames, drawn } = checkFrames();
    const { view, gl } = surface(true, frames);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    view.settle();
    expect(drawn).toEqual(['garden-lake', 'garden-lake']);
    expect(buffer.appFrames).toBe(0);
    view.dispose();
  });

  it('writes their variant, the errors of their steps and what they could not do', () => {
    const { frames } = checkFrames();
    const { view, gl } = surface(true, frames);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    expect(view.diagnoseGround()).toMatchObject({
      variant: 'one-pass',
      glSteps: { watched: 3, errors: [{ frame: 1, step: 'before', codes: [1282] }] },
      variantErrors: ['canvas refused'],
    });
    view.dispose();
  });

  it('a garden without them draws as the app does', () => {
    const { view, gl } = surface(true);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    expect(buffer.appFrames).toBe(1);
    view.dispose();
  });
});

describe('the ground is in every frame handed to the GL, from the first (D153, hypothesis (a))', () => {
  it('the very first frame already holds the ground the screen asked for before the context', () => {
    const { view, gl } = surface(false);
    view.setGround('bare');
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

/**
 * D158 : le lac manque quand la pièce de l'accueil était mesurée avant la première image. Le
 * contrôle doit savoir, image par image, où l'accueil a placé le jardin, et dans quel ordre il lui
 * a dit son sol, son cadre, son ciel et sa vue.
 */
describe('what the surface tells the check’s frames (D158)', () => {
  const MEASURED = { kind: 'stage', widthShare: 0.84, centerYShare: 0.43 } as const;

  function listening() {
    const notes: string[] = [];
    const views: unknown[] = [];
    const frames: CheckFrames = {
      variant: 'settled-first',
      cutsHair: false,
      draw: (_renderer, _gl, _frame, _options, view) => {
        views.push(view);
        buffer.frames += 1;
        return true;
      },
      glSteps: () => ({ watched: 0, errors: [] }),
      errors: () => [],
      framesLine: () => null,
      note: (event) => notes.push(event),
      eventsLine: () => null,
    };
    return { frames, notes, views };
  }

  it('gives each frame the home’s frame and the zoom it is drawn with', () => {
    const { frames, views } = listening();
    const { view, gl } = surface(true, frames);
    view.setAnchor(MEASURED);
    view.attach(gl as never, MODEL);
    // D160: and whether it carries the camera's hair (never the first frame).
    expect(views).toEqual([{ anchor: MEASURED, zoom: 1, hasHair: false }]);
    view.dispose();
  });

  it('journals what the home tells its garden and what the garden does, in order', () => {
    const { frames, notes } = listening();
    const { view, gl } = surface(true, frames);
    view.setGround('lake');
    view.setSunPlace(0.8125);
    view.setAnchor(MEASURED);
    view.attach(gl as never, MODEL);
    view.setStage({ count: 3, water: 2, foliage: 0 });
    view.setGround('lake');
    view.setSunPlace(null);
    expect(notes).toEqual([
      'size:390x844',
      'ground:lake',
      'sun:0.813',
      'anchor:0.840/0.430',
      'ctx',
      'view:390x844',
      'first-shown',
      'stage:3-2-0',
      'sun:none',
    ]);
    view.dispose();
  });

  it('notes a first frame queued for the GL thread apart from the moment it is shown', () => {
    const { frames, notes } = listening();
    const { view, gl, frames: clock } = surface(true, frames);
    // expo-gl's context: its frames are queued (`flushEXP`), the first one waited for.
    Object.assign(gl, { flushEXP: () => undefined, endFrameEXP: () => undefined });
    view.attach(gl as never, MODEL);
    expect(notes.slice(-2)).toEqual(['view:390x844', 'first-queued']);
    clock.advance(32);
    expect(notes).toContain('first-shown');
    view.dispose();
  });

  it('notes nothing, and gives no frame, in a build without the check', () => {
    const { view, gl } = surface(true);
    view.setGround('lake');
    view.setAnchor(MEASURED);
    view.attach(gl as never, MODEL);
    expect(buffer.appFrames).toBe(1);
    view.dispose();
  });
});
