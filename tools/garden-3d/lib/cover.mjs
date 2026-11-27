/**
 * The ground cover of a garden: where the tufts of grass, the wild flowers and the pebbles go.
 * A lawn that is one flat colour reads as a board; a few hundred small things scattered on it,
 * drawn by instancing, make it a meadow. The places are computed here, once per garden, from its
 * layout alone: always the same for the same layout, so that every stage and every bake agree.
 *
 * - `tuft`: grass on a lawn, with the lawn's own step (the lawn arrives with its grass);
 * - `flower`: a few wild flowers among the tufts, with the lawn's step; they fade in a drought;
 * - `bloom`: many more flowers on every lawn, with the last step (the full bloom);
 * - `pebble` and `straw`: stones and dry stalks on the bare earth, from the start; those a lawn
 *   will cover leave when it arrives.
 *
 * Nothing is placed under a path, in the water, under a building or at the foot of a plant.
 *
 * Pure: no three.js, no browser. Used by the bake page and tested under Node.
 */

/** A small seeded generator (mulberry32): the same numbers for the same seed, everywhere. */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function insidePolygon(x, z, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** The distance from a point to the outline of a polygon. */
export function distanceToOutline(x, z, points) {
  let best = Infinity;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    best = Math.min(best, distanceToSegment(x, z, points[j], points[i]));
  }
  return best;
}

function distanceToSegment(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const length = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}

const turned = (x, z, degrees) => {
  const a = (degrees * Math.PI) / 180;
  return [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
};

/**
 * What a shape of the ground covers, seen from above: `covers(x, z, margin)`, and `top`, the
 * height of its upper face. Null for a shape that covers nothing (a sheet of falling water, the
 * light of a lantern on the ground).
 */
export function footprintOf(shape) {
  const [x0, y0, z0] = shape.at ?? [0, 0, 0];
  switch (shape.kind) {
    case 'poly': {
      const points = shape.points;
      return {
        top: (shape.y ?? 0) + (shape.h ?? 0.02),
        covers: (x, z, margin = 0) =>
          insidePolygon(x, z, points) || distanceToOutline(x, z, points) < margin,
      };
    }
    case 'box': {
      const [w, h, d] = shape.size;
      return {
        top: y0 + h,
        covers: (x, z, margin = 0) => {
          const [lx, lz] = turned(x - x0, z - z0, shape.yaw ?? 0);
          return Math.abs(lx) < w / 2 + margin && Math.abs(lz) < d / 2 + margin;
        },
      };
    }
    case 'cyl':
      return {
        top: y0 + shape.h,
        covers: (x, z, margin = 0) =>
          Math.hypot(x - x0, z - z0) < Math.max(shape.r, shape.r2 ?? shape.r) + margin,
      };
    case 'disc':
      return {
        top: y0,
        covers: (x, z, margin = 0) => Math.hypot(x - x0, z - z0) < shape.r + margin,
      };
    case 'ring':
      return {
        top: y0 + shape.h,
        covers: (x, z, margin = 0) => {
          const r = Math.hypot(x - x0, z - z0);
          return r > shape.r1 - margin && r < shape.r2 + margin;
        },
      };
    case 'mound': {
      const [rx, ry, rz] = shape.r;
      return {
        top: y0 + ry,
        covers: (x, z, margin = 0) => {
          const [lx, lz] = turned(x - x0, z - z0, shape.yaw ?? 0);
          return (lx / (rx + margin)) ** 2 + (lz / (rz + margin)) ** 2 < 1;
        },
      };
    }
    default:
      return null;
  }
}

/** How much room a placed model keeps free around its foot, in metres. */
function roomOf(item) {
  const size = item.size ?? {};
  if (/^tree\./.test(item.role)) return 0.32;
  if (/^(flowers|roses|grass|bush|plant|reeds|petals|lily)/.test(item.role)) return 0.28;
  return (size.w ?? size.wmax ?? size.h ?? 1) / 2 + 0.15;
}

const DEFAULTS = {
  /** Metres between tufts, before the jitter. */
  tuftEvery: 0.6,
  /** The share of the places kept where the grass is thinnest. */
  thin: 0.22,
  /** The share of the places that hold a wild flower instead of a tuft (more in a drift). */
  flowerShare: 0.07,
  bloomEvery: 0.85,
  pebbleEvery: 1.5,
  /** The share of the pebbles' places that hold something. */
  pebbleShare: 0.55,
  /** Kept free along the outline of a lawn. */
  edge: 0.16,
};

/**
 * The cover of a garden described by its lawns (`{ element, points, top }`), what else lies on
 * its ground (`shapes`, as the layout's `neutral`, lawns excluded), its models (`items`) and its
 * plot (`{ shape, half, margin }`). `options`: the densities above, `seed`, and how many variants
 * of each kind exist (`variants`).
 */
export function scatterCover({ lawns, shapes, items, plot }, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const variants = {
    tuft: 2,
    flower: 3,
    bloom: 3,
    pebble: 1,
    straw: 1,
    ...(options.variants ?? {}),
  };
  const random = seeded(o.seed ?? 1);
  const prints = shapes.map(footprintOf).filter((print) => print !== null);
  const lawnPrints = lawns.map((lawn) => ({ lawn, print: footprintOf({ kind: 'poly', ...lawn }) }));
  const points = items
    .filter((item) => item.x !== undefined)
    .map((item) => ({ item, room: roomOf(item) }));
  const lines = items.filter((item) => item.line !== undefined);
  const reach = plot.half - (plot.margin ?? 0.45);
  const onPlot = (x, z) =>
    plot.shape === 'round' ? Math.hypot(x, z) < reach : Math.abs(x) < reach && Math.abs(z) < reach;
  const nearModel = (x, z, extra = 0) =>
    points.some(({ item, room }) => Math.hypot(x - item.x, z - item.z) < room + extra) ||
    lines.some((item) => distanceToSegment(x, z, item.line.from, item.line.to) < 0.5 + extra);
  /** Whether anything lies on the ground at this place, at `top` or above. */
  const isCovered = (x, z, top, margin) =>
    prints.some((print) => print.top >= top - 1e-4 && print.covers(x, z, margin));
  const out = [];
  /** `tone` (0 to 1) picks the variant where neighbours should match (a drift of one colour). */
  const add = (kind, x, y, z, element, until, scale, tone) => {
    const loose = random();
    const variant =
      tone === undefined || loose < 0.2
        ? Math.floor(loose * 5 * variants[kind]) % variants[kind]
        : Math.min(variants[kind] - 1, Math.floor(tone * variants[kind]));
    out.push({
      kind,
      variant,
      element,
      until,
      x: Math.round(x * 1000) / 1000,
      y: Math.round(y * 1000) / 1000,
      z: Math.round(z * 1000) / 1000,
      yaw: Math.round(random() * 360),
      scale: Math.round(scale * 100) / 100,
    });
  };
  /** The places of a jittered grid of `step` metres over the plot, in a fixed order. */
  const grid = (step, visit) => {
    for (let gx = -plot.half; gx < plot.half; gx += step) {
      for (let gz = -plot.half; gz < plot.half; gz += step) {
        const x = gx + random() * step;
        const z = gz + random() * step;
        const pick = random();
        const size = random();
        const chance = random();
        if (onPlot(x, z)) visit(x, z, pick, size, chance);
      }
    }
  };
  /**
   * Slow waves over the plot, 0 to 1: grass grows in patches and flowers in drifts, as they do,
   * rather than evenly. `k` picks one of three unrelated fields.
   */
  const phases = Array.from({ length: 9 }, () => random() * Math.PI * 2);
  const field = (x, z, k) => {
    const [a, b, c] = [phases[k * 3], phases[k * 3 + 1], phases[k * 3 + 2]];
    const wave =
      Math.sin(x * 0.62 + a) * Math.sin(z * 0.54 + b) +
      0.6 * Math.sin((x + z) * 0.93 + c) * Math.sin((x - z) * 0.71 + a + b);
    return Math.min(1, Math.max(0, 0.5 + wave * 0.42));
  };
  /** The highest lawn at a place that nothing covers there, if any. */
  const lawnAt = (x, z) => {
    let found = null;
    for (const entry of lawnPrints) {
      if (!insidePolygon(x, z, entry.lawn.points)) continue;
      if (distanceToOutline(x, z, entry.lawn.points) < o.edge) continue;
      if (found === null || entry.print.top > found.print.top) found = entry;
    }
    if (found === null) return null;
    const top = found.print.top;
    const higherLawn = lawnPrints.some(
      (other) => other !== found && other.print.top > top && other.print.covers(x, z, 0.1),
    );
    return higherLawn || isCovered(x, z, top, 0.14) ? null : found.lawn;
  };

  grid(o.tuftEvery, (x, z, pick, size, chance) => {
    const lawn = lawnAt(x, z);
    if (lawn === null || nearModel(x, z)) return;
    const top = lawn.top ?? (lawn.y ?? 0) + (lawn.h ?? 0.02);
    // Thick where the grass field is high, thin (never bare) where it is low.
    const thick = field(x, z, 0);
    if (chance > o.thin + (1 - o.thin) * thick * thick * (3 - 2 * thick)) return;
    const drift = field(x, z, 1);
    if (pick < (drift > 0.66 ? o.flowerShare * 4 : o.flowerShare * 0.4)) {
      add('flower', x, top, z, lawn.element, null, 0.8 + size * 0.5, field(x, z, 2));
    } else add('tuft', x, top, z, lawn.element, null, 0.65 + size * 0.5 + thick * 0.35);
  });
  grid(o.bloomEvery, (x, z, pick, size) => {
    const lawn = lawnAt(x, z);
    if (lawn === null || nearModel(x, z, 0.05)) return;
    // The full bloom fills the drifts the first flowers drew, and spills around them.
    const drift = field(x, z, 1);
    if (pick > (drift > 0.5 ? 0.95 : 0.22)) return;
    const top = lawn.top ?? (lawn.y ?? 0) + (lawn.h ?? 0.02);
    add(
      'bloom',
      x,
      top,
      z,
      o.bloomElement ?? 'full-bloom',
      null,
      0.85 + size * 0.5,
      field(x, z, 2),
    );
  });
  grid(o.pebbleEvery, (x, z, pick, size) => {
    if (pick > o.pebbleShare || nearModel(x, z, 0.1) || isCovered(x, z, 0.001, 0.2)) return;
    // The bare earth of the plot, at y = 0: what a lawn will cover leaves when the lawn arrives.
    const under = lawnPrints.find((entry) => entry.print.covers(x, z, 0.1));
    const kind = pick < o.pebbleShare * 0.62 ? 'pebble' : 'straw';
    add(kind, x, 0, z, null, under?.lawn.element ?? null, 0.6 + size * 0.9);
  });
  return out;
}

/** What the bake needs of a level's layout (version 2) to scatter its cover. */
export function coverInputOf(layout) {
  const lawns = [];
  const shapes = [];
  for (const shape of layout.neutral ?? []) {
    if (shape.lawn && shape.kind === 'poly') {
      lawns.push({
        element: shape.element ?? null,
        points: shape.points,
        y: shape.y ?? 0,
        h: shape.h ?? 0.02,
      });
    } else shapes.push(shape);
  }
  const plot = {
    shape: layout.plot.shape,
    half: layout.plot.half,
    margin: layout.plot.border ? layout.plot.border.w + 0.25 : 0.45,
  };
  return { lawns, shapes, items: layout.items ?? [], plot };
}
