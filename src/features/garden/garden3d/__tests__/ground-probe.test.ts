/**
 * Ce que le contrôle lit du GL au moment de la photo (D153) : l'image que l'écran montre, puis la
 * scène redessinée avec son sol et sans lui. Pas de GL ici : un faux contexte qui garde ce qui est
 * « dessiné » dans son image par défaut, et vérifie que tout ce qui est créé est rendu.
 */
import {
  drawGroundProbes,
  pendingGlErrors,
  readShownFrame,
  type ProbeGl,
  type ProbeScene,
} from '../ground-probe';

const NO_ERROR = 0;
const INVALID_OPERATION = 0x0502;

/** A GL whose default framebuffer is one alpha value, read back by the blits and `readPixels`. */
function fakeGl(start: { alpha: number; errors?: number[] }) {
  const state = {
    shown: start.alpha,
    errors: [...(start.errors ?? [])],
    live: new Set<object>(),
    bound: { read: null as object | null, draw: null as object | null },
    calls: [] as string[],
  };
  let made = 0;
  const gl = {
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
    NO_ERROR,
    drawingBufferWidth: 40,
    drawingBufferHeight: 80,
    createFramebuffer: () => {
      const made_ = { id: (made += 1) };
      state.live.add(made_);
      return made_;
    },
    createRenderbuffer: () => {
      const made_ = { id: (made += 1) };
      state.live.add(made_);
      return made_;
    },
    deleteFramebuffer: (object: object | null) => object !== null && state.live.delete(object),
    deleteRenderbuffer: (object: object | null) => object !== null && state.live.delete(object),
    bindRenderbuffer: () => undefined,
    renderbufferStorage: () => undefined,
    framebufferRenderbuffer: () => undefined,
    bindFramebuffer: (target: number, framebuffer: object | null) => {
      if (target === 1 || target === 2) state.bound.read = framebuffer;
      if (target === 1 || target === 3) state.bound.draw = framebuffer;
    },
    blitFramebuffer: () => state.calls.push('blit'),
    readPixels: (_x: number, _y: number, width: number, height: number, ...rest: unknown[]) => {
      const pixels = rest[2] as Uint8Array;
      for (let at = 3; at < width * height * 4; at += 4) pixels[at] = state.shown;
    },
    getError: () => state.errors.shift() ?? NO_ERROR,
  };
  return { gl: gl as unknown as ProbeGl, state };
}

/** A renderer that « draws » into the fake's default framebuffer: solid with the ground, clear without. */
function fakeScene(state: { shown: number; calls: string[] }) {
  const ground = { visible: true };
  const renderer = {
    autoClear: false,
    getRenderTarget: () => null,
    setRenderTarget: (target: unknown) => state.calls.push(`target ${String(target)}`),
    render: () => {
      state.calls.push(`render ${ground.visible ? 'with' : 'without'}`);
      state.shown = ground.visible ? 255 : 0;
    },
    resetState: () => state.calls.push('reset'),
  };
  const probe: ProbeScene = {
    renderer: renderer as unknown as ProbeScene['renderer'],
    scene: {} as never,
    camera: {} as never,
    ground,
  };
  return { probe, ground, renderer };
}

const GRID = { width: 3, height: 5 };
const BUFFER = { width: 40, height: 80 };

describe('readShownFrame', () => {
  it('lit l’image de l’écran, réduite à la grille, et rend tout ce qu’il a créé', () => {
    const { gl, state } = fakeGl({ alpha: 200 });
    const pixels = readShownFrame(gl, BUFFER, GRID);
    expect(pixels).toHaveLength(3 * 5 * 4);
    expect(pixels[3]).toBe(200);
    // Résoudre l'image (multi-échantillonnée sur un téléphone), puis la réduire.
    expect(state.calls.filter((call) => call === 'blit')).toHaveLength(2);
    expect(state.live.size).toBe(0);
    expect(state.bound).toEqual({ read: null, draw: null });
  });

  it('refuse une lecture que le GL a refusée, plutôt que de rendre une image fausse', () => {
    const { gl, state } = fakeGl({ alpha: 200 });
    gl.readPixels = () => {
      state.errors.push(INVALID_OPERATION);
    };
    expect(() => readShownFrame(gl, BUFFER, GRID)).toThrow('GL error 1282 while reading back');
    expect(state.live.size).toBe(0);
  });
});

describe('drawGroundProbes', () => {
  it('redessine la scène avec son sol puis sans lui, et rend le sol comme il était', () => {
    const { gl, state } = fakeGl({ alpha: 0 });
    const { probe, ground, renderer } = fakeScene(state);
    const frames = drawGroundProbes(gl, probe, BUFFER, GRID);
    expect(frames.withGround[3]).toBe(255);
    expect(frames.withoutGround[3]).toBe(0);
    expect(ground.visible).toBe(true);
    expect(renderer.autoClear).toBe(false);
    expect(state.calls.filter((call) => call.startsWith('render'))).toEqual([
      'render with',
      'render without',
    ]);
    // three.js ne sait pas ce que le contrôle a lié derrière lui : son état est remis à zéro.
    expect(state.calls[state.calls.length - 1]).toBe('reset');
  });

  it('redessine aussi la scène avec le plan proche reculé, puis le remet', () => {
    const { gl, state } = fakeGl({ alpha: 0 });
    const { probe } = fakeScene(state);
    const near = { value: 0.1 };
    const frames = drawGroundProbes(
      gl,
      {
        ...probe,
        unclip: () => {
          near.value = -1200;
          state.calls.push('unclip');
          return () => {
            near.value = 0.1;
            state.calls.push('clip');
          };
        },
      },
      BUFFER,
      GRID,
    );
    expect(frames.unclipped?.[3]).toBe(255);
    expect(near.value).toBe(0.1);
    expect(state.calls.filter((call) => /^(render|unclip|clip)/.test(call))).toEqual([
      'render with',
      'render without',
      'unclip',
      'render with',
      'clip',
    ]);
  });

  it('rend le sol visible même si une lecture échoue', () => {
    const { gl, state } = fakeGl({ alpha: 0 });
    const { probe, ground } = fakeScene(state);
    gl.readPixels = () => {
      throw new Error('context lost');
    };
    expect(() => drawGroundProbes(gl, probe, BUFFER, GRID)).toThrow('context lost');
    expect(ground.visible).toBe(true);
  });
});

describe('pendingGlErrors', () => {
  it('rend toutes les erreurs en attente, sans boucler sans fin sur un contexte perdu', () => {
    expect(pendingGlErrors(fakeGl({ alpha: 0, errors: [1280, 1282] }).gl)).toEqual([1280, 1282]);
    const lost = fakeGl({ alpha: 0 }).gl;
    lost.getError = () => 0x9242;
    expect(pendingGlErrors(lost)).toHaveLength(8);
  });
});
