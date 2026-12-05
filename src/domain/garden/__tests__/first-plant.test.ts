/**
 * The young garden (D111, D112, D115): its first hizb are the ground, the channels and the paving,
 * where nothing can wither; the first plant is the first bed. One rule, read from the catalogue,
 * for the frame of the home garden, its words, its ring and its plan, the reminders and the widget.
 */
import { catalogForTreeSpeciesOffset } from '../catalog';
import { FIRST_PLANT_HIZB, GARDEN_CATALOG, TREE_SPECIES_CYCLE, hasPlant } from '../index';

describe('the first plant of a garden', () => {
  it('is the first element that is neither the channels nor the paving: the first bed, hizb 3', () => {
    expect(FIRST_PLANT_HIZB).toBe(3);
    const first = GARDEN_CATALOG.find((element) => element.hizb === FIRST_PLANT_HIZB);
    expect(first?.kind).toBe('bed');
    const before = GARDEN_CATALOG.filter((element) => element.hizb < FIRST_PLANT_HIZB);
    expect(before.map((element) => element.kind)).toEqual(['channels', 'paving']);
  });

  it('is at the same hizb in every variant: only the trees change from one to the other', () => {
    for (const [offset] of TREE_SPECIES_CYCLE.entries()) {
      const catalog = catalogForTreeSpeciesOffset(offset);
      expect(catalog.find((element) => element.hizb === FIRST_PLANT_HIZB)?.kind).toBe('bed');
    }
  });

  it('is there once its hizb is finished, not before', () => {
    expect(hasPlant(0)).toBe(false);
    expect(hasPlant(1)).toBe(false);
    expect(hasPlant(FIRST_PLANT_HIZB - 1)).toBe(false);
    expect(hasPlant(FIRST_PLANT_HIZB)).toBe(true);
    expect(hasPlant(60)).toBe(true);
  });

  it('refuses a count of hizb that no garden has', () => {
    expect(() => hasPlant(-1)).toThrow(RangeError);
    expect(() => hasPlant(1.5)).toThrow(RangeError);
    expect(() => hasPlant(61)).toThrow(RangeError);
  });
});
