/**
 * The real soil of the level-1 garden (tools/garden-3d/lib/soil.mjs, D116): a fine computed grain,
 * the earth of the four future beds raked into furrows, trodden paths, clods, stones, a kerb of
 * laid stones. Called in a separate Node process, as the other tests of the tool.
 */
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');

const TOOL = join(__dirname, '..');

function inTool(body) {
  const script = `import * as soil from ${JSON.stringify(join(TOOL, 'lib', 'soil.mjs'))};
    import { readFileSync } from 'node:fs';
    const layout = JSON.parse(readFileSync(${JSON.stringify(join(TOOL, 'source', 'layout.json'))}, 'utf8'));
    const plot = layout.plot;
    const BEDS = Object.keys(plot.beds);
    /** The vertices of a mesh as { x, y, z, n: [..], c: [r, g, b, a], uv }. */
    const vertices = (mesh) => Array.from({ length: mesh.positions.length / 3 }, (_, k) => ({
      x: mesh.positions[k * 3], y: mesh.positions[k * 3 + 1], z: mesh.positions[k * 3 + 2],
      n: mesh.normals.slice(k * 3, k * 3 + 3), c: mesh.colors.slice(k * 4, k * 4 + 4),
      uv: mesh.uvs.slice(k * 2, k * 2 + 2) }));
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
    const deviation = (list) => { const m = mean(list); return Math.sqrt(mean(list.map((v) => (v - m) ** 2))); };
    /** How many triangles of a mesh do not face up (counter-clockwise seen from above). */
    const facingDown = (mesh) => {
      let down = 0;
      const p = mesh.positions;
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const [a, b, c] = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
        const ux = p[b * 3] - p[a * 3], uz = p[b * 3 + 2] - p[a * 3 + 2];
        const vx = p[c * 3] - p[a * 3], vz = p[c * 3 + 2] - p[a * 3 + 2];
        if (uz * vx - ux * vz <= 0) down += 1;
      }
      return down;
    };
    /** How many triangles of a closed shape do not face the way of their vertices' normals. */
    const facingIn = (mesh) => {
      let wrong = 0;
      const p = mesh.positions, n = mesh.normals;
      for (let i = 0; i < mesh.indices.length; i += 3) {
        const [a, b, c] = [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]];
        const u = [0, 1, 2].map((k) => p[b * 3 + k] - p[a * 3 + k]);
        const v = [0, 1, 2].map((k) => p[c * 3 + k] - p[a * 3 + k]);
        const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (face[0] * n[a * 3] + face[1] * n[a * 3 + 1] + face[2] * n[a * 3 + 2] <= 0) wrong += 1;
      }
      return wrong;
    };
    try { const value = await (async () => { ${body} })();
      console.log(JSON.stringify({ ok: value })); }
    catch (e) { console.log(JSON.stringify({ error: e.stack })); }`;
  const run = spawnSync('node', ['--input-type=module', '-e', script], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (run.status !== 0) throw new Error(run.stderr);
  const result = JSON.parse(run.stdout);
  if (result.error !== undefined) throw new Error(result.error);
  return result.ok;
}

describe('the grain of the earth (soilTexture)', () => {
  const texture = inTool(`
    const size = 256;
    const a = soil.soilTexture(size);
    const b = soil.soilTexture(size);
    const at = (x, y, k) => a[(((y + size) % size) * size + ((x + size) % size)) * 4 + k];
    // The step from a pixel to its neighbour, inside the tile and across its edge.
    const step = (x0, x1) => mean(Array.from({ length: size }, (_, y) => Math.abs(at(x0, y, 1) - at(x1, y, 1))));
    const rows = (y0, y1) => mean(Array.from({ length: size }, (_, x) => Math.abs(at(x, y0, 1) - at(x, y1, 1))));
    // The mean of each 32 x 32 block: what the eye would catch of a repeat.
    const blocks = [];
    for (let by = 0; by < size; by += 32) for (let bx = 0; bx < size; bx += 32) {
      let sum = 0;
      for (let y = 0; y < 32; y += 1) for (let x = 0; x < 32; x += 1) sum += at(bx + x, by + y, 1);
      blocks.push(sum / 1024 / 255);
    }
    const greens = Array.from({ length: size * size }, (_, i) => a[i * 4 + 1] / 255);
    return {
      bytes: a.length,
      same: a.every((v, i) => v === b[i]),
      opaque: a.every((v, i) => i % 4 !== 3 || v === 255),
      mean: mean(greens),
      grain: deviation(greens),
      inside: step(100, 101), acrossX: step(size - 1, 0), acrossY: rows(size - 1, 0), insideY: rows(100, 101),
      blocks: deviation(blocks),
      small: soil.soilTexture(64).length,
    };`);

  it('is square, opaque, and the same at every bake', () => {
    expect(texture.bytes).toBe(256 * 256 * 4);
    expect(texture.small).toBe(64 * 64 * 4);
    expect(texture.same).toBe(true);
    expect(texture.opaque).toBe(true);
  });

  it('is near white on average (the material gives the colour) with a grain one can see', () => {
    expect(texture.mean).toBeGreaterThan(0.8);
    expect(texture.mean).toBeLessThan(0.92);
    expect(texture.grain).toBeGreaterThan(0.03);
    expect(texture.grain).toBeLessThan(0.12);
  });

  it('repeats without a seam: the step across an edge is the step inside the tile', () => {
    expect(texture.acrossX).toBeLessThan(texture.inside * 1.5);
    expect(texture.acrossY).toBeLessThan(texture.insideY * 1.5);
  });

  it('holds nothing large: no part of the tile is lighter or darker than another', () => {
    expect(texture.blocks).toBeLessThan(0.02);
  });
});

describe('the top of the plot (groundMesh)', () => {
  const ground = inTool(`
    const mesh = soil.groundMesh(plot);
    const again = soil.groundMesh(plot);
    const all = vertices(mesh);
    const o = soil.SOIL_DEFAULTS;
    const near = (x, z) => all.reduce((best, v) => (Math.hypot(v.x - x, v.z - z) < Math.hypot(best.x - x, best.z - z) ? v : best));
    const tone = (points) => mean(points.map(([x, z]) => lum(near(x, z).c)));
    const H = plot.half, kerb = H - plot.border.w;
    return {
      same: JSON.stringify(mesh) === JSON.stringify(again),
      triangles: mesh.indices.length / 3,
      xs: [Math.min(...all.map((v) => v.x)), Math.max(...all.map((v) => v.x))],
      zs: [Math.min(...all.map((v) => v.z)), Math.max(...all.map((v) => v.z))],
      flat: all.every((v) => v.y === 0 && v.n[0] === 0 && v.n[1] === 1 && v.n[2] === 0),
      down: facingDown(mesh),
      colours: all.every((v) => v.c.slice(0, 3).every((c) => c > 0.2 && c <= 1)),
      neutral: all.every((v) => v.c[3] === soil.FLAT_NONE),
      uv: all.every((v) => Math.abs(v.uv[0] - v.x / o.tile) < 1e-9 && Math.abs(v.uv[1] - v.z / o.tile) < 1e-9),
      tile: o.tile,
      // Trodden paths (where the paving will be laid), fallow corners, the foot of the kerb.
      path: tone([[1, 5], [-1, -6], [5, 1], [-6, -1], [0, 2], [2, 0]]),
      fallow: tone([[8.2, 8.2], [-8.1, 8.1], [8.15, 4], [4, -8.15], [5, 5], [-5, 4]]),
      foot: tone([[kerb - 0.02, 3], [-kerb + 0.02, -5], [4, kerb - 0.02], [-6, -kerb + 0.02]]),
      inFromFoot: tone([[kerb - 0.6, 3], [-kerb + 0.6, -5], [4, kerb - 0.6], [-6, -kerb + 0.6]]),
      shades: new Set(all.map((v) => Math.round(lum(v.c) * 100))).size,
    };`);

  it('covers the whole plot, flat, facing up, the same at every bake', () => {
    expect(ground.same).toBe(true);
    expect(ground.xs).toEqual([-9, 9]);
    expect(ground.zs).toEqual([-9, 9]);
    expect(ground.flat).toBe(true);
    expect(ground.down).toBe(0);
    expect(ground.triangles).toBeGreaterThan(1000);
    expect(ground.triangles).toBeLessThan(6000);
  });

  it('carries its tone in its vertices and repeats the grain every 2.25 m', () => {
    expect(ground.colours).toBe(true);
    expect(ground.tile).toBe(2.25);
    expect(ground.uv).toBe(true);
  });

  it('is never one flat colour: paths trodden paler, the foot of the kerb in its shade', () => {
    expect(ground.shades).toBeGreaterThan(12);
    expect(ground.path).toBeGreaterThan(ground.fallow * 1.05);
    expect(ground.foot).toBeLessThan(ground.inFromFoot * 0.9);
  });

  it('has no furrow to soften: the fourth value of its colours says so', () => {
    expect(ground.neutral).toBe(true);
  });
});

describe('the raked earth of a future bed (tilledMesh)', () => {
  const beds = inTool(`
    const o = soil.SOIL_DEFAULTS;
    return BEDS.map((id) => {
      const [sx, sz] = plot.beds[id];
      const mesh = soil.tilledMesh(plot, id);
      const all = vertices(mesh);
      const axis = soil.furrowAxis(sx, sz);
      const inner = all.filter((v) => {
        const ax = Math.abs(v.x), az = Math.abs(v.z);
        return ax > o.tilled.from + 0.6 && ax < o.tilled.to - 0.6 && az > o.tilled.from + 0.6 && az < o.tilled.to - 0.6;
      });
      // Heights along one line across the furrows and one line along them, through the middle.
      const mid = (o.tilled.from + o.tilled.to) / 2;
      const lineOf = (fixed, free) => {
        const values = [...new Set(all.map((v) => v[fixed]))].sort((a, b) => Math.abs(Math.abs(a) - mid) - Math.abs(Math.abs(b) - mid));
        return inner.filter((v) => v[fixed] === values[0]).sort((a, b) => a[free] - b[free]);
      };
      const across = lineOf(axis, axis === 'x' ? 'z' : 'x');
      const along = lineOf(axis === 'x' ? 'z' : 'x', axis);
      const crests = across.filter((v, k) => k > 0 && k + 1 < across.length && v.y > across[k - 1].y && v.y >= across[k + 1].y).length;
      const high = inner.filter((v) => v.y > 0.03), low = inner.filter((v) => v.y < 0.012);
      // The fourth value of a colour: how light the even tone of the place is.
      const even = (v) => v.c[3];
      const ratio = (v) => even(v) / lum(v.c);
      // Between two vertices the app mixes colours and even tones separately: the even tone a
      // pixel gets is the mean of its vertices'. It must not ripple from a crest to a hollow.
      const steps = [];
      for (let k = 1; k < across.length; k += 1) steps.push(Math.abs(even(across[k]) - even(across[k - 1])));
      const bakedSteps = [];
      for (let k = 1; k < across.length; k += 1) bakedSteps.push(Math.abs(lum(across[k].c) - lum(across[k - 1].c)));
      const rim = all.filter((v) => Math.max(Math.abs(v.x), Math.abs(v.z)) > o.tilled.to + 0.03 || Math.min(Math.abs(v.x), Math.abs(v.z)) < o.tilled.from - 0.03);
      return {
        id, axis,
        same: JSON.stringify(mesh) === JSON.stringify(soil.tilledMesh(plot, id)),
        triangles: mesh.indices.length / 3,
        inQuadrant: all.every((v) => Math.sign(v.x) === sx && Math.sign(v.z) === sz),
        reach: [Math.min(...all.map((v) => Math.min(Math.abs(v.x), Math.abs(v.z)))), Math.max(...all.map((v) => Math.max(Math.abs(v.x), Math.abs(v.z))))],
        top: Math.max(...all.map((v) => v.y)),
        rimTop: Math.max(...rim.map((v) => v.y)),
        down: facingDown(mesh),
        normals: all.every((v) => Math.abs(Math.hypot(...v.n) - 1) < 1e-6 && v.n[1] > 0.5),
        tilts: inner.some((v) => v.n[1] < 0.97),
        acrossRelief: deviation(across.map((v) => v.y)),
        alongRelief: deviation(along.map((v) => v.y)),
        crests,
        span: across.length === 0 ? 0 : Math.abs(across[across.length - 1][axis === 'x' ? 'z' : 'x'] - across[0][axis === 'x' ? 'z' : 'x']),
        crestTone: mean(high.map((v) => lum(v.c))), hollowTone: mean(low.map((v) => lum(v.c))),
        crestRatio: mean(high.map(ratio)), hollowRatio: mean(low.map(ratio)),
        asBaked: deviation(inner.map((v) => lum(v.c))), softened: deviation(inner.map(even)),
        evenStep: mean(steps), bakedStep: mean(bakedSteps),
        named: all.every((v) => v.c[3] >= 1 / 255),
        colours: all.every((v) => v.c.every((c) => c > 0 && c <= 1)),
      };
    });`);

  it.each([0, 1, 2, 3])(
    'bed %# lies in its own quarter, inside the line the gold plan draws',
    (k) => {
      const bed = beds[k];
      expect(bed.same).toBe(true);
      expect(bed.inQuadrant).toBe(true);
      // The gold plan's beds run from 1.99 to 8.02 m (the tokens' firstDropShapes at the slab's
      // size, earth-plan.ts): the raked earth lies inside the line, a hand's width at least.
      expect(bed.reach[0]).toBeGreaterThan(1.99 + 0.15);
      expect(bed.reach[1]).toBeLessThan(8.02 - 0.15);
      expect(bed.down).toBe(0);
      expect(bed.colours).toBe(true);
    },
  );

  it.each([0, 1, 2, 3])('bed %# is real relief, lower than the bed that will cover it', (k) => {
    const bed = beds[k];
    // The bed's box of earth is 6 cm high: nothing of the furrows may show through it.
    expect(bed.top).toBeGreaterThan(0.03);
    expect(bed.top).toBeLessThan(0.055);
    expect(bed.normals).toBe(true);
    expect(bed.tilts).toBe(true);
    // Its rim dips under the ground around it: no edge shows.
    expect(bed.rimTop).toBeLessThan(0);
  });

  it.each([0, 1, 2, 3])('bed %# has furrows every 40 cm, all one way', (k) => {
    const bed = beds[k];
    expect(bed.acrossRelief).toBeGreaterThan(bed.alongRelief * 3);
    expect(bed.crests).toBeGreaterThanOrEqual(Math.floor(bed.span / 0.4) - 1);
    expect(bed.crests).toBeLessThanOrEqual(Math.ceil(bed.span / 0.4) + 1);
  });

  it('turns the furrows from one bed to the next: across the axis, they run the other way', () => {
    const axes = Object.fromEntries(beds.map((bed) => [bed.id, bed.axis]));
    // bed-1 (+x, -z) and bed-4 (-x, +z) face each other across the fountain, as bed-2 and bed-3.
    expect(axes['bed-1']).toBe(axes['bed-4']);
    expect(axes['bed-2']).toBe(axes['bed-3']);
    expect(axes['bed-1']).not.toBe(axes['bed-2']);
  });

  it.each([0, 1, 2, 3])('bed %# dries pale on its crests and stays dark in its hollows', (k) => {
    const bed = beds[k];
    expect(bed.crestTone).toBeGreaterThan(bed.hollowTone * 1.25);
  });

  it.each([0, 1, 2, 3])(
    'bed %# says in each vertex what makes it the even tone of furrows too fine to draw',
    (k) => {
      const bed = beds[k];
      // A crest is darkened to the mean, a hollow lightened: the app fades to it (look-three.ts).
      expect(bed.named).toBe(true);
      expect(bed.crestRatio).toBeLessThan(0.95);
      expect(bed.hollowRatio).toBeGreaterThan(1.1);
      expect(bed.softened).toBeLessThan(bed.asBaked * 0.45);
      // From a vertex to the next across the furrows the even tone barely moves, where the baked
      // colour goes from crest to hollow: softened, nothing of the furrows is left to shimmer.
      expect(bed.evenStep).toBeLessThan(bed.bakedStep * 0.15);
    },
  );

  it('names the hue of the even tone once for the soil: as light as 1, the brown of its furrows', () => {
    const hue = inTool(`
      const hue = soil.evenHue();
      return { hue, lum: lum(hue), rounded: hue.every((v) => Math.round(v * 1e4) / 1e4 === v), again: soil.evenHue() };`);
    expect(hue.lum).toBeCloseTo(1, 3);
    expect(hue.rounded).toBe(true);
    expect(hue.again).toEqual(hue.hue);
    // A warm brown: more red than green, more green than blue, none far from 1.
    expect(hue.hue[0]).toBeGreaterThan(hue.hue[1]);
    expect(hue.hue[1]).toBeGreaterThan(hue.hue[2]);
    expect(hue.hue[0]).toBeLessThan(1.4);
    expect(hue.hue[2]).toBeGreaterThan(0.6);
  });

  it('stays light: a few thousand triangles for the four beds', () => {
    const total = beds.reduce((n, bed) => n + bed.triangles, 0);
    expect(total).toBeGreaterThan(3000);
    expect(total).toBeLessThan(9000);
  });
});

describe('the clods and the stones (scatterSoil, clodMesh, stonesMesh)', () => {
  const scatter = inTool(`
    const o = soil.SOIL_DEFAULTS;
    const a = soil.scatterSoil(plot);
    const inBed = (x, z, margin = 0) => {
      const ax = Math.abs(x), az = Math.abs(z);
      return ax > o.tilled.from - margin && ax < o.tilled.to + margin && az > o.tilled.from - margin && az < o.tilled.to + margin;
    };
    const clod = soil.clodMesh(0);
    const stones = soil.stonesMesh(plot);
    const stoneVertices = Array.from({ length: stones.positions.length / 3 }, (_, k) => stones.positions.slice(k * 3, k * 3 + 3));
    return {
      same: JSON.stringify(a) === JSON.stringify(soil.scatterSoil(plot)),
      perBed: BEDS.map((id) => a.clods.filter((c) => c.element === id).length),
      clodsInTheirBed: a.clods.every((c) => inBed(c.x, c.z) && Math.sign(c.x) === plot.beds[c.element][0] && Math.sign(c.z) === plot.beds[c.element][1]),
      // A clod is 0.115 m high at scale 1 and stands at c.y: never above the lawn (6 cm).
      clodTop: Math.max(...a.clods.map((c) => c.y + soil.CLOD_HEIGHT * c.scale)),
      clodHeight: Math.max(...Array.from({ length: clod.positions.length / 3 }, (_, k) => clod.positions[k * 3 + 1])),
      clodTriangles: clod.indices.length / 3,
      clodWrong: facingIn(clod),
      clodsDiffer: JSON.stringify(soil.clodMesh(0)) !== JSON.stringify(soil.clodMesh(1)),
      stones: a.stones.length,
      stonesOnBeds: a.stones.filter((s) => inBed(s.x, s.z, 0.05)).length,
      stonesOnPaths: a.stones.filter((s) => Math.min(Math.abs(s.x), Math.abs(s.z)) < plot.walk.to || Math.max(Math.abs(s.x), Math.abs(s.z)) < plot.walk.plaza).length,
      stonesOut: a.stones.filter((s) => Math.max(Math.abs(s.x), Math.abs(s.z)) > plot.half - plot.border.w).length,
      stoneSizes: [Math.min(...a.stones.map((s) => s.scale)), Math.max(...a.stones.map((s) => s.scale))],
      meshTriangles: stones.indices.length / 3,
      meshWrong: facingIn(stones),
      meshOnGround: stoneVertices.every(([x, y, z]) => y > -0.06 && y < 0.2 && a.stones.some((s) => Math.hypot(s.x - x, s.z - z) < 0.3)),
      meshColours: stones.colors.every((c) => c > 0 && c <= 1),
    };`);

  it('is the same at every bake', () => {
    expect(scatter.same).toBe(true);
  });

  it('lays twenty clods on each raked bed, each leaving with its bed, none above its lawn', () => {
    expect(scatter.perBed).toEqual([20, 20, 20, 20]);
    expect(scatter.clodsInTheirBed).toBe(true);
    expect(scatter.clodTop).toBeLessThan(0.056);
  });

  it('makes a clod a lump of a few faces, half in the ground', () => {
    expect(scatter.clodTriangles).toBeGreaterThan(8);
    expect(scatter.clodTriangles).toBeLessThanOrEqual(20);
    expect(scatter.clodWrong).toBe(0);
    expect(scatter.clodsDiffer).toBe(true);
    expect(scatter.clodHeight).toBeCloseTo(0.115, 1);
  });

  it('keeps the stones off the beds, off the paths and inside the kerb', () => {
    expect(scatter.stones).toBeGreaterThanOrEqual(16);
    expect(scatter.stones).toBeLessThan(40);
    expect(scatter.stonesOnBeds).toBe(0);
    expect(scatter.stonesOnPaths).toBe(0);
    expect(scatter.stonesOut).toBe(0);
    expect(scatter.stoneSizes[0]).toBeGreaterThan(0.03);
    expect(scatter.stoneSizes[1]).toBeLessThan(0.14);
  });

  it('draws every stone in one mesh, on the ground, facing out', () => {
    expect(scatter.meshTriangles).toBeGreaterThan(scatter.stones * 8);
    expect(scatter.meshTriangles).toBeLessThanOrEqual(scatter.stones * 20);
    expect(scatter.meshWrong).toBe(0);
    expect(scatter.meshOnGround).toBe(true);
    expect(scatter.meshColours).toBe(true);
  });
});

describe('the kerb of laid stones (kerbMesh)', () => {
  const kerb = inTool(`
    const o = soil.SOIL_DEFAULTS.kerb;
    const mesh = soil.kerbMesh(plot);
    const H = plot.half, w = plot.border.w, h = plot.border.h;
    const all = Array.from({ length: mesh.positions.length / 3 }, (_, k) => ({
      x: mesh.positions[k * 3], y: mesh.positions[k * 3 + 1], z: mesh.positions[k * 3 + 2],
      n: mesh.normals.slice(k * 3, k * 3 + 3), c: mesh.colors.slice(k * 4, k * 4 + 4) }));
    // The tops of the stones: flat faces looking up, above the joints' bed.
    const tops = all.filter((v) => v.n[1] === 1 && v.y > h - o.chamfer);
    const heights = [...new Set(tops.map((v) => Math.round(v.y * 1e4) / 1e4))];
    const tones = [...new Set(tops.map((v) => Math.round(v.c[0] * 1000) / 1000))];
    // Along the south side, the gaps between two stones: where no top covers.
    const south = tops.filter((v) => v.z > H - w && Math.abs(v.x) < H - w - 0.1).map((v) => v.x).sort((a, b) => a - b);
    const cuts = [];
    for (let k = 1; k < south.length; k += 1) if (south[k] - south[k - 1] > 0.01 && south[k] - south[k - 1] < 0.2) cuts.push(south[k] - south[k - 1]);
    const lengths = [];
    for (let k = 1; k < south.length; k += 1) if (south[k] - south[k - 1] >= 0.2) lengths.push(south[k] - south[k - 1]);
    return {
      same: JSON.stringify(mesh) === JSON.stringify(soil.kerbMesh(plot)),
      triangles: mesh.indices.length / 3,
      inside: all.every((v) => Math.abs(v.x) <= H + 1e-9 && Math.abs(v.z) <= H + 1e-9),
      onTheEdge: all.every((v) => Math.max(Math.abs(v.x), Math.abs(v.z)) >= H - w - 0.031),
      reachesTheEdge: Math.max(...all.map((v) => v.x)) > H - 0.01 && Math.min(...all.map((v) => v.z)) < -H + 0.01,
      heights: [Math.min(...heights), Math.max(...heights)], kinds: heights.length,
      border: h, rise: o.rise,
      tones: [Math.min(...tones), Math.max(...tones)], toneKinds: tones.length,
      wrong: facingIn(mesh),
      joints: cuts.length, jointWidth: cuts.length ? Math.max(...cuts) : 0,
      stoneLengths: [Math.min(...lengths), Math.max(...lengths)],
      foot: Math.min(...all.map((v) => v.y)),
      colours: all.every((v) => v.c.slice(0, 3).every((c) => c > 0.4 && c <= 1)),
    };`);

  it('runs around the plot, on its edge, the same at every bake', () => {
    expect(kerb.same).toBe(true);
    expect(kerb.inside).toBe(true);
    expect(kerb.onTheEdge).toBe(true);
    expect(kerb.reachesTheEdge).toBe(true);
    expect(kerb.wrong).toBe(0);
    // Sunk a little into the ground, so that no light shows under a stone.
    expect(kerb.foot).toBeLessThan(0);
    expect(kerb.foot).toBeGreaterThan(-0.05);
  });

  it('is made of stones, each a little its own height and tone', () => {
    expect(kerb.kinds).toBeGreaterThan(20);
    expect(kerb.heights[0]).toBeGreaterThan(kerb.border - kerb.rise - 1e-6);
    expect(kerb.heights[1]).toBeLessThan(kerb.border + kerb.rise * 2);
    expect(kerb.toneKinds).toBeGreaterThan(20);
    expect(kerb.tones[0]).toBeGreaterThan(0.88);
    expect(kerb.tones[1]).toBeLessThanOrEqual(1);
    expect(kerb.colours).toBe(true);
  });

  it('lays about eleven stones a side, of unequal lengths, a thin joint between two', () => {
    expect(kerb.joints).toBeGreaterThanOrEqual(9);
    expect(kerb.joints).toBeLessThanOrEqual(13);
    expect(kerb.jointWidth).toBeLessThan(0.09);
    expect(kerb.stoneLengths[0]).toBeGreaterThan(0.8);
    expect(kerb.stoneLengths[1]).toBeLessThan(2.1);
    expect(kerb.stoneLengths[1] - kerb.stoneLengths[0]).toBeGreaterThan(0.1);
  });

  it('stays light', () => {
    expect(kerb.triangles).toBeGreaterThan(400);
    expect(kerb.triangles).toBeLessThan(1200);
  });
});

describe('the fresh earth a bed is planted in (bedSoilMesh)', () => {
  const bed = inTool(`
    const mesh = soil.bedSoilMesh(plot, 'bed-1');
    const all = vertices(mesh);
    const top = all.filter((v) => v.n[1] === 1);
    const ground = soil.groundMesh(plot);
    const earth = mean(vertices(ground).map((v) => lum(v.c)));
    return {
      same: JSON.stringify(mesh) === JSON.stringify(soil.bedSoilMesh(plot, 'bed-1')),
      xs: [Math.min(...all.map((v) => v.x)), Math.max(...all.map((v) => v.x))],
      zs: [Math.min(...all.map((v) => v.z)), Math.max(...all.map((v) => v.z))],
      ys: [Math.min(...all.map((v) => v.y)), Math.max(...all.map((v) => v.y))],
      topFlat: top.length > 20 && top.every((v) => v.y === 0.06),
      sides: all.filter((v) => v.n[1] === 0).length,
      wrong: facingIn(mesh),
      darker: mean(top.map((v) => lum(v.c))) / earth,
      shades: new Set(top.map((v) => Math.round(lum(v.c) * 200))).size,
      grain: top.every((v) => Math.abs(v.uv[0] - v.x / soil.SOIL_DEFAULTS.tile) < 1e-9),
      neutral: all.every((v) => v.c[3] === soil.FLAT_NONE),
    };`);

  it('is the box the bed has always been planted in: 6 cm high, from 1.75 to 8.45 m', () => {
    expect(bed.same).toBe(true);
    expect(bed.xs).toEqual([1.75, 8.45]);
    expect(bed.zs).toEqual([-8.45, -1.75]);
    expect(bed.ys).toEqual([0, 0.06]);
    expect(bed.topFlat).toBe(true);
    expect(bed.sides).toBe(16);
    expect(bed.wrong).toBe(0);
  });

  it('takes the grain of the soil, darker than the bare earth, never one flat brown', () => {
    expect(bed.grain).toBe(true);
    expect(bed.darker).toBeLessThan(0.75);
    expect(bed.darker).toBeGreaterThan(0.3);
    expect(bed.shades).toBeGreaterThan(5);
    expect(bed.neutral).toBe(true);
  });
});
