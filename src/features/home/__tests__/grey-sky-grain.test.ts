/**
 * The sky is smooth (maquette « accueil v2 », D142) : its grain is now a dither of one level out
 * of 255, enough against the bands of a gradient and invisible as a texture — on the owner's
 * iPhone the grain of D88 read as a rough-cast wall. The grey sky of a garden that withers still
 * carries less of it (D112).
 */
import * as THREE from 'three';

import { skyForAppearance, skyInDrought, skyStateAt } from '@/features/garden';
import { buildSkyView } from '@/features/garden/garden3d/sky-three';
import { droughtSkies, skyEnrichment } from '@/ui/sky-tokens';

describe('the smooth sky (D142)', () => {
  it('dithers by one level out of 255 at most: no grain is seen', () => {
    // The shader lightens and darkens by at most `strength / 2` of the full range.
    expect((skyEnrichment.grain.strength / 2) * 255).toBeLessThanOrEqual(1);
    // Something is left, so a gradient still never bands.
    expect(skyEnrichment.grain.strength).toBeGreaterThan(0);
  });
});

describe('the grain of the grey sky', () => {
  it('is a fraction of the blue sky’s, by day and in the night appearance', () => {
    for (const appearance of ['light', 'dark'] as const) {
      const { grain } = droughtSkies[appearance];
      expect(grain).toBeGreaterThan(0);
      expect(grain).toBeLessThanOrEqual(0.5);
    }
  });

  it('is taken by the sky of a drought, and by no other sky', () => {
    const hourSky = skyStateAt(12.5);
    expect(hourSky.grain ?? 1).toBe(1);
    expect(skyForAppearance(hourSky, 'dark').grain ?? 1).toBe(1);
    expect(skyInDrought(hourSky, 'light').grain).toBe(droughtSkies.light.grain);
    expect(skyInDrought(hourSky, 'dark').grain).toBe(droughtSkies.dark.grain);
  });

  it('is what the sky is drawn with: the strength follows the sky it is given', () => {
    const view = buildSkyView();
    view.setView(393, 852, 3);
    const strengthOf = (): unknown => {
      let strength: unknown;
      view.scene.traverse((object) => {
        // The grain is the sixth layer of the sky (`grainQuad`).
        if (object instanceof THREE.Mesh && object.renderOrder === 6) {
          strength = (object.material as THREE.ShaderMaterial).uniforms.uStrength?.value;
        }
      });
      return strength;
    };
    view.setSky(skyStateAt(12.5));
    expect(strengthOf()).toBeCloseTo(skyEnrichment.grain.strength);
    view.setSky(skyInDrought(skyStateAt(12.5), 'light'));
    expect(strengthOf()).toBeCloseTo(skyEnrichment.grain.strength * droughtSkies.light.grain);
    view.setSky(skyStateAt(12.5));
    expect(strengthOf()).toBeCloseTo(skyEnrichment.grain.strength);
    view.dispose();
  });
});
