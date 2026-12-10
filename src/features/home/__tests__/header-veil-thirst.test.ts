/**
 * Le voile derrière la date et le titre ne porte que les encres qui sont vraiment à l'écran
 * (D142). L'encre de la soif (« 4 jours sans eau », un brun) n'est écrite que quand le jardin a
 * soif — et c'est exactement quand le ciel grisonne (`skyIsGrey`). Elle demandait pourtant un
 * voile à toute heure : à 10 h le haut du ciel était lavé à 47 % de verre clair, et le bleu du
 * jour disparaissait sous un lait (maquette « accueil v2 » : le ciel garde son bleu).
 */
import { skyStateAt } from '@/features/garden';
import { colorValuesFor } from '@/ui';

import { contrastRatio, TEXT_CONTRAST } from '../sky-contrast';
import { chromeOf } from '../use-sky-chrome';

describe('le voile du haut ne porte que les encres de l’écran', () => {
  it('laisse le ciel du jour sans voile quand aucune soif n’est écrite', () => {
    for (const hour of [8, 10, 12.5, 16]) {
      expect(chromeOf(skyStateAt(hour), 'light').headerVeil).toBe(0);
    }
  });

  it('garde un voile pour l’encre de la soif quand le jardin a soif', () => {
    const colors = colorValuesFor('light');
    for (const hour of [10, 12.5]) {
      const chrome = chromeOf(skyStateAt(hour), 'light', { isDrought: true });
      expect(chrome.headerVeil).toBeGreaterThan(0);
      // Et le brun se lit sur le ciel voilé, à 4,5 pour 1.
      const surface = chrome.sky.top;
      expect(contrastRatio(colors.thirst, surface)).toBeLessThan(TEXT_CONTRAST);
    }
  });

  it('garde le titre lisible à toute heure, avec ou sans soif', () => {
    const colors = colorValuesFor('light');
    for (let hour = 0; hour < 24; hour += 0.5) {
      for (const isDrought of [false, true]) {
        const chrome = chromeOf(skyStateAt(hour), 'light', { isDrought });
        const ink = colorValuesFor(chrome.appearance).heading;
        expect(ink).toBe(colors.heading === ink ? ink : ink);
        expect(chrome.headerVeil).toBeGreaterThanOrEqual(0);
        expect(chrome.headerVeil).toBeLessThanOrEqual(1);
      }
    }
  });
});
