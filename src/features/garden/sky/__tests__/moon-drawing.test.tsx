/**
 * La lune dessinée (D142) : un croissant crème posé sur une lueur, et rien d'autre. Le disque de
 * la couleur du ciel qui creusait le croissant jusqu'ici se voyait sur le halo, comme une tache
 * ronde sombre ; il n'existe plus. Même dessin pour l'accueil et pour le Profil (une seule
 * `SkyLights`).
 */
import { render, screen } from '@testing-library/react-native';

import { skyLights } from '@/ui/sky-tokens';

import { SkyLights } from '../sky-lights';
import { skyStateAt } from '../sky-state';

const NIGHT = 21.5;

/** La couleur `#rrggbb` d'un remplissage de react-native-svg, ou son texte tel quel. */
function hexOf(fill: unknown): string {
  if (typeof fill === 'string') return fill.toUpperCase();
  const payload = (fill as { payload?: unknown } | null)?.payload;
  if (typeof payload !== 'number') return String(fill);
  return `#${(payload & 0xffffff).toString(16).padStart(6, '0').toUpperCase()}`;
}

/** Les formes dessinées sous `node`, dans l'ordre. */
function shapesIn(node: unknown): string[] {
  const found: string[] = [];
  const walk = (current: { type?: unknown; children: unknown[] }) => {
    for (const child of current.children) {
      if (typeof child === 'string') continue;
      const next = child as { type?: unknown; children: unknown[] };
      if (typeof next.type === 'string' && next.type.startsWith('RNSVG')) found.push(next.type);
      walk(next);
    }
  };
  walk(node as { children: unknown[] });
  return found;
}

/** Tout ce qui est dessiné sous `node`, avec sa couleur de remplissage. */
function fills(node: unknown): unknown[] {
  const found: unknown[] = [];
  const walk = (current: { props?: Record<string, unknown>; children: unknown[] }) => {
    const fill = current.props?.fill;
    if (fill !== undefined) found.push(fill);
    for (const child of current.children) {
      if (typeof child !== 'string') walk(child as typeof current);
    }
  };
  walk(node as { children: unknown[] });
  return found;
}

describe('la lune de l’accueil et du Profil', () => {
  it('dessine un croissant crème, et aucun disque de la couleur du ciel', async () => {
    const sky = skyStateAt(NIGHT);
    await render(<SkyLights sky={sky} centre={{ x: 300, y: 140 }} testID="ciel" />);
    const hidden = { includeHiddenElements: true };
    const crescent = screen.getByTestId('ciel-moon-crescent', hidden);
    expect(hexOf(crescent.props.fill)).toBe(skyLights.moonFace.toUpperCase());
    expect(typeof crescent.props.d).toBe('string');
    // Rien, dans la lune, n'est peint de la couleur du haut du ciel : c'était l'ombre de D88.
    const painted = fills(screen.getByTestId('ciel-moon', hidden)).map(hexOf);
    expect(painted).not.toContain(sky.top.toUpperCase());
    expect(painted).not.toContain(sky.mid.toUpperCase());
    // Deux formes seulement : la lueur (un cercle, rempli par son dégradé) et le croissant.
    expect(shapesIn(screen.getByTestId('ciel-moon', hidden))).toEqual(['RNSVGCircle', 'RNSVGPath']);
  });

  it('ne dessine pas de lune en plein jour', async () => {
    await render(<SkyLights sky={skyStateAt(12.5)} centre={{ x: 300, y: 140 }} testID="ciel" />);
    expect(screen.queryByTestId('ciel-moon', { includeHiddenElements: true })).toBeNull();
  });
});
