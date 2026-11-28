import * as THREE from 'three';

import { DEAD_DECOR, buildDeadDecor, mutedLight, seededRandom } from '../dead-three';
import { readGardenModel } from '../garden-model';
import { parseGlb } from '../glb';
import { shippedGardenBytes } from '../test-support/shipped-model';

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));

function meshesOf(group: THREE.Object3D): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) found.push(object);
  });
  return found;
}

describe('the dead garden decor', () => {
  it('is the same on every run (seeded)', () => {
    const a = seededRandom();
    const b = seededRandom();
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('holds clods, two withered trees, stumps, dry stalks and fallen leaves', () => {
    const decor = buildDeadDecor(MODEL);
    const meshes = meshesOf(decor.group);
    const stalks = DEAD_DECOR.stalkTufts * DEAD_DECOR.stalksPerTuft;
    expect(meshes.length).toBeGreaterThan(DEAD_DECOR.clods + stalks + DEAD_DECOR.leaves);
    decor.dispose();
  });

  it('stays on the beds of the island, away from the cross of paths', () => {
    const decor = buildDeadDecor(MODEL);
    decor.group.updateMatrixWorld(true);
    const point = new THREE.Vector3();
    for (const child of decor.group.children) {
      child.getWorldPosition(point);
      expect(Math.abs(point.x)).toBeLessThan(8);
      expect(Math.abs(point.z)).toBeLessThan(8);
      expect(Math.abs(point.x) > 1.6 && Math.abs(point.z) > 1.6).toBe(true);
    }
    decor.dispose();
  });

  it('is hidden in a living garden and fades in as the garden dies', () => {
    const decor = buildDeadDecor(MODEL);
    expect(decor.group.visible).toBe(false);
    decor.setDead(0.5);
    expect(decor.group.visible).toBe(true);
    const material = meshesOf(decor.group)[0]?.material as THREE.MeshLambertMaterial;
    expect(material.opacity).toBeCloseTo(0.6);
    expect(material.transparent).toBe(true);
    decor.setDead(1);
    expect(material.opacity).toBe(1);
    expect(material.transparent).toBe(false);
    decor.setDead(0);
    expect(decor.group.visible).toBe(false);
    decor.dispose();
  });

  it('mutes the light as the mockup does: sun −28 %, sky −12 % when dead', () => {
    expect(mutedLight(0)).toEqual({ sun: 1, sky: 1 });
    expect(mutedLight(1).sun).toBeCloseTo(0.72);
    expect(mutedLight(1).sky).toBeCloseTo(0.88);
    expect(mutedLight(2)).toEqual(mutedLight(1));
  });
});
