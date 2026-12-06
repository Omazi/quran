import { GARDEN_CATALOG } from '@/domain/garden';

import { GARDEN_3D } from '../config';
import {
  EARTH_PLAN_ELEMENTS,
  EARTH_PLAN_HIZB,
  earthPlanLoops,
  earthPlanShapes,
  earthPlanShown,
  planDistance,
  planHaloAt,
  ribbonPositions,
} from '../earth-plan';
import { growingPieces, readGardenModel } from '../garden-model';
import { parseGlb } from '../glb';
import { firstWaterPieces, waterBoxesOf } from '../growth-three';
import { positionsOf } from '../plant-parts';
import { shippedGardenBytes } from '../test-support/shipped-model';

describe('the gold plan of day one (rapport ui-complet 4.5)', () => {
  const loops = earthPlanLoops();

  it('has the introduction’s plan: four beds and the basin’s two circles', () => {
    expect(loops).toHaveLength(6);
    // The four beds, one in each quarter of the garden around the fountain.
    const quarters = loops.slice(0, 4).map((loop) => {
      const [x, z] = loop[0] ?? [0, 0];
      return `${Math.sign(x)},${Math.sign(z)}`;
    });
    expect(new Set(quarters).size).toBe(4);
  });

  it('lies on the slab, inside the island’s square', () => {
    for (const loop of loops) {
      for (const [x, z] of loop) {
        expect(Math.abs(x)).toBeLessThan(GARDEN_3D.island.half);
        expect(Math.abs(z)).toBeLessThan(GARDEN_3D.island.half);
      }
    }
  });

  it('draws each loop as flat strips on the ground: two triangles per side', () => {
    const loop = loops[5] ?? [];
    const positions = ribbonPositions(loop, 0.1, 0.03);
    expect(positions.length).toBe(loop.length * 6 * 3);
    for (let k = 1; k < positions.length; k += 3) expect(positions[k]).toBeCloseTo(0.03, 6);
  });
});

describe('the gold plan stays on what has not grown yet (D111)', () => {
  const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));

  /** The middle of what the stage with `hizb` elements adds on the ground (its lawn). */
  function lawnMiddleOf(hizb: number): [number, number] {
    const pieces = growingPieces(MODEL, { count: hizb - 1, water: 2, foliage: 0 });
    for (const piece of pieces) {
      const mesh = MODEL.meshes[piece.mesh];
      if (mesh === undefined || mesh.material.name !== 'lawn' || piece.range === null) continue;
      const positions = positionsOf(mesh);
      let x = 0;
      let z = 0;
      for (let i = piece.range.start; i < piece.range.start + piece.range.count; i += 1) {
        const vertex = mesh.index[i] ?? 0;
        x += (positions[vertex * 3] ?? 0) * mesh.positionScale;
        z += (positions[vertex * 3 + 2] ?? 0) * mesh.positionScale;
      }
      return [x / piece.range.count, z / piece.range.count];
    }
    throw new Error(`hizb ${hizb} lays no lawn`);
  }

  it('names the element each trace announces: the four beds, then the channels twice', () => {
    expect(EARTH_PLAN_ELEMENTS).toHaveLength(earthPlanLoops().length);
    expect([...EARTH_PLAN_ELEMENTS].sort()).toEqual([
      'bed-1',
      'bed-2',
      'bed-3',
      'bed-4',
      'channels',
      'channels',
    ]);
  });

  it('reads the hizb of each trace in the catalogue: the beds of hizb 3, 5, 6 and 8 (D116)', () => {
    expect(EARTH_PLAN_HIZB).toEqual(
      EARTH_PLAN_ELEMENTS.map((id) => GARDEN_CATALOG.find((element) => element.id === id)?.hizb),
    );
    expect([...EARTH_PLAN_HIZB].sort((a, b) => a - b)).toEqual([1, 1, 3, 5, 6, 8]);
  });

  it('draws each bed where the shipped garden grows it', () => {
    const loops = earthPlanLoops();
    EARTH_PLAN_HIZB.forEach((hizb, index) => {
      if (hizb === 1) return;
      const [x, z] = lawnMiddleOf(hizb);
      const xs = (loops[index] ?? []).map((point) => point[0]);
      const zs = (loops[index] ?? []).map((point) => point[1]);
      expect(x).toBeGreaterThan(Math.min(...xs));
      expect(x).toBeLessThan(Math.max(...xs));
      expect(z).toBeGreaterThan(Math.min(...zs));
      expect(z).toBeLessThan(Math.max(...zs));
    });
  });

  const shown = (hizbCompleted: number, hasFirstWater: boolean) =>
    earthPlanShown({ hizbCompleted, hasFirstWater }).map((isShown, index) =>
      isShown ? EARTH_PLAN_HIZB[index] : null,
    );

  it('shows the whole plan on day one, before the first page', () => {
    expect(earthPlanShown({ hizbCompleted: 0, hasFirstWater: false })).toEqual(
      new Array(6).fill(true),
    );
  });

  it('gives the basin’s circles to the water at the first page, and keeps the four beds', () => {
    expect(shown(0, true)).toEqual([5, 8, 6, 3, null, null]);
  });

  it.each([
    [1, [5, 8, 6, 3]],
    // The first tree (hizb 2) has no trace of its own: the four beds stay.
    [2, [5, 8, 6, 3]],
    [3, [5, 8, 6]],
    // The paving (hizb 4) neither: the second bed is still to come.
    [4, [5, 8, 6]],
    [5, [8, 6]],
    [6, [8]],
    [7, [8]],
    [8, []],
    [60, []],
  ])('after hizb %i, keeps the beds of hizb %j', (completed, beds) => {
    expect(shown(completed, true).filter((hizb) => hizb !== null)).toEqual(beds);
  });

  it('keeps the trace of the bed that is growing until its hizb is finished', () => {
    // Hizb 3 in progress: two hizb finished, its bed still traced (mockup, « Jour 5 »).
    expect(shown(2, true)).toContain(3);
    // Hizb 5 in progress: the second bed is traced until it is laid.
    expect(shown(4, true)).toContain(5);
    expect(shown(5, true)).not.toContain(5);
  });

  it('refuses a count of hizb that is not one', () => {
    expect(() => earthPlanShown({ hizbCompleted: -1, hasFirstWater: false })).toThrow(RangeError);
    expect(() => earthPlanShown({ hizbCompleted: 1.5, hasFirstWater: true })).toThrow(RangeError);
  });
});

describe('the halo of the gold plan (D119)', () => {
  // The validated mockups (premier-jour, sol-et-arbre « jour 1 ») draw the plan as a lit line
  // with a wide soft light around it, on both sides. The halo is computed in the plan's shader
  // from the distance to each loop: one shape per loop, no texture, no second pass.
  const shapes = earthPlanShapes();
  const loops = earthPlanLoops();
  const { reach } = GARDEN_3D.earthPlan.halo;

  it('knows the shape of each loop: every point of the line lies on it', () => {
    expect(shapes).toHaveLength(loops.length);
    loops.forEach((loop, index) => {
      const shape = shapes[index];
      if (shape === undefined) throw new Error(`no shape for loop ${index}`);
      for (const [x, z] of loop) expect(Math.abs(planDistance(shape, x, z))).toBeLessThan(1e-6);
    });
  });

  it('is brightest on the line, fades smoothly, and is gone at its reach', () => {
    expect(planHaloAt(0)).toBeCloseTo(1, 6);
    const samples = Array.from({ length: 40 }, (_, k) => planHaloAt((k / 40) * reach));
    for (let k = 1; k < samples.length; k += 1) {
      expect(samples[k]).toBeLessThanOrEqual(samples[k - 1] ?? 1);
    }
    expect(planHaloAt(reach)).toBe(0);
    expect(planHaloAt(reach + 1)).toBe(0);
    // Wide: half its light still at a line's width from the line (the mockup's soft glow), and
    // wider by night.
    const { line } = GARDEN_3D.earthPlan;
    expect(planHaloAt(line)).toBeGreaterThan(0.5);
    expect(planHaloAt(line * 2, 1)).toBeGreaterThan(planHaloAt(line * 2, 0));
  });

  it('never lights the water of the channels: the beds keep their halo off it', () => {
    const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
    const BARE = { count: 0, water: 0, foliage: 0 } as const;
    const boxes = waterBoxesOf(MODEL, firstWaterPieces(MODEL, BARE) ?? []);
    expect(boxes.length).toBeGreaterThan(0);
    const STEP = 0.05;
    EARTH_PLAN_ELEMENTS.forEach((element, index) => {
      // The basin's circles are the water's edge: they go with the first drop (D111).
      if (element === 'channels') return;
      const shape = shapes[index];
      if (shape === undefined) throw new Error(`no shape for loop ${index}`);
      let nearest = Infinity;
      for (const box of boxes) {
        for (let x = box.x - box.halfX; x <= box.x + box.halfX; x += STEP) {
          for (let z = box.z - box.halfZ; z <= box.z + box.halfZ; z += STEP) {
            nearest = Math.min(nearest, Math.abs(planDistance(shape, x, z)));
          }
        }
      }
      expect(nearest).toBeGreaterThan(reach);
    });
  });
});
