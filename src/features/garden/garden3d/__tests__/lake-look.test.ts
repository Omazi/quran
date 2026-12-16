/**
 * Le lac sur lequel le jardin est posé (maquette « accueil v2 » du 6 décembre 2026,
 * `planche-accueil-avant-apres.jpg` et `accueil-option/planche-accueil-etats.jpg`, D142) : sa
 * couleur suit l'heure comme le ciel, et l'eau dit l'état du jardin (lac calme quand on lit,
 * terre nue avant la première eau, terre sèche quand le jardin a soif).
 */
import { skyStateAt } from '../../sky/sky-state';
import { lakeLookOf } from '../lake-look';

/** La luminance perçue d'une couleur `#rrggbb`, pour comparer « plus clair / plus sombre ». */
function lightnessOf(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return (((n >> 16) & 255) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000;
}

describe('lakeLookOf', () => {
  it('rend l’eau du jour de la maquette à 10 h', () => {
    const look = lakeLookOf(skyStateAt(10));
    // L'eau proche est profonde, l'eau lointaine est pâle : c'est ce qui fait la distance.
    expect(lightnessOf(look.near)).toBeLessThan(lightnessOf(look.far));
    // Bleue, pas grise : le bleu domine le rouge, de la maquette (#6C9FB8).
    const near = Number.parseInt(look.near.slice(1), 16);
    expect(near & 255).toBeGreaterThan((near >> 16) & 255);
  });

  it('rend l’eau sombre et bleutée de la nuit à 21 h 30', () => {
    const night = lakeLookOf(skyStateAt(21.5));
    const day = lakeLookOf(skyStateAt(10));
    expect(lightnessOf(night.near)).toBeLessThan(lightnessOf(day.near) / 2);
    expect(lightnessOf(night.far)).toBeLessThan(lightnessOf(day.far) / 2);
    // La nuit, l'eau reflète davantage : le ciel y est le seul sujet.
    expect(night.reflect).toBeGreaterThan(day.reflect);
  });

  it('fait suivre à l’eau lointaine la couleur du bas du ciel au coucher', () => {
    const sunset = lakeLookOf(skyStateAt(18.4));
    const noon = lakeLookOf(skyStateAt(12.5));
    const warmth = (hex: string) => {
      const n = Number.parseInt(hex.slice(1), 16);
      return ((n >> 16) & 255) - (n & 255);
    };
    expect(warmth(sunset.far)).toBeGreaterThan(warmth(noon.far));
  });

  it('ne change jamais plus vite que le ciel qu’il reflète', () => {
    // Le lac suit l'heure comme le ciel : d'un quart d'heure à l'autre il ne doit pas bouger
    // plus que le ciel lui-même, sinon l'eau sauterait sous un ciel qui, lui, glisse.
    let sky = skyStateAt(0);
    let previous = lakeLookOf(sky);
    let widestSkyStep = 0;
    let widestLakeStep = 0;
    for (let hour = 0.25; hour <= 24; hour += 0.25) {
      const next = skyStateAt(hour);
      const look = lakeLookOf(next);
      for (const key of ['top', 'mid', 'low'] as const) {
        widestSkyStep = Math.max(
          widestSkyStep,
          Math.abs(lightnessOf(next[key]) - lightnessOf(sky[key])),
        );
      }
      for (const key of ['near', 'far', 'tint'] as const) {
        widestLakeStep = Math.max(
          widestLakeStep,
          Math.abs(lightnessOf(look[key]) - lightnessOf(previous[key])),
        );
      }
      sky = next;
      previous = look;
    }
    expect(widestLakeStep).toBeLessThanOrEqual(widestSkyStep);
  });

  it('donne à chaque couleur une valeur hexadécimale complète', () => {
    const look = lakeLookOf(skyStateAt(7));
    for (const key of ['near', 'far', 'tint', 'glint', 'horizon'] as const) {
      expect(look[key]).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});
