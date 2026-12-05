import * as THREE from 'three';

import { GARDEN_3D } from '../config';
import { earthPlanShown } from '../earth-plan';
import { FIRST_WATER, reachOfGrowth, waterDistance, WATER_REACH_ALL } from '../first-water';
import { readGardenModel } from '../garden-model';
import { buildGardenThree, WATER_MOOD_S } from '../garden-three';
import { parseGlb } from '../glb';
import { BUILT_PLAN, firstWaterPieces, waterBoxesOf, waterExtentOf } from '../growth-three';
import { WATER_LOOK } from '../living-three';
import { shippedGardenBytes } from '../test-support/shipped-model';

// Building the scene needs no GL context: only drawing does.
const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));
const BARE = { count: 0, water: 0, foliage: 0 } as const;
const page = (n: number) => n / FIRST_WATER.pages;

interface Compiled {
  uniforms: Record<string, { value: unknown }>;
  vertexShader: string;
  fragmentShader: string;
}

/** A material's shaders once the garden has added its own lines, without a GL context. */
function compiled(material: THREE.Material): Compiled {
  const shader: Compiled = {
    uniforms: {},
    vertexShader: THREE.ShaderLib.lambert.vertexShader,
    fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
  };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
}

function materialsOf(object: THREE.Object3D): THREE.Material[] {
  const found: THREE.Material[] = [];
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
      found.push(material as THREE.Material);
    }
  });
  return found;
}

function named(scene: THREE.Scene, name: string): THREE.Material {
  const material = materialsOf(scene).find((candidate) => candidate.name === name);
  if (material === undefined) throw new Error(`no material ${name}`);
  return material;
}

function growing(scene: THREE.Scene): THREE.Object3D {
  const group = scene.getObjectByName('growing-element');
  if (group === undefined) throw new Error('nothing grows');
  return group;
}

/** The shared uniform of a name, read from the water's own shader. */
function waterUniform(scene: THREE.Scene, uniform: string): { value: unknown } {
  const found = compiled(named(scene, 'ground-6cc3d0')).uniforms[uniform];
  if (found === undefined) throw new Error(`no uniform ${uniform}`);
  return found;
}

const EXTENT = waterExtentOf(waterBoxesOf(MODEL, firstWaterPieces(MODEL, BARE) ?? []));

describe('the first water of the shipped garden (D111)', () => {
  it('is the channels of the first hizb: a basin and four arms to the ends of the plot', () => {
    expect(firstWaterPieces(MODEL, BARE)).not.toBeNull();
    // The basin is 3 m across, the arms end 8.25 m from the fountain.
    expect(EXTENT.basin).toBeCloseTo(waterDistance(1.5, 1.5), 2);
    expect(EXTENT.far).toBeCloseTo(8.25, 1);
    // No other element is a first water: only a garden with nothing in it.
    expect(firstWaterPieces(MODEL, { count: 1, water: 2, foliage: 0 })).toBeNull();
    expect(firstWaterPieces(MODEL, { count: 19, water: 2, foliage: 0 })).toBeNull();
  });

  it('draws the growing channels with the flowing water, never the colour of a dry bed', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage(BARE);
    garden.showGrowth({ hizb: 1, growth: page(1) });
    const names = new Set(materialsOf(growing(garden.scene)).map((material) => material.name));
    expect(names).toContain('ground-6cc3d0');
    expect(names).not.toContain('ground-bfae98');
    garden.dispose();
  });

  it.each([1, 3, 6, 10])('shows the water as far as %i pages take it', (n) => {
    const garden = buildGardenThree(MODEL);
    garden.showStage(BARE);
    garden.showGrowth({ hizb: 1, growth: page(n) });
    expect(waterUniform(garden.scene, 'uWaterReach').value).toBeCloseTo(
      reachOfGrowth(page(n), EXTENT),
      6,
    );
    garden.dispose();
  });

  it('shows the dug earth past the reach, and lets the stage take over when the hizb is done', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage(BARE);
    garden.showGrowth({ hizb: 1, growth: page(4) });
    const bed = waterUniform(garden.scene, 'uWaterBed').value as THREE.Color;
    expect(bed.getHex()).toBe(BUILT_PLAN.color);
    garden.showGrowth({ hizb: 1, growth: 1 });
    expect(waterUniform(garden.scene, 'uWaterReach').value).toBe(WATER_REACH_ALL);
    // The stage with the channels: all its water, and a dry bed's colour should it ever be held.
    garden.showStage({ count: 1, water: 2, foliage: 0 });
    garden.showGrowth({ hizb: 2, growth: 0.1 });
    expect(waterUniform(garden.scene, 'uWaterReach').value).toBe(WATER_REACH_ALL);
    expect(bed.getHex()).toBe(WATER_LOOK.dryBed);
    garden.dispose();
  });

  it('reveals the water in its own shader: no texture, a distance and a mix', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage({ count: 1, water: 2, foliage: 0 });
    const { fragmentShader } = compiled(named(garden.scene, 'ground-6cc3d0'));
    expect(fragmentShader).toContain('uniform float uWaterReach;');
    expect(fragmentShader).toContain('float waterDistance( vec2 p )');
    expect(fragmentShader).toContain('mix( uWaterBed, diffuseColor.rgb, waterShown )');
    expect(fragmentShader).not.toContain('texture2D( uWater');
    garden.dispose();
  });

  it('lays the stone edges ahead of the water, the same on the four arms, without a shadow', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage(BARE);
    garden.showGrowth({ hizb: 1, growth: page(2) });
    const stones: THREE.Mesh[] = [];
    growing(garden.scene).traverse((child) => {
      if (
        child instanceof THREE.Mesh &&
        (child.material as THREE.Material).name === 'ground-d3c8b5'
      )
        stones.push(child);
    });
    expect(stones.length).toBe(20);
    for (const stone of stones) {
      expect(stone.castShadow).toBe(false);
      // Whole, where the stage will draw it: nothing pops.
      expect(stone.matrix.elements[0]).toBeCloseTo(stone.matrix.elements[5] ?? 0, 9);
    }
    const stoneMaterial = stones[0]?.material as THREE.Material;
    const { fragmentShader, uniforms } = compiled(stoneMaterial);
    expect(fragmentShader).toContain(
      `uWaterReach + ${FIRST_WATER.stoneLead.toFixed(2)} ) discard;`,
    );
    expect(uniforms.uWaterReach).toBe(waterUniform(garden.scene, 'uWaterReach'));
    // The stage's own stones are not cut: another program.
    garden.showStage({ count: 1, water: 2, foliage: 0 });
    const staged = named(garden.scene, 'ground-d3c8b5');
    expect(compiled(staged).fragmentShader).not.toContain('discard;\n  vec4 diffuseColor');
    expect(staged.customProgramCacheKey()).not.toBe(stoneMaterial.customProgramCacheKey());
    garden.dispose();
  });

  it('keeps the stones around the basin whole once the basin is full', () => {
    // The basin's surround ends 1.7 m from the axis: its corner must be inside the stones' reach.
    expect(EXTENT.basin + FIRST_WATER.stoneLead).toBeGreaterThan(waterDistance(1.7, 1.7));
  });

  it('wets the earth around the water, as far as the water has come', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage(BARE);
    const earth = compiled(named(garden.scene, 'earth'));
    const wet = earth.uniforms.uLookWet?.value as THREE.Vector2;
    expect(earth.fragmentShader).toContain('uLookWetTone');
    expect(wet.x).toBe(0);
    garden.showGrowth({ hizb: 1, growth: page(3) });
    expect(wet.x).toBe(1);
    expect(wet.y).toBeCloseTo(reachOfGrowth(page(3), EXTENT), 6);
    const boxes = earth.uniforms.uLookWetBoxes?.value as THREE.Vector4[];
    // The basin and the two channels that cross it; the deep middles lie inside them.
    expect(boxes.filter((box) => box.z > 0).length).toBe(3);
    // A dry garden wets nothing; low water, half as much.
    garden.showGrowth(null);
    garden.showStage({ count: 1, water: 0, foliage: 0 });
    expect(wet.x).toBe(0);
    garden.showStage({ count: 1, water: 1, foliage: 0 });
    expect(wet.x).toBe(GARDEN_3D.earth.wet.low);
    garden.showStage({ count: 1, water: 2, foliage: 0 });
    expect(wet.x).toBe(1);
    garden.dispose();
  });

  it('gives an earth without a real soil a fine grain worked out in its shader, and only the earth', () => {
    // The gardens of the other levels, until they have their own soil (D116): the shipped garden
    // with the soil taken from its earth.
    const withoutSoil = {
      ...MODEL,
      meshes: MODEL.meshes.map((mesh) =>
        mesh.material.name === 'earth'
          ? { ...mesh, material: { ...mesh.material, soil: null } }
          : mesh,
      ),
    };
    const garden = buildGardenThree(withoutSoil);
    garden.showStage({ count: 3, water: 2, foliage: 0 });
    expect(compiled(named(garden.scene, 'earth')).fragmentShader).toContain('lookGrain');
    expect(compiled(named(garden.scene, 'lawn')).fragmentShader).not.toContain('lookGrain');
    expect(compiled(named(garden.scene, 'ground-6cc3d0')).fragmentShader).not.toContain(
      'lookGrain',
    );
    // Sober: the earth's colour moves by a few percent at most.
    const { fineAmount, coarseAmount } = GARDEN_3D.earth.grain;
    expect((fineAmount + coarseAmount) / 2).toBeLessThan(0.16);
    garden.dispose();
  });

  it('lays no worked-out grain on the real soil of the shipped garden: it softens its furrows instead (D116)', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage({ count: 0, water: 0, foliage: 0 });
    const earth = compiled(named(garden.scene, 'earth')).fragmentShader;
    expect(earth).not.toContain('lookGrain');
    expect(earth).toContain('lookFurrow');
    // The earth the water wets is still drawn by the earth's own shader (D111).
    expect(earth).toContain('uLookWetTone');
    for (const other of ['slab', 'ground-ddd3c2']) {
      expect(compiled(named(garden.scene, other)).fragmentShader).not.toContain('lookFurrow');
    }
    // Two kinds of earth are two programs: one must never be handed the other's shader.
    const key = (named(garden.scene, 'earth') as THREE.Material).customProgramCacheKey();
    expect(key).toContain('soil');
    garden.dispose();
  });
});

describe('the gold plan in the scene (D111)', () => {
  const plan = (garden: ReturnType<typeof buildGardenThree>) => {
    const group = garden.scene.getObjectByName('garden-plan');
    if (group === undefined) throw new Error('no plan');
    const line = group.getObjectByName('garden-plan-line') as THREE.Mesh;
    const uniforms = (line.material as THREE.ShaderMaterial).uniforms;
    return {
      group,
      shown: () => [...((uniforms.uShown?.value ?? []) as number[])],
      wave: uniforms.uWave?.value as THREE.Vector2,
    };
  };

  it('draws the whole plan in two draws, each loop shown or not by a number', () => {
    const garden = buildGardenThree(MODEL);
    const { group, shown } = plan(garden);
    expect(group.children).toHaveLength(2);
    expect(group.visible).toBe(false);
    garden.setPlan(true);
    expect(group.visible).toBe(true);
    expect(shown()).toEqual([1, 1, 1, 1, 1, 1]);
    garden.setPlan(earthPlanShown({ hizbCompleted: 3, hasFirstWater: true }));
    expect(shown()).toEqual([1, 1, 1, 0, 0, 0]);
    garden.setPlan(earthPlanShown({ hizbCompleted: 8, hasFirstWater: true }));
    expect(group.visible).toBe(false);
    garden.dispose();
  });

  it('lets a trace go in a fade when its element is there, in the frames of the garden', () => {
    const garden = buildGardenThree(MODEL);
    const { shown } = plan(garden);
    garden.setPlan(true);
    garden.setPlan(earthPlanShown({ hizbCompleted: 0, hasFirstWater: true }), true);
    expect(shown()[4]).toBe(1);
    expect(garden.isAnimating()).toBe(true);
    garden.tick(1, GARDEN_3D.earthPlan.fadeMs / 2000);
    expect(shown()[4]).toBeCloseTo(0.5, 5);
    garden.tick(2, 1);
    expect(shown()).toEqual([1, 1, 1, 1, 0, 0]);
    expect(garden.isAnimating()).toBe(false);
    garden.dispose();
  });

  it('sends a wave of light across the plan from the basin, then nothing moves', () => {
    const garden = buildGardenThree(MODEL);
    const { wave } = plan(garden);
    const { waveMs, waveDelayMs, waveReach } = GARDEN_3D.earthPlan;
    garden.setPlan(true);
    garden.wavePlan(10);
    expect(garden.isAnimating()).toBe(true);
    garden.tick(10 + (waveDelayMs + waveMs / 2) / 1000, 0.016);
    expect(wave.x).toBeCloseTo(waveReach / 2, 3);
    expect(wave.y).toBeCloseTo(1, 3);
    garden.tick(10 + (waveDelayMs + waveMs) / 1000 + 0.01, 0.016);
    expect(wave.y).toBe(0);
    expect(garden.isAnimating()).toBe(false);
    garden.dispose();
  });
});

describe('the ring of light, the water of the day and the water that comes back (D111)', () => {
  it('lays the ring on the basin when asked, where the first drop will fall', () => {
    const garden = buildGardenThree(MODEL);
    garden.setLiving(true);
    garden.showStage(BARE);
    garden.showGrowth(null);
    const ring = garden.scene.getObjectByName('growth-ring') as THREE.Mesh;
    expect(ring.visible).toBe(false);
    garden.setGrowthRingPlace('centre');
    expect(ring.visible).toBe(true);
    expect(ring.position.x).toBe(0);
    expect(ring.position.z).toBe(0);
    garden.setGrowthRingLook('hidden');
    expect(ring.visible).toBe(false);
    garden.dispose();
  });

  it('makes the water calm in the morning, running after a page, gold at the goal', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage({ count: 1, water: 2, foliage: 0 });
    const mood = waterUniform(garden.scene, 'uWaterMood');
    const gold = waterUniform(garden.scene, 'uWaterGold');
    expect([mood.value, gold.value]).toEqual([1, 0]);
    garden.setWaterMood('calm');
    expect([mood.value, gold.value]).toEqual([0, 0]);
    garden.setWaterMood('golden');
    expect([mood.value, gold.value]).toEqual([1, 1]);
    // Eased, in the frames of the garden; nothing moves once it is there.
    garden.setWaterMood('calm', true);
    expect(mood.value).toBe(1);
    garden.tick(1, WATER_MOOD_S / 2);
    expect(mood.value).toBeCloseTo(0.5, 5);
    garden.tick(2, WATER_MOOD_S);
    expect([mood.value, gold.value]).toEqual([0, 0]);
    expect(garden.isAnimating()).toBe(false);
    garden.dispose();
  });

  it('keeps a dry bed dry, then lets the water run back from the basin to the ends', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage({ count: 1, water: 2, foliage: 0 });
    const reach = waterUniform(garden.scene, 'uWaterReach');
    garden.holdWater();
    expect(reach.value).toBe(0);
    expect(garden.isAnimating()).toBe(false);
    garden.returnWater(5);
    expect(garden.isAnimating()).toBe(true);
    garden.tick(5 + FIRST_WATER.returnMs / 2000, 0.016);
    expect(reach.value as number).toBeGreaterThan(EXTENT.basin);
    expect(reach.value as number).toBeLessThan(EXTENT.far + FIRST_WATER.edge);
    garden.tick(5 + FIRST_WATER.returnMs / 1000 + 0.01, 0.016);
    expect(reach.value).toBe(WATER_REACH_ALL);
    expect(garden.isAnimating()).toBe(false);
    // A touch: all the water at once.
    garden.holdWater();
    garden.showAllWater();
    expect(reach.value).toBe(WATER_REACH_ALL);
    garden.dispose();
  });

  it('fades the water in for Reduce Motion', () => {
    const garden = buildGardenThree(MODEL);
    garden.showStage({ count: 1, water: 2, foliage: 0 });
    const shown = waterUniform(garden.scene, 'uWaterShown');
    expect(shown.value).toBe(1);
    garden.setWaterShown(0.25);
    expect(shown.value).toBe(0.25);
    garden.setWaterShown(4);
    expect(shown.value).toBe(1);
    garden.dispose();
  });
});
