import { launchPage } from '@/ui';

import { fibreTile, speckTile } from '../launch-grain';

const G = launchPage.grain;

describe('the grain of the page, computed once (in place of a turbulence filter)', () => {
  it('lays the paper’s fibres in one tile, always the same, lying along the page', () => {
    const tile = fibreTile();
    expect(tile).toEqual(fibreTile());
    expect(tile).toHaveLength(G.fibreCount);
    for (const fibre of tile) {
      expect(Math.abs(fibre.y2 - fibre.y1)).toBeLessThan(Math.abs(fibre.x2 - fibre.x1));
      const length = Math.hypot(fibre.x2 - fibre.x1, fibre.y2 - fibre.y1);
      expect(length).toBeGreaterThanOrEqual(G.fibreLength[0] - 1e-9);
      expect(length).toBeLessThanOrEqual(G.fibreLength[1] + 1e-9);
      expect(fibre.width).toBeGreaterThanOrEqual(G.fibreWidth[0]);
      expect(fibre.width).toBeLessThanOrEqual(G.fibreWidth[1]);
      expect(fibre.x1).toBeGreaterThanOrEqual(0);
      expect(fibre.x1).toBeLessThanOrEqual(G.fibreTile);
    }
  });

  it('lays the specks of the matte gold in a smaller tile', () => {
    const tile = speckTile();
    expect(tile).toEqual(speckTile());
    expect(tile).toHaveLength(G.speckCount);
    for (const speck of tile) {
      expect(speck.x).toBeGreaterThanOrEqual(0);
      expect(speck.x).toBeLessThanOrEqual(G.speckTile);
      expect(speck.size).toBeGreaterThanOrEqual(G.speckSize[0]);
      expect(speck.size).toBeLessThanOrEqual(G.speckSize[1]);
    }
  });
});
