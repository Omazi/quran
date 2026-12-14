/**
 * L'essai du sol (D155) avec le vrai three.js : chaque variante compose deux images du vrai jardin
 * (le modèle livré, son lac, son ciel) par le vrai `WebGLRenderer`, sur un contexte qui ne dessine
 * rien mais note tout (sans `canvas`, comme celui d'expo-gl). Rien ne lève, et la caméra et le sol
 * reviennent comme ils étaient : une variante qui casserait l'image ne sera pas découverte au
 * simulateur, deux heures plus tard.
 */
import { GARDEN_3D } from '../config';
import { createGardenRenderer, drawFrame } from '../garden-renderer';
import { readGardenModel } from '../garden-model';
import { buildGardenThree } from '../garden-three';
import { createCheckFrames, GROUND_VARIANTS } from '../ground-experiment';
import { parseGlb } from '../glb';
import { shippedGardenBytes } from '../test-support/shipped-model';
import { recordingGl } from '../test-support/recording-gl';

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));

describe.each(GROUND_VARIANTS)('the variant « %s » on the real three.js', (variant) => {
  it('draws its frames of the real garden, and leaves the camera and the ground as they were', () => {
    const { gl, calls } = recordingGl();
    const renderer = createGardenRenderer(gl as never);
    const three = buildGardenThree(MODEL);
    three.setLiving(true);
    three.setGround('lake');
    three.setOrbit({ azimuth: Math.PI / 4, elevation: 0.66, zoom: 1, panX: 0, panY: 0 }, 0.46);
    const camera = three.camera;
    const before = {
      position: camera.position.toArray(),
      near: camera.near,
      far: camera.far,
      scale: three.ground.group.scale.toArray(),
    };
    // The sky's pass is drawn first, as on the home: the variants between the passes are tried.
    expect(three.backdrop.isVisible()).toBe(true);
    // D158: a `settled-…` variant holds its first frame until the home's frame has not moved for
    // a while (a clock that moves on by that much at each reading: drawn at the second asking),
    // and tries its cure at a later frame: drawn up to that one.
    const settled = variant.startsWith('settled-');
    let ms = 0;
    const frames = createCheckFrames(variant, GARDEN_3D.groundCheck.watchedFrames, () => {
      ms += GARDEN_3D.groundCheck.settledMs;
      return ms;
    });
    const count = settled ? GARDEN_3D.groundCheck.healFrame + 1 : 2;
    const silence = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      if (settled) expect(frames.draw(renderer, gl as never, three)).toBe(false);
      for (let k = 0; k < count; k += 1) {
        expect(frames.draw(renderer, gl as never, three)).toBe(true);
      }
    } finally {
      silence.mockRestore();
      warn.mockRestore();
    }
    expect(frames.errors()).toEqual([]);
    // Only the full reset gives the context the canvas three.js reads; the partial one must not.
    expect((gl as { canvas?: unknown }).canvas !== undefined).toBe(variant === 'reset-state');
    expect({
      position: camera.position.toArray(),
      near: camera.near,
      far: camera.far,
      scale: three.ground.group.scale.toArray(),
    }).toEqual(before);
    // The frames handed to the screen.
    expect(calls.filter(([name]) => name === 'endFrameEXP')).toHaveLength(count);
    // D158: the ground is in the scene as it was.
    expect(three.ground.inspect().isGroupVisible).toBe(true);
    expect(calls.some(([name]) => name === 'drawElements' || name === 'drawArrays')).toBe(true);
    three.dispose();
    renderer.dispose();
  });
});

/**
 * D157 : le reflet du lac, sur le vrai three.js. Chaque image de l'appli commence par `setOrbit`,
 * qui redonne au lac son azimut et rend donc son reflet périmé : le reflet est redessiné à chaque
 * image, en plein milieu du rendu du jardin. Les deux variantes de D157 l'en sortent.
 */
describe('the water’s reflection on the real three.js (D157)', () => {
  const ORBIT = { azimuth: Math.PI / 4, elevation: 0.66, zoom: 1, panX: 0, panY: 0 };

  function garden() {
    const { gl, calls } = recordingGl();
    const renderer = createGardenRenderer(gl as never);
    const three = buildGardenThree(MODEL);
    three.setLiving(true);
    three.setGround('lake');
    // Where the renderer is asked to draw: a render target (the shadows', the reflection's) or
    // the screen, and inside which pass.
    const targets: string[] = [];
    let pass = '';
    const render = renderer.render.bind(renderer);
    renderer.render = (scene, camera) => {
      const outer = pass;
      if (pass === '') pass = scene === three.scene && camera === three.camera ? 'garden' : 'other';
      try {
        render(scene, camera);
      } finally {
        pass = outer;
      }
    };
    const setTarget = renderer.setRenderTarget.bind(renderer);
    renderer.setRenderTarget = (target, ...rest) => {
      if (target !== null) targets.push(pass === '' ? 'apart' : pass);
      setTarget(target, ...rest);
    };
    return { gl, calls, renderer, three, targets };
  }

  /** Frames as the app draws them: the orbit given again, then the frame. */
  function drawFrames(count: number, draw: (g: ReturnType<typeof garden>) => void) {
    const g = garden();
    const quiet = [
      jest.spyOn(console, 'warn').mockImplementation(() => undefined),
      jest.spyOn(console, 'error').mockImplementation(() => undefined),
    ];
    const perFrame: string[][] = [];
    try {
      for (let k = 0; k < count; k += 1) {
        g.three.setOrbit(ORBIT, 0.46);
        const before = g.targets.length;
        draw(g);
        perFrame.push(g.targets.slice(before));
      }
    } finally {
      for (const spy of quiet) spy.mockRestore();
    }
    return { ...g, perFrame };
  }

  /** The GL calls, each object named by its first appearance (two runs make their own objects). */
  function plainCalls(calls: readonly (readonly unknown[])[]): string[] {
    const ids = new Map<unknown, number>();
    const plain = (value: unknown): unknown => {
      if (typeof value === 'function') return 'function';
      if (value === null || typeof value !== 'object') return value;
      if (ArrayBuffer.isView(value)) return Array.from(value as unknown as ArrayLike<number>);
      if (!ids.has(value)) ids.set(value, ids.size);
      return `#${ids.get(value)}`;
    };
    return calls
      .filter(([name]) => name !== 'getError')
      .map((call) => JSON.stringify(call.map(plain)));
  }

  it('on the app’s path, the reflection is drawn again at every frame, nested in the garden’s render', () => {
    const app = drawFrames(4, ({ renderer, gl, three }) => {
      drawFrame(renderer, gl as never, three.scene, three.camera, three.fade, three.backdrop);
    });
    // The first frame also draws the shadows, in the same render.
    expect(app.perFrame).toEqual([['garden', 'garden'], ['garden'], ['garden'], ['garden']]);
  });

  it('« normal » asks the GL exactly what the app asks, frame after frame, and notes the reflection drawn at each', () => {
    const app = drawFrames(4, ({ renderer, gl, three }) => {
      drawFrame(renderer, gl as never, three.scene, three.camera, three.fade, three.backdrop);
    });
    const frames = createCheckFrames('normal');
    const check = drawFrames(4, ({ renderer, gl, three }) => {
      frames.draw(renderer, gl as never, three);
    });
    expect(plainCalls(check.calls)).toEqual(plainCalls(app.calls));
    expect(frames.framesLine()).toMatch(/^frames variant=normal ctx=1 t0=\S+ n=4 reflect=1111 t=/);
  });

  it('« reflection-first »: the reflection drawn apart, before the frame’s passes; nothing nested in the garden’s render', () => {
    const frames = createCheckFrames('reflection-first');
    const check = drawFrames(4, ({ renderer, gl, three }) => {
      frames.draw(renderer, gl as never, three);
    });
    // The first frame: the reflection apart; its own render draws the shadows, whose map then puts
    // back the target it found (the reflection's). Then the reflection apart, and nothing more.
    expect(check.perFrame).toEqual([['apart', 'other', 'other'], ['apart'], ['apart'], ['apart']]);
    expect(frames.framesLine()).toMatch(/ n=4 reflect=1111 /);
    expect(frames.errors()).toEqual([]);
  });

  it('« reflection-8bit »: the reflection’s target allocated in 8 bits a channel, the reflection still nested', () => {
    /** The internal format three.js gave the reflection's target (its side is the lake's texture). */
    function reflectionFormats(calls: readonly (readonly unknown[])[]) {
      const side = GARDEN_3D.lake.reflection.texture;
      // texImage2D(target, level, internal format, width, height, border, format, type, data)
      return calls
        .filter(
          ([name, , , , width, height]) =>
            name === 'texImage2D' && width === side && height === side,
        )
        .map(([, , , internal, , , , , type]) => [internal, type]);
    }
    const normal = drawFrames(2, ({ renderer, gl, three }) => {
      createCheckFrames('normal').draw(renderer, gl as never, three);
    });
    const frames = createCheckFrames('reflection-8bit');
    const check = drawFrames(4, ({ renderer, gl, three }) => {
      frames.draw(renderer, gl as never, three);
    });
    const { constant } = recordingGl();
    expect(reflectionFormats(normal.calls)).toEqual([
      [constant('RGBA16F'), constant('HALF_FLOAT')],
    ]);
    expect(reflectionFormats(check.calls)).toEqual([
      [constant('RGBA8'), constant('UNSIGNED_BYTE')],
    ]);
    expect(check.perFrame).toEqual([['garden', 'garden'], ['garden'], ['garden'], ['garden']]);
    expect(frames.framesLine()).toMatch(/ n=4 reflect=1111 /);
    expect(frames.errors()).toEqual([]);
  });

  it('« no-reflection »: the reflection never drawn again', () => {
    const frames = createCheckFrames('no-reflection');
    const check = drawFrames(4, ({ renderer, gl, three }) => {
      frames.draw(renderer, gl as never, three);
    });
    expect(check.perFrame).toEqual([['garden'], [], [], []]);
    expect(frames.framesLine()).toMatch(/ n=4 reflect=0000 /);
  });
});
