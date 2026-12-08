/**
 * The element of the hizb in progress, growing in the 3D garden (owner, 25 November 2026: "if I
 * read 2 or 3 pages of a hizb of 10 I must see a small sprout; the tree grows little by little,
 * young first, then its leaves appear"). Its pieces are those the stage with one more element
 * draws (`growingPieces`), drawn here apart from the stage, each with its own transform:
 *
 * - a tree: the seed mound and its sprout (the `sprout` prop) from the first page, then the tree
 *   scaled from its foot, its trunk thin at first; its branches grow from where they meet the
 *   trunk, its leaves swell cluster by cluster from their centres, its flowers or fruit last;
 * - a plant (flowers, bushes): each clump comes up from the ground, one after another;
 * - a built element (channels, walls, a pavilion): piece by piece, each from its foot;
 * - the ground cover that comes with a lawn or with the full bloom (tufts, wild flowers): each
 *   from its own foot, the nearest to the garden's centre first, all those of one model drawn as
 *   one instanced mesh, so that a lawn of a hundred tufts costs a few draws, not a hundred;
 * - what lies on the ground under the element (the shade at its foot, the light of a lamp): it
 *   spreads from its own middle as the element grows, where it lies;
 * - the first water of a garden (the channels of its first hizb, D111 « L'eau d'abord »): the
 *   water itself, in its flowing colour, shown from the basin outward as far as the pages read
 *   (`reachOfGrowth`), its stone edges laid just ahead of it, the rest of its bed traced in dug
 *   earth. Nothing pops: the water advances, the same on the four arms.
 *
 * The per-vertex growth (branches, leaves) is a few lines in the vertex shader (`GROW_VERTEX`),
 * driven by two uniforms: nothing is rebuilt as the growth changes, so it animates in the render
 * loop without a React render (`GardenSurface`). At growth 1 every piece is exactly as the stage
 * draws it: the stage takes over without a seam.
 */

import * as THREE from 'three';

import type { GardenStage } from '../garden-picture';
import {
  growthPose,
  POP_SPRING,
  popScale,
  SPROUT_SHARE,
  staggered,
  type GrowthForm,
} from '../growth-pose';
import {
  growingPieces,
  isCoverMaterial,
  isGroundMark,
  plantFormOf,
  type GardenModel,
  type GrowingPiece,
  type ModelMaterial,
  type ModelMesh,
  type PieceRole,
} from './garden-model';
import { reachOfGrowth, waterDistance, WATER_REACH_ALL, type WaterExtent } from './first-water';
import { waterKindOf, WATER_LOOK } from './living-three';
import type { WaterBox } from './look-three';
import { BRANCH_TIMING, LEAF_TIMING, partGrowth, positionsOf } from './plant-parts';

/** What `buildGardenThree` lends the growth: its geometry and materials, made once. */
export interface GrowthResources {
  readonly model: GardenModel;
  readonly scene: THREE.Scene;
  /** The geometry of a model mesh, as the stage draws it. */
  readonly geometryOf: (mesh: ModelMesh) => THREE.BufferGeometry;
  /**
   * The material of a model mesh; with `grows`, its vertices move with `uGrow`; with `leadsWater`,
   * it is drawn only as far as the water's reach and a little ahead (the stones of the first
   * channels). Either makes a material of its own, which the caller disposes of.
   */
  readonly materialOf: (
    source: ModelMaterial,
    grows?: GrowUniforms,
    leadsWater?: boolean,
  ) => THREE.MeshLambertMaterial;
  /** The water's reach and what lies past it, shared with every water material (living-three). */
  readonly water: {
    readonly reach: { value: number };
    readonly bed: { value: THREE.Color };
  };
}

export interface GrowUniforms {
  readonly uGrow: { value: number };
  readonly uGrowWindow: { value: number };
}

/** The highest point of a mesh, in its own (quantised) space. */
function topOf(mesh: ModelMesh): number {
  const positions = positionsOf(mesh);
  let top = 0;
  for (let k = 1; k < positions.length; k += 3) top = Math.max(top, positions[k] ?? 0);
  return top;
}

/** Plants: the last clump starts this far into the growth. Built pieces: the same, and each takes the window. */
const PLANT_STAGGER = 0.5;
const BUILT = { stagger: 0.75, window: 0.25 } as const;

/**
 * The plan of a low built element made of many pieces (the channels, the paving: at least
 * `minUnits` pieces, each lower than `maxHeight` metres; not a lawn's bed), traced on the ground in dug earth while it is built: every piece not built yet shows as
 * its own footprint, flattened to `flatten` of its height. The channels of the first hizb are
 * then recognisable from their first page, and the part built is the part read (owner's brief on
 * the home's clarity, 29 November 2026: « les petits segments ne permettent pas de reconnaître des
 * canaux »).
 */
export const BUILT_PLAN = { color: 0x7d5c3e, maxHeight: 0.9, flatten: 0.05, minUnits: 4 } as const;

/**
 * Scales each vertex about its pivot by the pop of its own progress (`popScale` of
 * `staggered(uGrow, delay, window)`, the same spring as growth-pose.ts).
 */
const GROW_COMMON = `#include <common>
attribute vec3 aGrowPivot;
attribute float aGrowDelay;
uniform float uGrow;
uniform float uGrowWindow;
float growPop(float t) {
  if (t <= 0.0) return 0.0;
  if (t >= 1.0) return 1.0;
  float zeta = ${POP_SPRING.damping.toFixed(3)};
  float decay = ${POP_SPRING.decay.toFixed(3)};
  float root = sqrt(1.0 - zeta * zeta);
  float damped = decay / zeta * root;
  return 1.0 - exp(-decay * t) * (cos(damped * t) + zeta / root * sin(damped * t));
}`;
const GROW_VERTEX = `#include <begin_vertex>
{
  float growT = clamp((uGrow - aGrowDelay) / uGrowWindow, 0.0, 1.0);
  transformed = aGrowPivot + (transformed - aGrowPivot) * growPop(growT);
}`;

/** Adds the growth to a material's vertex shader (the main pass and the shadow's). */
export function injectGrowth(
  shader: THREE.WebGLProgramParametersWithUniforms,
  uniforms: GrowUniforms,
): void {
  shader.uniforms.uGrow = uniforms.uGrow;
  shader.uniforms.uGrowWindow = uniforms.uGrowWindow;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', GROW_COMMON)
    .replace('#include <begin_vertex>', GROW_VERTEX);
}

function newUniforms(window: number): GrowUniforms {
  return { uGrow: { value: 0 }, uGrowWindow: { value: window } };
}

/** One piece on screen and how it moves with the growth. */
interface Shown {
  readonly object: THREE.Object3D;
  readonly update: (growth: number) => void;
}

export interface GrowthView {
  /** Shows the element growing at `growth` (0 to 1). */
  update(growth: number): void;
  /**
   * Where the element grows, in the garden's metres, on the ground: the foot of a tree, the middle
   * of a plant's clumps or of a built thing's pieces. The return glide goes there.
   */
  readonly focus: THREE.Vector3;
  /**
   * The first water of the garden, when this element is it: its pieces on the ground, for the
   * earth it wets. Null for any other element.
   */
  readonly water: { readonly boxes: readonly WaterBox[] } | null;
  dispose(): void;
}

/** Where an instance of an instanced mesh stands (its scale includes the quantised positions'). */
export function instanceMatrix(mesh: ModelMesh, instance: number): THREE.Matrix4 {
  const instances = mesh.instances;
  if (instances === null) return new THREE.Matrix4();
  return new THREE.Matrix4().compose(
    new THREE.Vector3().fromArray(instances.translation, instance * 3),
    new THREE.Quaternion().fromArray(instances.rotation, instance * 4),
    new THREE.Vector3().fromArray(instances.scale, instance * 3),
  );
}

/** The foot of a piece, in the garden's metres: the middle of the bottom of its box. */
function footOf(mesh: ModelMesh, piece: GrowingPiece): THREE.Vector3 {
  if (piece.instance !== null) {
    return new THREE.Vector3().fromArray(
      mesh.instances?.translation ?? [0, 0, 0],
      piece.instance * 3,
    );
  }
  const positions = positionsOf(mesh);
  const box = new THREE.Box3();
  const range = piece.range ?? { start: 0, count: 0 };
  const v = new THREE.Vector3();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    const vertex = mesh.index[i] as number;
    box.expandByPoint(v.fromArray(positions, vertex * 3));
  }
  const centre = box.getCenter(new THREE.Vector3());
  return new THREE.Vector3(centre.x, box.min.y, centre.z).multiplyScalar(mesh.positionScale);
}

/** How tall a piece stands, in the garden's metres (the height of its box). */
function heightOf(mesh: ModelMesh, piece: GrowingPiece): number {
  const positions = positionsOf(mesh);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  const range =
    piece.instance === null && piece.range !== null
      ? piece.range
      : { start: 0, count: mesh.index.length };
  for (let i = range.start; i < range.start + range.count; i += 1) {
    const vertex = mesh.index[i] as number;
    box.expandByPoint(v.fromArray(positions, vertex * 3));
  }
  return (box.max.y - box.min.y) * mesh.positionScale;
}

/** A tree's foot, or the middle of the feet of every unit, on the ground. */
function focusOf(
  model: GardenModel,
  units: readonly GrowingPiece[][],
  form: GrowthForm,
): THREE.Vector3 {
  const feet = units.flatMap((unit) => {
    const piece = form === 'tree' ? (unit.find((p) => p.role === 'trunk') ?? unit[0]) : unit[0];
    const mesh = piece === undefined ? undefined : model.meshes[piece.mesh];
    return piece === undefined || mesh === undefined ? [] : [footOf(mesh, piece)];
  });
  const middle = new THREE.Vector3();
  for (const foot of feet) middle.add(foot);
  if (feet.length > 0) middle.divideScalar(feet.length);
  middle.y = 0;
  return middle;
}

/** Pieces at the same place are one plant (a tree's trunk and its leaves). */
function unitsOf(model: GardenModel, pieces: readonly GrowingPiece[]): GrowingPiece[][] {
  const units = new Map<string, GrowingPiece[]>();
  for (const piece of pieces) {
    const mesh = model.meshes[piece.mesh];
    if (mesh === undefined) continue;
    const foot = footOf(mesh, piece);
    const key =
      piece.instance === null
        ? `range:${piece.mesh}:${piece.range?.start}`
        : `${foot.x.toFixed(2)},${foot.z.toFixed(2)}`;
    const unit = units.get(key);
    if (unit === undefined) units.set(key, [piece]);
    else unit.push(piece);
  }
  return [...units.values()];
}

/** The colours of the channels' water (bake-scene.js COLORS: water, low water, dry bed). */
const WATER = /water|6cc3d0|7fb3b6|bfae98/i;

/**
 * Each unit's delay, the nearest to the garden's centre first, the last at `span`. Water comes
 * last: the channels are dug before they fill.
 */
function unitDelays(model: GardenModel, units: readonly GrowingPiece[][], span: number): number[] {
  const distances = units.map((unit) => {
    const first = unit[0];
    const mesh = first === undefined ? undefined : model.meshes[first.mesh];
    if (first === undefined || mesh === undefined) return 0;
    const foot = footOf(mesh, first);
    return Math.hypot(foot.x, foot.z) + (WATER.test(mesh.material.name) ? 1000 : 0);
  });
  const order = distances.map((_, k) => k).sort((a, b) => distances[a]! - distances[b]! || a - b);
  const delays = new Array<number>(units.length).fill(0);
  order.forEach((unit, rank) => {
    delays[unit] = units.length > 1 ? (span * rank) / (units.length - 1) : 0;
  });
  return delays;
}

/** The box of a merged piece on the ground, in metres. */
function groundBoxOf(mesh: ModelMesh, piece: GrowingPiece): WaterBox | null {
  if (piece.range === null) return null;
  const positions = positionsOf(mesh);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = piece.range.start; i < piece.range.start + piece.range.count; i += 1) {
    box.expandByPoint(v.fromArray(positions, (mesh.index[i] as number) * 3));
  }
  const k = mesh.positionScale;
  return {
    x: ((box.min.x + box.max.x) / 2) * k,
    z: ((box.min.z + box.max.z) / 2) * k,
    halfX: ((box.max.x - box.min.x) / 2) * k,
    halfZ: ((box.max.z - box.min.z) / 2) * k,
  };
}

/** The water among `pieces`, on the ground: one box per piece, in metres. */
export function waterBoxesOf(model: GardenModel, pieces: readonly GrowingPiece[]): WaterBox[] {
  return pieces.flatMap((piece) => {
    const mesh = model.meshes[piece.mesh];
    if (mesh === undefined || waterKindOf(mesh.material.name) === null) return [];
    const box = groundBoxOf(mesh, piece);
    return box === null ? [] : [box];
  });
}

/** The boxes that are not inside another (the deep middle of a channel lies inside its water). */
export function outerBoxes(boxes: readonly WaterBox[]): WaterBox[] {
  const holds = (a: WaterBox, b: WaterBox): boolean =>
    Math.abs(a.x - b.x) + b.halfX <= a.halfX + 1e-6 &&
    Math.abs(a.z - b.z) + b.halfZ <= a.halfZ + 1e-6;
  return boxes.filter(
    (box, index) =>
      !boxes.some(
        (other, k) => k !== index && holds(other, box) && !(holds(box, other) && k > index),
      ),
  );
}

/** The furthest a box goes from the garden's centre (`waterDistance`). */
function farOf(box: WaterBox): number {
  return waterDistance(Math.abs(box.x) + box.halfX, Math.abs(box.z) + box.halfZ);
}

/**
 * The water's extent: the far ends, and the reach that covers the basin, the water near the
 * centre (every piece that ends in the first `nearShare` of the way). Without one (a garden
 * whose first water is one river), the basin is that share of the way.
 */
const BASIN = { nearShare: 0.5, withoutShare: 0.2 } as const;

export function waterExtentOf(boxes: readonly WaterBox[]): WaterExtent {
  const reaches = boxes.map(farOf);
  const far = Math.max(0, ...reaches);
  const near = reaches.filter((reach) => reach < far * BASIN.nearShare);
  return { basin: near.length > 0 ? Math.max(...near) : far * BASIN.withoutShare, far };
}

/**
 * The pieces of the first water (D111): those of the stage's next element, with its water
 * flowing, when the garden has no element yet and that element holds water. The domain says « dry »
 * until the first hizb is finished (`waterOf`); what grows is the water itself, so it is drawn in
 * its own colour and not in its dry bed's. Null for every other stage.
 */
export function firstWaterPieces(model: GardenModel, stage: GardenStage): GrowingPiece[] | null {
  if (stage.count !== 0 || stage.foliage !== 0) return null;
  const pieces = growingPieces(model, { ...stage, water: 2 });
  const hasWater = pieces.some(
    (piece) => waterKindOf(model.meshes[piece.mesh]?.material.name ?? '') !== null,
  );
  return hasWater && plantFormOf(pieces) === 'structure' ? pieces : null;
}

function buildFirstWaterView(
  resources: GrowthResources,
  pieces: readonly GrowingPiece[],
): GrowthView {
  const { model, scene, water } = resources;
  const group = new THREE.Group();
  group.name = 'growing-element';
  group.visible = false;
  const disposables: { dispose(): void }[] = [];
  const footprints: THREE.Mesh[] = [];
  const boxes: WaterBox[] = [];
  const scratch = new THREE.Matrix4();
  const footprint = new THREE.MeshLambertMaterial({ color: BUILT_PLAN.color });
  disposables.push(footprint);
  const stones = new Map<ModelMaterial, THREE.MeshLambertMaterial>();
  for (const piece of pieces) {
    const source = model.meshes[piece.mesh];
    if (source === undefined || piece.range === null) continue;
    const isWater = waterKindOf(source.material.name) !== null;
    const base = resources.geometryOf(source);
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(base.attributes))
      geometry.setAttribute(name, attribute);
    geometry.setIndex(base.index);
    geometry.setDrawRange(piece.range.start, piece.range.count);
    disposables.push(geometry);
    let material: THREE.MeshLambertMaterial;
    if (isWater) {
      material = resources.materialOf(source.material);
      const box = groundBoxOf(source, piece);
      if (box !== null) boxes.push(box);
    } else {
      let stone = stones.get(source.material);
      if (stone === undefined) {
        stone = resources.materialOf(source.material, undefined, true);
        stones.set(source.material, stone);
        disposables.push(stone);
      }
      material = stone;
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.makeScale(source.positionScale, source.positionScale, source.positionScale);
    // A stone not laid yet casts no shadow: the stones' own (a few centimetres) come with the stage.
    mesh.castShadow = false;
    mesh.receiveShadow = source.receiveShadow;
    mesh.frustumCulled = false;
    group.add(mesh);
    if (isWater || heightOf(source, piece) > BUILT_PLAN.maxHeight) continue;
    // The bed not built yet, traced in dug earth from the first page (`BUILT_PLAN`).
    const foot = footOf(source, piece);
    const plan = new THREE.Mesh(geometry, footprint);
    plan.matrixAutoUpdate = false;
    plan.castShadow = false;
    plan.receiveShadow = true;
    plan.frustumCulled = false;
    plan.matrix
      .makeTranslation(foot.x, foot.y, foot.z)
      .multiply(scratch.makeScale(1, BUILT_PLAN.flatten, 1))
      .multiply(scratch.makeTranslation(-foot.x, -foot.y, -foot.z))
      .multiply(mesh.matrix);
    group.add(plan);
    footprints.push(plan);
  }
  const extent = waterExtentOf(boxes);
  const focus = new THREE.Vector3();
  for (const box of boxes) focus.add(new THREE.Vector3(box.x, 0, box.z));
  if (boxes.length > 0) focus.divideScalar(boxes.length);
  scene.add(group);
  return {
    focus,
    water: { boxes: outerBoxes(boxes) },
    update(growth) {
      const g = Math.min(1, Math.max(0, growth));
      group.visible = g > 0;
      for (const plan of footprints) plan.visible = g > 0 && g < 1;
      // Past the reach, the water's own bed shows as the dug earth around it.
      water.bed.value.setHex(BUILT_PLAN.color);
      water.reach.value = reachOfGrowth(g, extent);
    },
    dispose() {
      scene.remove(group);
      water.reach.value = WATER_REACH_ALL;
      water.bed.value.setHex(WATER_LOOK.dryBed);
      for (const item of disposables) item.dispose();
    },
  };
}

/**
 * Builds the growing element for `stage` (whose count is the hizb before it). Null when the
 * stage has nothing more to grow.
 */
export function buildGrowthView(resources: GrowthResources, stage: GardenStage): GrowthView | null {
  const { model, scene } = resources;
  const firstWater = firstWaterPieces(model, stage);
  if (firstWater !== null) return buildFirstWaterView(resources, firstWater);
  const pieces = growingPieces(model, stage);
  if (pieces.length === 0) return null;
  const form: GrowthForm = plantFormOf(pieces);
  const hasFoliage = pieces.some((piece) => piece.role === 'foliage');
  const group = new THREE.Group();
  group.name = 'growing-element';
  const disposables: { dispose(): void }[] = [];
  const shown: Shown[] = [];

  const growthAttributes = new Map<
    string,
    { pivot: THREE.BufferAttribute; delay: THREE.BufferAttribute }
  >();
  const growGeometry = (
    mesh: ModelMesh,
    role: 'trunk' | 'foliage' | 'bloom',
  ): THREE.BufferGeometry => {
    const base = resources.geometryOf(mesh);
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(base.attributes))
      geometry.setAttribute(name, attribute);
    geometry.setIndex(base.index);
    const key = `${mesh.name}|${model.meshes.indexOf(mesh)}|${role}`;
    let attributes = growthAttributes.get(key);
    if (attributes === undefined) {
      const parts = partGrowth(mesh, role);
      attributes = {
        pivot: new THREE.BufferAttribute(parts.pivot, 3),
        delay: new THREE.BufferAttribute(parts.delay, 1),
      };
      growthAttributes.set(key, attributes);
    }
    geometry.setAttribute('aGrowPivot', attributes.pivot);
    geometry.setAttribute('aGrowDelay', attributes.delay);
    disposables.push(geometry);
    return geometry;
  };

  /** A mesh for one piece, its geometry shared with the stage's, drawn on its own. */
  const pieceMesh = (
    source: ModelMesh,
    piece: GrowingPiece,
    role: PieceRole,
  ): { mesh: THREE.Mesh; uniforms: GrowUniforms | null } => {
    let geometry: THREE.BufferGeometry;
    let uniforms: GrowUniforms | null = null;
    let material: THREE.MeshLambertMaterial;
    if (role === 'built') {
      const base = resources.geometryOf(source);
      geometry = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(base.attributes))
        geometry.setAttribute(name, attribute);
      geometry.setIndex(base.index);
      disposables.push(geometry);
      material = resources.materialOf(source.material);
    } else {
      geometry = growGeometry(source, role);
      uniforms = newUniforms(role === 'trunk' ? BRANCH_TIMING.window : LEAF_TIMING.window);
      material = resources.materialOf(source.material, uniforms);
      disposables.push(material);
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
      depth.map = material.map;
      depth.alphaTest = material.alphaTest;
      const shared = uniforms;
      depth.onBeforeCompile = (shader) => injectGrowth(shader, shared);
      depth.customProgramCacheKey = () => 'garden-grow-depth';
      disposables.push(depth);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.customDepthMaterial = depth;
      return finish(mesh, uniforms);
    }
    return finish(new THREE.Mesh(geometry, material), uniforms);

    function finish(mesh: THREE.Mesh, grow: GrowUniforms | null) {
      if (piece.range !== null) geometry.setDrawRange(piece.range.start, piece.range.count);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      mesh.frustumCulled = false;
      mesh.visible = false;
      group.add(mesh);
      return { mesh, uniforms: grow };
    }
  };

  const baseMatrixOf = (source: ModelMesh, piece: GrowingPiece): THREE.Matrix4 =>
    piece.instance !== null
      ? instanceMatrix(source, piece.instance)
      : new THREE.Matrix4().makeScale(
          source.positionScale,
          source.positionScale,
          source.positionScale,
        );

  // The ground cover is drawn apart (below): it is many, and all alike.
  const isCover = (piece: GrowingPiece): boolean =>
    piece.instance !== null && isCoverMaterial(model.meshes[piece.mesh]?.material.name ?? '');
  const cover = pieces.filter(isCover);
  // What lies on the ground under the element spreads where it lies (below).
  const isMark = (piece: GrowingPiece): boolean =>
    piece.range !== null && isGroundMark(model.meshes[piece.mesh]?.material.name ?? '');
  const marks = pieces.filter(isMark);
  const units = unitsOf(
    model,
    pieces.filter((piece) => !isCover(piece) && !isMark(piece)),
  );
  const scratch = new THREE.Matrix4();

  if (form === 'structure') {
    const delays = unitDelays(model, units, BUILT.stagger);
    // One material for every footprint of the plan: dug earth, lit like the ground, no shadow.
    let planMaterial: THREE.MeshLambertMaterial | null = null;
    const planOf = (): THREE.MeshLambertMaterial => {
      if (planMaterial === null) {
        planMaterial = new THREE.MeshLambertMaterial({ color: BUILT_PLAN.color });
        disposables.push(planMaterial);
      }
      return planMaterial;
    };
    units.forEach((unit, k) => {
      for (const piece of unit) {
        const source = model.meshes[piece.mesh];
        if (source === undefined) continue;
        const { mesh } = pieceMesh(source, piece, 'built');
        const base = baseMatrixOf(source, piece);
        const foot = footOf(source, piece);
        const delay = delays[k] ?? 0;
        const isLow =
          units.length >= BUILT_PLAN.minUnits && heightOf(source, piece) <= BUILT_PLAN.maxHeight;
        const plan = isLow ? new THREE.Mesh(mesh.geometry, planOf()) : null;
        if (plan !== null) {
          plan.matrixAutoUpdate = false;
          plan.castShadow = false;
          plan.receiveShadow = true;
          plan.frustumCulled = false;
          plan.visible = false;
          plan.matrix
            .makeTranslation(foot.x, foot.y, foot.z)
            .multiply(scratch.makeScale(1, BUILT_PLAN.flatten, 1))
            .multiply(scratch.makeTranslation(-foot.x, -foot.y, -foot.z))
            .multiply(base);
          group.add(plan);
        }
        shown.push({
          object: mesh,
          update: (growth) => {
            const s = popScale(staggered(growthPose(growth, form).scale, delay, BUILT.window));
            mesh.visible = s > 0.001;
            // The footprint shows from the first page until its own piece stands whole.
            if (plan !== null) plan.visible = growth > 0 && s < 0.999;
            mesh.matrix
              .makeTranslation(foot.x, foot.y, foot.z)
              .multiply(scratch.makeScale(s, s, s))
              .multiply(scratch.makeTranslation(-foot.x, -foot.y, -foot.z))
              .multiply(base);
          },
        });
      }
    });
  } else {
    const delays = form === 'plant' ? unitDelays(model, units, PLANT_STAGGER) : units.map(() => 0);
    units.forEach((unit, k) => {
      const delay = delays[k] ?? 0;
      const poseAt = (growth: number) =>
        growthPose(form === 'plant' ? staggered(growth, delay, 1 - delay) : growth, form);
      for (const piece of unit) {
        const source = model.meshes[piece.mesh];
        if (source === undefined) continue;
        // A plant without leaves (a clump of flowers) grows its flowers as its leaves.
        const role: PieceRole =
          piece.role === 'bloom' && !hasFoliage && form === 'plant' ? 'foliage' : piece.role;
        const { mesh, uniforms } = pieceMesh(source, piece, role === 'built' ? 'built' : role);
        const base = baseMatrixOf(source, piece);
        shown.push({
          object: mesh,
          update: (growth) => {
            const pose = poseAt(growth);
            const girth = role === 'trunk' ? pose.girth : 1;
            const progress =
              role === 'trunk'
                ? pose.branches
                : role === 'bloom'
                  ? pose.bloom
                  : role === 'foliage'
                    ? pose.foliage
                    : 1;
            if (uniforms !== null) uniforms.uGrow.value = progress;
            const isOut = role === 'trunk' || role === 'built' ? pose.scale > 0.001 : progress > 0;
            mesh.visible = isOut && pose.scale > 0.001;
            mesh.matrix
              .copy(base)
              .multiply(scratch.makeScale(pose.scale * girth, pose.scale, pose.scale * girth));
          },
        });
      }
      // The seed mound and its sprout, at the foot of a tree.
      const trunk = unit.find((piece) => piece.role === 'trunk' && piece.instance !== null);
      const trunkMesh = trunk === undefined ? undefined : model.meshes[trunk.mesh];
      const sprout = model.props.sprout ?? [];
      if (form !== 'tree' || trunk === undefined || !trunkMesh?.instances) return;
      const instances = trunkMesh.instances;
      const at = new THREE.Vector3().fromArray(instances.translation, (trunk.instance ?? 0) * 3);
      const turn = new THREE.Quaternion().fromArray(instances.rotation, (trunk.instance ?? 0) * 4);
      // The sprout is a share of the tree it becomes (`SPROUT_SHARE`), whatever the tree.
      let treeHeight = 0;
      for (const piece of unit) {
        const mesh = model.meshes[piece.mesh];
        const scaleY = mesh?.instances?.scale[(piece.instance ?? 0) * 3 + 1] ?? 0;
        if (mesh !== undefined) treeHeight = Math.max(treeHeight, topOf(mesh) * scaleY);
      }
      const propHeight = Math.max(...sprout.map((mesh) => topOf(mesh) * mesh.positionScale), 1e-6);
      const sproutSize = (SPROUT_SHARE * treeHeight) / propHeight;
      for (const source of sprout) {
        const geometry = resources.geometryOf(source);
        const mesh = new THREE.Mesh(geometry, resources.materialOf(source.material));
        mesh.matrixAutoUpdate = false;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.visible = false;
        group.add(mesh);
        const size = new THREE.Vector3();
        shown.push({
          object: mesh,
          update: (growth) => {
            const s = growthPose(growth, form).sprout * sproutSize * source.positionScale;
            mesh.visible = s > 0.0001;
            mesh.matrix.compose(at, turn, size.set(s, s, s));
          },
        });
      }
    });
  }

  for (const piece of marks) {
    const source = model.meshes[piece.mesh];
    if (source === undefined) continue;
    const { mesh } = pieceMesh(source, piece, 'built');
    mesh.name = 'ground-mark';
    const base = baseMatrixOf(source, piece);
    const foot = footOf(source, piece);
    shown.push({
      object: mesh,
      update: (growth) => {
        const s = growthPose(growth, form).scale;
        mesh.visible = s > 0.001;
        mesh.matrix
          .makeTranslation(foot.x, foot.y, foot.z)
          .multiply(scratch.makeScale(s, 1, s))
          .multiply(scratch.makeTranslation(-foot.x, -foot.y, -foot.z))
          .multiply(base);
      },
    });
  }

  if (cover.length > 0) {
    // One delay per tuft, by its distance to the garden's centre, over the whole cover.
    const reach = cover.map((piece) => {
      const source = model.meshes[piece.mesh];
      const foot = source === undefined ? new THREE.Vector3() : footOf(source, piece);
      return Math.hypot(foot.x, foot.z);
    });
    const order = reach.map((_, k) => k).sort((a, b) => reach[a]! - reach[b]! || a - b);
    const delayOf = new Map<GrowingPiece, number>();
    order.forEach((k, rank) => {
      const piece = cover[k];
      if (piece !== undefined) {
        delayOf.set(piece, cover.length > 1 ? (BUILT.stagger * rank) / (cover.length - 1) : 0);
      }
    });
    const byModel = new Map<number, GrowingPiece[]>();
    for (const piece of cover) {
      const list = byModel.get(piece.mesh);
      if (list === undefined) byModel.set(piece.mesh, [piece]);
      else list.push(piece);
    }
    const grown = new THREE.Matrix4();
    for (const [index, list] of byModel) {
      const source = model.meshes[index];
      if (source === undefined) continue;
      const mesh = new THREE.InstancedMesh(
        resources.geometryOf(source),
        resources.materialOf(source.material),
        list.length,
      );
      mesh.name = source.name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      mesh.frustumCulled = false;
      mesh.visible = false;
      group.add(mesh);
      disposables.push({ dispose: () => mesh.dispose() });
      const bases = list.map((piece) => instanceMatrix(source, piece.instance ?? 0));
      const delays = list.map((piece) => delayOf.get(piece) ?? 0);
      shown.push({
        object: mesh,
        update: (growth) => {
          const progress = growthPose(growth, form).scale;
          bases.forEach((base, k) => {
            const s = popScale(staggered(progress, delays[k] ?? 0, BUILT.window));
            mesh.setMatrixAt(k, grown.copy(base).multiply(scratch.makeScale(s, s, s)));
          });
          mesh.instanceMatrix.needsUpdate = true;
          mesh.visible = progress > 0.001;
        },
      });
    }
  }

  scene.add(group);
  const focus = focusOf(
    model,
    units.length > 0 ? units : [...cover, ...marks].map((piece) => [piece]),
    form,
  );
  return {
    focus,
    water: null,
    update(growth) {
      for (const piece of shown) piece.update(growth);
    },
    dispose() {
      scene.remove(group);
      for (const item of disposables) item.dispose();
    },
  };
}
