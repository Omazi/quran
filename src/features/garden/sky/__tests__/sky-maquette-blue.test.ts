/**
 * D143. Le ciel de jour est celui de la maquette « accueil v2 » (6 décembre 2026,
 * `gen/accueil-v2/proto/accueil.js`, `SKIES.day`, et `planche-accueil-avant-apres.jpg`).
 *
 * La maquette dit elle-même que son ciel de jour est « celui de 10 h de l'appli » : c'est donc à
 * 10 h que les deux doivent coïncider. Elle le peint de haut en bas avec `#6BA4D5`, `#86B7DF`,
 * `#A9CBE7`, `#CFE1EC` ; l'appli n'a que trois arrêts (0, 46, 82 %), donc on tient les deux que
 * D142 a mesurés comme l'écart : le haut du ciel et son milieu.
 */

import { relativeLuminance, skyStateAt } from '../sky-state';

/** Les couleurs de la maquette, telles qu'elle les écrit (`SKIES.day.c`). */
const MAQUETTE = { top: '#6ba4d5', upper: '#86b7df', mid: '#a9cbe7' } as const;

/** Les heures pleines du jour de la maquette : matin, midi, après-midi. */
const DAY_HOURS = [8, 10, 12.5, 16] as const;

describe('le ciel de jour est le bleu de la maquette (D143)', () => {
  it('à 10 h, le haut du ciel et son milieu sont ceux de la maquette', () => {
    const sky = skyStateAt(10);
    expect(sky.top).toBe(MAQUETTE.top);
    expect(sky.mid).toBe(MAQUETTE.mid);
  });

  it('à toutes les heures pleines du jour, le haut du ciel est un vrai bleu', () => {
    // Pas plus clair que le deuxième bleu de la maquette, qui est déjà le ciel qui s'éclaircit.
    const ceiling = relativeLuminance(MAQUETTE.upper);
    for (const hour of DAY_HOURS) {
      expect(relativeLuminance(skyStateAt(hour).top)).toBeLessThan(ceiling);
    }
  });

  it('les heures du jour gardent leur ordre : midi est le plus profond, le matin le plus clair', () => {
    const luminance = (hour: number) => relativeLuminance(skyStateAt(hour).top);
    expect(luminance(12.5)).toBeLessThan(luminance(16));
    expect(luminance(16)).toBeLessThan(luminance(8));
  });

  it('le haut du ciel reste plus profond que son milieu, à toutes les heures du jour', () => {
    for (const hour of DAY_HOURS) {
      const sky = skyStateAt(hour);
      expect(relativeLuminance(sky.top)).toBeLessThan(relativeLuminance(sky.mid));
    }
  });
});
