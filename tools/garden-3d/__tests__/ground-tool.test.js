/**
 * What the level-1 plot lays underfoot, and the rule of the first tree (tools/garden-3d/lib/
 * ground.mjs, D116): a thing stands on the ground that was there when it came. Called in a
 * separate Node process, as the other tests of the tool.
 */
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');

const TOOL = join(__dirname, '..');

function inTool(body) {
  const script = `import * as ground from ${JSON.stringify(join(TOOL, 'lib', 'ground.mjs'))};
    import { readFileSync } from 'node:fs';
    const layout = JSON.parse(readFileSync(${JSON.stringify(join(TOOL, 'source', 'layout.json'))}, 'utf8'));
    const plot = layout.plot;
    /** The catalogue with the elements of 'ids' moved to the hizb given, the others in order. */
    const catalogueOf = (order) => {
      const rest = layout.catalogue.map((e) => e.id).filter((id) => !order.includes(id));
      const ids = [rest[0], ...order, ...rest.slice(1)];
      return ids.map((id, k) => ({ ...layout.catalogue.find((e) => e.id === id), hizb: k + 1 }));
    };
    const unlockedAt = (catalogue, count) => { const set = new Set(catalogue.filter((e) => e.hizb <= count).map((e) => e.id)); return (id) => set.has(id); };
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

describe('the ground of the level-1 plot (groundHeight)', () => {
  it('is the bare earth until something is laid', () => {
    const ok = inTool(`
      const none = () => false;
      return [[0, 0], [1, 5], [3, -3], [5, 5], [8.9, 8.9]].map(([x, z]) => ground.groundHeight(plot, x, z, none));`);
    expect(ok).toEqual([0, 0, 0, 0, 0]);
  });

  it('is the paving on the walks and the plaza, the lawn in a bed, each once it is there', () => {
    const ok = inTool(`
      const all = () => true;
      const only = (...ids) => (id) => ids.includes(id);
      return {
        walk: ground.groundHeight(plot, 1, 5, all),
        plaza: ground.groundHeight(plot, 2, 2, all),
        lawn: ground.groundHeight(plot, 3, -3, all),
        beyondBeds: ground.groundHeight(plot, 8.6, 8.6, all),
        betweenWalkAndBed: ground.groundHeight(plot, 1.6, 5, all),
        lawnWithoutBed: ground.groundHeight(plot, 3, -3, only('paving', 'bed-2', 'bed-3', 'bed-4')),
        lawnOfBed1: ground.groundHeight(plot, 3, -3, only('bed-1')),
        walkWithoutPaving: ground.groundHeight(plot, 1, 5, only('bed-1', 'bed-2', 'bed-3', 'bed-4')),
      };`);
    expect(ok).toEqual({
      walk: 0.08,
      plaza: 0.08,
      lawn: 0.062,
      beyondBeds: 0,
      betweenWalkAndBed: 0,
      lawnWithoutBed: 0,
      lawnOfBed1: 0.062,
      walkWithoutPaving: 0,
    });
  });
});

describe('a thing stands on the ground that was there when it came (standingHeight)', () => {
  it('keeps the first tree in the earth when its bed is laid around it', () => {
    const ok = inTool(`
      // The order of D116: the tree at hizb 2, its bed at hizb 3.
      const catalogue = catalogueOf(['tree-1', 'bed-1', 'paving', 'bed-2']);
      const tree = layout.items.find((item) => item.element === 'tree-1');
      return [2, 3, 4, 5, 60].map((count) => ({
        tree: ground.standingHeight(plot, catalogue, tree, unlockedAt(catalogue, count)),
        ground: ground.groundHeight(plot, tree.x, tree.z, unlockedAt(catalogue, count)),
      }));`);
    expect(ok).toEqual([
      { tree: 0, ground: 0 },
      { tree: 0, ground: 0.062 },
      { tree: 0, ground: 0.062 },
      { tree: 0, ground: 0.062 },
      { tree: 0, ground: 0.062 },
    ]);
  });

  it('stands what comes after its bed, or with it, on the bed', () => {
    const ok = inTool(`
      const catalogue = catalogueOf(['tree-1', 'bed-1', 'paving', 'bed-2']);
      const has = unlockedAt(catalogue, 60);
      const hizbOf = (id) => catalogue.find((e) => e.id === id).hizb;
      const bedAt = (x, z) => Object.entries(plot.beds).find(([, [sx, sz]]) => sx === Math.sign(x) && sz === Math.sign(z))[0];
      // In a bed, and not on the corner of it the plaza's paving covers.
      const inBed = (item) => Math.min(Math.abs(item.x), Math.abs(item.z)) >= plot.bed.from && Math.max(Math.abs(item.x), Math.abs(item.z)) <= plot.bed.to
        && Math.max(Math.abs(item.x), Math.abs(item.z)) >= plot.walk.plaza;
      const planted = layout.items.filter((item) => item.x !== undefined && inBed(item));
      const after = planted.filter((item) => hizbOf(item.element) >= hizbOf(bedAt(item.x, item.z)));
      const before = planted.filter((item) => hizbOf(item.element) < hizbOf(bedAt(item.x, item.z)));
      return {
        after: after.length,
        afterOnLawn: after.every((item) => ground.standingHeight(plot, catalogue, item, has) === 0.062),
        before: before.map((item) => item.element).sort(),
        beforeInEarth: before.every((item) => ground.standingHeight(plot, catalogue, item, has) === 0),
      };`);
    expect(ok.after).toBeGreaterThan(20);
    expect(ok.afterOnLawn).toBe(true);
    // The only thing that comes before the bed it stands in: the first tree.
    expect(ok.before).toEqual(['tree-1']);
    expect(ok.beforeInEarth).toBe(true);
  });

  it('changes nothing of the gardens baked so far: there, the ground always came first', () => {
    const ok = inTool(`
      // The order shipped until D116: paving, bed-1, bed-2, then the first tree.
      const catalogue = catalogueOf(['paving', 'bed-1', 'bed-2', 'tree-1']);
      let moved = 0, seen = 0;
      for (let count = 0; count <= 60; count += 1) {
        const has = unlockedAt(catalogue, count);
        for (const item of layout.items) {
          if (item.x === undefined || !has(item.element)) continue;
          seen += 1;
          if (ground.standingHeight(plot, catalogue, item, has) !== ground.groundHeight(plot, item.x, item.z, has)) moved += 1;
        }
      }
      return { seen: seen > 1000, moved, order: catalogue.slice(0, 5).map((e) => e.id) };`);
    expect(ok).toEqual({
      seen: true,
      moved: 0,
      order: ['channels', 'paving', 'bed-1', 'bed-2', 'tree-1'],
    });
  });

  it('refuses an element the catalogue does not know', () => {
    expect(() =>
      inTool(
        `return ground.standingHeight(plot, layout.catalogue, { element: 'tree-99', x: 3, z: 3 }, () => true);`,
      ),
    ).toThrow(/tree-99/);
  });
});
