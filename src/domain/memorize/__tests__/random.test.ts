import { createSeededRandom, shuffled } from '../random';

describe('seeded random source', () => {
  it('gives numbers from 0 (included) to 1 (excluded), the same for the same seed', () => {
    const first = createSeededRandom(9);
    const again = createSeededRandom(9);
    for (let index = 0; index < 200; index += 1) {
      const value = first();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      expect(again()).toBe(value);
    }
  });

  it('shuffles a copy and keeps every item', () => {
    const items = [1, 2, 3, 4, 5, 6];
    const result = shuffled(items, createSeededRandom(3));
    expect([...result].sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
