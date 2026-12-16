/**
 * Le lit du lac à plat (D165) : ce que l'accueil pose sous l'image fixe avant le jardin 3D, et
 * sous lui comme filet (D159). Les mêmes couches que le lit 3D, tirées de la même description.
 */
import { render, screen } from '@testing-library/react-native';

import { skyStateAt } from '../../sky/sky-state';
import { BED_MASKS } from '../bed-masks.generated';
import { BED_RELIEF } from '../bed-relief.generated';
import { DEFAULT_ORBIT } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { bedLightShare, bedProfileAt, bedSceneOf, groundToScreen } from '../ground-bed';
import { projectGardenPoint } from '../project-point';
import { StillBed } from '../still-bed';
import { stillBedDrawing, wallBelowBed, worldToScreen } from '../still-bed-drawing';
import { stageFrameFor } from '../stage-frame';

const VIEW = { width: 390, height: 844 };
const FRAME = stageFrameFor(VIEW, { top: 150, bottom: 684 }, { framing: 'island' });

function sceneOf(kind: 'bare' | 'dry', hour: number, bodyX = 331) {
  return bedSceneOf({ kind, sky: skyStateAt(hour), frame: FRAME, view: VIEW, bodyX });
}

describe('stillBedDrawing', () => {
  it('suit le profil du lit de l’horizon au pied : couleur, apparition, brume, matière', () => {
    const scene = sceneOf('bare', 21.5);
    const drawing = stillBedDrawing(scene, FRAME);
    const depth = VIEW.height - scene.horizonY;
    expect(drawing.height).toBeCloseTo(depth, 6);
    for (const stop of drawing.base.stops) {
      const point = bedProfileAt(scene.look, depth, stop.offset * depth);
      expect(stop.color).toBe(point.base);
      expect(stop.opacity).toBeCloseTo(point.alpha, 9);
    }
    for (const stop of drawing.haze.stops) {
      const point = bedProfileAt(scene.look, depth, stop.offset * depth);
      expect(stop.opacity).toBeCloseTo(point.haze * point.alpha, 9);
    }
  });

  it('pose la tuile de la matière exactement où le 3D la voit, l’horizon en haut de sa boîte', () => {
    const scene = sceneOf('dry', 21.5);
    const drawing = stillBedDrawing(scene, FRAME);
    const ground = groundToScreen(FRAME, VIEW, 1);
    expect(drawing.tile.size).toBe(BED_RELIEF.dry.tile);
    expect(drawing.tile.transform).toEqual({ ...ground, f: ground.f - scene.horizonY });
  });

  it('donne à la lumière des crêtes ce que le 3D leur donne sous la lune', () => {
    for (const hour of [10, 18.2, 21.5]) {
      const scene = sceneOf('bare', hour);
      const drawing = stillBedDrawing(scene, FRAME);
      expect(drawing.light.opacity).toBe(bedLightShare(scene.look, 1));
      expect(drawing.light.opacity).toBeLessThanOrEqual(1);
      // Loin de la lune, le masque garde la part de base de la lumière (0,45 sur 2,35).
      const { base, peak } = GARDEN_3D.lake.bed.lightUnder;
      expect(1 - drawing.light.dim[drawing.light.dim.length - 1]!.opacity).toBeCloseTo(
        base / (base + peak),
        2,
      );
    }
  });

  it('pose l’ombre de l’île dans le repère du sol, ses côtés suivant ceux de l’île', () => {
    const scene = sceneOf('bare', 21.5);
    const drawing = stillBedDrawing(scene, FRAME);
    const world = worldToScreen(FRAME, VIEW);
    const p = projectGardenPoint(DEFAULT_ORBIT, FRAME, VIEW, [3, GARDEN_3D.lake.earthY, -2]);
    expect(world.a * 3 + world.c * -2 + world.e).toBeCloseTo(p.x, 6);
    expect(world.b * 3 + world.d * -2 + world.f).toBeCloseTo(p.y, 6);
    expect(drawing.contact.pieces).toHaveLength(9);
    expect(drawing.contact.pieces[0]!.kind).toBe('inside');
    expect(drawing.contact.stops[0]!.opacity).toBeCloseTo(
      Math.min(GARDEN_3D.lake.bed.contact.most, scene.look.contactNear + scene.look.contactWide),
      6,
    );
  });
});

describe('wallBelowBed', () => {
  it('commence aux deux faces avant de l’île, au niveau du lit, et descend sous son pied', () => {
    const wall = wallBelowBed(FRAME, VIEW);
    expect(wall).toHaveLength(6);
    const level = GARDEN_3D.lake.earthY;
    const { half } = GARDEN_3D.island;
    const corners = [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
    ].map(([x, z]) => projectGardenPoint(DEFAULT_ORBIT, FRAME, VIEW, [x!, level, z!]));
    const front = corners.reduce((a, b) => (b.y > a.y ? b : a));
    expect(wall[1]![0]).toBeCloseTo(front.x, 6);
    expect(wall[1]![1]).toBeCloseTo(front.y, 6);
    // Le bas du mur est plus bas à l'écran que le haut.
    expect(wall[4]![1]).toBeGreaterThan(wall[1]![1]);
  });
});

describe('StillBed', () => {
  it('pose les masques de sa terre, et rien pour VoiceOver', async () => {
    await render(<StillBed scene={sceneOf('dry', 21.5)} frame={FRAME} />);
    const svg = screen.getByTestId('still-bed', { includeHiddenElements: true });
    expect(svg.props.accessibilityElementsHidden).toBe(true);
    const images = screen.container.queryAll(({ type }) => type === 'RNSVGImage');
    expect(images).toHaveLength(2);
    const sources = images.map((node) => JSON.stringify(node.props.src)).sort();
    expect(sources[0]).toContain('assets/images/ground/dry-lit.png');
    expect(sources[1]).toContain('assets/images/ground/dry-shade.png');
    expect(BED_MASKS.dry.lit).toBeDefined();
  });

  it('se met en miroir quand la lune est à gauche (l’arabe)', () => {
    const right = stillBedDrawing(sceneOf('bare', 21.5, 331), FRAME);
    const left = stillBedDrawing(sceneOf('bare', 21.5, 59), FRAME);
    expect(left.tile.transform.a).toBeCloseTo(-right.tile.transform.a, 9);
    expect(left.glow.cx).toBe(59);
  });

  it('ne se dessine que dans son contour quand on lui en donne un', async () => {
    const clip = wallBelowBed(FRAME, VIEW);
    await render(<StillBed scene={sceneOf('bare', 10)} frame={FRAME} clip={clip} testID="wall" />);
    const clips = screen.container.queryAll(({ type }) => type === 'RNSVGClipPath');
    expect(clips).toHaveLength(1);
    const shapes = screen.container.queryAll(({ type }) => type === 'RNSVGPath');
    expect(shapes.length).toBeGreaterThan(0);
  });
});
