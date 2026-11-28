/**
 * What a dead garden keeps, in 3D (maquette-wow `garden.js`, the `deadG` group, validated by the
 * owner on 27 November 2026): cracked clods of dry earth, two withered trees with bare branches,
 * broken stumps with their roots, tufts of dry stalks and fallen leaves, on the four beds and away
 * from the paths. Plain geometry with the pack's own bark texture: the same matte look as the
 * garden. Placed by a seeded generator, so the picture is the same on every run.
 *
 * The first launch's drought pages are pictures of this scene (tools/garden-3d/render.py
 * `onboarding`): the garden "sad but beautiful", never a flat drawing (owner, 27 November 2026).
 */

import * as THREE from 'three';

import type { GardenModel } from './garden-model';

/** The seed of the mockup's generator (`seed = 11`, Park–Miller). */
const SEED = 11;
/** Half the side of the beds, and the half-width of the cross of paths and channels, in metres. */
const BED_REACH = 7.6;
const PATH_HALF = 2.2;

export const DEAD_DECOR = {
  clods: 26,
  /** The two withered trees: x, z and their size. */
  trees: [
    [-4.4, 4.0, 1.75],
    [4.6, -3.8, 1.45],
  ],
  /** The five stumps: x, z, radius, height. */
  stumps: [
    [4.6, 4.4, 0.42, 0.9],
    [-5.6, 6.0, 0.34, 0.6],
    [6.2, -5.8, 0.36, 1.05],
    [-4.4, -4.9, 0.3, 0.55],
    [2.8, -6.6, 0.26, 0.45],
  ],
  stalkTufts: 22,
  stalksPerTuft: 9,
  leaves: 140,
  /** Of the leaves, how many lie around the stumps (the rest anywhere on the beds). */
  leavesNearStumps: 55,
  colors: {
    clod: 0xb79a76,
    clodDark: 0xa48662,
    bark: 0xe2cfb4,
    stalk: 0xc8a86c,
    stalkDark: 0xa88f5e,
    leaves: [0xd99a4a, 0xc07f3c, 0xe8b25e, 0xa86f3a],
  },
  /**
   * The muted light of the dead garden: the sun loses 28 % and the sky 12 % (the mockup's
   * `sun.intensity * (1 - 0.28 * dead)`), scaled by how dead the garden is.
   */
  sunMute: 0.28,
  skyMute: 0.12,
} as const;

/** A generator of numbers in [0, 1), the same sequence for the same seed (Park–Miller). */
export function seededRandom(seed: number = SEED): () => number {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

/** A point on one of the four beds, away from the cross of paths and channels. */
function pointInBed(random: () => number): [number, number] {
  for (;;) {
    const x = (random() * 2 - 1) * BED_REACH;
    const z = (random() * 2 - 1) * BED_REACH;
    if (Math.abs(x) > PATH_HALF && Math.abs(z) > PATH_HALF) return [x, z];
  }
}

function barkTexture(model: GardenModel): THREE.DataTexture | null {
  const source = model.textures.find((texture) => /bark/i.test(texture.name));
  if (source === undefined) return null;
  const pixels = new Uint8Array(source.pixels.length);
  pixels.set(source.pixels);
  const map = new THREE.DataTexture(
    pixels,
    source.width,
    source.height,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

/** A leaf lying flat: the mockup's leaf outline (two quadratic curves), 0.5 m long. */
function leafGeometry(): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.25);
  shape.quadraticCurveTo(0.2, 0.06, 0, -0.25);
  shape.quadraticCurveTo(-0.2, 0.06, 0, 0.25);
  return new THREE.ShapeGeometry(shape, 4);
}

export interface DeadDecor {
  /** The decor, hidden until `setDead` shows it. */
  readonly group: THREE.Group;
  /** How dead the garden is, 0 (nothing shown) to 1 (all of it, fully opaque). */
  setDead(amount: number): void;
  dispose(): void;
}

/** Builds the dead garden's decor for a garden model (its bark texture). */
export function buildDeadDecor(model: GardenModel): DeadDecor {
  const random = seededRandom();
  const group = new THREE.Group();
  group.name = 'garden-dead';
  group.visible = false;
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.MeshLambertMaterial[] = [];
  const bark = barkTexture(model);
  const C = DEAD_DECOR.colors;
  const material = (options: THREE.MeshLambertMaterialParameters) => {
    const made = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0, ...options });
    materials.push(made);
    return made;
  };
  const geometry = <G extends THREE.BufferGeometry>(made: G): G => {
    geometries.push(made);
    return made;
  };
  const add = (mesh: THREE.Mesh, parent: THREE.Object3D = group) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // Clods of dry earth: flattened, tilted stones of the earth's colour.
  const clod = material({ color: C.clod });
  const clodDark = material({ color: C.clodDark });
  const clodShape = geometry(new THREE.IcosahedronGeometry(1, 0));
  for (let i = 0; i < DEAD_DECOR.clods; i += 1) {
    const [x, z] = pointInBed(random);
    const r = 0.12 + random() * 0.2;
    const mesh = add(new THREE.Mesh(clodShape, i % 3 ? clod : clodDark));
    mesh.position.set(x, 0.08 + r * 0.25, z);
    mesh.scale.set(r * (1 + random() * 0.6), r * 0.42, r * (1 + random() * 0.6));
    mesh.rotation.set(random(), random() * 6, random());
  }

  const barkMaterial = material({ color: C.bark, map: bark });
  const branch = (
    x: number,
    y: number,
    z: number,
    length: number,
    radius: number,
    turn: number,
    lean: number,
    parent: THREE.Object3D = group,
  ) => {
    const shape = geometry(new THREE.CylinderGeometry(radius * 0.55, radius, length, 6));
    shape.translate(0, length / 2, 0);
    const mesh = add(new THREE.Mesh(shape, barkMaterial), parent);
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, turn, lean);
    return mesh;
  };
  // Two withered trees, bare branches against the sky: the sad focal point.
  const BRANCHES = [
    [1.5, 0.5, 0.9],
    [1.9, 2.4, 0.75],
    [1.2, 4.2, 0.95],
    [2.1, 1.3, 0.55],
    [1.7, 5.4, 0.7],
  ] as const;
  for (const [x, z, k] of DEAD_DECOR.trees) {
    const trunk = branch(x, 0.05, z, 2.3 * k, 0.2 * k, 0, 0.06);
    BRANCHES.forEach(([height, turn, lean], j) => {
      const limb = branch(0, height * k, 0, (0.9 + (j % 2) * 0.4) * k, 0.07 * k, turn, lean, trunk);
      branch(0, 0.55 * k, 0, 0.45 * k, 0.035 * k, turn * 0.3 + 1, 0.7, limb);
    });
  }

  // Broken stumps, a jagged top, a dead branch on three of them, roots on the ground.
  DEAD_DECOR.stumps.forEach(([x, z, r, height], k) => {
    const stump = add(
      new THREE.Mesh(
        geometry(new THREE.CylinderGeometry(r * 0.82, r * 1.15, height, 9, 1)),
        barkMaterial,
      ),
    );
    stump.position.set(x, height / 2 + 0.05, z);
    stump.rotation.z = (random() - 0.5) * 0.12;
    const top = add(
      new THREE.Mesh(geometry(new THREE.ConeGeometry(r * 0.8, r * 1.1, 7)), barkMaterial),
    );
    top.position.set(x + 0.04, height + 0.05 + r * 0.35, z);
    top.rotation.z = 0.5;
    top.scale.set(1, 1, 0.6);
    if (k < 3) {
      const dead = add(
        new THREE.Mesh(
          geometry(new THREE.CylinderGeometry(0.03, 0.06, 0.9 + random() * 0.5, 5)),
          barkMaterial,
        ),
      );
      dead.position.set(x + 0.18, height * 0.8, z);
      dead.rotation.set(0.3, random() * 3, -0.9 - random() * 0.4);
    }
    for (let j = 0; j < 3; j += 1) {
      const root = add(
        new THREE.Mesh(geometry(new THREE.CylinderGeometry(0.03, 0.07, r * 2.2, 5)), barkMaterial),
      );
      const angle = j * 2.1 + random();
      root.position.set(x + Math.cos(angle) * r * 1.1, 0.1, z + Math.sin(angle) * r * 1.1);
      root.rotation.order = 'YXZ';
      root.rotation.set(Math.PI / 2 - 0.25, -angle, -angle + Math.PI / 2);
    }
  });

  // Tufts of dry stalks.
  const stalk = material({ color: C.stalk });
  const stalkDark = material({ color: C.stalkDark });
  const stalkShape = geometry(new THREE.ConeGeometry(0.025, 1, 4));
  stalkShape.translate(0, 0.5, 0);
  for (let tuft = 0; tuft < DEAD_DECOR.stalkTufts; tuft += 1) {
    const [cx, cz] = pointInBed(random);
    for (let i = 0; i < DEAD_DECOR.stalksPerTuft; i += 1) {
      const mesh = add(new THREE.Mesh(stalkShape, i % 2 ? stalk : stalkDark));
      mesh.receiveShadow = false;
      mesh.position.set(cx + (random() - 0.5) * 0.4, 0.06, cz + (random() - 0.5) * 0.4);
      mesh.scale.set(1, 0.35 + random() * 0.75, 1);
      mesh.rotation.set((random() - 0.5) * 0.9, 0, (random() - 0.5) * 0.9);
    }
  }

  // Fallen leaves, gathered around the stumps, then scattered.
  const leafShape = geometry(leafGeometry());
  const leafMaterials = C.leaves.map((color) => material({ color, side: THREE.DoubleSide }));
  for (let i = 0; i < DEAD_DECOR.leaves; i += 1) {
    const near = DEAD_DECOR.stumps[i % DEAD_DECOR.stumps.length] ?? DEAD_DECOR.stumps[0];
    const [x, z] =
      i < DEAD_DECOR.leavesNearStumps
        ? [near[0] + (random() - 0.5) * 2.4, near[1] + (random() - 0.5) * 2.4]
        : pointInBed(random);
    const leaf = new THREE.Mesh(leafShape, leafMaterials[i % leafMaterials.length]);
    leaf.receiveShadow = true;
    leaf.position.set(x, 0.09 + random() * 0.02, z);
    leaf.rotation.set(-Math.PI / 2 + (random() - 0.5) * 0.5, 0, random() * Math.PI * 2);
    group.add(leaf);
  }

  return {
    group,
    setDead(amount) {
      const dead = Math.min(1, Math.max(0, amount));
      group.visible = dead > 0.01;
      for (const made of materials) {
        made.opacity = Math.min(1, dead * 1.2);
        // Fully there, the decor is opaque: it sorts and shadows as the garden does.
        made.transparent = made.opacity < 1;
        made.depthWrite = !made.transparent;
      }
    },
    dispose() {
      for (const made of geometries) made.dispose();
      for (const made of materials) made.dispose();
      bark?.dispose();
    },
  };
}

/** The light of a garden `dead` (0 to 1): what the sun and the sky keep of their intensity. */
export function mutedLight(dead: number): { sun: number; sky: number } {
  const amount = Math.min(1, Math.max(0, dead));
  return { sun: 1 - DEAD_DECOR.sunMute * amount, sky: 1 - DEAD_DECOR.skyMute * amount };
}
