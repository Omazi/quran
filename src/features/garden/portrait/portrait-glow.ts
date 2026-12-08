/**
 * The masks of the portrait's gold glow (D133): the silhouettes of the elements that glow, drawn
 * plain into a small target that the renderer blurs into a soft light (portrait-renderer.ts).
 * Built from the garden's own geometry: the GPU buffers are those of the scene, shared.
 */

import * as THREE from 'three';

import type { GardenStage } from '../garden-picture';
import {
  growingPieces,
  isCoverMaterial,
  isItemShown,
  visibleInstances,
  type GardenModel,
  type GrowingPiece,
} from '../garden3d/garden-model';
import type { GardenResources } from '../garden3d/garden-three';
import { instanceMatrix } from '../garden3d/growth-three';

/**
 * The pieces the element of `hizb` added to the garden, that the garden of `stage` still shows:
 * none when the element is not there that evening. The ground cover that comes with a bed (many
 * tufts, each a few centimetres) is left out: the bed's own surface carries its silhouette.
 */
export function elementPieces(
  model: GardenModel,
  hizb: number,
  stage: GardenStage,
): GrowingPiece[] {
  if (hizb < 1 || hizb > stage.count) return [];
  return growingPieces(model, { ...stage, count: hizb - 1 }).filter((piece) => {
    const mesh = model.meshes[piece.mesh];
    if (mesh === undefined || isCoverMaterial(mesh.material.name)) return false;
    if (piece.instance !== null) {
      return (
        mesh.instances !== null &&
        visibleInstances(mesh.instances.items, stage).includes(piece.instance)
      );
    }
    const range = piece.range;
    return (
      range !== null &&
      mesh.items.some(
        (item) =>
          item.start === range.start && item.count === range.count && isItemShown(item, stage),
      )
    );
  });
}

/** A silhouette: white where a piece is, its leaves cut along their texture as the garden's are. */
const MASK_VERTEX = `varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;

const MASK_FRAGMENT = `uniform sampler2D uMap;
uniform float uAlphaTest;
varying vec2 vUv;
void main() {
  #ifdef USE_CUT
  if ( texture2D( uMap, vUv ).a < uAlphaTest ) discard;
  #endif
  gl_FragColor = vec4( 1.0 );
}`;

export interface GlowMasks {
  /** The silhouettes, drawn with the garden's camera into the mask target. */
  readonly scene: THREE.Scene;
  /** Shows the elements of these hizb, in the garden of `stage`; hides every other. */
  show(hizbs: readonly number[], stage: GardenStage): void;
  dispose(): void;
}

/**
 * The silhouettes of the glowing elements. Each element's pieces are built once, when it first
 * glows, and kept until `dispose`: the scrubbing of a week asks for the same few again and again.
 */
export function buildGlowMasks(model: GardenModel, resources: GardenResources): GlowMasks {
  const scene = new THREE.Scene();
  const disposables: { dispose(): void }[] = [];
  const materials = new Map<string, THREE.ShaderMaterial>();
  const built = new Map<string, THREE.Group>();

  const materialFor = (texture: THREE.Texture | null, alphaTest: number, doubleSided: boolean) => {
    const cuts = texture !== null && alphaTest > 0;
    const key = `${cuts ? texture.uuid : ''}|${alphaTest}|${doubleSided}`;
    let material = materials.get(key);
    if (material === undefined) {
      material = new THREE.ShaderMaterial({
        uniforms: { uMap: { value: cuts ? texture : null }, uAlphaTest: { value: alphaTest } },
        defines: cuts ? { USE_CUT: '' } : {},
        vertexShader: MASK_VERTEX,
        fragmentShader: MASK_FRAGMENT,
        side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
        // Silhouettes, not depth: an element behind a tree keeps its whole shape (the mockup's
        // masks were cut the same way, `outils/lueurs.py`).
        depthTest: false,
        depthWrite: false,
      });
      materials.set(key, material);
      disposables.push(material);
    }
    return material;
  };

  const groupOf = (hizb: number, stage: GardenStage): THREE.Group => {
    const key = `${hizb}|${stage.count}|${stage.water}|${stage.foliage}`;
    let group = built.get(key);
    if (group !== undefined) return group;
    group = new THREE.Group();
    group.name = `glow-mask-${hizb}`;
    for (const piece of elementPieces(model, hizb, stage)) {
      const source = model.meshes[piece.mesh];
      if (source === undefined) continue;
      const base = resources.geometryOf(source);
      // The same buffers as the garden's mesh, with its own range (as growth-three does).
      const geometry = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(base.attributes)) {
        geometry.setAttribute(name, attribute);
      }
      geometry.setIndex(base.index);
      if (piece.range !== null) geometry.setDrawRange(piece.range.start, piece.range.count);
      disposables.push(geometry);
      const texture =
        source.material.texture === null ? null : resources.textureAt(source.material.texture);
      const mesh = new THREE.Mesh(
        geometry,
        materialFor(texture, source.material.alphaTest, source.material.doubleSided),
      );
      mesh.matrixAutoUpdate = false;
      if (piece.instance !== null) mesh.matrix.copy(instanceMatrix(source, piece.instance));
      else mesh.matrix.makeScale(source.positionScale, source.positionScale, source.positionScale);
      mesh.frustumCulled = false;
      group.add(mesh);
    }
    built.set(key, group);
    scene.add(group);
    return group;
  };

  return {
    scene,
    show(hizbs, stage) {
      const wanted = new Set(hizbs.map((hizb) => groupOf(hizb, stage)));
      for (const group of built.values()) group.visible = wanted.has(group);
    },
    dispose() {
      for (const item of disposables) item.dispose();
      built.clear();
      materials.clear();
      scene.clear();
    },
  };
}
