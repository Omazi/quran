/**
 * Le soleil du Profil en apparence sombre, de jour (D142) : l'astre se dessine AU-DESSUS du
 * voile. Sous lui, le voile bleu profond de D88 (au moins 0,26, souvent plus) l'éteignait : on
 * voyait une lueur grise à la place du soleil. L'astre est plus petit que la place que la règle
 * de D137 garde autour des mots : le dessiner au-dessus ne touche aucun mot, donc le contraste
 * que le voile vise (4,5 pour 1 sur la ligne du niveau, 3 pour 1 sur le nom) est le même.
 */
import { skyStateAt } from '@/features/garden/sky/sky-state';
import { skyBodiesOf, SKY_BODIES, sunDiscRadius } from '@/features/garden/sky/sky-bodies';
import { HOME_SKY_BODY } from '@/features/home';

describe('l’astre du Profil au-dessus du voile', () => {
  it('ne dépasse jamais la place gardée autour des mots', () => {
    // La règle de placement (D137, `profileSkyBodyCentre`) garde `radius` plus un écart entre le
    // centre de l'astre et le mot le plus proche. L'astre lui-même tient dans `radius`.
    expect(sunDiscRadius(SKY_BODIES.sun.size)).toBeLessThanOrEqual(HOME_SKY_BODY.radius);
    expect(HOME_SKY_BODY.gap).toBeGreaterThan(0);
  });

  it('garde le disque du soleil dans sa propre lumière, à toute heure', () => {
    for (let hour = 0; hour <= 24; hour += 0.5) {
      const { sun } = skyBodiesOf(skyStateAt(hour), { width: 393, height: 852 });
      if (sun === null) continue;
      // Le disque est une part du carré de lumière du soleil : il ne le déborde pas.
      expect(sunDiscRadius(sun.size)).toBeLessThan(sun.size / 2);
    }
  });
});
