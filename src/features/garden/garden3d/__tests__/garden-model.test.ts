import type { GardenStage } from '../../garden-picture';
import {
  comboOf,
  growingPieces,
  isConiferFoliage,
  isItemShown,
  plantFormOf,
  readGardenModel,
  stageDrawCalls,
  visibleInstances,
  visibleRanges,
  type GardenModel,
  type ModelItem,
} from '../garden-model';
import { parseGlb } from '../glb';
import { BEFORE_FIRST_TREE, FIRST_TREE_HIZB } from '../test-support/first-tree';
import { shippedGardenBytes } from '../test-support/shipped-model';

const ALL = 0xfff;

const MODEL: GardenModel = readGardenModel(parseGlb(shippedGardenBytes()));

const stage = (count: number, water: 0 | 1 | 2, foliage: 0 | 1 | 2 | 3): GardenStage => ({
  count,
  water,
  foliage,
});
const item = (
  start: number,
  count: number,
  from: number,
  until: number,
  comboMask = ALL,
): ModelItem => ({
  start,
  count,
  from,
  until,
  comboMask,
});

describe('combinations of water and foliage', () => {
  it('numbers them as the bake does: water times four plus foliage', () => {
    expect(comboOf(stage(5, 0, 0))).toBe(0);
    expect(comboOf(stage(5, 2, 3))).toBe(11);
    expect(comboOf(stage(5, 1, 2))).toBe(6);
  });
});

describe('isItemShown', () => {
  it('shows an item from its count on, up to and excluding its last count', () => {
    expect(isItemShown(item(0, 3, 5, 61), stage(4, 2, 0))).toBe(false);
    expect(isItemShown(item(0, 3, 5, 61), stage(5, 2, 0))).toBe(true);
    expect(isItemShown(item(0, 3, 0, 3), stage(3, 2, 0))).toBe(false);
  });

  it('shows an item only in its water and foliage states', () => {
    const flowingOnly = item(0, 3, 0, 61, 0b1111 << 8);
    expect(isItemShown(flowingOnly, stage(10, 2, 1))).toBe(true);
    expect(isItemShown(flowingOnly, stage(10, 1, 1))).toBe(false);
  });
});

describe('visibleRanges', () => {
  it('joins the ranges of pieces that follow each other into one draw', () => {
    const items = [item(0, 6, 0, 61), item(6, 3, 2, 61), item(9, 3, 9, 61)];
    expect(visibleRanges(items, stage(5, 2, 0))).toEqual([{ start: 0, count: 9 }]);
  });

  it('leaves a hole where a piece is not shown', () => {
    const items = [item(0, 6, 0, 61), item(6, 3, 0, 2), item(9, 3, 0, 61)];
    expect(visibleRanges(items, stage(5, 2, 0))).toEqual([
      { start: 0, count: 6 },
      { start: 9, count: 3 },
    ]);
  });

  it('counts a piece once when two of its items are shown', () => {
    const items = [item(0, 6, 0, 61, 1), item(0, 6, 0, 61, ALL)];
    expect(visibleRanges(items, stage(5, 0, 0))).toEqual([{ start: 0, count: 6 }]);
  });

  it('gives nothing when nothing is shown', () => {
    expect(visibleRanges([item(0, 6, 10, 61)], stage(5, 2, 0))).toEqual([]);
  });
});

describe('visibleInstances', () => {
  it('lists the instances shown, each once, in order', () => {
    const items = [
      { instance: 2, from: 0, until: 61, comboMask: ALL },
      { instance: 0, from: 3, until: 61, comboMask: ALL },
      { instance: 1, from: 9, until: 61, comboMask: ALL },
      { instance: 0, from: 0, until: 61, comboMask: ALL },
    ];
    expect(visibleInstances(items, stage(5, 2, 0))).toEqual([0, 2]);
  });
});

describe('the garden that ships with the app', () => {
  it('has meshes, each with triangles, positions and normals for every vertex', () => {
    expect(MODEL.meshes.length).toBeGreaterThan(10);
    for (const mesh of MODEL.meshes) {
      expect(mesh.index.length % 3).toBe(0);
      expect(mesh.index.length).toBeGreaterThan(0);
      expect(mesh.position.array.length).toBe(mesh.vertexCount * 4);
      expect(mesh.normal.array.length).toBe(mesh.vertexCount * 4);
      expect(Math.max(...mesh.index)).toBeLessThan(mesh.vertexCount);
    }
  });

  it('has a translation, a rotation and a scale for every instance', () => {
    const instanced = MODEL.meshes.filter((mesh) => mesh.instances !== null);
    expect(instanced.length).toBeGreaterThan(0);
    for (const { instances } of instanced) {
      if (instances === null) continue;
      expect(instances.translation.length).toBe(instances.count * 3);
      expect(instances.rotation.length).toBe(instances.count * 4);
      expect(instances.scale.length).toBe(instances.count * 3);
    }
  });

  it('has the pixels of every texture a material names', () => {
    for (const texture of MODEL.textures) {
      expect(texture.pixels.length).toBe(texture.width * texture.height * 4);
    }
    for (const mesh of MODEL.meshes) {
      if (mesh.material.texture !== null)
        expect(MODEL.textures[mesh.material.texture]).toBeDefined();
    }
  });

  const drawn = (s: GardenStage) =>
    MODEL.meshes.filter((mesh) =>
      mesh.instances === null
        ? visibleRanges(mesh.items, s).length > 0
        : visibleInstances(mesh.instances.items, s).length > 0,
    );
  const names = (s: GardenStage) => new Set(drawn(s).map((mesh) => mesh.name));

  it('shows the bare earth with no tree at no element', () => {
    const bare = names(stage(0, 0, 0));
    expect(bare.has('earth')).toBe(true);
    expect([...bare].some((name) => /Tree|Leaves/.test(name))).toBe(false);
  });

  it('shows the trees with their leaves in the full garden', () => {
    const full = names(stage(60, 2, 0));
    expect(full.has('NormalTree_Leaves')).toBe(true);
    expect(full.has('NormalTree_Bark')).toBe(true);
  });

  it('shows no leaves of the trees that shed once every tree is bare, and keeps the branches', () => {
    // Every broadleaf loses its leaves; the plain bushes keep theirs.
    const bare = names(stage(60, 0, 3));
    expect([...bare].some((name) => /NormalTree_Leaves/.test(name))).toBe(false);
    expect(bare.has('NormalTree_Bark')).toBe(true);
  });

  it('keeps the needles of the pines and the fronds of the palms in a drought: they brown', () => {
    // Bare, their models are poles: a dead pine keeps its needles, and the wilt turns them brown.
    const bare = names(stage(60, 0, 3));
    expect(bare.has('PineTree_Leaves')).toBe(true);
    expect(bare.has('PalmTree_Leaves')).toBe(true);
    const needles = MODEL.meshes.find((mesh) => mesh.name === 'PineTree_Leaves');
    expect(needles?.material.wilts).toBe(true);
  });

  it('knows the needles of a conifer from every other foliage: only they turn rust', () => {
    expect(isConiferFoliage('PineTree_Leaves')).toBe(true);
    expect(isConiferFoliage('PalmTree_Leaves')).toBe(false);
    expect(isConiferFoliage('NormalTree_Leaves')).toBe(false);
    expect(isConiferFoliage('PineTree_Bark')).toBe(false);
  });

  it('drains the water painted on the fountain, and on nothing else', () => {
    // The fountain is one piece (Higgsfield): its water is in its texture, not a piece to hide.
    const draining = MODEL.meshes.filter((mesh) => mesh.material.drains);
    expect(draining).toHaveLength(1);
    expect(draining[0]?.material.texture).not.toBeNull();
    expect(draining[0]?.material.wilts).toBe(false);
  });

  it('leaves no shade on the ground where a flower has faded whole', () => {
    // The shade at a foot is one mesh; what it draws shrinks with what still stands.
    const shade = MODEL.meshes.find((mesh) => mesh.name === 'shade');
    expect(shade).toBeDefined();
    const drawn = (s: GardenStage) =>
      visibleRanges(shade?.items ?? [], s).reduce((n, range) => n + range.count, 0);
    expect(drawn(stage(60, 0, 3))).toBeLessThan(drawn(stage(60, 0, 2)));
    expect(drawn(stage(60, 0, 3))).toBeGreaterThan(0);
  });

  it('shows fewer leaf instances when half of the trees are bare', () => {
    const leaves = (s: GardenStage) =>
      MODEL.meshes
        .filter((mesh) => /Tree_Leaves/.test(mesh.name) && mesh.instances !== null)
        .reduce((n, mesh) => n + visibleInstances(mesh.instances?.items ?? [], s).length, 0);
    expect(leaves(stage(60, 0, 2))).toBeLessThan(leaves(stage(60, 0, 1)));
    expect(leaves(stage(60, 0, 2))).toBeGreaterThan(0);
  });

  it('shows the water colour only when the water flows or is low', () => {
    const water = 'ground-6cc3d0';
    expect(names(stage(60, 2, 0)).has(water)).toBe(true);
    expect(names(stage(60, 0, 0)).has(water)).toBe(false);
  });

  it('fills the channels with the colour of each water level, and only that one', () => {
    // The picture tool's colours: flowing water, low water, dry bed.
    const flowing = 'ground-6cc3d0';
    const low = 'ground-7fb3b6';
    const dryBed = 'ground-bfae98';
    const at = (water: 0 | 1 | 2) => names(stage(30, water, 0));
    expect([at(2).has(flowing), at(2).has(low), at(2).has(dryBed)]).toEqual([true, false, false]);
    expect([at(1).has(low), at(1).has(dryBed)]).toEqual([true, false]);
    expect([at(0).has(flowing), at(0).has(low), at(0).has(dryBed)]).toEqual([false, false, true]);
  });

  it('keeps the drawing of the full garden under 80 draws', () => {
    expect(stageDrawCalls(MODEL, stage(60, 2, 0))).toBeLessThanOrEqual(80);
  });

  it('draws the bare earth of its real soil in a handful of draws (D116)', () => {
    // The plot's cut, the earth (ground and raked beds in one), the kerb with its stones, the
    // clods: fewer than the slab, its four borders and its pebbles were.
    expect(stageDrawCalls(MODEL, stage(0, 0, 0))).toBeLessThanOrEqual(5);
  });
});

describe('the real soil of the shipped garden (D116)', () => {
  const earth = MODEL.meshes.filter((mesh) => mesh.material.name === 'earth');

  it('says its earth is a real soil, with furrows every 40 cm, and no other material does', () => {
    expect(earth).toHaveLength(1);
    const soil = earth[0]?.material.soil;
    expect(soil?.furrows).toBe(0.4);
    // The hue of the even tone of its raked beds: a warm brown, as light as 1.
    const [r, g, b] = soil?.even ?? [0, 0, 0];
    expect(0.2126 * r + 0.7152 * g + 0.0722 * b).toBeCloseTo(1, 3);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    const others = MODEL.meshes.filter((mesh) => mesh.material.name !== 'earth');
    expect(others.every((mesh) => mesh.material.soil === null)).toBe(true);
  });

  it('gives the earth the grain of its own texture, repeated, and its tone in its vertices', () => {
    const material = earth[0]?.material;
    const texture = MODEL.textures[material?.texture ?? -1];
    expect(texture?.name).toBe('soil');
    expect([texture?.width, texture?.height]).toEqual([256, 256]);
    expect(material?.vertexColors).toBe(true);
    expect(material?.tint).toBe('dead');
    expect(earth[0]?.uv).not.toBeNull();
    // Colours of four values: the fourth is what softens a furrow, not an opacity.
    expect(earth[0]?.color?.itemSize).toBe(4);
    expect(material?.transparent).toBe(false);
  });

  it('rakes the earth of each bed until the bed is laid, then lays the bed over it', () => {
    const mesh = earth[0];
    if (mesh === undefined) throw new Error('the garden has its earth');
    const triangles = (count: number) =>
      visibleRanges(mesh.items, stage(count, 2, 0)).reduce((sum, range) => sum + range.count, 0) /
      3;
    // Each raked bed is 2 128 triangles; the fresh earth of a bed, 346. The beds come with hizb
    // 3, 5, 6 and 8 (the catalogue): the earth is lighter after each.
    const bare = triangles(0);
    expect(triangles(2)).toBe(bare);
    expect(triangles(3)).toBe(bare - 2128 + 346);
    expect(triangles(4)).toBe(triangles(3));
    expect(triangles(5)).toBe(bare - 2 * (2128 - 346));
    expect(triangles(8)).toBe(bare - 4 * (2128 - 346));
    expect(triangles(60)).toBe(triangles(8));
  });

  it('lays the first bed around the first tree without planting the tree again', () => {
    // The tree came with hizb 2, its bed comes with hizb 3: a thing stands on the ground that was
    // there when it came (tools/garden-3d/lib/ground.mjs). Were the tree lifted onto its bed, it
    // would be another piece from hizb 3 on, and would grow again from its seed with the bed.
    const names = (count: number) =>
      growingPieces(MODEL, stage(count, 2, 0)).map(
        (piece) => MODEL.meshes[piece.mesh]?.material.name ?? '',
      );
    expect(names(BEFORE_FIRST_TREE)).toEqual(
      expect.arrayContaining(['NormalTree_Bark', 'NormalTree_Leaves']),
    );
    const bed = names(FIRST_TREE_HIZB);
    expect(bed).toEqual(expect.arrayContaining(['earth', 'lawn']));
    expect(bed).not.toContain('NormalTree_Bark');
    expect(bed).not.toContain('NormalTree_Leaves');
    // The same instances of the tree before and after its bed (the only tree of the garden at
    // hizb 2), its foot in the earth: at the height of the bare ground, not of the lawn.
    let parts = 0;
    for (const mesh of MODEL.meshes) {
      const instances = mesh.instances;
      if (instances === null || !/^NormalTree_(Bark|Leaves)$/.test(mesh.material.name)) continue;
      const withTree = visibleInstances(instances.items, stage(FIRST_TREE_HIZB, 2, 0));
      const withBed = visibleInstances(instances.items, stage(FIRST_TREE_HIZB + 1, 2, 0));
      expect(withBed).toEqual(withTree);
      for (const k of withTree) expect(instances.translation[k * 3 + 1]).toBeCloseTo(0, 4);
      parts += withTree.length;
    }
    // Its trunk and its leaves.
    expect(parts).toBe(2);
  });

  it('refuses a soil whose furrows have no spacing', () => {
    const glb = parseGlb(shippedGardenBytes());
    const materials = glb.json.materials ?? [];
    const index = materials.findIndex((material) => material.name === 'earth');
    const broken = (soil: unknown) => ({
      ...glb,
      json: {
        ...glb.json,
        materials: materials.map((material, k) =>
          k === index
            ? { ...material, extras: { ...(material.extras as object), soil } }
            : material,
        ),
      },
    });
    const even = [1.2, 0.96, 0.75];
    expect(() => readGardenModel(broken({ furrows: 0, even }))).toThrow(/soil/);
    expect(() => readGardenModel(broken({ furrows: 'wide', even }))).toThrow(/soil/);
    expect(() => readGardenModel(broken('yes'))).toThrow(/soil/);
    // The hue of its even tone: three colours, none missing, none dark.
    expect(() => readGardenModel(broken({ furrows: 0.4 }))).toThrow(/soil/);
    expect(() => readGardenModel(broken({ furrows: 0.4, even: [1, 1] }))).toThrow(/soil/);
    expect(() => readGardenModel(broken({ furrows: 0.4, even: [1, 0, 1] }))).toThrow(/soil/);
    expect(
      readGardenModel(broken({ furrows: 0.3, even })).meshes[index]?.material.name,
    ).toBeDefined();
    // No soil named: an earth of the gardens baked before it.
    expect(
      readGardenModel(broken(undefined)).meshes.every((mesh) => mesh.material.soil === null),
    ).toBe(true);
  });
});

describe('the element growing with the hizb in progress (owner, 25 November 2026)', () => {
  const meshNamed = (index: number): string => MODEL.meshes[index]?.material.name ?? '';

  it('is what the next element count adds to the stage: a tree is its trunk and its leaves', () => {
    // The first tree of the catalogue (a pomegranate), right after the water (D116).
    expect(FIRST_TREE_HIZB).toBe(2);
    const pieces = growingPieces(MODEL, stage(BEFORE_FIRST_TREE, 2, 0));

    // With the shade at its foot, which lies on the ground under it.
    expect(pieces.map((piece) => meshNamed(piece.mesh)).sort()).toEqual([
      'NormalTree_Bark',
      'NormalTree_Leaves',
      'shade',
    ]);
    expect(
      pieces.filter((piece) => meshNamed(piece.mesh) !== 'shade').every((p) => p.instance !== null),
    ).toBe(true);
    expect(plantFormOf(pieces)).toBe('tree');
  });

  it('names each piece by what it is: trunk, foliage, flowers, or built', () => {
    const roles = growingPieces(MODEL, stage(BEFORE_FIRST_TREE, 2, 0)).map((piece) => piece.role);
    expect(roles.sort()).toEqual(['built', 'foliage', 'trunk']);
    expect(growingPieces(MODEL, stage(0, 2, 0)).every((piece) => piece.role === 'built')).toBe(
      true,
    );
  });

  it('a bed of flowers is a plant, the channels are built', () => {
    expect(plantFormOf(growingPieces(MODEL, stage(11, 2, 0)))).toBe('plant');
    expect(plantFormOf(growingPieces(MODEL, stage(0, 2, 0)))).toBe('structure');
  });

  it('follows the water and the foliage of the stage: a bare tree grows no leaves', () => {
    const halfBare = growingPieces(MODEL, stage(BEFORE_FIRST_TREE, 2, 3)).map((piece) =>
      meshNamed(piece.mesh),
    );
    expect(halfBare.sort()).toEqual(['NormalTree_Bark', 'shade']);
  });

  it('is nothing once the garden is complete', () => {
    expect(growingPieces(MODEL, stage(60, 2, 0))).toEqual([]);
  });
});

describe('props placed by the app', () => {
  it('has the seed mound and its sprout, outside the stages', () => {
    const sprout = MODEL.props.sprout ?? [];
    expect(sprout.length).toBeGreaterThan(0);
    expect(sprout.every((mesh) => mesh.items.length === 0 && mesh.instances === null)).toBe(true);
    // Not part of what a stage draws.
    expect(MODEL.meshes.some((mesh) => sprout.includes(mesh))).toBe(false);
  });
});
