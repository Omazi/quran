/**
 * The real soil of the level-1 garden (D116, « le vrai sol », mockups validated by the owner on
 * 5 December 2026). The earth of a young garden was one flat quad under a 128-pixel mottled
 * texture: on a phone, a blurred brown board. This module computes, with no model and no picture:
 *
 * - `soilTexture`: a fine, tileable grain of dust with nothing large in it, so that it can repeat
 *   every 2.25 m without the eye finding the tile;
 * - `groundMesh`: the top of the plot as a light grid, its tone in its vertices: trodden paths a
 *   little paler, a shade at the foot of the kerb, slow changes;
 * - `tilledMesh`: the earth of a future bed raked into furrows (real relief, lit by the garden's
 *   own sun), inside the line the gold plan draws; it leaves when the bed arrives;
 * - `clodMesh`, `stonesMesh`, `scatterSoil`: clods on the furrows, stones along the paths;
 * - `kerbMesh`: the kerb around the plot as laid stones, each a little its own height and tone;
 * - `bedSoilMesh`: the fresh earth a bed is planted in, with the soil's grain.
 *
 * Pure: no three.js, no browser. Everything is seeded: the same soil at every bake. A mesh is
 * plain lists (`positions`, `normals`, `colors` RGBA, `uvs`, `indices`). Colours are linear
 * multipliers of the material's colour (vertex colours), at most 1.
 *
 * The fourth value of a colour is not an opacity (the earth is opaque). On a raked bed it says how
 * light the even tone of the place is, the one an eye sees when the furrows are too fine to be
 * told apart (`flatOf`); everywhere else it is `FLAT_NONE`: no furrow there. The hue of that tone
 * is the same for the whole soil (`evenHue`). The app fades to it where a furrow would be thinner
 * than a few pixels, so that fine parallel lines never shimmer (look-three.ts, `lookSoil`). It is
 * a tone and not a ratio on purpose: between a crest and a hollow the app mixes the values of the
 * two vertices, and the mean of two even tones is the even tone, where the mean of two ratios
 * times the mean of two colours would still ripple; and a tone needs no division, which the edge
 * of a furrow seen from low would make blow up.
 */

import { seeded } from './cover.mjs';

// ---------------------------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------------------------

export const SOIL_DEFAULTS = {
  /** Metres one repeat of the texture covers, and its size in pixels (114 pixels a metre). */
  tile: 2.25,
  textureSize: 256,
  /** The earth's colour (the material's), then what its vertices turn it into. */
  earth: 0xd8b28a,
  /** The paths the paving will follow, trodden; the earth that lies fallow around them. */
  path: 0xcba379,
  fallow: 0xb99168,
  /** A raked bed: the top of a furrow, dried pale, and its hollow, dark and damp. */
  crest: 0xb3875c,
  furrow: 0x7c573a,
  /** The fresh earth a bed is planted in (the top of its box). */
  humus: 0x86633f,
  /**
   * The raked earth of a bed, in metres from the garden's axes: from, to, the radius of its
   * corners, and the width over which it rises from its rim. Inside the gold plan's line (1.99 to
   * 8.02 m: the tokens' `firstDropShapes` at the slab's size, earth-plan.ts), which frames it a
   * good quarter of a metre out.
   */
  tilled: { from: 2.28, to: 7.74, corner: 0.42, edge: 0.34 },
  /** Furrows: metres from crest to crest, the height of a crest, a point every `along` metres. */
  furrows: { every: 0.4, height: 0.037, along: 0.3 },
  /** Clods on each bed, stones on the whole plot. */
  clods: 20,
  stones: 16,
  /**
   * The kerb: the length of a stone, the joint between two, the cut of its upper edges, how much
   * its height and its tone change from one stone to the next, the tone of the joints' bed.
   */
  kerb: { stone: 1.5, gap: 0.02, chamfer: 0.028, rise: 0.006, tone: 0.09, joint: 0.72 },
  /** The colour of the kerb's material (bake-scene.js COLORS.border), and of the stones on it. */
  kerbColor: 0xddd3c2,
  stone: { top: 0xb9aa94, foot: 0x857561 },
};

/** The box of earth a bed is planted in is this high (bake-scene.js): nothing of the soil under it may be higher. */
export const BED_HEIGHT = 0.06;
/** A clod at scale 1 is this high above its foot, in metres. */
export const CLOD_HEIGHT = 0.115;
/** The highest a clod may reach: under the lawn of the bed that will cover it. */
const CLOD_TOP = 0.054;

/** The fourth value of a colour where there is no furrow to soften. */
export const FLAT_NONE = 0;
/**
 * The fourth value of a colour on a raked bed: the luminance of the even tone `color` (a linear
 * multiplier, as the colours), as the byte the file stores, never `FLAT_NONE`.
 */
export function flatOf(color) {
  return Math.min(255, Math.max(1, Math.round(luminance(color) * 255))) / 255;
}

const optionsOf = (options) => ({ ...SOIL_DEFAULTS, ...options });

// ---------------------------------------------------------------------------------------------
// Noise
// ---------------------------------------------------------------------------------------------

function hash(ix, iz, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => (v <= 0 ? 0 : v >= 1 ? 1 : v);
const smoothstep = (a, b, v) => smooth(clamp01((v - a) / (b - a)));
const mix = (a, b, t) => a + (b - a) * t;
const luminance = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Value noise, 0 to 1; with `period`, it repeats every `period` cells. */
function noise(x, z, seed = 0, period = 0) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const wrap = (v) => (period > 0 ? ((v % period) + period) % period : v);
  const a = hash(wrap(ix), wrap(iz), seed);
  const b = hash(wrap(ix + 1), wrap(iz), seed);
  const c = hash(wrap(ix), wrap(iz + 1), seed);
  const d = hash(wrap(ix + 1), wrap(iz + 1), seed);
  return mix(mix(a, b, fx), mix(c, d, fx), fz);
}

/** A few octaves of it, 0 to 1. */
function fbm(x, z, seed = 0, octaves = 3) {
  let sum = 0;
  let weight = 0;
  let scale = 1;
  for (let k = 0; k < octaves; k += 1) {
    sum += noise(x * scale, z * scale, seed + k * 17) / scale;
    weight += 1 / scale;
    scale *= 2;
  }
  return sum / weight;
}

// ---------------------------------------------------------------------------------------------
// The texture: fine grain only
// ---------------------------------------------------------------------------------------------

/**
 * The grain of the earth, `size` x `size` RGBA bytes (sRGB), tileable: dust at three scales, from
 * a pixel to a few centimetres, a little warmer here and cooler there. Near white on average: the
 * material's colour and the vertex colours give the tone, the texture only the grain. Nothing in
 * it is wider than a few centimetres, so that a repeat cannot be seen.
 *
 * It is the texture of the validated mockups, pixel for pixel. The trial also meant pores, crumbs
 * and grit, but its marks were never written (a fractional index into the pixels): what the owner
 * saw and validated is the dust alone, kept as it is.
 */
export function soilTexture(size = SOIL_DEFAULTS.textureSize) {
  const pixels = new Uint8Array(size * size * 4);
  // Each scale repeats over the tile: a whole number of its cells across the texture.
  const dust = (x, y, cell, seed) => noise(x / cell, y / cell, seed, Math.round(size / cell)) - 0.5;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const value =
        0.86 + dust(x, y, 1.6, 3) * 0.13 + dust(x, y, 5, 9) * 0.15 + dust(x, y, 14, 21) * 0.11;
      const warm = dust(x, y, 9, 33) * 0.06;
      const i = (y * size + x) * 4;
      pixels[i] = Math.round(clamp01(value * (1 + warm)) * 255);
      pixels[i + 1] = Math.round(clamp01(value) * 255);
      pixels[i + 2] = Math.round(clamp01(value * (1 - warm * 1.4)) * 255);
      pixels[i + 3] = 255;
    }
  }
  return pixels;
}

// ---------------------------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------------------------

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
function linearOf(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map((v) => toLinear(v / 255));
}
/** What to multiply `base` by (linear) to get `target`: a vertex colour, at most 1 per channel. */
function multiplierTo(target, base) {
  const t = linearOf(target);
  const b = linearOf(base);
  return t.map((v, k) => Math.min(1, v / b[k]));
}

// ---------------------------------------------------------------------------------------------
// The soil at a place
// ---------------------------------------------------------------------------------------------

/** A rounded square, signed distance (negative inside), in a bed's own quadrant (x, z >= 0). */
function roundedSquare(x, z, from, to, corner) {
  const c = (from + to) / 2;
  const half = (to - from) / 2 - corner;
  const dx = Math.abs(x - c) - half;
  const dz = Math.abs(z - c) - half;
  return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0) - corner;
}

/** How much of a furrow is crest, 0 (the hollow) to 1, at `phase` (in furrows). */
const crestAt = (phase) => (0.5 - 0.5 * Math.cos(2 * Math.PI * phase)) ** 0.8;
/** How pale a crest dries, from its height. */
const dryAt = (crest) => crest ** 1.3;
/** The mean of `dryAt` over a furrow: the tone of furrows too fine to be told apart. */
const MEAN_DRY = (() => {
  const steps = 256;
  let sum = 0;
  for (let k = 0; k < steps; k += 1) sum += dryAt(crestAt((k + 0.5) / steps));
  return sum / steps;
})();

/**
 * The hue of the even tone of a raked bed, for the whole soil: the mean of its furrows, in the
 * earth's colour (a linear multiplier, as the colours), as light as 1, to four decimals. The
 * lightness is each vertex's own (`flatOf`).
 */
export function evenHue(options = {}) {
  const o = optionsOf(options);
  const crest = multiplierTo(o.crest, o.earth);
  const furrow = multiplierTo(o.furrow, o.earth);
  const mean = [0, 1, 2].map((k) => mix(furrow[k], crest[k], MEAN_DRY));
  return mean.map((v) => Math.round((v / luminance(mean)) * 1e4) / 1e4);
}

/** Which way the furrows of a bed run: beds across the fountain from each other run the same way. */
export function furrowAxis(sx, sz) {
  return sx * sz > 0 ? 'x' : 'z';
}

/** The quadrant of a bed (its signs along x and z) and its rank among the beds. */
function bedOf(plot, id) {
  const index = Object.keys(plot.beds).indexOf(id);
  if (index < 0) throw new RangeError(`Soil: the plot has no bed "${id}".`);
  const [sx, sz] = plot.beds[id];
  return { sx, sz, index, axis: furrowAxis(sx, sz) };
}

/**
 * Everything about the soil at a place: the tone of the base ground and, inside a raked bed, the
 * height and the tone of its furrows. One source for every mesh: where two meet, they agree.
 */
function soilAt(plot, options) {
  const o = optionsOf(options);
  const kerb = plot.half - plot.border.w;
  const walk = plot.walk.to;
  const plaza = plot.walk.plaza;
  const pathTone = multiplierTo(o.path, o.earth);
  const fallowTone = multiplierTo(o.fallow, o.earth);
  const crestTone = multiplierTo(o.crest, o.earth);
  const furrowTone = multiplierTo(o.furrow, o.earth);
  const T = o.tilled;
  const F = o.furrows;

  /** The base ground: flat, its tone only. */
  const plain = (x, z) => {
    const ax = Math.abs(x);
    const az = Math.abs(z);
    // The paths the paving will follow are trodden: paler, smoother. Elsewhere the earth lies fallow.
    const toPath = Math.min(Math.min(ax, az) - walk, Math.max(ax, az) - plaza);
    const onPath = 1 - smoothstep(-0.05, 0.4, toPath + (fbm(x * 1.7, z * 1.7, 41) - 0.5) * 0.5);
    // Slow changes, and smaller ones: never one flat colour.
    const slow = 1 + (fbm(x * 0.33, z * 0.33, 7, 2) - 0.5) * 0.14;
    const small = 1 + (fbm(x * 2.3, z * 2.3, 13, 2) - 0.5) * 0.1;
    // The foot of the kerb is in its shade, and holds a little damp.
    const foot = 1 - 0.26 * (1 - smoothstep(0, 0.42, kerb - Math.max(ax, az)));
    return [0, 1, 2].map((k) => mix(fallowTone[k], pathTone[k], onPath) * slow * small * foot);
  };

  /** The base ground with the soft shade a raked bed leaves around its rim. */
  const ground = (x, z) => {
    const d = roundedSquare(Math.abs(x), Math.abs(z), T.from, T.to, T.corner);
    const rim = 1 - 0.1 * (1 - smoothstep(0, 0.2, Math.abs(d + 0.02)));
    return plain(x, z).map((v) => v * rim);
  };

  /**
   * The raked bed `bed` at a place: its height `y`, its `color`, the even tone `flat` of its
   * furrows seen from too far, `inside` (0 at the bed's rim to 1 a step in) and its `phase`.
   */
  const tilled = (x, z, bed) => {
    const d = roundedSquare(x * bed.sx, z * bed.sz, T.from, T.to, T.corner);
    const inside = smoothstep(0, T.edge, -d);
    const u = bed.axis === 'x' ? x : z;
    const v = bed.axis === 'x' ? z : x;
    // The rake wanders a little, and each furrow is not quite its neighbours' height.
    const drift =
      0.022 * Math.sin(u * 1.7 + bed.index * 2.1) +
      (noise(u * 0.9, v * 0.2, 51 + bed.index) - 0.5) * 0.05;
    const phase = (v + drift) / F.every;
    const crest = crestAt(phase);
    // Never higher than the bed that will cover it: 0.6 + 4.3 + 0.5 cm at most, under its 6 cm.
    const strong = 0.75 + 0.4 * noise(Math.floor(phase) * 3.1, u * 0.45, 63 + bed.index);
    const lumps = (fbm(x * 5.2, z * 5.2, 71, 2) - 0.5) * 0.01;
    const y = inside * (0.006 + F.height * strong * crest + lumps) - (1 - inside) * 0.02;
    // Crests dry pale, hollows stay dark and damp; each furrow a little its own tone.
    const run = 0.9 + 0.2 * noise(Math.floor(phase) * 7.3, 0.5, 77 + bed.index);
    const grain = 1 + (fbm(x * 3.1, z * 3.1, 83, 2) - 0.5) * 0.16;
    const under = plain(x, z);
    const color = [0, 1, 2].map((k) =>
      mix(under[k], mix(furrowTone[k], crestTone[k], dryAt(crest)) * run * grain, inside),
    );
    const flat = [0, 1, 2].map((k) =>
      mix(under[k], mix(furrowTone[k], crestTone[k], MEAN_DRY) * grain, inside),
    );
    return { y, color, flat, inside, phase };
  };

  return { ground, tilled, options: o };
}

// ---------------------------------------------------------------------------------------------
// Meshes
// ---------------------------------------------------------------------------------------------

const newMesh = () => ({ positions: [], normals: [], colors: [], uvs: [], indices: [] });

/** The lines of a grid from `a` to `b`: the `fixed` values, and steps of at most `step` between. */
function gridLines(a, b, fixed, step) {
  const stops = [...new Set([a, b, ...fixed.filter((v) => v > a && v < b)])].sort((p, q) => p - q);
  const out = [];
  for (let k = 0; k + 1 < stops.length; k += 1) {
    const n = Math.max(1, Math.ceil((stops[k + 1] - stops[k]) / step - 1e-9));
    for (let i = 0; i < n; i += 1) out.push(stops[k] + ((stops[k + 1] - stops[k]) * i) / n);
  }
  out.push(b);
  return out;
}

/** The faces of a grid of `rows` x `columns` points written row after row. */
function gridFaces(mesh, rows, columns, first = 0) {
  for (let j = 0; j + 1 < rows; j += 1) {
    for (let i = 0; i + 1 < columns; i += 1) {
      const a = first + j * columns + i;
      mesh.indices.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
    }
  }
}

/** Makes every triangle of a nearly flat mesh face up (counter-clockwise seen from above). */
function facingUp(mesh) {
  const p = mesh.positions;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
    const ux = p[b * 3] - p[a * 3];
    const uz = p[b * 3 + 2] - p[a * 3 + 2];
    const vx = p[c * 3] - p[a * 3];
    const vz = p[c * 3 + 2] - p[a * 3 + 2];
    // The y of the cross product: positive when the face looks up.
    if (uz * vx - ux * vz < 0) {
      mesh.indices[i + 1] = c;
      mesh.indices[i + 2] = b;
    }
  }
  return mesh;
}

/**
 * A flat face of four corners looking the way of `normal`, whatever order the corners came in.
 * `color`: one colour (three values) for the four; `fourth`: their fourth value (1, or
 * `FLAT_NONE` on the earth).
 */
function pushQuad(mesh, corners, normal, color, uvs = null, fourth = 1) {
  const [a, b, d] = [corners[0], corners[1], corners[3]];
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const facing =
    (u[1] * v[2] - u[2] * v[1]) * normal[0] +
    (u[2] * v[0] - u[0] * v[2]) * normal[1] +
    (u[0] * v[1] - u[1] * v[0]) * normal[2];
  const order = facing >= 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
  const first = mesh.positions.length / 3;
  for (const k of order) {
    mesh.positions.push(...corners[k]);
    mesh.normals.push(...normal);
    mesh.colors.push(...color.map(clamp01), fourth);
    if (uvs !== null) mesh.uvs.push(...uvs[k]);
  }
  mesh.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

/** The top of the plot: a flat grid, its tone in its vertices, the grain repeated on it. */
export function groundMesh(plot, options = {}) {
  const soil = soilAt(plot, options);
  const o = soil.options;
  const H = plot.half;
  const kerb = H - plot.border.w;
  // A line of the grid wherever the tone turns: the kerb's foot, the beds' rims, the paths.
  const marks = [
    kerb,
    kerb - 0.2,
    kerb - 0.42,
    o.tilled.to + 0.2,
    o.tilled.to,
    o.tilled.from,
    o.tilled.from - 0.2,
    plot.walk.plaza,
    plot.walk.to,
    plot.walk.from,
  ];
  const lines = gridLines(-H, H, [...marks, ...marks.map((v) => -v), 0], 0.5);
  const mesh = newMesh();
  for (const z of lines) {
    for (const x of lines) {
      mesh.positions.push(x, 0, z);
      mesh.normals.push(0, 1, 0);
      mesh.colors.push(...soil.ground(x, z).map(clamp01), FLAT_NONE);
      mesh.uvs.push(x / o.tile, z / o.tile);
    }
  }
  gridFaces(mesh, lines.length, lines.length);
  return facingUp(mesh);
}

/**
 * The raked earth of the bed `id`: four points across each furrow (crest, slope, hollow, slope),
 * a point every `furrows.along` metres down it. Its rim dips under the base ground, so that no
 * edge shows. Each vertex names the even tone of its place (`flatOf`).
 */
export function tilledMesh(plot, id, options = {}) {
  const soil = soilAt(plot, options);
  const o = soil.options;
  const bed = bedOf(plot, id);
  const at = (x, z) => soil.tilled(x, z, bed);
  const lo = o.tilled.from - 0.06;
  const hi = o.tilled.to + 0.06;
  // In the bed's own frame: u along the furrows, v across them (signed world coordinates).
  const [su, sv] = bed.axis === 'x' ? [bed.sx, bed.sz] : [bed.sz, bed.sx];
  const span = (sign) => [Math.min(sign * lo, sign * hi), Math.max(sign * lo, sign * hi)];
  const us = gridLines(...span(su), [], o.furrows.along);
  const vs = gridLines(...span(sv), [], o.furrows.every / 4);
  const world = (u, v) => (bed.axis === 'x' ? [u, v] : [v, u]);
  const mesh = newMesh();
  const e = 0.012;
  for (const u of us) {
    for (const v of vs) {
      const [x, z] = world(u, v);
      const here = at(x, z);
      // The slope from the heights around: the light follows the furrows, not the triangles.
      const dx = (at(x + e, z).y - at(x - e, z).y) / (2 * e);
      const dz = (at(x, z + e).y - at(x, z - e).y) / (2 * e);
      const length = Math.hypot(dx, 1, dz);
      mesh.positions.push(x, here.y, z);
      mesh.normals.push(-dx / length, 1 / length, -dz / length);
      mesh.colors.push(...here.color.map(clamp01), flatOf(here.flat));
      mesh.uvs.push(x / o.tile, z / o.tile);
    }
  }
  gridFaces(mesh, us.length, vs.length);
  return facingUp(mesh);
}

/**
 * The box of fresh earth the bed `id` is planted in (`plot.bed`, `BED_HEIGHT` high): its top takes
 * the soil's grain, darker, with slow changes; its sides are plain.
 */
export function bedSoilMesh(plot, id, options = {}) {
  const o = optionsOf(options);
  const bed = bedOf(plot, id);
  const tone = multiplierTo(o.humus, o.earth);
  const { from, to } = plot.bed;
  const lines = gridLines(from, to, [from + 0.15, to - 0.15], 0.6);
  const mesh = newMesh();
  for (const b of lines) {
    for (const a of lines) {
      const x = bed.sx * a;
      const z = bed.sz * b;
      // A little paler where the lawn does not reach (the rim), slow changes elsewhere.
      const rim = Math.min(a - from, to - a, b - from, to - b) < 0.1 ? 0.92 : 1;
      const slow = 1 + (fbm(x * 0.9, z * 0.9, 91 + bed.index, 2) - 0.5) * 0.22;
      mesh.positions.push(x, BED_HEIGHT, z);
      mesh.normals.push(0, 1, 0);
      mesh.colors.push(...tone.map((v) => clamp01(v * slow * rim)), FLAT_NONE);
      mesh.uvs.push(x / o.tile, z / o.tile);
    }
  }
  gridFaces(mesh, lines.length, lines.length);
  facingUp(mesh);
  // The four sides, in the shade of the box.
  const side = tone.map((v) => v * 0.8);
  const corners = [
    [from, from],
    [to, from],
    [to, to],
    [from, to],
  ].map(([a, b]) => [bed.sx * a, bed.sz * b]);
  const middle = [(bed.sx * (from + to)) / 2, (bed.sz * (from + to)) / 2];
  corners.forEach(([x, z], k) => {
    const [x2, z2] = corners[(k + 1) % 4];
    const normal = [
      x === x2 ? Math.sign(x - middle[0]) : 0,
      0,
      z === z2 ? Math.sign(z - middle[1]) : 0,
    ];
    const face = [
      [x, 0, z],
      [x2, 0, z2],
      [x2, BED_HEIGHT, z2],
      [x, BED_HEIGHT, z],
    ];
    pushQuad(
      mesh,
      face,
      normal,
      side,
      face.map(([px, py, pz]) => [(px + pz) / o.tile, py / o.tile]),
      FLAT_NONE,
    );
  });
  return mesh;
}

// ---------------------------------------------------------------------------------------------
// Clods and stones
// ---------------------------------------------------------------------------------------------

/** The twenty faces of an icosahedron, by its twelve corners. */
const LUMP_FACES = [
  [0, 11, 5],
  [0, 5, 1],
  [0, 1, 7],
  [0, 7, 10],
  [0, 10, 11],
  [1, 5, 9],
  [5, 11, 4],
  [11, 10, 2],
  [10, 7, 6],
  [7, 1, 8],
  [3, 9, 4],
  [3, 4, 2],
  [3, 2, 6],
  [3, 6, 8],
  [3, 8, 9],
  [4, 9, 5],
  [2, 4, 11],
  [6, 2, 10],
  [8, 6, 7],
  [9, 8, 1],
];

/**
 * A lump of a few flat faces, half in the ground, about 0.2 m across: `top` where it faces the
 * sky, `foot` below. No uvs: a lump has its colours only.
 */
function lumpMesh(seed, top, foot) {
  const random = seeded(seed);
  const t = (1 + Math.sqrt(5)) / 2;
  // An icosahedron, pushed about, flattened, longer one way.
  const corners = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ].map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    const r = 0.1 * (0.75 + random() * 0.5);
    return [(x / l) * r * (1.1 + random() * 0.4), (y / l) * r * 0.62 + 0.03, (z / l) * r];
  });
  const mesh = newMesh();
  for (const face of LUMP_FACES) {
    const [a, b, c] = face.map((k) => corners[k]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const normal = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const length = Math.hypot(...normal) || 1;
    const [nx, ny, nz] = normal.map((value) => value / length);
    if (ny < -0.55) continue; // under the ground
    const first = mesh.positions.length / 3;
    const lit = clamp01(0.5 + ny * 0.5);
    for (const corner of [a, b, c]) {
      mesh.positions.push(...corner);
      mesh.normals.push(nx, ny, nz);
      mesh.colors.push(...[0, 1, 2].map((k) => clamp01(mix(foot[k], top[k], lit))), 1);
    }
    mesh.indices.push(first, first + 1, first + 2);
  }
  return mesh;
}

/**
 * A clod of earth, in the colours of a furrow: pale where the light dries it, dark at its foot.
 * `variant`: 0 or 1, two shapes. Its own colours (no material colour under them); `scatterSoil`
 * gives each its place and its size.
 */
export function clodMesh(variant, options = {}) {
  const o = optionsOf(options);
  const crest = linearOf(o.crest);
  const furrow = linearOf(o.furrow);
  const top = crest.map((v, k) => mix(furrow[k], v, 0.75));
  const foot = furrow.map((v) => v * 0.8);
  return lumpMesh(41 + variant, top, foot);
}

/**
 * Where the clods and the stones go. Clods lie on the raked beds (more toward their rims, where
 * the rake throws them), each with the bed it leaves with; stones lie along the paths and at the
 * foot of the kerb, in twos and threes, never on a bed nor where the channels will be dug.
 */
export function scatterSoil(plot, options = {}) {
  const soil = soilAt(plot, options);
  const o = soil.options;
  const random = seeded(3);
  const { from, to, corner } = o.tilled;
  const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits;
  const clods = [];
  for (const id of Object.keys(plot.beds)) {
    const bed = bedOf(plot, id);
    let placed = 0;
    for (let tries = 0; placed < o.clods && tries < o.clods * 30; tries += 1) {
      const ex = random();
      const ez = random();
      // Toward the rim more often than the middle.
      const bias = (v) => (random() < 0.45 ? (v < 0.5 ? v * v * 2 : 1 - (1 - v) ** 2 * 2) : v);
      const x = bed.sx * mix(from + 0.25, to - 0.25, bias(ex));
      const z = bed.sz * mix(from + 0.25, to - 0.25, bias(ez));
      const here = soil.tilled(x, z, bed);
      if (here.inside < 0.9) continue;
      // A clod rests in a hollow or on a slope, seldom on a crest.
      if (0.5 - 0.5 * Math.cos(2 * Math.PI * here.phase) > 0.65 && random() < 0.8) continue;
      // Never higher than the lawn of the bed that will be laid over it.
      const foot = here.y - 0.012;
      const scale = Math.min(0.4 + random() * random() * 0.9, (CLOD_TOP - foot) / CLOD_HEIGHT);
      if (scale < 0.25) continue;
      clods.push({
        element: id,
        x: round(x, 3),
        y: round(foot, 3),
        z: round(z, 3),
        yaw: Math.round(random() * 360),
        scale: round(scale, 2),
        variant: Math.floor(random() * 2),
      });
      placed += 1;
    }
  }
  const kerb = plot.half - plot.border.w;
  const isFree = (x, z) => {
    const ax = Math.abs(x);
    const az = Math.abs(z);
    if (Math.max(ax, az) > kerb - 0.12) return false;
    // Not where the channels, the basin and the paving will be laid.
    if (Math.min(ax, az) < plot.walk.to + 0.12 || Math.max(ax, az) < plot.walk.plaza + 0.12)
      return false;
    return roundedSquare(ax, az, from, to, corner) > 0.1;
  };
  const stones = [];
  for (let tries = 0; stones.length < o.stones && tries < 4000; tries += 1) {
    const x = (random() * 2 - 1) * kerb;
    const z = (random() * 2 - 1) * kerb;
    if (!isFree(x, z)) continue;
    const cluster = 1 + Math.floor(random() * 2.4);
    for (let k = 0; k < cluster; k += 1) {
      const px = x + (k === 0 ? 0 : (random() - 0.5) * 0.4);
      const pz = z + (k === 0 ? 0 : (random() - 0.5) * 0.4);
      if (!isFree(px, pz)) continue;
      stones.push({
        x: round(px, 3),
        z: round(pz, 3),
        yaw: Math.round(random() * 360),
        scale: round(k === 0 ? 0.06 + random() * 0.07 : 0.035 + random() * 0.04, 3),
        variant: Math.floor(random() * 8),
      });
    }
  }
  return { clods, stones };
}

/**
 * The stones of `scatterSoil` as one mesh, in the kerb's material (no draw of their own at any
 * stage): their colours are multipliers of the kerb's colour.
 */
export function stonesMesh(plot, options = {}) {
  const o = optionsOf(options);
  const { stones } = scatterSoil(plot, options);
  const top = multiplierTo(o.stone.top, o.kerbColor);
  const foot = multiplierTo(o.stone.foot, o.kerbColor);
  const lumps = [0, 1, 2].map((k) => lumpMesh(93 + k, top, foot));
  const mesh = newMesh();
  for (const stone of stones) {
    const lump = lumps[stone.variant % lumps.length];
    // A lump is 0.1 m of radius at scale 1; a stone's scale is its radius.
    const scale = stone.scale / 0.1;
    const angle = (stone.yaw * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const first = mesh.positions.length / 3;
    for (let i = 0; i < lump.positions.length; i += 3) {
      const [x, y, z] = lump.positions.slice(i, i + 3);
      const [nx, ny, nz] = lump.normals.slice(i, i + 3);
      mesh.positions.push(
        stone.x + (x * cos + z * sin) * scale,
        y * scale * 0.9 - 0.008,
        stone.z + (z * cos - x * sin) * scale,
      );
      mesh.normals.push(nx * cos + nz * sin, ny, nz * cos - nx * sin);
    }
    mesh.colors.push(...lump.colors);
    for (const index of lump.indices) mesh.indices.push(first + index);
  }
  return mesh;
}

// ---------------------------------------------------------------------------------------------
// The kerb
// ---------------------------------------------------------------------------------------------

/** A laid stone from (x0, z0) to (x1, z1), `top` high, its upper edges cut by `chamfer`. */
function pushStone(mesh, [x0, z0, x1, z1], top, tone, chamfer) {
  const c = chamfer;
  const y0 = -0.01; // sunk a little: no light under a stone
  const y1 = top - c;
  const s = Math.SQRT1_2;
  const grey = (shade) => [tone * shade, tone * shade, tone * shade];
  pushQuad(
    mesh,
    [
      [x0 + c, top, z0 + c],
      [x0 + c, top, z1 - c],
      [x1 - c, top, z1 - c],
      [x1 - c, top, z0 + c],
    ],
    [0, 1, 0],
    grey(1),
  );
  // Each side: its wall, a little in the shade, and its cut edge, which catches the light.
  for (const [wall, normal] of [
    [
      [
        [x0, z1],
        [x1, z1],
      ],
      [0, 1],
    ],
    [
      [
        [x1, z0],
        [x0, z0],
      ],
      [0, -1],
    ],
    [
      [
        [x1, z1],
        [x1, z0],
      ],
      [1, 0],
    ],
    [
      [
        [x0, z0],
        [x0, z1],
      ],
      [-1, 0],
    ],
  ]) {
    const [[ax, az], [bx, bz]] = wall;
    const [nx, nz] = normal;
    // The same two corners, drawn in by the cut where the top begins.
    const inset = ([x, z]) => [
      x + (x === x0 ? c : x === x1 ? -c : 0),
      z + (z === z0 ? c : z === z1 ? -c : 0),
    ];
    const [cx, cz] = inset([ax, az]);
    const [dx, dz] = inset([bx, bz]);
    pushQuad(
      mesh,
      [
        [ax, y0, az],
        [bx, y0, bz],
        [bx, y1, bz],
        [ax, y1, az],
      ],
      [nx, 0, nz],
      grey(0.94),
    );
    pushQuad(
      mesh,
      [
        [ax, y1, az],
        [bx, y1, bz],
        [dx, top, dz],
        [cx, top, cz],
      ],
      [nx * s, s, nz * s],
      grey(1.03),
    );
  }
}

/**
 * The kerb around a square plot as laid stones: each a block with its upper edges cut, a little
 * its own height and tone, a thin dark joint between two, a larger stone at each corner.
 * `plot.border`: `{ w, h }`. Colours are multipliers of the kerb's own colour.
 */
export function kerbMesh(plot, options = {}) {
  const o = optionsOf(options).kerb;
  const random = seeded(19);
  const H = plot.half;
  const w = plot.border.w;
  const h = plot.border.h;
  const mesh = newMesh();
  const g = o.gap / 2;
  // What shows in the joints: a bed a little lower and darker than the stones, all around.
  const bedTop = h - o.chamfer - 0.004;
  const m = 0.004;
  for (const [x0, z0, x1, z1] of [
    [-H + m, H - w + m, H - m, H - m],
    [-H + m, -H + m, H - m, -H + w - m],
    [H - w + m, -H + w - m, H - m, H - w + m],
    [-H + m, -H + w - m, -H + w - m, H - w + m],
  ]) {
    const joint = [o.joint, o.joint, o.joint];
    pushQuad(
      mesh,
      [
        [x0, bedTop, z0],
        [x0, bedTop, z1],
        [x1, bedTop, z1],
        [x1, bedTop, z0],
      ],
      [0, 1, 0],
      joint,
    );
    const corners = [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ];
    corners.forEach(([x, z], k) => {
      const [x2, z2] = corners[(k + 1) % 4];
      const normal = [
        x === x2 ? Math.sign(x + x2 - (x0 + x1)) : 0,
        0,
        z === z2 ? Math.sign(z + z2 - (z0 + z1)) : 0,
      ];
      pushQuad(
        mesh,
        [
          [x, -0.01, z],
          [x2, -0.01, z2],
          [x2, bedTop, z2],
          [x, bedTop, z],
        ],
        normal,
        joint.map((v) => v * 0.9),
      );
    });
  }
  // Four corner stones, a little larger and higher.
  const lap = 0.03;
  for (const [sx, sz] of [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ]) {
    const x0 = sx > 0 ? H - w - lap : -H;
    const x1 = sx > 0 ? H : -H + w + lap;
    const z0 = sz > 0 ? H - w - lap : -H;
    const z1 = sz > 0 ? H : -H + w + lap;
    pushStone(
      mesh,
      [x0 + g, z0 + g, x1 - g, z1 - g],
      h + o.rise * 1.6,
      1 - o.tone * 0.3,
      o.chamfer,
    );
  }
  // The four runs between them.
  const run0 = -H + w + lap;
  const run1 = H - w - lap;
  const count = Math.round((run1 - run0) / o.stone);
  for (const side of [0, 1, 2, 3]) {
    // Stones of unequal lengths: the cuts wander around an even spacing.
    const cuts = [run0];
    for (let k = 1; k < count; k += 1)
      cuts.push(run0 + ((run1 - run0) * (k + (random() - 0.5) * 0.36)) / count);
    cuts.push(run1);
    for (let k = 0; k + 1 < cuts.length; k += 1) {
      const top = h + (random() - 0.5) * 2 * o.rise;
      const tone = 1 - o.tone + random() * o.tone;
      const a = cuts[k] + g;
      const b = cuts[k + 1] - g;
      const box =
        side === 0
          ? [a, H - w, b, H]
          : side === 1
            ? [a, -H, b, -H + w]
            : side === 2
              ? [H - w, a, H, b]
              : [-H, a, -H + w, b];
      pushStone(mesh, box, top, tone, o.chamfer);
    }
  }
  return mesh;
}
