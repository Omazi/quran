/**
 * A WebGL2 context that draws nothing and remembers every call: enough of one for three.js's own
 * `WebGLRenderer` to be made and to set its state, as on a phone. Like expo-gl's context, it has
 * no `canvas` unless one is given. For the tests of what three.js asks of the GL (D155).
 */

export type GlCall = readonly [name: string, ...args: unknown[]];

export interface RecordingGl {
  /** The context, to hand to three.js. */
  readonly gl: WebGL2RenderingContext;
  readonly calls: GlCall[];
  /** The number three.js gets for a GL constant (`gl.BLEND`...). */
  constant(name: string): number;
}

/** A stable number for each constant name, as a real context has. */
function numberOf(name: string): number {
  let hash = 7;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) % 1_000_003;
  return 0x1000 + hash;
}

export function recordingGl(options: { canvas?: { width: number; height: number } } = {}) {
  const calls: GlCall[] = [];
  const size = { width: 300, height: 600 };
  const answers: Record<string, (...args: unknown[]) => unknown> = {
    getParameter: (name) => {
      if (name === numberOf('VERSION')) return 'WebGL 2.0';
      if (name === numberOf('SHADING_LANGUAGE_VERSION')) return 'WebGL GLSL ES 3.00';
      if (name === numberOf('SCISSOR_BOX') || name === numberOf('VIEWPORT')) {
        return new Int32Array([0, 0, size.width, size.height]);
      }
      return 16;
    },
    getExtension: () => null,
    getSupportedExtensions: () => [],
    getContextAttributes: () => ({ alpha: true, antialias: true, depth: true, stencil: true }),
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getError: () => 0,
    isContextLost: () => false,
  };
  const target: Record<string, unknown> = {
    drawingBufferWidth: size.width,
    drawingBufferHeight: size.height,
    NO_ERROR: 0,
  };
  if (options.canvas !== undefined) target.canvas = options.canvas;
  const gl = new Proxy(target, {
    get(held, property) {
      if (typeof property !== 'string') return undefined;
      if (property in held) return held[property];
      // expo-gl's context has no canvas: three.js reads `gl.canvas.width` in its reset.
      if (property === 'canvas') return undefined;
      if (/^[A-Z0-9_]+$/.test(property)) return numberOf(property);
      return (...args: unknown[]) => {
        calls.push([property, ...args]);
        const answer = answers[property];
        if (answer !== undefined) return answer(...args);
        return property.startsWith('create') ? {} : undefined;
      };
    },
    set(held, property, value) {
      if (typeof property === 'string') held[property] = value;
      return true;
    },
    has(held, property) {
      return typeof property === 'string' && property in held;
    },
    defineProperty(held, property, descriptor) {
      return Reflect.defineProperty(held, property, descriptor);
    },
  }) as unknown as WebGL2RenderingContext;
  return { gl, calls, constant: numberOf } satisfies RecordingGl;
}
