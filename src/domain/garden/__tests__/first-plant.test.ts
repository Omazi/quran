/**
 * The young garden (D111, D112, D115), and its two rules since the first tree comes right after the
 * water (D116). Both are read from the catalogue:
 *
 * - the first plant (the first tree, hizb 2): until it stands, nothing in the garden can wither.
 *   The words of the home, its sky, its ring and its plan, the reminders and the widget read it;
 * - the first bed (hizb 3): until it is laid, the home garden rests as the whole island.
 */
import { catalogForTreeSpeciesOffset, isTreeKind } from '../catalog';
import {
  FIRST_BED_HIZB,
  FIRST_PLANT_HIZB,
  GARDEN_CATALOG,
  TREE_SPECIES_CYCLE,
  hasBed,
  hasPlant,
} from '../index';

describe('the first plant of a garden', () => {
  it('is the first element that is neither the channels nor the paving: the first tree, hizb 2', () => {
    expect(FIRST_PLANT_HIZB).toBe(2);
    const first = GARDEN_CATALOG.find((element) => element.hizb === FIRST_PLANT_HIZB);
    expect(first?.id).toBe('tree-1');
    expect(first?.kind).toBe('pomegranate');
    const before = GARDEN_CATALOG.filter((element) => element.hizb < FIRST_PLANT_HIZB);
    expect(before.map((element) => element.kind)).toEqual(['channels']);
  });

  it('is at the same hizb in every variant: only the species of the tree changes', () => {
    for (const [offset, species] of TREE_SPECIES_CYCLE.entries()) {
      const catalog = catalogForTreeSpeciesOffset(offset);
      const first = catalog.find((element) => element.hizb === FIRST_PLANT_HIZB);
      expect(first?.id).toBe('tree-1');
      expect(first?.kind).toBe(species);
      expect(first !== undefined && isTreeKind(first.kind)).toBe(true);
    }
  });

  it('is there once its hizb is finished, not before', () => {
    expect(hasPlant(0)).toBe(false);
    expect(hasPlant(FIRST_PLANT_HIZB - 1)).toBe(false);
    expect(hasPlant(FIRST_PLANT_HIZB)).toBe(true);
    expect(hasPlant(3)).toBe(true);
    expect(hasPlant(60)).toBe(true);
  });

  it('refuses a count of hizb that no garden has', () => {
    expect(() => hasPlant(-1)).toThrow(RangeError);
    expect(() => hasPlant(1.5)).toThrow(RangeError);
    expect(() => hasPlant(61)).toThrow(RangeError);
  });
});

describe('the first bed of a garden', () => {
  it('is the first element that is a bed: hizb 3, right after the first tree', () => {
    expect(FIRST_BED_HIZB).toBe(3);
    const first = GARDEN_CATALOG.find((element) => element.hizb === FIRST_BED_HIZB);
    expect(first?.id).toBe('bed-1');
    expect(first?.kind).toBe('bed');
    const before = GARDEN_CATALOG.filter((element) => element.hizb < FIRST_BED_HIZB);
    expect(before.some((element) => element.kind === 'bed')).toBe(false);
  });

  it('is at the same hizb in every variant', () => {
    for (const [offset] of TREE_SPECIES_CYCLE.entries()) {
      const catalog = catalogForTreeSpeciesOffset(offset);
      expect(catalog.find((element) => element.kind === 'bed')?.hizb).toBe(FIRST_BED_HIZB);
    }
  });

  it('is there once its hizb is finished, not before: a garden can have a plant and no bed', () => {
    expect(hasBed(0)).toBe(false);
    expect(hasBed(FIRST_BED_HIZB - 1)).toBe(false);
    expect(hasBed(FIRST_BED_HIZB)).toBe(true);
    expect(hasBed(60)).toBe(true);
    // The tree alone on the whole island: the planche validated on 5 December 2026.
    expect(FIRST_PLANT_HIZB).toBeLessThan(FIRST_BED_HIZB);
    expect(hasPlant(FIRST_PLANT_HIZB)).toBe(true);
    expect(hasBed(FIRST_PLANT_HIZB)).toBe(false);
  });

  it('refuses a count of hizb that no garden has', () => {
    expect(() => hasBed(-1)).toThrow(RangeError);
    expect(() => hasBed(1.5)).toThrow(RangeError);
    expect(() => hasBed(61)).toThrow(RangeError);
  });
});
