/**
 * La ligne du sol que le contrôle écrit à chaque photo d'un écran à jardin (D153, passive depuis
 * D155). Elle ne tourne que si la version du contrôle le demande (`diagnosesGround`) : sans elle,
 * rien n'est compté, rien n'est accroché à three.js. Elle ne dessine rien et ne relit rien : la
 * sonde de D153 le faisait, et abîmait les photos. Et le garde-fou du cheveu (D164) : la première
 * image d'un contexte GL attend que le contrôle le permette (`holdsFirstFrame`) ; tout le reste du
 * chemin de dessin est celui de l'appli.
 */
import type * as THREE from 'three';

import { readGardenModel } from '../garden-model';
import { GardenSurface } from '../garden-surface';
import { parseGlb } from '../glb';
import type { FirstFrameHold } from '../ground-check';
import { fakeFrames } from '../test-support/fake-frames';
import { shippedGardenBytes } from '../test-support/shipped-model';

/** What was drawn: the frames, and the renders of three.js. */
const buffer = {
  alpha: 0,
  frames: 0,
  renders: 0,
};
let lastRenderer: FakeRenderer | null = null;

interface FakeRenderer {
  autoClear: boolean;
  debug: { checkShaderErrors: boolean; onShaderError: unknown };
  shadowMap: { needsUpdate: boolean };
  render: (scene: THREE.Scene) => void;
  dispose: () => void;
}

const groundOf = (scene: THREE.Scene) => scene.getObjectByName('garden-lake');

jest.mock('../garden-renderer', () => ({
  createGardenRenderer: (): FakeRenderer => {
    const renderer: FakeRenderer = {
      autoClear: true,
      debug: { checkShaderErrors: true, onShaderError: null },
      shadowMap: { needsUpdate: false },
      render: () => {
        buffer.renders += 1;
      },
      dispose: () => undefined,
    };
    lastRenderer = renderer;
    return renderer;
  },
  // A frame for the screen, the app's own way: it holds the ground when its group is visible.
  drawFrame: (_renderer: unknown, _gl: unknown, scene: THREE.Scene) => {
    buffer.frames += 1;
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

function surface(diagnosesGround: boolean, holdsFirstFrame?: FirstFrameHold) {
  const frames = fakeFrames();
  const view = new GardenSurface({
    onReady: () => undefined,
    onFail: (error) => {
      throw error;
    },
    frames: frames.scheduler,
    diagnosesGround,
    holdsFirstFrame,
  });
  view.setSize({ width: 390, height: 844 });
  const gl = fakeGl();
  return { view, frames, gl };
}

beforeEach(() => {
  buffer.alpha = 0;
  buffer.frames = 0;
  buffer.renders = 0;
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
      glErrors: [],
    });
    // D164: nothing of the trials' fields (the programs, the draw calls, the steps, the variant).
    for (const gone of [
      'programs',
      'drawCalls',
      'variant',
      'glSteps',
      'variantErrors',
      'sinceMs',
      'lastWaitMs',
    ]) {
      expect(diagnosis).not.toHaveProperty(gone);
    }
    // Nothing drawn for the diagnosis: no frame, no render of its own.
    expect(buffer.frames).toBe(frames);
    expect(buffer.renders).toBe(renders);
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

  it('sans contexte GL, le dit au lieu de mesurer', () => {
    const { view } = surface(true);
    view.setGround('lake');
    expect(view.diagnoseGround()).toMatchObject({ expected: 'lake', scene: null, glErrors: [] });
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
 * D164, le garde-fou du cheveu : le contrôle peut retenir la première image d'un contexte GL (celle
 * d'un accueil dont la pièce n'est pas encore mesurée, l'ordre qui perdait le lac, D158). Rien d'autre
 * ne change du chemin de dessin : une image retenue ne dessine rien, ne compte pas pour le cheveu et
 * ne dit pas « prêt » ; passée la première image, le contrôle n'est plus interrogé.
 */
describe('the hold of a context’s first frame, for the hair’s guard (D164)', () => {
  const MEASURED = { kind: 'stage', widthShare: 0.84, centerYShare: 0.43 } as const;

  /** A hold that says « wait » for its first `waits` askings, and keeps what it was asked. */
  function holdFor(waits: number) {
    const asked: { context: object; anchor: unknown }[] = [];
    const hold: FirstFrameHold = (context, anchor) => {
      asked.push({ context, anchor });
      return asked.length <= waits;
    };
    return { hold, asked };
  }

  it('draws nothing while the check holds the first frame, and the garden is not ready', () => {
    const { hold, asked } = holdFor(2);
    const { view, gl } = surface(true, hold);
    view.setAnchor(MEASURED);
    view.attach(gl as never, MODEL);
    view.settle();
    expect(asked).toHaveLength(2);
    expect(buffer.frames).toBe(0);
    expect(buffer.renders).toBe(0);
    expect(view.isAtRest).toBe(false);
    view.dispose();
  });

  it('draws the first frame as soon as the check lets it, and tells the garden is ready once', () => {
    const { hold } = holdFor(2);
    const frames = fakeFrames();
    const onReady = jest.fn();
    const view = new GardenSurface({
      onReady,
      onFail: (error) => {
        throw error;
      },
      frames: frames.scheduler,
      holdsFirstFrame: hold,
    });
    view.setSize({ width: 390, height: 844 });
    view.attach(fakeGl() as never, MODEL);
    view.settle();
    expect(onReady).not.toHaveBeenCalled();
    view.settle();
    expect(buffer.frames).toBe(1);
    expect(onReady).toHaveBeenCalledTimes(1);
    view.dispose();
  });

  it('asks with the GL context and the home’s frame it is drawn with', () => {
    const { hold, asked } = holdFor(0);
    const { view, gl } = surface(true, hold);
    view.setAnchor(MEASURED);
    view.attach(gl as never, MODEL);
    expect(asked).toEqual([{ context: gl, anchor: MEASURED }]);
    view.dispose();
  });

  it('is never asked again once the first frame is on the screen', () => {
    const { hold, asked } = holdFor(0);
    const { view, gl } = surface(true, hold);
    view.attach(gl as never, MODEL);
    view.settle();
    view.settle();
    view.setGround('lake');
    expect(asked).toHaveLength(1);
    expect(buffer.frames).toBeGreaterThan(2);
    view.dispose();
  });

  it('holds the first frame of each new GL context: the screen left, then back', () => {
    const { hold, asked } = holdFor(0);
    const { view, gl } = surface(true, hold);
    view.attach(gl as never, MODEL);
    view.detach();
    const next = fakeGl();
    view.attach(next as never, MODEL);
    expect(asked.map(({ context }) => context)).toEqual([gl, next]);
    view.dispose();
  });

  it('a garden without a hold draws its first frame at once, as the app does', () => {
    const { view, gl } = surface(true);
    view.setGround('lake');
    view.attach(gl as never, MODEL);
    expect(buffer.frames).toBe(1);
    view.dispose();
  });
});
