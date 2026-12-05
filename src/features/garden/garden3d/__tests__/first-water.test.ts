import { quranStructure } from '@/data/quran';

import {
  FIRST_WATER,
  firstWaterOf,
  reachOfGrowth,
  waterDistance,
  WATER_REACH_ALL,
  type WaterExtent,
} from '../first-water';

/** The level-1 channels: a basin 3 m across, arms to 8.25 m (garden.glb, hizb 1). */
const EXTENT: WaterExtent = { basin: waterDistance(1.5, 1.5), far: 8.25 };
const page = (n: number) => n / FIRST_WATER.pages;

describe('« L’eau d’abord » : how far the water has come (D111)', () => {
  it('counts the pages of the first hizb as the mushaf does', () => {
    const first = quranStructure.hizbPageRanges()[0];
    expect(first).toBeDefined();
    expect(FIRST_WATER.pages).toBe((first?.lastPage ?? 0) - (first?.firstPage ?? 0) + 1);
  });

  it('shows no water before the first page', () => {
    expect(firstWaterOf(0)).toEqual({ basin: 0, arms: 0 });
    expect(reachOfGrowth(0, EXTENT)).toBe(0);
  });

  it('fills the basin with the first page, and nothing of the arms', () => {
    expect(firstWaterOf(page(1))).toEqual({ basin: 1, arms: 0 });
    expect(reachOfGrowth(page(1), EXTENT)).toBeCloseTo(EXTENT.basin, 6);
  });

  it('fills the basin little by little while the first page is played', () => {
    const half = firstWaterOf(page(0.5));
    expect(half.basin).toBeCloseTo(0.5, 6);
    expect(half.arms).toBe(0);
  });

  it.each([2, 3, 6, 10])('advances a tenth of the four arms with page %i', (n) => {
    const { basin, arms } = firstWaterOf(page(n));
    expect(basin).toBe(1);
    expect(arms).toBeCloseTo((n - 1) / 10, 6);
    expect(reachOfGrowth(page(n), EXTENT)).toBeCloseTo(
      EXTENT.basin + ((EXTENT.far - EXTENT.basin) * (n - 1)) / 10,
      6,
    );
  });

  it('touches the four ends at the eleventh page: everything is shown', () => {
    expect(firstWaterOf(1)).toEqual({ basin: 1, arms: 1 });
    expect(reachOfGrowth(1, EXTENT)).toBe(WATER_REACH_ALL);
  });

  it('never goes back as the pages go on', () => {
    let last = -1;
    for (let k = 0; k <= 110; k += 1) {
      const reach = reachOfGrowth(k / 110, EXTENT);
      expect(reach).toBeGreaterThanOrEqual(last);
      last = reach;
    }
  });

  it('refuses a growth that is not one', () => {
    expect(() => firstWaterOf(-0.1)).toThrow(RangeError);
    expect(() => firstWaterOf(1.1)).toThrow(RangeError);
    expect(() => firstWaterOf(Number.NaN)).toThrow(RangeError);
  });

  it('measures along an arm as the arm is long, and rounds the basin’s corners', () => {
    // Along an arm (0.42 m to its side), the distance is the distance along it, nearly.
    expect(waterDistance(6, 0.42)).toBeCloseTo(6, 2);
    expect(waterDistance(0.42, -6)).toBeCloseTo(6, 2);
    // A corner of the basin is a little further than its side, less than on a circle.
    expect(waterDistance(1.5, 1.5)).toBeGreaterThan(1.5);
    expect(waterDistance(1.5, 1.5)).toBeLessThan(Math.hypot(1.5, 1.5));
  });
});
