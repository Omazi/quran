import * as THREE from 'three';

import type { GardenStage } from '../../garden-picture';
import { DEFAULT_ORBIT } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { DAYLIGHT_LOOK } from '../garden-look';
import { growingPieces, isCoverMaterial, readGardenModel, visibleInstances } from '../garden-model';
import { buildGardenThree, DRAIN_BY_WATER, wiltChunkOf } from '../garden-three';
import { BUILT_PLAN } from '../growth-three';
import { GROWTH_RING } from '../life-three';
import { parseGlb } from '../glb';
import { EARTH_PLAN_ELEMENTS, earthPlanShapes, planDistance } from '../earth-plan';
import { BEFORE_FIRST_TREE, FIRST_TREE_HIZB } from '../test-support/first-tree';
import { shippedGardenBytes } from '../test-support/shipped-model';
import { skyStateAt } from '../../sky/sky-state';

// Building the scene needs no GL context: only drawing does.
const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));

const stage = (count: number, water: 0 | 1 | 2, foliage: 0 | 1 | 2 | 3): GardenStage => ({
  count,
  water,
  foliage,
});

/** The garden's own meshes: not those of its life (fireflies, leaves, birds: life-three.ts). */
function meshes(scene: THREE.Scene): THREE.Mesh[] {
  const found: THREE.Mesh[] = [];
  // The gold plan of day one and the lake the island rests in (D142) are the app's own drawings,
  // not meshes of the model.
  const own = ['garden-life', 'garden-plan', 'garden-lake'].map((name) =>
    scene.getObjectByName(name),
  );
  scene.traverse((object) => {
    let isOwn = own.includes(object);
    object.traverseAncestors((ancestor) => {
      if (own.includes(ancestor)) isOwn = true;
    });
    if (object instanceof THREE.Mesh && !isOwn) found.push(object);
  });
  return found;
}

/** Triangles a stage draws: what the renderer would count, without a renderer. */
function drawnTriangles(scene: THREE.Scene): number {
  let triangles = 0;
  for (const mesh of meshes(scene)) {
    if (!mesh.visible) continue;
    if (mesh instanceof THREE.InstancedMesh) {
      triangles += ((mesh.geometry.index?.count ?? 0) / 3) * mesh.count;
    } else {
      for (const group of mesh.geometry.groups) triangles += group.count / 3;
    }
  }
  return triangles;
}

/** A material's shaders once the garden has added its own lines, without a GL context. */
function compiled(material: THREE.Material): {
  uniforms: Record<string, { value: unknown }>;
  fragmentShader: string;
} {
  const shader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: THREE.ShaderLib.lambert.vertexShader,
    fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
  };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
}

describe("the drought in the garden's own shaders", () => {
  const materialOf = (scene: THREE.Scene, name: string) => {
    const found = meshes(scene).find((mesh) => mesh.name === name)?.material;
    return (Array.isArray(found) ? found[0] : found) as THREE.MeshLambertMaterial;
  };

  it('turns the needles of the pines to rust, and leaves the other foliage its straw', () => {
    // Owner, 28 November 2026: a dry pine turns brown, it does not only grey.
    expect(wiltChunkOf('PineTree_Leaves')).toContain('rust');
    expect(wiltChunkOf('NormalTree_Leaves')).not.toContain('rust');
    expect(wiltChunkOf('PalmTree_Leaves')).toBe(wiltChunkOf('Bush_Leaves'));
    const garden = buildGardenThree(MODEL);
    const needles = materialOf(garden.scene, 'PineTree_Leaves');
    const leaves = materialOf(garden.scene, 'NormalTree_Leaves');
    expect(compiled(needles).fragmentShader).toContain('vec3 rust');
    expect(compiled(leaves).fragmentShader).not.toContain('vec3 rust');
    // Two programs: a cached one for the leaves must not be given to the needles.
    expect(needles.customProgramCacheKey()).not.toBe(leaves.customProgramCacheKey());
    garden.dispose();
  });

  it('browns the needles step by step with the foliage, with the wilt every plant shares', () => {
    const garden = buildGardenThree(MODEL);
    const wilt = compiled(materialOf(garden.scene, 'PineTree_Leaves')).uniforms.uWilt;
    garden.showStage(stage(60, 2, 0));
    expect(wilt?.value).toBe(0);
    garden.showStage(stage(60, 1, 1));
    expect(wilt?.value).toBe(GARDEN_3D.wiltByFoliage[1]);
    garden.showStage(stage(60, 0, 3));
    expect(wilt?.value).toBe(1);
    garden.dispose();
  });

  it("drains the water painted on the fountain as the garden's water goes", () => {
    const garden = buildGardenThree(MODEL);
    const fountain = meshes(garden.scene)
      .flatMap((mesh) => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]))
      .find((material) => compiled(material).uniforms.uDrain !== undefined);
    expect(fountain).toBeDefined();
    const shader = compiled(fountain as THREE.Material);
    expect(shader.fragmentShader).toContain('uniform float uDrain;');
    garden.showStage(stage(60, 2, 0));
    expect(shader.uniforms.uDrain?.value).toBe(0);
    garden.showStage(stage(60, 1, 1));
    expect(shader.uniforms.uDrain?.value).toBeGreaterThan(0);
    expect(shader.uniforms.uDrain?.value).toBeLessThan(1);
    garden.showStage(stage(60, 0, 3));
    expect(shader.uniforms.uDrain?.value).toBe(1);
    expect(DRAIN_BY_WATER).toEqual([1, 0.3, 0]);
    garden.dispose();
  });
});

describe('buildGardenThree: the edges dissolve into the page', () => {
  it('draws no fade at rest, and one once zoomed, whatever the theme (the view is transparent)', () => {
    const garden = buildGardenThree(MODEL);
    garden.setOrbit(DEFAULT_ORBIT, 1.4);
    expect(garden.fade.isVisible()).toBe(false);
    garden.setOrbit({ ...DEFAULT_ORBIT, zoom: 2 }, 1.4);
    expect(garden.fade.isVisible()).toBe(true);
    garden.dispose();
  });
});

describe('buildGardenThree', () => {
  it('makes one mesh per mesh of the model, with the light of the pictures', () => {
    const garden = buildGardenThree(MODEL);
    expect(meshes(garden.scene)).toHaveLength(MODEL.meshes.length);
    const sun = garden.scene.children.find((c) => c instanceof THREE.DirectionalLight);
    expect(sun?.castShadow).toBe(true);
    // The light of the pictures, shaped by the garden's look (garden-look.ts).
    expect((sun as THREE.DirectionalLight).intensity).toBeCloseTo(
      GARDEN_3D.light.sun.intensity * DAYLIGHT_LOOK.key,
      6,
    );
    const sky = garden.scene.children.find((c) => c instanceof THREE.HemisphereLight);
    expect((sky as THREE.HemisphereLight).intensity).toBeCloseTo(
      GARDEN_3D.light.sky.intensity * DAYLIGHT_LOOK.fill,
      6,
    );
    garden.dispose();
  });

  it('draws more of the garden as it grows', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage(stage(0, 0, 0));
    const bare = drawnTriangles(garden.scene);
    garden.showStage(stage(30, 2, 0));
    const half = drawnTriangles(garden.scene);
    garden.showStage(stage(60, 2, 0));
    const full = drawnTriangles(garden.scene);
    expect(bare).toBeLessThan(half);
    expect(half).toBeLessThan(full);
    garden.dispose();
  });

  it('says when a stage changes nothing, so that no frame is drawn for it', () => {
    const garden = buildGardenThree(MODEL);
    expect(garden.showStage(stage(12, 2, 0))).toBe(true);
    expect(garden.showStage(stage(12, 2, 0))).toBe(false);
    garden.dispose();
  });

  it('dries the lawn with the foliage, and the earth only when the garden has died', () => {
    const garden = buildGardenThree(MODEL);
    const material = (name: string) =>
      meshes(garden.scene).find((m) => m.name === name)?.material as THREE.MeshLambertMaterial[];
    garden.showStage(stage(8, 2, 0));
    const lawnGreen = material('lawn')[0]?.color.getHex();
    garden.showStage(stage(8, 0, 3));
    expect(material('lawn')[0]?.color.getHex()).not.toBe(lawnGreen);
    const earthAlive = material('earth')[0]?.color.getHex();
    garden.showStage(stage(0, 0, 3));
    expect(material('earth')[0]?.color.getHex()).not.toBe(earthAlive);
    garden.dispose();
  });

  it('places the camera of the pictures for the default orbit', () => {
    const garden = buildGardenThree(MODEL);
    garden.setOrbit(DEFAULT_ORBIT, 1170 / 816);
    const { camera } = garden;
    const [tx, ty, tz] = GARDEN_3D.picture.target;
    const direction = camera.position
      .clone()
      .sub(new THREE.Vector3(tx, ty, tz))
      .normalize();
    expect((Math.asin(direction.y) * 180) / Math.PI).toBeCloseTo(38, 4);
    expect((Math.atan2(direction.x, direction.z) * 180) / Math.PI).toBeCloseTo(45, 4);
    expect(camera.top - camera.bottom).toBeCloseTo(GARDEN_3D.frame.height, 4);
    garden.dispose();
  });
});

describe('the element growing with the hizb in progress', () => {
  const growingGroup = (three: ReturnType<typeof buildGardenThree>) =>
    three.scene.getObjectByName('growing-element');
  const visibleMeshes = (object: THREE.Object3D | undefined): THREE.Mesh[] => {
    const found: THREE.Mesh[] = [];
    object?.traverse((child) => {
      if (child instanceof THREE.Mesh && child.visible) found.push(child);
    });
    return found;
  };

  it('the channels of hizb 1 trace their whole plan in dug earth from the first page (brief of 29 November 2026)', () => {
    const three = buildGardenThree(MODEL);
    three.showStage(stage(0, 0, 0));
    const planShown = () =>
      visibleMeshes(growingGroup(three)).filter(
        (mesh) =>
          mesh.material instanceof THREE.MeshLambertMaterial &&
          mesh.material.color.getHex() === BUILT_PLAN.color,
      ).length;
    // Nothing before the first page.
    three.showGrowth({ hizb: 1, growth: 0 });
    expect(planShown()).toBe(0);
    three.showGrowth({ hizb: 1, growth: 0.18 });
    const early = planShown();
    // The footprint of every stone edge: the whole cross is recognisable from the first page.
    expect(early).toBe(20);
    // Since « L'eau d'abord » (D111) the stones are laid over their footprint as far as the water
    // has come (the water's reach, in their shader): the footprint stays under them until the end.
    three.showGrowth({ hizb: 1, growth: 0.7 });
    expect(planShown()).toBe(early);
    // Built whole, no plan is left: the stage draws the channels themselves.
    three.showGrowth({ hizb: 1, growth: 1 });
    expect(planShown()).toBe(0);
    three.dispose();
  });

  it('one page: the seed mound and its sprout only', () => {
    const three = buildGardenThree(MODEL);
    three.showStage(stage(BEFORE_FIRST_TREE, 2, 0));
    expect(three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.1 })).toBe(true);
    const shown = visibleMeshes(growingGroup(three));
    expect(shown.length).toBe((MODEL.props.sprout ?? []).length);
    three.dispose();
  });

  it('then the tree itself, its trunk first, and at the end exactly the tree of the next stage', () => {
    const three = buildGardenThree(MODEL);
    three.showStage(stage(BEFORE_FIRST_TREE, 2, 0));
    three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.3 });
    const young = visibleMeshes(growingGroup(three)).map((mesh) => mesh.material);
    expect(young.length).toBeGreaterThan(0);
    three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 1 });
    const grown = visibleMeshes(growingGroup(three));
    // Trunk and leaves, each at the very place the stage draws them, and the shade at their foot.
    expect(grown.filter((mesh) => mesh.name !== 'ground-mark').length).toBe(2);
    expect(grown.filter((mesh) => mesh.name === 'ground-mark').length).toBe(1);
    for (const mesh of grown) expect(mesh.matrix.determinant()).toBeGreaterThan(0);
    three.dispose();
  });

  it('the shade at the foot of a tree grows where the tree stands: it does not slide there', () => {
    const three = buildGardenThree(MODEL);
    three.showStage(stage(BEFORE_FIRST_TREE, 2, 0));
    const middleOf = (mesh: THREE.Mesh): THREE.Vector3 => {
      const range = mesh.geometry.drawRange;
      const position = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.getIndex();
      const box = new THREE.Box3();
      const v = new THREE.Vector3();
      for (let i = range.start; i < range.start + range.count; i += 1) {
        box.expandByPoint(
          v.fromBufferAttribute(position, index?.getX(i) ?? i).applyMatrix4(mesh.matrix),
        );
      }
      return box.getCenter(new THREE.Vector3());
    };
    const markAt = (growth: number) => {
      three.showGrowth({ hizb: FIRST_TREE_HIZB, growth });
      const mark = (growingGroup(three)?.children ?? []).find(
        (child): child is THREE.Mesh => child instanceof THREE.Mesh && child.name === 'ground-mark',
      );
      if (mark === undefined) throw new Error('no shade at the foot of the growing tree');
      // It spreads on the ground: its width grows, not its height.
      return {
        middle: middleOf(mark),
        size: new THREE.Vector3().setFromMatrixScale(mark.matrix).x,
      };
    };
    const young = markAt(0.5);
    const grown = markAt(1);
    expect(young.middle.x).toBeCloseTo(grown.middle.x, 3);
    expect(young.middle.z).toBeCloseTo(grown.middle.z, 3);
    expect(young.size).toBeLessThan(grown.size);
    // The return glide still goes to the tree's foot, which is where its shade is.
    const focus = three.growthFocus();
    expect(focus?.[0]).toBeCloseTo(grown.middle.x, 1);
    expect(focus?.[2]).toBeCloseTo(grown.middle.z, 1);
    three.dispose();
  });

  it('a lawn grows with its grass in a handful of draws: the cover of one model is one mesh', () => {
    // Element 3 is the first bed: its soil, its lawn, and the tufts and wild flowers on it.
    const pieces = growingPieces(MODEL, stage(2, 2, 0));
    const cover = pieces.filter((piece) =>
      isCoverMaterial(MODEL.meshes[piece.mesh]?.material.name ?? ''),
    );
    const coverModels = new Set(cover.map((piece) => piece.mesh)).size;
    expect(cover.length).toBeGreaterThan(20);
    const three = buildGardenThree(MODEL);
    three.showStage(stage(2, 2, 0));
    three.showGrowth({ hizb: 3, growth: 0.6 });
    const group = growingGroup(three);
    const drawn = group?.children ?? [];
    expect(drawn.length).toBe(pieces.length - cover.length + coverModels);
    const instanced = drawn.filter(
      (child): child is THREE.InstancedMesh => child instanceof THREE.InstancedMesh,
    );
    expect(instanced.reduce((sum, mesh) => sum + mesh.count, 0)).toBe(cover.length);
    // Half grown: some tufts are out, the farthest are not yet.
    const sizeOf = (mesh: THREE.InstancedMesh, k: number) => {
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(k, matrix);
      return matrix.getMaxScaleOnAxis();
    };
    const sizes = instanced.flatMap((mesh) =>
      Array.from({ length: mesh.count }, (_, k) => sizeOf(mesh, k)),
    );
    expect(sizes.some((size) => size > 0.01)).toBe(true);
    three.showGrowth({ hizb: 3, growth: 0.02 });
    const early = instanced.flatMap((mesh) =>
      Array.from({ length: mesh.count }, (_, k) => sizeOf(mesh, k)),
    );
    expect(early.filter((size) => size < 0.001).length).toBeGreaterThan(cover.length / 2);
    three.dispose();
  });

  it('at the end every tuft is exactly where the next stage draws it', () => {
    const three = buildGardenThree(MODEL);
    three.showStage(stage(2, 2, 0));
    three.showGrowth({ hizb: 3, growth: 1 });
    const instanced = (growingGroup(three)?.children ?? []).filter(
      (child): child is THREE.InstancedMesh => child instanceof THREE.InstancedMesh,
    );
    // Where each is drawn, and how large: x, z, its largest scale.
    const drawn = instanced.flatMap((mesh) =>
      Array.from({ length: mesh.count }, (_, k) => {
        const matrix = new THREE.Matrix4();
        mesh.getMatrixAt(k, matrix);
        const at = new THREE.Vector3().setFromMatrixPosition(matrix);
        return [at.x, at.z, matrix.getMaxScaleOnAxis()];
      }),
    );
    const expected = MODEL.meshes.flatMap((mesh) => {
      const instances = mesh.instances;
      if (instances === null || !isCoverMaterial(mesh.material.name)) return [];
      const before = new Set(visibleInstances(instances.items, stage(2, 2, 0)));
      return visibleInstances(instances.items, stage(3, 2, 0))
        .filter((k) => !before.has(k))
        .map((k) => [
          instances.translation[k * 3] ?? NaN,
          instances.translation[k * 3 + 2] ?? NaN,
          Math.max(
            instances.scale[k * 3] ?? 0,
            instances.scale[k * 3 + 1] ?? 0,
            instances.scale[k * 3 + 2] ?? 0,
          ),
        ]);
    });
    const sorted = (rows: number[][]) =>
      [...rows].sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0) || (a[1] ?? 0) - (b[1] ?? 0));
    expect(expected.length).toBeGreaterThan(20);
    expect(drawn).toHaveLength(expected.length);
    sorted(drawn).forEach((row, k) => {
      row.forEach((value, axis) =>
        expect(value).toBeCloseTo(sorted(expected)[k]?.[axis] ?? NaN, 4),
      );
    });
    three.dispose();
  });

  it('nothing when the stage does not show every element before it', () => {
    const three = buildGardenThree(MODEL);
    three.showStage(stage(BEFORE_FIRST_TREE - 1, 2, 0));
    three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.5 });
    expect(growingGroup(three)).toBeUndefined();
    three.showStage(stage(BEFORE_FIRST_TREE, 2, 0));
    three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.5 });
    expect(growingGroup(three)).toBeDefined();
    three.showGrowth(null);
    expect(growingGroup(three)).toBeUndefined();
    three.dispose();
  });

  it('nothing changes when the same growth is shown again', () => {
    const three = buildGardenThree(MODEL);
    three.showStage(stage(BEFORE_FIRST_TREE, 2, 0));
    expect(three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.4 })).toBe(true);
    expect(three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.4 })).toBe(false);
    three.dispose();
  });
});

describe('the ring of light on the growing plant (D90: it replaces the callout)', () => {
  const ringOf = (three: ReturnType<typeof buildGardenThree>) => {
    const ring = three.scene.getObjectByName('growth-ring');
    if (!(ring instanceof THREE.Mesh) || !(ring.material instanceof THREE.ShaderMaterial)) {
      throw new Error('the garden has its ring of light');
    }
    return { ring, uniforms: ring.material.uniforms };
  };

  it('opens on the growing plant, stands still with Reduce Motion, hides in a drought', () => {
    const three = buildGardenThree(MODEL);
    three.showStage(stage(BEFORE_FIRST_TREE, 2, 0));
    three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.5 });
    const { ring, uniforms } = ringOf(three);
    expect(ring.visible).toBe(true);
    expect(uniforms.uStill?.value).toBe(0);
    three.setGrowthRingLook('still');
    expect(ring.visible).toBe(true);
    expect(uniforms.uStill?.value).toBe(1);
    three.setGrowthRingLook('hidden');
    expect(ring.visible).toBe(false);
    // A new growth while hidden stays hidden; shown again, it is where the plant grows.
    three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.6 });
    expect(ring.visible).toBe(false);
    three.setGrowthRingLook('pulse');
    expect(ring.visible).toBe(true);
    three.dispose();
  });

  it('marks the place of the first tree, at the edge of the basin, while it grows (D116)', () => {
    const three = buildGardenThree(MODEL);
    // The hizb after the water: the garden counts its channels, the first tree grows.
    expect(FIRST_TREE_HIZB).toBe(2);
    three.showStage(stage(BEFORE_FIRST_TREE, 2, 0));
    three.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 1 / 11 });
    const { ring } = ringOf(three);
    expect(ring.visible).toBe(true);
    const focus = three.growthFocus();
    if (focus === null) throw new Error('the first tree grows somewhere');
    expect(ring.position.x).toBeCloseTo(focus[0], 3);
    expect(ring.position.z).toBeCloseTo(focus[2], 3);
    // On the earth (its bed comes after it), 3 m from each axis: just past the basin (1.7 m with
    // its stone edge), in the quarter of the first bed (east, north).
    expect(focus[1]).toBe(0);
    expect(focus[0]).toBeCloseTo(3, 1);
    expect(focus[2]).toBeCloseTo(-3, 1);
    // On the basin instead while the garden waits for its first drop, then back on the tree.
    three.setGrowthRingPlace('centre');
    expect(ring.position.x).toBeCloseTo(0, 6);
    expect(ring.position.z).toBeCloseTo(0, 6);
    three.setGrowthRingPlace('growth');
    expect(ring.position.x).toBeCloseTo(focus[0], 3);
    three.dispose();
  });

  it('has no ring where nothing grows', () => {
    const three = buildGardenThree(MODEL);
    three.showStage(stage(BEFORE_FIRST_TREE, 2, 0));
    three.showGrowth(null);
    expect(ringOf(three).ring.visible).toBe(false);
    three.dispose();
  });

  it('draws the mockup’s pin: two rings from half to 1.7 times their size, every 2.6 s', () => {
    const three = buildGardenThree(MODEL);
    const { ring } = ringOf(three);
    const shader = (ring.material as THREE.ShaderMaterial).fragmentShader;
    expect(shader).toContain('mix(0.500, 1.700, eased)');
    expect(shader).toContain('uTime / 2.600');
    expect(shader).toContain('fract(t + 0.5)');
    expect(GROWTH_RING.periodS).toBe(2.6);
    three.dispose();
  });
});

describe('the living garden (maquette-wow, validated 27 November 2026)', () => {
  it('is still by default: the garden of the pictures, no life, no sky drawn behind it', () => {
    const garden = buildGardenThree(MODEL);
    expect(garden.scene.getObjectByName('garden-life')?.visible).toBe(false);
    expect(garden.backdrop.isVisible()).toBe(false);
  });

  it('comes alive on the home screen: its life shows and the sky is drawn behind it', () => {
    const garden = buildGardenThree(MODEL);
    garden.setLiving(true);
    expect(garden.scene.getObjectByName('garden-life')?.visible).toBe(true);
    expect(garden.backdrop.isVisible()).toBe(true);
  });

  it('takes the light of the hour, and asks for new shadows only when the sun moved', () => {
    const garden = buildGardenThree(MODEL);
    const night = skyStateAt(22.5);
    expect(garden.setSky(night)).toBe(true);
    const hemisphere = garden.scene.children.find((c) => c instanceof THREE.HemisphereLight);
    expect((hemisphere as THREE.HemisphereLight).intensity).toBeCloseTo(night.hemiIntensity);
    expect(garden.setSky(night)).toBe(false);
    expect(garden.setSky(skyStateAt(9))).toBe(true);
  });

  it('by day, shapes the light of the hour with the look; by night, leaves it as it is drawn', () => {
    const garden = buildGardenThree(MODEL);
    const lights = () => ({
      sky: garden.scene.children.find(
        (c) => c instanceof THREE.HemisphereLight,
      ) as THREE.HemisphereLight,
      sun: garden.scene.children.find(
        (c) => c instanceof THREE.DirectionalLight,
      ) as THREE.DirectionalLight,
    });
    const noon = skyStateAt(13);
    garden.setSky(noon);
    expect(noon.night).toBe(0);
    expect(lights().sky.intensity).toBeCloseTo(noon.hemiIntensity * DAYLIGHT_LOOK.fill, 6);
    expect(lights().sun.intensity).toBeCloseTo(noon.sunIntensity * DAYLIGHT_LOOK.key, 6);
    expect(lights().sun.shadow.intensity).toBeGreaterThanOrEqual(DAYLIGHT_LOOK.shadow);
    const night = skyStateAt(23);
    garden.setSky(night);
    expect(night.night).toBe(1);
    expect(lights().sun.intensity).toBeCloseTo(night.sunIntensity, 6);
    expect(lights().sun.shadow.intensity).toBeCloseTo(night.shadow, 6);
  });

  it('moves the sun a little with the tilt, and says how far from where the shadows were drawn', () => {
    const garden = buildGardenThree(MODEL);
    garden.setSky(skyStateAt(13));
    expect(garden.setTilt({ x: 0, y: 0 })).toBe(0);
    const moved = garden.setTilt({ x: 0.5, y: 0 });
    expect(moved).toBeCloseTo(4.5, 3);
    garden.markShadowsDrawn();
    expect(garden.setTilt({ x: 0.5, y: 0 })).toBe(0);
  });

  it('knows where the growing element stands, for the return glide', () => {
    const garden = buildGardenThree(MODEL);
    expect(garden.growthFocus()).toBeNull();
    garden.showStage({ count: BEFORE_FIRST_TREE, water: 2, foliage: 0 });
    garden.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.3 });
    const focus = garden.growthFocus();
    expect(focus).not.toBeNull();
    expect(focus?.[1]).toBe(0);
    // Inside the 18 m plot.
    expect(Math.abs(focus?.[0] ?? 99)).toBeLessThan(9);
    expect(Math.abs(focus?.[2] ?? 99)).toBeLessThan(9);
  });

  it('moves with time without throwing, its life and its sky', () => {
    const garden = buildGardenThree(MODEL);
    garden.setLiving(true);
    garden.setSky(skyStateAt(22.5));
    garden.setLife({ fireflies: 34, leaves: 9, butterflies: 4, birds: 5 });
    garden.setView(393, 852, 3);
    for (let k = 1; k <= 120; k += 1) garden.tick(k / 60, 1 / 60);
    expect(garden.isRippling()).toBe(false);
    garden.showStage({ count: BEFORE_FIRST_TREE, water: 2, foliage: 0 });
    garden.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.3 });
    garden.rippleAtGrowth(2);
    garden.tick(2.1, 0.1);
    expect(garden.isRippling()).toBe(true);
    garden.tick(5, 0.05);
    expect(garden.isRippling()).toBe(false);
    garden.dispose();
  });
});

describe('letting the scene go frees its GPU memory', () => {
  it('frees the shadow map of the sun, which the renderer made (2048², color and depth: 32 MB)', () => {
    const garden = buildGardenThree(MODEL);
    let sun: THREE.DirectionalLight | null = null;
    garden.scene.traverse((object) => {
      if (object instanceof THREE.DirectionalLight) sun = object;
    });
    expect(sun).not.toBeNull();
    // What WebGLShadowMap makes at the first frame with shadows.
    const map = new THREE.WebGLRenderTarget(4, 4);
    const disposed = jest.fn();
    map.addEventListener('dispose', disposed);
    (sun as unknown as THREE.DirectionalLight).shadow.map = map;
    garden.dispose();
    expect(disposed).toHaveBeenCalledTimes(1);
  });

  it('draws the gold plan of day one only when asked (rendu 4.5)', () => {
    const garden = buildGardenThree(MODEL);
    const plan = garden.scene.getObjectByName('garden-plan');
    expect(plan?.visible).toBe(false);
    garden.setPlan(true);
    expect(plan?.visible).toBe(true);
    // Six loops, each a soft strip under a fine one: two draws since D111 (each vertex knows its
    // loop), where there were twelve.
    expect(plan?.children).toHaveLength(2);
    const strips = (plan?.children ?? []).map(
      (child) => (child as THREE.Mesh).geometry.getAttribute('aLoop').array,
    );
    for (const loops of strips) expect(new Set(loops).size).toBe(6);
    garden.setPlan(false);
    expect(plan?.visible).toBe(false);
    garden.dispose();
  });

  // D117. The plan is the app's own shader, and three.js converts a colour to the screen's colour
  // space only in its own materials: the gold of the token (`planGold`, the mockup's F6DC9C) was
  // written as it is computed, in linear light, and showed as a darker, more orange gold (EBB755
  // measured on the simulator and on the web export: « pâle » beside the validated mockup, whose
  // line measures FBD992). The shader hands its colour to the screen as three.js's materials do.
  it('draws the gold of the plan as the token says it, in the colour space of the screen', () => {
    const garden = buildGardenThree(MODEL);
    const plan = garden.scene.getObjectByName('garden-plan');
    const strips = (plan?.children ?? []) as THREE.Mesh[];
    expect(strips).toHaveLength(2);
    // The line in the plan's gold; its halo in the gold of a line, deeper, as the mockup's light
    // around the line is (D119).
    const tokens: Record<string, string> = {
      'garden-plan-line': 'f6dc9c',
      'garden-plan-halo': 'ce9a3c',
    };
    for (const strip of strips) {
      const material = strip.material as THREE.ShaderMaterial;
      // The colour given is the token's (three.js keeps it in linear light)...
      const gold = (material.uniforms.uColor?.value as THREE.Color).getHexString();
      expect(gold).toBe(tokens[strip.name]);
      // ...and the last thing the shader does is to convert what it wrote for the screen.
      const body = material.fragmentShader.replace(/\s+/g, ' ');
      expect(body).toMatch(/gl_FragColor = vec4\(.*\); #include <colorspace_fragment> }$/);
    }
    garden.dispose();
  });
});

describe('the halo of the gold plan (D119)', () => {
  // The validated mockups light the earth around the plan's line, wide and soft, on both sides,
  // by day and brighter by night; the line itself is whiter by night. Computed in the shader, by
  // the distance to each loop: no texture, no second pass, the same two draws as before.
  const halo = (garden: ReturnType<typeof buildGardenThree>) => {
    const mesh = garden.scene.getObjectByName('garden-plan-halo');
    if (!(mesh instanceof THREE.Mesh)) throw new Error('no halo');
    return { mesh, material: mesh.material as THREE.ShaderMaterial };
  };
  const line = (garden: ReturnType<typeof buildGardenThree>) =>
    (garden.scene.getObjectByName('garden-plan-line') as THREE.Mesh)
      .material as THREE.ShaderMaterial;

  it('lights the earth around each loop in one draw: one flat square per loop, its light added', () => {
    const garden = buildGardenThree(MODEL);
    const { mesh, material } = halo(garden);
    const shapes = earthPlanShapes();
    // Two triangles per loop.
    expect(mesh.geometry.getAttribute('position').count).toBe(shapes.length * 6);
    expect(new Set(mesh.geometry.getAttribute('aLoop').array).size).toBe(shapes.length);
    expect(material.blending).toBe(THREE.AdditiveBlending);
    expect(material.depthTest).toBe(true);
    expect(material.depthWrite).toBe(false);
    // Each square holds its loop and the whole reach of its halo.
    const { reach } = GARDEN_3D.earthPlan.halo;
    const positions = mesh.geometry.getAttribute('position').array;
    shapes.forEach((shape, index) => {
      const xs: number[] = [];
      const zs: number[] = [];
      for (let k = index * 6; k < index * 6 + 6; k += 1) {
        xs.push(positions[k * 3] ?? 0);
        zs.push(positions[k * 3 + 2] ?? 0);
      }
      expect(Math.min(...xs)).toBeLessThanOrEqual(shape.centre[0] - shape.half[0] - reach + 1e-6);
      expect(Math.max(...xs)).toBeGreaterThanOrEqual(
        shape.centre[0] + shape.half[0] + reach - 1e-6,
      );
      expect(Math.min(...zs)).toBeLessThanOrEqual(shape.centre[1] - shape.half[1] - reach + 1e-6);
      expect(Math.max(...zs)).toBeGreaterThanOrEqual(
        shape.centre[1] + shape.half[1] + reach - 1e-6,
      );
    });
    expect(material.fragmentShader).toContain('planDistance');
    garden.dispose();
  });

  it('is brighter by night, and the line whiter at its heart', () => {
    const garden = buildGardenThree(MODEL);
    garden.setSky(skyStateAt(12));
    const dayHalo = halo(garden).material.uniforms.uNight?.value as number;
    const dayLine = line(garden).uniforms.uNight?.value as number;
    garden.setSky(skyStateAt(22.5));
    expect(halo(garden).material.uniforms.uNight?.value).toBeGreaterThan(dayHalo);
    expect(line(garden).uniforms.uNight?.value).toBeGreaterThan(dayLine);
    expect(GARDEN_3D.earthPlan.halo.opacity.night).toBeGreaterThan(
      GARDEN_3D.earthPlan.halo.opacity.day,
    );
    expect(GARDEN_3D.earthPlan.core.night).toBeGreaterThan(GARDEN_3D.earthPlan.core.day);
    garden.dispose();
  });

  it('keeps off the first tree: its foot is farther from every bed than the halo reaches', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage(stage(BEFORE_FIRST_TREE, 2, 0));
    garden.showGrowth({ hizb: FIRST_TREE_HIZB, growth: 0.5 });
    const foot = garden.growthFocus();
    if (foot === null) throw new Error('no tree');
    const shapes = earthPlanShapes();
    const nearest = Math.min(
      ...shapes
        .filter((_, index) => EARTH_PLAN_ELEMENTS[index] !== 'channels')
        .map((shape) => Math.abs(planDistance(shape, foot[0], foot[2]))),
    );
    expect(nearest).toBeGreaterThan(GARDEN_3D.earthPlan.halo.reach);
    garden.dispose();
  });
});
