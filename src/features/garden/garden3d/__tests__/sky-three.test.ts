/**
 * The sky drawn by the garden's render loop (sky-three.ts): the haze and the grain of the award
 * redesign (D88), and what the whole sky costs a frame. Building the scene needs no GL context.
 */
import * as THREE from 'three';

import { skyEnrichment } from '@/ui/sky-tokens';

import { skyStateAt } from '../../sky/sky-state';
import { buildSkyView, grainTile, SKY_BUDGET } from '../sky-three';

function seededChance(): () => number {
  let state = 3;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

describe('the grain of the sky (D88)', () => {
  it('is a tile of 200 × 200 grey levels, the same every launch, spread over the whole range', () => {
    const { size, seed } = skyEnrichment.grain;
    const tile = grainTile(size, seed);
    expect(tile).toHaveLength(40_000);
    expect(grainTile(size, seed)).toEqual(tile);
    const mean = tile.reduce((sum, value) => sum + value, 0) / tile.length;
    // Centred on mid-grey: it lightens as much as it darkens, so the sky keeps its colour.
    expect(mean).toBeGreaterThan(120);
    expect(mean).toBeLessThan(135);
    expect(Math.min(...tile)).toBeLessThan(5);
    expect(Math.max(...tile)).toBeGreaterThan(250);
  });

  it('refuses a tile without a whole size', () => {
    expect(() => grainTile(0, 4)).toThrow(RangeError);
    expect(() => grainTile(2.5, 4)).toThrow(RangeError);
  });

  it('never moves the sky by more than a few per cent', () => {
    expect(skyEnrichment.grain.strength / 2).toBeLessThanOrEqual(0.08);
  });
});

describe('the sky stays light enough for an iPhone X (D88)', () => {
  it.each([
    ['noon', 12.5],
    ['sunset', 18.4],
    ['midnight', 0],
  ])('at %s, draws at most 8 times a frame and holds one texture of 40 KB', (_, hour) => {
    const view = buildSkyView();
    view.setView(375, 812, 3);
    view.setSky(skyStateAt(hour));
    // Long enough for a shooting star to have a chance at night.
    const chance = seededChance();
    for (let frame = 0; frame < 600; frame += 1) view.update(frame / 60, 1 / 60, chance);
    const { drawCalls, textureBytes } = view.budget();
    expect(drawCalls).toBeLessThanOrEqual(SKY_BUDGET.drawCalls);
    expect(textureBytes).toBeLessThanOrEqual(SKY_BUDGET.textureBytes);
    view.dispose();
  });

  it('lays the haze over the horizon with the colour and the opacity of the hour', () => {
    const view = buildSkyView();
    const noon = skyStateAt(12.5);
    view.setSky(noon);
    let haze: THREE.ShaderMaterial | undefined;
    view.scene.traverse((object) => {
      if (object instanceof THREE.Mesh && object.renderOrder === 5) {
        haze = object.material as THREE.ShaderMaterial;
      }
    });
    expect(haze?.uniforms.uAlpha?.value).toBeCloseTo(noon.hazeAlpha);
    expect((haze?.uniforms.uColor?.value as THREE.Color).getHexString()).toBe(noon.haze.slice(1));
    view.dispose();
  });
});
