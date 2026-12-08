import * as THREE from 'three';

import type { GardenStage } from '../../garden-picture';
import { buildGardenThree } from '../../garden3d/garden-three';
import { growingPieces, isCoverMaterial, readGardenModel } from '../../garden3d/garden-model';
import { parseGlb } from '../../garden3d/glb';
import { shippedGardenBytes } from '../../garden3d/test-support/shipped-model';
import { buildGlowMasks, elementPieces } from '../portrait-glow';

// Building the scenes needs no GL context: only drawing does.
const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const WEEK: GardenStage = { count: 24, water: 2, foliage: 0 };

const shownMasks = (scene: THREE.Scene) => {
  const found: THREE.Mesh[] = [];
  scene.traverseVisible((object) => {
    if (object instanceof THREE.Mesh) found.push(object);
  });
  return found;
};

describe('the pieces of an element', () => {
  it('are the pieces its hizb added, that the garden of the evening still shows', () => {
    const fountain = elementPieces(MODEL, 20, WEEK);
    expect(fountain.length).toBeGreaterThan(0);
    const added = growingPieces(MODEL, { ...WEEK, count: 19 }).filter(
      (piece) => !isCoverMaterial(MODEL.meshes[piece.mesh]?.material.name ?? ''),
    );
    // Every piece of the fountain was added by hizb 20.
    for (const piece of fountain) expect(added).toContainEqual(piece);
  });

  it('an element not in the garden of the evening has no piece', () => {
    expect(elementPieces(MODEL, 20, { ...WEEK, count: 19 })).toEqual([]);
  });
});

describe('the glow masks of the portrait', () => {
  it('draw exactly the pieces of the elements asked for, and nothing else', () => {
    const garden = buildGardenThree(MODEL);
    const masks = buildGlowMasks(MODEL, garden.resources);
    masks.show([20], WEEK);
    expect(shownMasks(masks.scene)).toHaveLength(elementPieces(MODEL, 20, WEEK).length);
    masks.show([19, 20, 24], WEEK);
    expect(shownMasks(masks.scene)).toHaveLength(
      [19, 20, 24].reduce((sum, hizb) => sum + elementPieces(MODEL, hizb, WEEK).length, 0),
    );
    masks.show([], WEEK);
    expect(shownMasks(masks.scene)).toHaveLength(0);
    masks.dispose();
    garden.dispose();
  });

  it('share the garden’s buffers instead of copying them (memory)', () => {
    const garden = buildGardenThree(MODEL);
    const masks = buildGlowMasks(MODEL, garden.resources);
    masks.show([20], WEEK);
    const [piece] = elementPieces(MODEL, 20, WEEK);
    const source = piece === undefined ? undefined : MODEL.meshes[piece.mesh];
    const [mask] = shownMasks(masks.scene);
    expect(source).toBeDefined();
    if (source === undefined || mask === undefined) return;
    expect(mask.geometry.getAttribute('position')).toBe(
      garden.resources.geometryOf(source).getAttribute('position'),
    );
    masks.dispose();
    garden.dispose();
  });

  it('cut leaves along their texture, as the garden draws them, not as square cards', () => {
    const garden = buildGardenThree(MODEL);
    const masks = buildGlowMasks(MODEL, garden.resources);
    // The olive tree of hizb 19 has textured leaves.
    masks.show([19], WEEK);
    const cut = shownMasks(masks.scene).filter((mesh) => {
      const material = mesh.material as THREE.ShaderMaterial;
      return material.defines?.USE_CUT === '' && material.uniforms.uMap?.value !== null;
    });
    expect(cut.length).toBeGreaterThan(0);
    masks.dispose();
    garden.dispose();
  });
});
