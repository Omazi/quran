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
  /** D158: the programs made, in order (`createProgram`). */
  programs(): unknown[];
  /** D158: the sources of a program's shaders, joined. */
  sourceOf(program: unknown): string;
  /** D158: the program and the uniform's name a location stands for (`uniforms` only). */
  locationInfo(location: unknown): { readonly program: unknown; readonly name: string } | undefined;
}

/**
 * The GL numbers of the uniform types three.js knows (`WebGLUniforms.getSingularSetter` reads
 * them as written, not from the context). Arrays and structures are left out: none is the water's.
 */
const UNIFORM_TYPES: Readonly<Record<string, number>> = {
  float: 0x1406,
  vec2: 0x8b50,
  vec3: 0x8b51,
  vec4: 0x8b52,
  int: 0x1404,
  bool: 0x8b56,
  mat3: 0x8b5b,
  mat4: 0x8b5c,
  sampler2D: 0x8b5e,
  samplerCube: 0x8b60,
  sampler2DShadow: 0x8b62,
};

/** The plain uniforms a source declares (`uniform mat4 projectionMatrix;`), in order. */
function declaredUniforms(source: string): { name: string; type: number }[] {
  const found: { name: string; type: number }[] = [];
  const declaration = /^\s*uniform\s+(?:(?:highp|mediump|lowp)\s+)?(\w+)\s+(\w+)\s*;/gm;
  for (const match of source.matchAll(declaration)) {
    const type = UNIFORM_TYPES[match[1] ?? ''];
    const name = match[2];
    if (type !== undefined && name !== undefined) found.push({ name, type });
  }
  return found;
}

/** A stable number for each constant name, as a real context has. */
function numberOf(name: string): number {
  let hash = 7;
  for (const character of name) hash = (hash * 31 + character.charCodeAt(0)) % 1_000_003;
  return 0x1000 + hash;
}

export function recordingGl(
  options: {
    canvas?: { width: number; height: number };
    /**
     * D158: each program declares the plain uniforms of its shaders, and links: three.js then
     * sends them (`uniform…` calls, each with the location of one program's uniform). D160: with
     * the values sent, copied when sent.
     */
    uniforms?: boolean;
  } = {},
) {
  const calls: GlCall[] = [];
  const size = { width: 300, height: 600 };
  const made: unknown[] = [];
  const sources = new Map<unknown, string>();
  const attached = new Map<unknown, unknown[]>();
  const locations = new Map<unknown, { program: unknown; name: string }>();
  const byName = new Map<unknown, Map<string, object>>();
  const sourceOf = (program: unknown) =>
    (attached.get(program) ?? []).map((shader) => sources.get(shader) ?? '').join('\n');
  const uniformsOf = (program: unknown) => {
    const seen = new Map<string, { name: string; type: number }>();
    for (const uniform of declaredUniforms(sourceOf(program))) seen.set(uniform.name, uniform);
    return [...seen.values()];
  };
  const programAnswers: Record<string, (...args: unknown[]) => unknown> = {
    getProgramParameter: (program, name) => {
      if (name === numberOf('ACTIVE_UNIFORMS')) return uniformsOf(program).length;
      if (name === numberOf('LINK_STATUS')) return true;
      return 0;
    },
    getShaderParameter: () => true,
    getProgramInfoLog: () => '',
    getShaderInfoLog: () => '',
    getActiveUniform: (program, index) => {
      const uniform = uniformsOf(program)[index as number];
      return uniform === undefined ? null : { ...uniform, size: 1 };
    },
    getUniformLocation: (program, name) => {
      let held = byName.get(program);
      if (held === undefined) {
        held = new Map();
        byName.set(program, held);
      }
      let location = held.get(name as string);
      if (location === undefined) {
        location = {};
        held.set(name as string, location);
        locations.set(location, { program, name: name as string });
      }
      return location;
    },
  };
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
        // D160: three.js sends every matrix from one shared array (`mat4array`), written again at
        // the next send: the values a uniform got are kept as they were then.
        const kept =
          options.uniforms === true && property.startsWith('uniform')
            ? args.map((arg) =>
                ArrayBuffer.isView(arg) ? Array.from(arg as unknown as ArrayLike<number>) : arg,
              )
            : args;
        calls.push([property, ...kept]);
        if (property === 'shaderSource') sources.set(args[0], String(args[1]));
        if (property === 'attachShader')
          attached.set(args[0], [...(attached.get(args[0]) ?? []), args[1]]);
        const answer =
          (options.uniforms === true ? programAnswers[property] : undefined) ?? answers[property];
        if (answer !== undefined) return answer(...args);
        if (!property.startsWith('create')) return undefined;
        const object = {};
        if (property === 'createProgram') made.push(object);
        return object;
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
  return {
    gl,
    calls,
    constant: numberOf,
    programs: () => [...made],
    sourceOf,
    locationInfo: (location: unknown) => locations.get(location),
  } satisfies RecordingGl;
}
