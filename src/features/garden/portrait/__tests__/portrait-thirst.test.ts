/**
 * Le portrait d'aujourd'hui montre la soif du jardin quand il a soif (D142, décision D139 point
 * D133-2 : « l'accueil la montre ; les soirs passés restent tels qu'ils étaient »). Jusqu'ici le
 * portrait arrosait toujours son jardin : un jardin laissé quatre jours sans eau y paraissait vert
 * et son eau coulait, alors que l'accueil, à côté, le montrait jaunissant.
 */
import { portraitRequest, type PortraitAsk } from '../portrait-state';

const BASE: PortraitAsk = { hizbDone: 24, pagesInHizb: 0, hour: 10, glow: [], focus: null };

describe('la soif dans le portrait', () => {
  it('garde le jardin arrosé quand on ne lui dit rien (les soirs passés de la bande)', () => {
    const { stage } = portraitRequest(BASE);
    expect(stage.water).toBe(2);
    expect(stage.foliage).toBe(0);
  });

  it('montre l’eau basse et le feuillage qui jaunit quand le jardin a soif', () => {
    const { stage } = portraitRequest({ ...BASE, thirst: { water: 'dry', droughtDays: 3 } });
    expect(stage.count).toBe(24);
    expect(stage.water).toBe(0);
    expect(stage.foliage).toBeGreaterThan(0);
  });

  it('demande une autre image quand la soif change : la clé en tient compte', () => {
    const watered = portraitRequest(BASE).key;
    const thirsty = portraitRequest({ ...BASE, thirst: { water: 'dry', droughtDays: 3 } }).key;
    const drier = portraitRequest({ ...BASE, thirst: { water: 'dry', droughtDays: 7 } }).key;
    expect(thirsty).not.toBe(watered);
    expect(drier).not.toBe(thirsty);
  });

  it('ne change rien d’autre : les mêmes éléments, la même pousse, la même heure', () => {
    const watered = portraitRequest({ ...BASE, pagesInHizb: 3 });
    const thirsty = portraitRequest({
      ...BASE,
      pagesInHizb: 3,
      thirst: { water: 'dry', droughtDays: 3 },
    });
    expect(thirsty.growth).toEqual(watered.growth);
    expect(thirsty.hour).toBe(watered.hour);
    expect(thirsty.stage.count).toBe(watered.stage.count);
  });

  it('refuse un nombre de jours sans eau qui n’en est pas un', () => {
    expect(() => portraitRequest({ ...BASE, thirst: { water: 'dry', droughtDays: -1 } })).toThrow(
      RangeError,
    );
    expect(() => portraitRequest({ ...BASE, thirst: { water: 'dry', droughtDays: 1.5 } })).toThrow(
      RangeError,
    );
  });
});
