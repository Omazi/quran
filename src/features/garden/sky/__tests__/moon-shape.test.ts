/**
 * La lune redessinée (D142, maquette « accueil v2 », état « Nuit (21 h 30) ») : un croissant
 * crème, dessiné comme un croissant, posé sur une lueur douce. Avant, le croissant était creusé
 * par un disque de la couleur du haut du ciel, opaque à 92 % : sur le halo, ce disque se voyait
 * comme une tache ronde sombre.
 */
import { moonCrescentPath } from '../moon-shape';

const CENTRE = { x: 200, y: 120 };
const FACE = 21;

/** Les nombres d'un chemin SVG, dans l'ordre. */
function numbersOf(path: string): number[] {
  return (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
}

/** Les deux arcs d'un croissant : « M x y A rx ry 0 f s x y A rx ry 0 f s x y Z ». */
function arcsOf(path: string): { rx: number; large: number; sweep: number }[] {
  return [...path.matchAll(/A\s+([\d.-]+)\s+[\d.-]+\s+0\s+([01])\s+([01])/g)].map((found) => ({
    rx: Number(found[1]),
    large: Number(found[2]),
    sweep: Number(found[3]),
  }));
}

/** Où est le centre de la morsure, en points du centre de la lune. */
function distanceToBite(path: string): number {
  const numbers = numbersOf(path);
  const face = numbers[2] ?? 0;
  const bite = numbers[9] ?? 0;
  // Les deux pointes donnent la corde ; la morsure est sur l'axe qui la coupe en deux.
  const chord = Math.hypot(
    (numbers[0] ?? 0) - (numbers[7] ?? 0),
    (numbers[1] ?? 0) - (numbers[8] ?? 0),
  );
  const half = chord / 2;
  const onFace = Math.sqrt(Math.max(0, face * face - half * half));
  const onBite = Math.sqrt(Math.max(0, bite * bite - half * half));
  return onFace + onBite;
}

describe('moonCrescentPath', () => {
  it('dessine deux arcs et se ferme', () => {
    const path = moonCrescentPath(CENTRE, FACE);
    expect(path.startsWith('M ')).toBe(true);
    expect(path.trim().endsWith('Z')).toBe(true);
    const arcs = arcsOf(path);
    expect(arcs).toHaveLength(2);
    // Le premier suit le bord de la lune, le second la morsure, un peu plus petite.
    expect(arcs[0]?.rx).toBeCloseTo(FACE, 6);
    expect(arcs[1]?.rx).toBeLessThan(FACE);
    expect(arcs[1]?.rx).toBeGreaterThan(FACE * 0.5);
  });

  it('fait un vrai croissant : le grand arc dehors, le petit dedans, en sens contraires', () => {
    const arcs = arcsOf(moonCrescentPath(CENTRE, FACE));
    expect(arcs[0]?.large).toBe(1);
    expect(arcs[0]?.sweep).toBe(1);
    expect(arcs[1]?.large).toBe(0);
    expect(arcs[1]?.sweep).toBe(0);
  });

  it('ne sort jamais du disque de la lune', () => {
    for (const face of [8, 21, 60]) {
      const path = moonCrescentPath(CENTRE, face);
      const numbers = numbersOf(path);
      // Les points du chemin : « M x y », puis les deux fins d'arc.
      const points = [
        [numbers[0], numbers[1]],
        [numbers[7], numbers[8]],
        [numbers[14], numbers[15]],
      ] as const;
      for (const [x, y] of points) {
        expect(Math.hypot((x ?? 0) - CENTRE.x, (y ?? 0) - CENTRE.y)).toBeCloseTo(face, 2);
      }
    }
  });

  it('garde un croissant ni trop fin ni presque plein', () => {
    const path = moonCrescentPath(CENTRE, FACE);
    const arcs = arcsOf(path);
    const bite = arcs[1]?.rx ?? 0;
    const numbers = numbersOf(path);
    // Les deux pointes sont sur le bord de la lune, de part et d'autre de l'axe de la morsure :
    // le milieu de la corde qu'elles tendent est du côté de la morsure, en haut à droite.
    const first = { x: numbers[0] ?? 0, y: numbers[1] ?? 0 };
    const second = { x: numbers[7] ?? 0, y: numbers[8] ?? 0 };
    const middle = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
    expect(middle.x).toBeGreaterThan(CENTRE.x);
    expect(middle.y).toBeLessThan(CENTRE.y);
    // Son épaisseur au plus large, dans l'axe de la morsure : entre un cinquième et la moitié
    // du disque. Plus fin, il disparaît sur un petit écran ; plus épais, ce n'est plus un
    // croissant mais une lune mordue.
    const shift = Math.hypot(first.x - second.x, first.y - second.y);
    expect(shift).toBeGreaterThan(0);
    const thickest = FACE - (bite - distanceToBite(path));
    expect(thickest).toBeGreaterThan(FACE * 0.2);
    expect(thickest).toBeLessThan(FACE * 0.6);
  });

  it('refuse une lune sans taille', () => {
    expect(() => moonCrescentPath(CENTRE, 0)).toThrow(RangeError);
    expect(() => moonCrescentPath(CENTRE, -3)).toThrow(RangeError);
  });
});
