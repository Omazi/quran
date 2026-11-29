/**
 * The layers of the garden kept mounted while the pages are flicked (steady-layers.ts, D69): a
 * few native image views per frame, the nearest first; kept until the pages rest; within the
 * budget of D66.
 */
import { stepLayers, withinBudget, type SteadyPlan } from '../stage/steady-layers';

/** Five layers on five pages of the story: `a` on page 0 … `e` on page 4, three pictures each. */
type Key = 'a' | 'b' | 'c' | 'd' | 'e';
const PAGE: Record<Key, number> = { a: 0, b: 1, c: 2, d: 3, e: 4 };
const ASSETS: Record<Key, number[]> = {
  a: [1, 2, 3],
  b: [4, 5, 6],
  c: [7, 8, 9],
  d: [10, 11, 12],
  e: [13, 14, 15],
};

function plan(scene: number, keep = 12): SteadyPlan<Key> {
  return {
    assetsOf: (key) => ASSETS[key],
    distanceOf: (key) => Math.abs(PAGE[key] - scene),
    perFrame: 3,
    keep,
    releaseAfterMs: 1000,
  };
}

describe('stepLayers', () => {
  it('mounts one garden per frame, the nearest to the scene first', () => {
    const wanted: Key[] = ['a', 'b', 'c', 'd'];
    let mounted: readonly Key[] = ['a'];
    const frames: (readonly Key[])[] = [];
    for (let frame = 0; frame < 4; frame += 1) {
      mounted = stepLayers(mounted, wanted, 0, plan(0));
      frames.push(mounted);
    }
    expect(frames).toEqual([
      ['a', 'b'],
      ['a', 'b', 'c'],
      ['a', 'b', 'c', 'd'],
      ['a', 'b', 'c', 'd'],
    ]);
  });

  it('keeps what the scene left behind while the pages move, within the budget', () => {
    expect(stepLayers(['a', 'b', 'c'], ['c'], 400, plan(2))).toEqual(['a', 'b', 'c']);
  });

  it('lets it go once the pages rest, the farthest first, one garden per frame', () => {
    const first = stepLayers(['a', 'b', 'c'], ['c'], 1000, plan(2));
    expect(first).toEqual(['b', 'c']);
    expect(stepLayers(first, ['c'], 1050, plan(2))).toEqual(['c']);
  });

  it('makes room within the budget for what the scene needs next', () => {
    // Twelve pictures kept: `e` comes as the farthest kept garden, `a`, goes, never thirteen.
    expect(stepLayers(['a', 'b', 'c', 'd'], ['d', 'e'], 0, plan(4))).toEqual(['b', 'c', 'd', 'e']);
    // With a budget of nine, two must go first: `e` waits a frame.
    const next = stepLayers(['a', 'b', 'c', 'd'], ['d', 'e'], 0, plan(4, 9));
    expect(next).toEqual(['b', 'c', 'd']);
    expect(stepLayers(next, ['d', 'e'], 50, plan(4, 9))).toEqual(['c', 'd', 'e']);
  });

  it('always mounts what the scene needs, even past the budget', () => {
    const wanted: Key[] = ['a', 'b', 'c', 'd', 'e'];
    let mounted: readonly Key[] = [];
    for (let frame = 0; frame < 5; frame += 1) mounted = stepLayers(mounted, wanted, 0, plan(0));
    expect([...mounted].sort()).toEqual(wanted);
  });
});

describe('withinBudget', () => {
  it('lets go at once what the scene does not need, the farthest first, when the budget shrinks', () => {
    expect(withinBudget(['a', 'b', 'c', 'd'], ['d'], plan(3, 6))).toEqual(['c', 'd']);
  });

  it('never lets go what the scene needs', () => {
    expect(withinBudget(['a', 'b', 'c'], ['a', 'b', 'c'], plan(0, 3))).toEqual(['a', 'b', 'c']);
  });
});
