import { GARDEN_3D } from '../config';
import { earthPlanLoops, ribbonPositions } from '../earth-plan';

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
