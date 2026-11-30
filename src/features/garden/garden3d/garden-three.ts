/**
 * The baked garden as a three.js scene (decision D40): the meshes of the model, the materials and
 * the light of the pictures, an orthographic camera. `showStage` picks the triangles and
 * instances a stage draws and sets the colours that change with it; `setOrbit` places the camera.
 *
 * The materials are those the pictures were rendered with (the picture tool's matte material,
 * its wilt and its light), so that the 3D garden at rest looks like the picture.
 */

import * as THREE from 'three';

import { palette } from '@/ui/tokens';

import type { GardenStage } from '../garden-picture';
import {
  cameraDirection,
  edgeFadeWidth,
  frustumOf,
  fadesAtEdges,
  type FrameAnchor,
  type Orbit,
} from './camera-rig';
import { GARDEN_3D } from './config';
import { earthPlanLoops, ribbonPositions } from './earth-plan';
import type { GardenLife } from '../living/life-rules';
import type { SkyState } from '../sky/sky-state';
import { buildGrowthView, injectGrowth, type GrowthView, type GrowUniforms } from './growth-three';
import { buildLifeView, type GrowthRingLook } from './life-three';
import { DAYLIGHT_LOOK, shapedLight, type LookLight } from './garden-look';
import { injectLiving, newLivingUniforms, swayOfRole, waterKindOf } from './living-three';
import { applyLook, injectLook, newLookUniforms, setLookDrought, surfaceOf } from './look-three';
import { buildSkyView } from './sky-three';
import {
  isConiferFoliage,
  roleOfMaterial,
  visibleInstances,
  visibleRanges,
  type GardenModel,
  type ModelAttribute,
  type ModelMaterial,
  type ModelMesh,
  type ModelTexture,
} from './garden-model';

/** How far the phone's tilt moves the sun, in metres (maquette-wow `garden.js`: 9 and 7). */
const TILT_SUN_SHIFT = { x: 9, z: 7 } as const;

export interface GardenThree {
  readonly scene: THREE.Scene;
  readonly camera: THREE.OrthographicCamera;
  /** Shows a stage. Returns false when nothing changed (no need to draw again). */
  showStage(stage: GardenStage): boolean;
  /**
   * Shows the element of `hizb` growing at `growth` (0 to 1), or nothing (null). It is drawn only
   * while the stage shows every element before it: `hizb` is the stage's count plus one. Returns
   * false when nothing changed.
   */
  showGrowth(growing: { readonly hizb: number; readonly growth: number } | null): boolean;
  setOrbit(orbit: Orbit, aspect: number, anchor?: FrameAnchor): void;
  /**
   * The overlay that dissolves the edges of the view (drawn after `scene`, over it): drawn only
   * when something fades.
   */
  readonly fade: GardenFade;
  /**
   * The lights of the sky (sun, moon, stars, clouds), drawn before the garden, behind it: only
   * while the garden is alive.
   */
  readonly backdrop: GardenBackdrop;
  /**
   * Alive (the home garden: water flowing, leaves swaying, the sky's lights and the garden's
   * life) or still (the pictures' garden). Still by default.
   */
  setLiving(isLiving: boolean): void;
  /**
   * The light of the hour (living-three, sky-state). Returns true when the sun moved, so that
   * the shadows must be drawn again.
   */
  setSky(sky: SkyState): boolean;
  /** What lives in the garden (`gardenLifeOf`). */
  setLife(life: GardenLife): void;
  /** The gold plan of day one on the bare earth (`earth-plan.ts`), shown or not. */
  setPlan(isShown: boolean): void;
  /** How the ring of light on the growing plant shows (`life-three.ts`, D90). */
  setGrowthRingLook(look: GrowthRingLook): void;
  /**
   * The phone's tilt (tilt.ts): the sun moves a little around its place of the hour, and the
   * glints on the water with it. Returns how far the sun moved since the shadows were last drawn,
   * in metres, so that the caller redraws them only when it shows.
   */
  setTilt(tilt: { readonly x: number; readonly y: number }): number;
  /** The shadows were drawn again for the sun where it is now. */
  markShadowsDrawn(): void;
  /** The view in points and the drawing buffer's pixels per point. */
  setView(width: number, height: number, pixelRatio: number): void;
  /** Moves the living garden to `time` seconds of life, `dt` after the last frame. */
  tick(time: number, dt: number): void;
  /** Where the growing element is, on the ground, or null when nothing grows. */
  growthFocus(): readonly [number, number, number] | null;
  /** A ripple of light at the growing element, from `time` seconds. */
  rippleAtGrowth(time: number): void;
  /** A wave of light from the basin, at the garden's centre (the passage to a friend's garden). */
  rippleAtCentre(time: number): void;
  /** Whether something of the living garden still plays (a ripple). */
  readonly isRippling: () => boolean;
  dispose(): void;
}

export interface GardenBackdrop {
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  readonly isVisible: () => boolean;
}

export interface GardenFade {
  readonly scene: THREE.Scene;
  readonly camera: THREE.Camera;
  /** What fades, as a share of the view's smaller side (0: nothing). */
  setWidth(width: number, aspect: number): void;
  readonly isVisible: () => boolean;
}

/**
 * A full-view quad that multiplies what is drawn by an alpha that falls to 0 at the four edges.
 * The canvas is transparent and premultiplied, so colour and alpha are both scaled: the garden
 * dissolves into whatever is under the view (the page's gradient, light or dark), with no
 * colour to match.
 */
function buildFade(disposables: { dispose(): void }[]): GardenFade {
  const uWidth = { value: 0 };
  const uAspect = { value: 1 };
  const material = new THREE.ShaderMaterial({
    uniforms: { uWidth, uAspect },
    vertexShader: `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `varying vec2 vUv;
uniform float uWidth;
uniform float uAspect;
void main() {
  vec2 p = vec2(vUv.x * uAspect, vUv.y);
  float edge = min(min(p.x, uAspect - p.x), min(p.y, 1.0 - p.y));
  float a = smoothstep(0.0, uWidth * min(uAspect, 1.0), edge);
  gl_FragColor = vec4(a, a, a, a);
}`,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.SrcAlphaFactor,
  });
  const geometry = new THREE.PlaneGeometry(2, 2);
  disposables.push(material, geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return {
    scene,
    camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
    setWidth(width, aspect) {
      uWidth.value = width;
      uAspect.value = aspect;
      mesh.visible = width > 0;
    },
    isVisible: () => mesh.visible,
  };
}

/** The rust of dead needles, in linear light, and how much of the needles' own light it keeps. */
const CONIFER_RUST = ['0.50', '0.21', '0.07'] as const;
const CONIFER_RUST_GAIN = '3.0';
const CONIFER_RUST_FLOOR = '0.16';

/** The picture tool's wilt (garden.js `wilted`): green turns to straw, the rest to dust. */
const WILT_CHUNK = `#include <color_fragment>
{
  vec3 c = diffuseColor.rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  float green = clamp((c.g - c.r) * 8.0, 0.0, 1.0);
  vec3 dry = vec3(0.86, 0.66, 0.30) * (l * 1.25 + 0.10);
  c = mix(c, dry, green * uWilt * 0.92);
  c = mix(c, vec3(l) * vec3(1.0, 0.93, 0.80), 0.40 * uWilt * (1.0 - green));
  diffuseColor.rgb = c;
}`;

/**
 * The wilt of a conifer's needles (owner, 28 November 2026: a dry pine turns brown, it does not
 * only grey). The needles stay on the tree and go from green through a tired olive to the rust of
 * a dead pine, keeping the lights and darks of their texture so that the tree keeps its volume.
 */
const CONIFER_WILT_CHUNK = `#include <color_fragment>
{
  vec3 c = diffuseColor.rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 rust = vec3(${CONIFER_RUST.join(', ')}) * (l * ${CONIFER_RUST_GAIN} + ${CONIFER_RUST_FLOOR});
  diffuseColor.rgb = mix(c, rust, smoothstep(0.0, 1.0, uWilt) * 0.96);
}`;

/**
 * The water painted in a material's own texture (a fountain made in one piece) drains with the
 * garden's water: what is blue and lies flat, and the pale jets, take the colour of a dry basin
 * and keep the lights and darks of the paint. The blue tiles on its sides stay.
 */
const DRAIN_CHUNK = `#include <color_fragment>
{
  vec3 c = diffuseColor.rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  float blue = smoothstep(0.02, 0.10, c.b - c.r) * smoothstep(0.0, 0.05, c.g - c.r);
  vec3 up = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz);
  float lies = max(smoothstep(0.45, 0.8, up.y), smoothstep(0.30, 0.55, l));
  vec3 bed = vec3(0.50, 0.41, 0.30) * (0.62 + 1.5 * l);
  diffuseColor.rgb = mix(c, bed, blue * lies * uDrain);
}`;

/** How far painted water has drained, by the stage's water: dry, low (paler), flowing. */
export const DRAIN_BY_WATER = [1, 0.3, 0] as const;

/** The wilt of a living material: the conifers' needles brown, everything else fades to straw. */
export function wiltChunkOf(materialName: string): string {
  return isConiferFoliage(materialName) ? CONIFER_WILT_CHUNK : WILT_CHUNK;
}

/**
 * A copy of the values in a fresh array: three.js then uploads them from the start of their own
 * buffer. The model's arrays are views into the file, which some GL bindings may not honour.
 */
function own<
  T extends Int8Array | Uint8Array | Int16Array | Uint16Array | Uint32Array | Float32Array,
>(array: T): T {
  return array.slice() as T;
}

function attributeOf(
  attribute: ModelAttribute,
): THREE.BufferAttribute | THREE.InterleavedBufferAttribute {
  const array = own(attribute.array);
  if (attribute.stride === attribute.itemSize) {
    return new THREE.BufferAttribute(array, attribute.itemSize, attribute.normalized);
  }
  // Quantised positions and normals are padded to 4 values per vertex (glTF alignment).
  return new THREE.InterleavedBufferAttribute(
    new THREE.InterleavedBuffer(array, attribute.stride),
    attribute.itemSize,
    0,
    attribute.normalized,
  );
}

function geometryOf(mesh: ModelMesh): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', attributeOf(mesh.position));
  geometry.setAttribute('normal', attributeOf(mesh.normal));
  if (mesh.uv !== null) geometry.setAttribute('uv', attributeOf(mesh.uv));
  if (mesh.color !== null) geometry.setAttribute('color', attributeOf(mesh.color));
  geometry.setIndex(new THREE.BufferAttribute(own(mesh.index), 1));
  return geometry;
}

function textureOf(texture: ModelTexture): THREE.DataTexture {
  const map = new THREE.DataTexture(
    own(texture.pixels),
    texture.width,
    texture.height,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.flipY = false;
  map.needsUpdate = true;
  return map;
}

function lerpedColor(from: number, to: number, amount: number): THREE.Color {
  return new THREE.Color(from).lerp(new THREE.Color(to), amount);
}

/** Builds the scene of a garden model. Throws if three.js cannot make it. */
/**
 * The gold plan on the bare earth (rapport 4.5): each loop of `earthPlanLoops` as a soft wide strip
 * under a fine one, unlit, the gold of the introduction's plan (`planGold`), drawn over the earth.
 */
function buildEarthPlan(disposables: { dispose(): void }[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'garden-plan';
  const { line, glow, glowOpacity, lineOpacity, height } = GARDEN_3D.earthPlan;
  const gold = new THREE.Color(palette.planGold.light);
  const material = (opacity: number) => {
    const made = new THREE.MeshBasicMaterial({
      color: gold,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(made);
    return made;
  };
  const glowMaterial = material(glowOpacity);
  const lineMaterial = material(lineOpacity);
  for (const loop of earthPlanLoops()) {
    for (const [width, made, lift] of [
      [glow, glowMaterial, height],
      [line, lineMaterial, height * 1.5],
    ] as const) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(ribbonPositions(loop, width, lift), 3),
      );
      disposables.push(geometry);
      const mesh = new THREE.Mesh(geometry, made);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      group.add(mesh);
    }
  }
  return group;
}

export function buildGardenThree(model: GardenModel): GardenThree {
  const scene = new THREE.Scene();
  const textures = model.textures.map(textureOf);
  const wilt = { value: 0 };
  const drain = { value: 0 };
  const disposables: { dispose(): void }[] = [...textures];

  const materialCache = new Map<ModelMaterial, THREE.MeshLambertMaterial>();
  const tinted: { material: THREE.MeshLambertMaterial; source: ModelMaterial }[] = [];
  /**
   * The material of a model mesh, made once. With `grows`, a material of its own whose vertices
   * move with the growth (growth-three.ts): the caller disposes of it.
   */
  const living = newLivingUniforms();
  const look = model.look ?? DAYLIGHT_LOOK;
  const lookUniforms = newLookUniforms();
  applyLook(lookUniforms, look, GARDEN_3D.camera.distance);
  const materialOf = (source: ModelMaterial, grows?: GrowUniforms): THREE.MeshLambertMaterial => {
    const cached = grows === undefined ? materialCache.get(source) : undefined;
    if (cached !== undefined) return cached;
    const material = new THREE.MeshLambertMaterial({
      name: source.name,
      color: source.color,
      side: source.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
      vertexColors: source.vertexColors,
      transparent: source.transparent,
      opacity: source.opacity,
      depthWrite: !source.transparent,
    });
    if (source.texture !== null) material.map = textures[source.texture] ?? null;
    if (source.alphaTest > 0) material.alphaTest = source.alphaTest;
    if (source.emissive !== 0 && source.emissiveIntensity > 0) {
      material.emissive.setHex(source.emissive);
      material.emissiveIntensity = source.emissiveIntensity;
      if (source.emissiveMap) material.emissiveMap = material.map;
    }
    // The life (living-three.ts) is in every material; `uLife` at 0 keeps the pictures' garden.
    const sway = swayOfRole(roleOfMaterial(source));
    const water = waterKindOf(source.name);
    // What the material is made of (look-three.ts): ground, paving, what stands on the ground.
    const surface = surfaceOf(source.name, source.tint, source.wilts);
    material.onBeforeCompile = (shader) => {
      if (source.wilts) {
        shader.uniforms.uWilt = wilt;
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uWilt;')
          .replace('#include <color_fragment>', wiltChunkOf(source.name));
      }
      if (source.drains) {
        shader.uniforms.uDrain = drain;
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uDrain;')
          .replace('#include <color_fragment>', DRAIN_CHUNK);
      }
      if (grows !== undefined) injectGrowth(shader, grows);
      injectLiving(shader, living, { sway, water });
      injectLook(shader, lookUniforms, { ...surface, isWater: water !== null });
    };
    // One program per kind of shader: a cached one must not be given to another kind.
    const key = [
      'garden',
      source.wilts ? (isConiferFoliage(source.name) ? 'wilt-rust' : 'wilt') : '',
      source.drains ? 'drain' : '',
      grows === undefined ? '' : 'grow',
      sway > 0 ? 'sway' : '',
      water === null ? '' : `water-${water}`,
      surface.isGround ? 'ground' : '',
      surface.pattern ?? '',
      surface.foot === null ? '' : `foot${surface.foot.height}`,
    ]
      .filter((part) => part !== '')
      .join('-');
    material.customProgramCacheKey = () => key;
    if (grows !== undefined) return material;
    if (source.tint !== null) tinted.push({ material, source });
    materialCache.set(source, material);
    disposables.push(material);
    return material;
  };
  const geometryCache = new Map<ModelMesh, THREE.BufferGeometry>();
  const geometryFor = (source: ModelMesh): THREE.BufferGeometry => {
    let geometry = geometryCache.get(source);
    if (geometry === undefined) {
      geometry = geometryOf(source);
      geometryCache.set(source, geometry);
      disposables.push(geometry);
    }
    return geometry;
  };

  interface Shown {
    readonly update: (stage: GardenStage) => void;
  }
  const parts: Shown[] = [];
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  for (const source of model.meshes) {
    const geometry = geometryFor(source);
    const material = materialOf(source.material);
    const instances = source.instances;
    if (instances === null) {
      // Merged: one draw per range of pieces the stage shows (geometry groups).
      const mesh = new THREE.Mesh(geometry, [material]);
      mesh.name = source.name;
      mesh.scale.setScalar(source.positionScale);
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      mesh.frustumCulled = false;
      scene.add(mesh);
      parts.push({
        update: (stage) => {
          geometry.clearGroups();
          const ranges = visibleRanges(source.items, stage);
          for (const range of ranges) geometry.addGroup(range.start, range.count, 0);
          mesh.visible = ranges.length > 0;
        },
      });
    } else {
      // Instanced: the instances a stage shows are written first, and only they are drawn.
      const matrices = Array.from({ length: instances.count }, (_, k) => {
        position.fromArray(instances.translation, k * 3);
        rotation.fromArray(instances.rotation, k * 4);
        scale.fromArray(instances.scale, k * 3);
        return new THREE.Matrix4().compose(position, rotation, scale);
      });
      const mesh = new THREE.InstancedMesh(geometry, material, instances.count);
      mesh.name = source.name;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.castShadow = source.castShadow;
      mesh.receiveShadow = source.receiveShadow;
      mesh.frustumCulled = false;
      scene.add(mesh);
      parts.push({
        update: (stage) => {
          const shown = visibleInstances(instances.items, stage);
          shown.forEach((instance, slot) => mesh.setMatrixAt(slot, matrices[instance] ?? matrix));
          mesh.count = shown.length;
          mesh.instanceMatrix.needsUpdate = true;
          mesh.visible = shown.length > 0;
        },
      });
    }
  }

  // The light of the pictures, or the garden's own (the night garden, D46), which the hours of
  // the sky do not change: that garden is always under its moon.
  const { shadow } = GARDEN_3D.light;
  const ownLight = model.light;
  const sky = ownLight?.sky ?? GARDEN_3D.light.sky;
  const sunLight = ownLight?.sun ?? GARDEN_3D.light.sun;
  // The look shapes it (garden-look.ts): a stronger sun, a cooler fill, darker shadows.
  const lightOf = (light: LookLight, amount = 1): void => {
    const shaped = shapedLight(light, look, amount);
    hemisphere.color.setHex(shaped.sky.color);
    hemisphere.groundColor.setHex(shaped.sky.ground);
    hemisphere.intensity = shaped.sky.intensity;
    sun.color.setHex(shaped.sun.color);
    sun.intensity = shaped.sun.intensity;
    sun.shadow.intensity = shaped.shadow;
  };
  const hemisphere = new THREE.HemisphereLight();
  scene.add(hemisphere);
  const sun = new THREE.DirectionalLight();
  sun.position.set(...sunLight.position);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadow.mapSize, shadow.mapSize);
  Object.assign(sun.shadow.camera, shadow.bounds);
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = shadow.bias;
  sun.shadow.normalBias = shadow.normalBias;
  sun.shadow.radius = shadow.radius;
  lightOf({
    sky,
    sun: sunLight,
    shadow: model.light?.shadowIntensity ?? shadow.intensity,
  });
  scene.add(sun);
  scene.add(sun.target);

  const { near, far, distance } = GARDEN_3D.camera;
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, near, far);
  const target = new THREE.Vector3(...GARDEN_3D.picture.target);

  const fade = buildFade(disposables);
  const life = buildLifeView();
  life.group.visible = false;
  scene.add(life.group);
  const skyView = buildSkyView();
  const plan = buildEarthPlan(disposables);
  plan.visible = false;
  scene.add(plan);
  let isLiving = false;
  let sunKey = '';
  const sunBase = new THREE.Vector3(...sunLight.position);
  const tiltShift = new THREE.Vector3();
  const shadowSun = new THREE.Vector3(...sunLight.position);
  const placeSun = () => sun.position.copy(sunBase).add(tiltShift);
  let shownKey = '';
  let shownStage: GardenStage | null = null;
  // The growing element: built for one stage and one hizb, moved with the growth.
  let growth: { key: string; view: GrowthView | null } | null = null;
  let growthValue = -1;
  const growthResources = { model, scene, geometryOf: geometryFor, materialOf };
  return {
    scene,
    fade,
    camera,
    showStage(stage) {
      const key = `${stage.count}-${stage.water}-${stage.foliage}`;
      if (key === shownKey) return false;
      shownKey = key;
      shownStage = stage;
      for (const part of parts) part.update(stage);
      const amount = GARDEN_3D.wiltByFoliage[stage.foliage];
      wilt.value = amount;
      drain.value = DRAIN_BY_WATER[stage.water];
      setLookDrought(lookUniforms, amount);
      // The lawn dries with the foliage; the earth is dry only once the garden has died.
      const isDeadEarth = stage.count === 0 && stage.foliage === 3;
      for (const { material, source } of tinted) {
        if (source.colorAlt === null) continue;
        const towards = source.tint === 'wilt' ? amount : isDeadEarth ? 1 : 0;
        material.color.copy(lerpedColor(source.color, source.colorAlt, towards));
      }
      return true;
    },
    showGrowth(growing) {
      const stage = shownStage;
      const fits = growing !== null && stage !== null && growing.hizb === stage.count + 1;
      const key = fits ? `${shownKey}|${growing.hizb}` : '';
      if (growth?.key !== key) {
        growth?.view?.dispose();
        growth =
          fits && stage !== null ? { key, view: buildGrowthView(growthResources, stage) } : null;
        growthValue = -1;
      }
      const value = fits ? growing.growth : -1;
      life.setGrowthRing(growth?.view?.focus ?? null);
      if (value === growthValue) return false;
      growthValue = value;
      growth?.view?.update(value);
      return true;
    },
    backdrop: { scene: skyView.scene, camera: skyView.camera, isVisible: () => isLiving },
    setLiving(next) {
      isLiving = next;
      living.uLife.value = next ? 1 : 0;
      life.group.visible = next;
    },
    setSky(state) {
      living.uNight.value = state.night;
      living.uSkyTint.value.set(state.water);
      life.setNight(state.night);
      skyView.setSky(state);
      // A garden with its own light keeps it, and its moon does not move.
      if (ownLight !== null) return false;
      const hex = (colour: string) => new THREE.Color(colour).getHex();
      // By day the look shapes the light; by night the light of the hour stays as it is drawn.
      lightOf(
        {
          sky: {
            color: hex(state.hemiSky),
            ground: hex(state.hemiGround),
            intensity: state.hemiIntensity,
          },
          sun: { color: hex(state.sunColor), intensity: state.sunIntensity },
          shadow: state.shadow,
        },
        1 - state.night,
      );
      // The air takes the colour of the horizon at this hour; the rim fades with the daylight.
      applyLook(lookUniforms, look, GARDEN_3D.camera.distance, {
        haze: state.low,
        rim: 1 - 0.7 * state.night,
      });
      // The shadows are drawn again only when the sun has really moved (a tenth of a metre).
      const [x, y, z] = state.sunDirection;
      const key = `${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`;
      if (key === sunKey) return false;
      sunKey = key;
      sunBase.set(x, y, z);
      placeSun();
      shadowSun.copy(sun.position);
      return true;
    },
    setTilt(tilt) {
      tiltShift.set(tilt.x * TILT_SUN_SHIFT.x, 0, -tilt.y * TILT_SUN_SHIFT.z);
      living.uTilt.value.set(tilt.x, tilt.y);
      placeSun();
      return sun.position.distanceTo(shadowSun);
    },
    markShadowsDrawn() {
      shadowSun.copy(sun.position);
    },
    setLife(next) {
      life.setLife(next);
    },
    setPlan(isShown) {
      plan.visible = isShown;
    },
    setGrowthRingLook(look) {
      life.setGrowthRingLook(look);
    },
    setView(width, height, pixelRatio) {
      skyView.setView(width, height, pixelRatio);
      life.setPixelRatio(pixelRatio);
    },
    tick(time, dt) {
      living.uTime.value = time;
      life.update(time, dt, camera);
      skyView.update(time, dt, Math.random);
    },
    growthFocus() {
      const focus = growth?.view?.focus;
      return focus === undefined ? null : [focus.x, focus.y, focus.z];
    },
    rippleAtCentre(time) {
      life.ripple(new THREE.Vector3(0, 0, 0), time);
    },
    rippleAtGrowth(time) {
      const focus = growth?.view?.focus;
      if (focus !== undefined) life.ripple(focus, time);
    },
    isRippling: () => life.isRippling(),
    setOrbit(orbit, aspect, anchor = 'bottom') {
      // The home garden's view is the whole screen under its sky: nothing to dissolve there.
      fade.setWidth(fadesAtEdges(anchor) ? edgeFadeWidth(orbit.zoom) : 0, aspect);
      const frame = frustumOf(orbit, aspect, anchor);
      camera.left = frame.left;
      camera.right = frame.right;
      camera.top = frame.top;
      camera.bottom = frame.bottom;
      const [x, y, z] = cameraDirection(orbit);
      camera.position.set(
        target.x + x * distance,
        target.y + y * distance,
        target.z + z * distance,
      );
      camera.up.set(0, 1, 0);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
    },
    dispose() {
      growth?.view?.dispose();
      growth = null;
      life.dispose();
      skyView.dispose();
      for (const item of disposables) item.dispose();
      // The shadow map the renderer made for the sun (2048², color and depth: 32 MB of GPU memory):
      // neither the materials above nor `renderer.dispose()` free it (D52).
      sun.shadow.dispose();
    },
  };
}
