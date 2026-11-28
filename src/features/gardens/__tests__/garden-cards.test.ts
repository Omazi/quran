import { colorValuesFor } from '@/ui';

import { cardSkyOf, contrastRatio, GARDEN_HOURS, wordsSurfaces } from '../garden-cards';

const INKS = { dark: colorValuesFor('light').heading, light: colorValuesFor('dark').heading };

describe('seven gardens, from dawn to night (v3)', () => {
  it('gives each of the seven gardens its own hour of the sky, dawn first, night last', () => {
    expect(GARDEN_HOURS).toHaveLength(7);
    expect(cardSkyOf(1, INKS).isNight).toBe(false);
    expect(cardSkyOf(7, INKS).isNight).toBe(true);
  });

  it.each([1, 2, 3, 4, 5, 6, 7])('garden %i: its words read on its sky (4.5:1)', (level) => {
    const sky = cardSkyOf(level, INKS);
    for (const surface of wordsSurfaces(sky)) {
      expect(contrastRatio(sky.ink, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('lays a veil only where the sky needs one: the bright hours have none', () => {
    expect(cardSkyOf(3, INKS).veilOpacity).toBe(0);
    expect(cardSkyOf(7, INKS).veilOpacity).toBe(0);
    expect(cardSkyOf(6, INKS).veilOpacity).toBeGreaterThan(0);
    expect(cardSkyOf(6, INKS).veilOpacity).toBeLessThan(0.6);
  });

  it('has no eighth garden', () => {
    expect(() => cardSkyOf(8, INKS)).toThrow(RangeError);
    expect(() => cardSkyOf(0, INKS)).toThrow(RangeError);
  });
});
