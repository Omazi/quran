import type { GardenStage } from '../../garden-picture';
import {
  growingPieces,
  isCoverMaterial,
  isGroundMark,
  plantFormOf,
  roleOfMaterial,
  type GardenModel,
  type ModelMaterial,
  type ModelMesh,
} from '../garden-model';

const ALL = 0xfff;
const stage = (count: number): GardenStage => ({ count, water: 2, foliage: 0 });

const material = (name: string, wilts: boolean): ModelMaterial => ({
  name,
  color: 0xffffff,
  colorAlt: null,
  tint: null,
  texture: null,
  alphaTest: 0,
  doubleSided: false,
  transparent: false,
  opacity: 1,
  emissive: 0,
  emissiveIntensity: 0,
  vertexColors: true,
  wilts,
  emissiveMap: false,
  drains: false,
  soil: null,
});

const attribute = { array: new Int16Array(0), itemSize: 3, stride: 4, normalized: true };
const mesh = (name: string, wilts: boolean, more: Partial<ModelMesh>): ModelMesh => ({
  name,
  material: material(name, wilts),
  vertexCount: 0,
  position: attribute,
  normal: attribute,
  uv: null,
  color: null,
  index: new Uint16Array(0),
  positionScale: 1,
  castShadow: false,
  receiveShadow: true,
  items: [],
  instances: null,
  ...more,
});

/** Tufts of grass placed three times, the three of them arriving with element `from`. */
const tufts = (from: number): ModelMesh =>
  mesh('cover-grass', true, {
    instances: {
      count: 3,
      translation: new Float32Array(9),
      rotation: new Float32Array(12),
      scale: new Float32Array(9),
      items: [0, 1, 2].map((instance) => ({ instance, from, until: 61, comboMask: ALL })),
    },
  });
const lawn = (from: number): ModelMesh =>
  mesh('lawn', false, { items: [{ start: 0, count: 6, from, until: 61, comboMask: ALL }] });

const garden = (meshes: ModelMesh[]): GardenModel => ({
  meshes,
  textures: [],
  props: {},
  light: null,
  look: null,
});

describe('the marks on the ground (the shade at a foot, the light of a lamp)', () => {
  it('are named by their material', () => {
    expect(isGroundMark('shade')).toBe(true);
    expect(isGroundMark('glow')).toBe(true);
    expect(isGroundMark('ground-e9e0d0')).toBe(false);
    expect(isGroundMark('lawn')).toBe(false);
  });
});

describe('the ground cover (tools/garden-3d/lib/cover.mjs)', () => {
  it('is named by its material', () => {
    expect(isCoverMaterial('cover-grass')).toBe(true);
    expect(isCoverMaterial('cover-flowers')).toBe(true);
    expect(isCoverMaterial('Grass')).toBe(false);
    expect(isCoverMaterial('lawn')).toBe(false);
  });

  it('is alive: its grass is foliage and its flowers bloom, so that they wilt and sway', () => {
    expect(roleOfMaterial(material('cover-grass', true))).toBe('foliage');
    expect(roleOfMaterial(material('cover-flowers', true))).toBe('bloom');
    expect(roleOfMaterial(material('cover-stone', false))).toBe('built');
  });

  it('arrives with the ground it grows on, as something built: a lawn stays a structure', () => {
    const pieces = growingPieces(garden([lawn(3), tufts(3)]), stage(2));
    expect(pieces).toHaveLength(4);
    expect(pieces.every((piece) => piece.role === 'built')).toBe(true);
    expect(plantFormOf(pieces)).toBe('structure');
  });

  it('does not make a plant of a step that has none', () => {
    const pieces = growingPieces(garden([lawn(3), tufts(4)]), stage(3));
    expect(pieces).toHaveLength(3);
    expect(plantFormOf(pieces)).toBe('structure');
  });
});
