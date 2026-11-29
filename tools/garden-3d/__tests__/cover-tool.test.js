/**
 * The ground cover of a garden (tools/garden-3d/lib/cover.mjs): where the tufts, the wild flowers
 * and the pebbles go. Called in a separate Node process, as the other tests of the tool.
 */
/* global __dirname -- Jest runs this file as CommonJS */
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');

const TOOL = join(__dirname, '..');

function inTool(body) {
  const script = `import * as cover from ${JSON.stringify(join(TOOL, 'lib', 'cover.mjs'))};
    import { readFileSync } from 'node:fs';
    const layoutOf = (level) => JSON.parse(readFileSync(${JSON.stringify(join(TOOL, 'source'))} + '/level-' + level + '/layout.json', 'utf8'));
    const SQUARE = [[-4, -4], [4, -4], [4, 4], [-4, 4]];
    const garden = (more = {}) => ({
      lawns: [{ element: 'bed-1', points: SQUARE, y: 0, h: 0.02 }],
      shapes: [], items: [], plot: { shape: 'square', half: 9, margin: 0.5 }, ...more });
    try { const value = await (async () => { ${body} })();
      console.log(JSON.stringify({ ok: value })); }
    catch (e) { console.log(JSON.stringify({ error: e.message })); }`;
  const run = spawnSync('node', ['--input-type=module', '-e', script], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (run.status !== 0) throw new Error(run.stderr);
  return JSON.parse(run.stdout);
}

describe('scatterCover', () => {
  it('gives the same cover for the same garden, and another for another seed', () => {
    const { ok } = inTool(`
      const a = cover.scatterCover(garden(), { seed: 3 });
      const b = cover.scatterCover(garden(), { seed: 3 });
      const c = cover.scatterCover(garden(), { seed: 4 });
      return [JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(c), a.length > 50];`);
    expect(ok).toEqual([true, false, true]);
  });

  it('puts grass and flowers on the lawn only, standing on it, with the step of the lawn', () => {
    const { ok } = inTool(`
      const all = cover.scatterCover(garden(), { seed: 1 });
      const green = all.filter((c) => c.kind === 'tuft' || c.kind === 'flower');
      return {
        kinds: [...new Set(all.map((c) => c.kind))].sort(),
        onLawn: green.every((c) => Math.abs(c.x) < 4 && Math.abs(c.z) < 4 && c.y === 0.02),
        withLawn: green.every((c) => c.element === 'bed-1' && c.until === null),
        tufts: green.filter((c) => c.kind === 'tuft').length,
        flowers: green.filter((c) => c.kind === 'flower').length,
      };`);
    expect(ok.kinds).toEqual(['bloom', 'flower', 'pebble', 'straw', 'tuft']);
    expect(ok.onLawn).toBe(true);
    expect(ok.withLawn).toBe(true);
    expect(ok.tufts).toBeGreaterThan(40);
    expect(ok.flowers).toBeGreaterThan(3);
    expect(ok.flowers).toBeLessThan(ok.tufts / 3);
  });

  it('keeps the full bloom for the last step', () => {
    const { ok } = inTool(`
      const bloom = cover.scatterCover(garden(), { seed: 1 }).filter((c) => c.kind === 'bloom');
      return [bloom.length > 15, bloom.every((c) => c.element === 'full-bloom')];`);
    expect(ok).toEqual([true, true]);
  });

  it('leaves the paths, the water and the foot of what is planted or built free', () => {
    const { ok } = inTool(`
      const path = { kind: 'poly', points: [[-9, -0.6], [9, -0.6], [9, 0.6], [-9, 0.6]], y: 0, h: 0.045 };
      const pool = { kind: 'cyl', at: [2.5, 0, 2.5], r: 1, h: 0.1 };
      const tree = { role: 'tree.round', x: -2, z: -2, size: { h: 3 } };
      const bench = { role: 'bench', x: -2, z: 2.5, size: { w: 1.4 } };
      const fence = { role: 'fence', line: { from: [-4, 3.4], to: [4, 3.4] }, size: { h: 0.8 } };
      const all = cover.scatterCover(garden({ shapes: [path, pool], items: [tree, bench, fence] }), { seed: 1 });
      return {
        some: all.length > 30,
        onPath: all.filter((c) => Math.abs(c.z) < 0.6).length,
        inPool: all.filter((c) => Math.hypot(c.x - 2.5, c.z - 2.5) < 1).length,
        atTree: all.filter((c) => Math.hypot(c.x + 2, c.z + 2) < 0.3).length,
        underBench: all.filter((c) => Math.hypot(c.x + 2, c.z - 2.5) < 0.8).length,
        onFence: all.filter((c) => Math.abs(c.z - 3.4) < 0.45 && Math.abs(c.x) < 4).length,
      };`);
    expect(ok).toEqual({ some: true, onPath: 0, inPool: 0, atTree: 0, underBench: 0, onFence: 0 });
  });

  it('does not plant the lower lawn under a terrace', () => {
    const { ok } = inTool(`
      const low = { element: 'bed-1', points: SQUARE, y: 0, h: 0.02 };
      const high = { element: 'bed-2', points: [[-2, -2], [2, -2], [2, 2], [-2, 2]], y: 1, h: 0.02 };
      const all = cover.scatterCover(garden({ lawns: [low, high] }), { seed: 1 }).filter((c) => c.kind === 'tuft');
      const inside = all.filter((c) => Math.abs(c.x) < 1.9 && Math.abs(c.z) < 1.9);
      return [inside.length > 3, inside.every((c) => c.y === 1.02 && c.element === 'bed-2')];`);
    expect(ok).toEqual([true, true]);
  });

  it('strews the bare earth with pebbles and straw; those a lawn will cover leave with it', () => {
    const { ok } = inTool(`
      const all = cover.scatterCover(garden(), { seed: 1 }).filter((c) => c.kind === 'pebble' || c.kind === 'straw');
      const under = all.filter((c) => Math.abs(c.x) < 3.9 && Math.abs(c.z) < 3.9);
      const beside = all.filter((c) => Math.abs(c.x) > 4.2 || Math.abs(c.z) > 4.2);
      return [under.length > 3, under.every((c) => c.until === 'bed-1' && c.element === null),
        beside.length > 10, beside.every((c) => c.until === null && c.y === 0),
        all.every((c) => Math.abs(c.x) < 8.5 && Math.abs(c.z) < 8.5)];`);
    expect(ok).toEqual([true, true, true, true, true]);
  });

  it('stays on a round plot', () => {
    const { ok } = inTool(`
      const all = cover.scatterCover(garden({ lawns: [], plot: { shape: 'round', half: 9, margin: 0.5 } }), { seed: 2 });
      return [all.length > 20, all.every((c) => Math.hypot(c.x, c.z) < 8.5)];`);
    expect(ok).toEqual([true, true]);
  });
});

describe.each([2, 3, 4, 5, 6, 7])('the cover of the garden of level %i', (level) => {
  it('is a few hundred small things, none where it should not be', () => {
    const { ok, error } = inTool(`
      const layout = layoutOf(${level});
      const input = cover.coverInputOf(layout);
      const all = cover.scatterCover(input, { seed: ${level}, ...(layout.cover?.scatter ?? {}) });
      const ids = new Set(layout.catalogue.map((e) => e.id));
      const water = layout.neutral.filter((s) => s.water).map(cover.footprintOf).filter(Boolean);
      return {
        count: all.length,
        knownSteps: all.every((c) => (c.element === null || ids.has(c.element)) && (c.until === null || ids.has(c.until))),
        // An island's lawn stands above the water around it: only what is at the water's height counts.
        inWater: all.filter((c) => water.some((w) => w.covers(c.x, c.z, 0) && c.y <= w.top + 0.001)).length,
      };`);
    expect(error).toBeUndefined();
    expect(ok.count).toBeGreaterThan(150);
    expect(ok.count).toBeLessThan(1400);
    expect(ok.knownSteps).toBe(true);
    expect(ok.inWater).toBe(0);
  });
});
