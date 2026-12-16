/**
 * The baked garden as a three.js scene (decision D40): the meshes of the model, the materials and
 * the light of the pictures, an orthographic camera. `showStage` picks the triangles and
 * instances a stage draws and sets the colours that change with it; `setOrbit` places the camera.
 *
 * The materials are those the pictures were rendered with (the picture tool's matte material,
 * its wilt and its light), so that the 3D garden at rest looks like the picture.
 */

import * as THREE from 'three';

import { skyLights } from '@/ui/sky-tokens';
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
import {
  earthPlanLoops,
  earthPlanShapes,
  haloSquarePositions,
  PLAN_HALO_GLSL,
  ribbonAcross,
  ribbonPositions,
} from './earth-plan';
import { FIRST_WATER, WATER_REACH_ALL } from './first-water';
import type { GardenLife } from '../living/life-rules';
import type { SkyState } from '../sky/sky-state';
import {
  buildGrowthView,
  firstWaterPieces,
  injectGrowth,
  outerBoxes,
  waterBoxesOf,
  waterExtentOf,
  type GrowthView,
  type GrowUniforms,
} from './growth-three';
import { buildLakeView, type GroundShown, type LakeView } from './lake-three';
import { buildLifeView, type GrowthRingLook } from './life-three';
import { DAYLIGHT_LOOK, shapedLight, type LookLight } from './garden-look';
import { easeAlong } from './glide';
import {
  injectLiving,
  injectWaterLead,
  newLivingUniforms,
  swayOfRole,
  waterKindOf,
  WATER_LOOK,
} from './living-three';
import {
  applyLook,
  injectLook,
  newLookUniforms,
  setLookDrought,
  setLookWet,
  surfaceOf,
} from './look-three';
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

export type { GroundKind, GroundShown } from './lake-three';

/** How far the phone's tilt moves the sun, in metres (maquette-wow `garden.js`: 9 and 7). */
const TILT_SUN_SHIFT = { x: 9, z: 7 } as const;

export interface GardenThree {
  readonly scene: THREE.Scene;
  readonly camera: THREE.OrthographicCamera;
  /**
   * CHECK BUILD (D153): the place the island rests in, as the screen check reads it at the
   * photograph (`ground-check.ts`): what the scene holds of it.
   */
  readonly ground: Pick<LakeView, 'inspect'>;
  /** Shows a stage. Returns false when nothing changed (no need to draw again). */
  showStage(stage: GardenStage): boolean;
  /**
   * Shows the element of `hizb` growing at `growth` (0 to 1), or nothing (null). It is drawn only
   * while the stage shows every element before it: `hizb` is the stage's count plus one. Returns
   * false when nothing changed.
   */
  showGrowth(growing: { readonly hizb: number; readonly growth: number } | null): boolean;
  /**
   * Places the camera for the next frame: the frame of `frustumOf`, or that frame
   * `GARDEN_3D.cameraHair` wider: the camera's hair (D160, D161). The first frame drawn of the
   * scene (a new GL context) is without it; from the 2nd frame drawn on, the hair is worn and
   * stays. Each time the ground changes kind (`setGround`), the frame drawn after the new
   * ground's first turns the hair over (worn → off, off → worn), and it stays so: the ground's
   * programs get one projection of another value right after their first drawing, then the same
   * value for good. Returns true when this frame carries the hair. Only the frames told by
   * `frameDrawn` count.
   */
  setOrbit(orbit: Orbit, aspect: number, anchor?: FrameAnchor): boolean;
  /**
   * The frame placed by the last `setOrbit` was handed to the GL (D160): the home garden's surface
   * tells it, for the camera's hair. A scene never told (the portrait) never has the hair.
   */
  frameDrawn(): void;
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
  /**
   * The place the island rests in (D142, maquette « accueil v2 »): the lake when the garden has
   * its water, the dry earth when it thirsts, the bare earth before its first water, or none —
   * the garden then floats on its sky with the soft shadow of before, as every garden that is
   * not the home's does (a portrait, a share picture).
   */
  setGround(shown: GroundShown): void;
  /** The lake arriving on the earth (D150, `LakeView.setSpread`). */
  setGroundSpread(spread: { readonly reach: number; readonly shown: number }): void;
  /**
   * Where the interface draws the sun across the screen, as a share of its width, or null: the
   * lake carries the sun's own path under it (D142).
   */
  setSunPlace(place: number | null): void;
  /**
   * The gold plan on the earth (`earth-plan.ts`): all of it or none, or which of its loops
   * (`earthPlanShown`, D111: a trace stays on what has not grown yet). `fades`: a trace that
   * comes or goes does so over `earthPlan.fadeMs`, in the frames of `tick`; otherwise at once.
   */
  setPlan(shown: boolean | readonly boolean[], fades?: boolean): void;
  /** A wave of light crosses the gold plan from the basin, from `time` seconds (the first water). */
  wavePlan(time: number): void;
  /** How the ring of light on the growing plant shows (`life-three.ts`, D90). */
  setGrowthRingLook(look: GrowthRingLook): void;
  /**
   * Where that ring is: on what grows, or on the basin at the garden's centre, where the first
   * drop will fall (day one, and the young garden that waits for water: D111).
   */
  setGrowthRingPlace(place: GrowthRingPlace): void;
  /**
   * The water of the day (D111, presentation only): calm in the morning, running once a page was
   * read today, its lights gold once the day's goal is reached. `eases`: over `WATER_MOOD_S`, in
   * the frames of `tick`; otherwise at once.
   */
  setWaterMood(mood: WaterMood, eases?: boolean): void;
  /**
   * Water has come back to a dry bed (D111): `hold` keeps the bed dry until `returnWater`, which
   * lets the water run from the basin to the ends in `FIRST_WATER.returnMs`, from `time` seconds.
   */
  holdWater(): void;
  returnWater(time: number): void;
  /** The water held or coming back shows whole, at once (a touch stopped its moment). */
  showAllWater(): void;
  /** Whether the element growing is the garden's first water (`firstWaterPieces`). */
  readonly growsFirstWater: () => boolean;
  /** 0 to 1: the water arriving in a fade (Reduce Motion). 1 at rest. */
  setWaterShown(shown: number): void;
  /** Whether a fade, a wave or the water still moves: the frames of `tick` are needed. */
  readonly isAnimating: () => boolean;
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
  /**
   * What the scene made once and lends to another view of the same garden (the portrait's glow
   * masks, D133): a model mesh's geometry (its GPU buffers are shared, not copied) and a texture.
   */
  readonly resources: GardenResources;
  dispose(): void;
}

/** See `GardenThree.resources`. */
export interface GardenResources {
  readonly geometryOf: (mesh: ModelMesh) => THREE.BufferGeometry;
  /** The texture of the model's `index`th picture, or null. */
  readonly textureAt: (index: number) => THREE.Texture | null;
}

/** How a scene is built: the defaults are the home garden's. */
export interface GardenThreeOptions {
  /**
   * The shadow map's size in pixels a side (`GARDEN_3D.light.shadow.mapSize` by default): a
   * smaller view can take a smaller map (the portrait, D133).
   */
  readonly shadowMapSize?: number;
}

/** Where the ring of light is laid (`setGrowthRingPlace`). */
export type GrowthRingPlace = 'growth' | 'centre';

/** The water of the day: `calm` before the day's first page, `running` after, `golden` at the goal. */
export type WaterMood = 'calm' | 'running' | 'golden';

/** How long the water takes to change its mood, in seconds (a state that changes: 0.6 s). */
export const WATER_MOOD_S = 0.6;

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

interface EarthPlanView {
  readonly group: THREE.Group;
  /** Which loops show (`earthPlanLoops` order); `fades`: over time, in `tick`. */
  setShown(shown: readonly boolean[], fades: boolean): void;
  wave(time: number): void;
  tick(time: number, dt: number): void;
  readonly isAnimating: () => boolean;
}

const PLAN_VERTEX = `attribute float aLoop;
attribute float aAcross;
uniform float uShown[ PLAN_LOOPS ];
uniform vec4 uShape[ PLAN_LOOPS ];
uniform float uRound[ PLAN_LOOPS ];
varying float vShown;
varying vec2 vPlace;
varying float vAcross;
varying vec4 vShape;
varying float vRound;
void main() {
  int loop = int( aLoop + 0.5 );
  vShown = uShown[ loop ];
  vShape = uShape[ loop ];
  vRound = uRound[ loop ];
  vAcross = aAcross;
  vec4 world = modelMatrix * vec4( position, 1.0 );
  vPlace = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

/** How lit the plan is where the wave of light passes (a ring leaving the basin). */
const PLAN_WAVE = `uniform vec2 uWave;
float planWave( vec2 place ) {
  return uWave.y * ( 1.0 - smoothstep( 0.0, PLAN_WAVE_WIDTH, abs( length( place ) - uWave.x ) ) );
}`;

/**
 * The line: the plan's gold, its heart whitened by `core` (more by night, as the mockup's line
 * is), whitened too where the wave of light passes. Its last line hands the colour to the
 * screen's colour space, as three.js's own materials do and a shader of ours must ask for (D117):
 * without it the gold of the token was shown as computed, in linear light, a darker and more
 * orange gold than the mockup's (« pâle » by day).
 */
const PLAN_LINE_FRAGMENT = `uniform vec3 uColor;
uniform vec3 uLight;
uniform float uOpacity;
uniform float uNight;
uniform vec2 uCore;
${PLAN_WAVE}
varying float vShown;
varying vec2 vPlace;
varying float vAcross;
void main() {
  float lit = planWave( vPlace );
  float a = min( 1.0, uOpacity ) * vShown;
  if ( a < 0.003 ) discard;
  float heart = mix( uCore.x, uCore.y, uNight ) * ( 1.0 - vAcross * vAcross );
  gl_FragColor = vec4( mix( uColor, uLight, max( lit, heart ) ), a );
  #include <colorspace_fragment>
}`;

/**
 * The halo (D119): the light on the earth around the line, a soft bell of the distance to the
 * loop (`planHalo`, the same numbers as `planHaloAt`), on both sides, added to the earth's light
 * (additive blending: the earth brightens, as in the mockup); by night wider, stronger, paler. The square
 * of each loop holds the halo's whole reach; past the reach nothing is written.
 */
const PLAN_HALO_FRAGMENT = `uniform vec3 uColor;
uniform vec3 uLight;
uniform vec2 uOpacity;
uniform vec2 uSigma;
uniform vec2 uPale;
uniform float uNight;
uniform float uWaveGlow;
${PLAN_WAVE}
${PLAN_HALO_GLSL}
varying float vShown;
varying vec2 vPlace;
varying vec4 vShape;
varying float vRound;
void main() {
  float lit = planWave( vPlace );
  float halo = planHalo( abs( planDistance( vPlace, vShape, vRound ) ), mix( uSigma.x, uSigma.y, uNight ) );
  float a = min( 1.0, mix( uOpacity.x, uOpacity.y, uNight ) * halo * ( 1.0 + uWaveGlow * lit ) ) * vShown;
  if ( a < 0.003 ) discard;
  gl_FragColor = vec4( mix( uColor, uLight, max( lit, mix( uPale.x, uPale.y, uNight ) ) ), a );
  #include <colorspace_fragment>
}`;

/**
 * The gold plan on the bare earth (rapport 4.5; D111; D119): every loop of `earthPlanLoops` as a
 * fine strip, unlit, the gold of the introduction's plan (`planGold`), over a halo computed from
 * the distance to the loop (`earthPlanShapes`), drawn over the earth. Two draws for the whole
 * plan: each vertex knows its loop, and a loop shows or not by a uniform, so that a trace goes
 * when its element is there without anything being rebuilt.
 */
function buildEarthPlan(
  disposables: { dispose(): void }[],
  night: { value: number },
): EarthPlanView {
  const group = new THREE.Group();
  group.name = 'garden-plan';
  const { line, halo, core, lineOpacity, height } = GARDEN_3D.earthPlan;
  const { fadeMs, waveMs, waveDelayMs, waveWidth, waveReach, waveGlow } = GARDEN_3D.earthPlan;
  const loops = earthPlanLoops();
  const shapes = earthPlanShapes();
  const shown = { value: loops.map(() => 0) };
  const target = loops.map(() => 0);
  const wave = { value: new THREE.Vector2(0, 0) };
  const light = new THREE.Color(skyLights.growRingLine);
  const common = {
    uShown: shown,
    uShape: {
      value: shapes.map(
        (shape) =>
          new THREE.Vector4(shape.centre[0], shape.centre[1], shape.half[0], shape.half[1]),
      ),
    },
    uRound: { value: shapes.map((shape) => shape.radius) },
    uWave: wave,
    uLight: { value: light },
    uNight: night,
  };
  const material = (fragmentShader: string, uniforms: Record<string, { value: unknown }>) => {
    const made = new THREE.ShaderMaterial({
      uniforms: { ...common, ...uniforms },
      defines: { PLAN_LOOPS: loops.length, PLAN_WAVE_WIDTH: waveWidth.toFixed(2) },
      vertexShader: PLAN_VERTEX,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposables.push(made);
    return made;
  };
  const meshOf = (
    name: string,
    made: THREE.ShaderMaterial,
    positions: number[],
    across: number[],
    loopOf: number[],
  ) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('aLoop', new THREE.BufferAttribute(new Float32Array(loopOf), 1));
    geometry.setAttribute('aAcross', new THREE.BufferAttribute(new Float32Array(across), 1));
    disposables.push(geometry);
    const mesh = new THREE.Mesh(geometry, made);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    group.add(mesh);
  };

  // The halo: one square per loop, under the line.
  const haloMaterial = material(PLAN_HALO_FRAGMENT, {
    uColor: { value: new THREE.Color(palette.goldLine.light) },
    uOpacity: { value: new THREE.Vector2(halo.opacity.day, halo.opacity.night) },
    uSigma: { value: new THREE.Vector2(halo.sigma.day, halo.sigma.night) },
    uPale: { value: new THREE.Vector2(halo.pale.day, halo.pale.night) },
    uWaveGlow: { value: waveGlow },
  });
  haloMaterial.blending = THREE.AdditiveBlending;
  const haloPositions: number[] = [];
  const haloLoops: number[] = [];
  shapes.forEach((shape, index) => {
    const square = haloSquarePositions(shape, halo.reach, height);
    for (const value of square) haloPositions.push(value);
    for (let k = 0; k < square.length / 3; k += 1) haloLoops.push(index);
  });
  meshOf(
    'garden-plan-halo',
    haloMaterial,
    haloPositions,
    haloLoops.map(() => 0),
    haloLoops,
  );

  // The line, a fine strip along each loop, over the halo.
  const lineMaterial = material(PLAN_LINE_FRAGMENT, {
    uColor: { value: new THREE.Color(palette.planGold.light) },
    uOpacity: { value: lineOpacity },
    uCore: { value: new THREE.Vector2(core.day, core.night) },
  });
  const linePositions: number[] = [];
  const lineAcross: number[] = [];
  const lineLoops: number[] = [];
  loops.forEach((loop, index) => {
    const ribbon = ribbonPositions(loop, line, height * 1.5);
    for (const value of ribbon) linePositions.push(value);
    for (const value of ribbonAcross(loop)) lineAcross.push(value);
    for (let k = 0; k < ribbon.length / 3; k += 1) lineLoops.push(index);
  });
  meshOf('garden-plan-line', lineMaterial, linePositions, lineAcross, lineLoops);

  group.visible = false;
  let waveStart: number | null = null;
  const isFading = () => target.some((value, index) => value !== shown.value[index]);
  const show = () => {
    group.visible = shown.value.some((value) => value > 0);
  };
  return {
    group,
    setShown(next, fades) {
      loops.forEach((_, index) => {
        target[index] = next[index] === true ? 1 : 0;
        if (!fades) shown.value[index] = target[index] ?? 0;
      });
      show();
    },
    wave(time) {
      waveStart = time + waveDelayMs / MS_PER_SECOND;
    },
    tick(time, dt) {
      if (isFading()) {
        const step = (dt * MS_PER_SECOND) / fadeMs;
        shown.value = shown.value.map((value, index) => {
          const goal = target[index] ?? 0;
          return goal > value ? Math.min(goal, value + step) : Math.max(goal, value - step);
        });
        show();
      }
      if (waveStart === null) return;
      const k = ((time - waveStart) * MS_PER_SECOND) / waveMs;
      if (k >= 1) {
        waveStart = null;
        wave.value.set(0, 0);
        return;
      }
      // Leaving the basin at a steady pace, its light rising then falling (the mockup's wave).
      if (k >= 0) wave.value.set(k * waveReach, Math.sin(Math.PI * k));
    },
    isAnimating: () => isFading() || waveStart !== null,
  };
}

const MS_PER_SECOND = 1000;

export function buildGardenThree(
  model: GardenModel,
  options: GardenThreeOptions = {},
): GardenThree {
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
  const materialOf = (
    source: ModelMaterial,
    grows?: GrowUniforms,
    leadsWater = false,
  ): THREE.MeshLambertMaterial => {
    const isOwn = grows !== undefined || leadsWater;
    const cached = isOwn ? undefined : materialCache.get(source);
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
    const surface = surfaceOf(source.name, source.tint, source.wilts, source.soil);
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
      if (leadsWater) injectWaterLead(shader, living);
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
      surface.isEarth ? 'earth' : '',
      surface.soil === null ? '' : `soil${[surface.soil.furrows, ...surface.soil.even].join('/')}`,
      leadsWater ? 'lead' : '',
      surface.pattern ?? '',
      surface.foot === null ? '' : `foot${surface.foot.height}`,
    ]
      .filter((part) => part !== '')
      .join('-');
    material.customProgramCacheKey = () => key;
    if (isOwn) return material;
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
  const shadowMapSize = options.shadowMapSize ?? shadow.mapSize;
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize);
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
  // The place the island rests in (D142): a lake, or an earth. None until the screen asks.
  const lake = buildLakeView();
  scene.add(lake.group);
  const skyView = buildSkyView();
  const plan = buildEarthPlan(disposables, living.uNight);
  scene.add(plan.group);
  // The channels' water on the ground (the first hizb's): the earth around it is wet (D111).
  const channelPieces = firstWaterPieces(model, { count: 0, water: 0, foliage: 0 });
  const channelBoxes = channelPieces === null ? [] : outerBoxes(waterBoxesOf(model, channelPieces));
  const channelFar = waterExtentOf(channelBoxes).far;
  let ringPlace: GrowthRingPlace = 'growth';
  const centre = new THREE.Vector3(...GARDEN_3D.centreAnchor);
  // The water of the day: where it is and where it goes (`setWaterMood`).
  const mood = { lively: 1, gold: 0, livelyTo: 1, goldTo: 0 };
  // Water coming back to a dry bed: held dry, then running from the basin (`returnWater`).
  let waterReturn: { start: number | null } | null = null;
  let isLiving = false;
  // D160, D161, the camera's hair: worn by the last frame drawn or not; due to turn over once a
  // frame has been drawn since the scene was built or since the ground changed kind; and what the
  // last `setOrbit` placed.
  let groundKind: GroundShown | null = null;
  let isHairWorn = false;
  let isTurnDue = true;
  let drawnSinceTurnDue = 0;
  let placesHair = false;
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
  const growthResources = {
    model,
    scene,
    geometryOf: geometryFor,
    materialOf,
    water: { reach: living.uWaterReach, bed: living.uWaterBed },
  };
  const placeRing = () =>
    life.setGrowthRing(ringPlace === 'centre' ? centre : (growth?.view?.focus ?? null));
  /** The earth the water wets: around the first water as it advances, or the stage's channels. */
  const wetEarth = () => {
    const first = growth?.view?.water ?? null;
    if (first !== null) {
      setLookWet(lookUniforms, {
        amount: growthValue > 0 ? 1 : 0,
        reach: living.uWaterReach.value,
        boxes: first.boxes,
      });
      return;
    }
    const stage = shownStage;
    const level = stage === null || stage.count === 0 ? 0 : stage.water;
    setLookWet(lookUniforms, {
      amount: [0, GARDEN_3D.earth.wet.low, 1][level] ?? 0,
      reach: living.uWaterReach.value,
      boxes: channelBoxes,
    });
  };
  return {
    scene,
    fade,
    camera,
    ground: { inspect: () => lake.inspect() },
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
      wetEarth();
      lake.invalidate();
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
      placeRing();
      if (value === growthValue) return false;
      growthValue = value;
      growth?.view?.update(value);
      wetEarth();
      lake.invalidate();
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
      lake.setSky(state);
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
      lake.invalidate();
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
    setSunPlace(place) {
      lake.setSunPlace(place);
    },
    setGround(shown) {
      // D161: another kind of ground has its first drawing in the next frame drawn: the hair is
      // turned over in the frame after it (a change before that only puts the turn back).
      if (shown !== groundKind) {
        isTurnDue = true;
        drawnSinceTurnDue = 0;
      }
      groundKind = shown;
      lake.setKind(shown);
      // The island rests on a real place now: the soft shadow that kept it from floating in a
      // void (life-three.ts) would be a dark disc under the water.
      life.setIslandShadow(shown === 'none');
    },
    setGroundSpread(spread) {
      lake.setSpread(spread);
    },
    setPlan(shown, fades = false) {
      const loops = typeof shown === 'boolean' ? earthPlanLoops().map(() => shown) : shown;
      plan.setShown(loops, fades);
      lake.invalidate();
    },
    wavePlan(time) {
      plan.wave(time);
    },
    setGrowthRingLook(look) {
      life.setGrowthRingLook(look);
    },
    setGrowthRingPlace(place) {
      ringPlace = place;
      placeRing();
    },
    setWaterMood(next, eases = false) {
      mood.livelyTo = next === 'calm' ? 0 : 1;
      mood.goldTo = next === 'golden' ? 1 : 0;
      if (eases) return;
      mood.lively = mood.livelyTo;
      mood.gold = mood.goldTo;
      living.uWaterMood.value = mood.lively;
      living.uWaterGold.value = mood.gold;
    },
    holdWater() {
      // Only the stage's own water: the first water has its reach from its pages.
      if ((growth?.view?.water ?? null) !== null) return;
      waterReturn = { start: null };
      living.uWaterBed.value.setHex(WATER_LOOK.dryBed);
      living.uWaterReach.value = 0;
      wetEarth();
    },
    returnWater(time) {
      if (waterReturn !== null) waterReturn.start = time;
    },
    showAllWater() {
      if (waterReturn === null) return;
      waterReturn = null;
      living.uWaterReach.value = WATER_REACH_ALL;
      wetEarth();
    },
    growsFirstWater: () => (growth?.view?.water ?? null) !== null,
    setWaterShown(value) {
      living.uWaterShown.value = Math.min(1, Math.max(0, value));
    },
    isAnimating: () =>
      plan.isAnimating() ||
      mood.lively !== mood.livelyTo ||
      mood.gold !== mood.goldTo ||
      (waterReturn !== null && waterReturn.start !== null),
    setView(width, height, pixelRatio) {
      skyView.setView(width, height, pixelRatio);
      lake.setView(width, height);
      life.setPixelRatio(pixelRatio);
    },
    tick(time, dt) {
      living.uTime.value = time;
      life.update(time, dt, camera);
      lake.setTime(time);
      skyView.update(time, dt, Math.random);
      plan.tick(time, dt);
      if (mood.lively !== mood.livelyTo || mood.gold !== mood.goldTo) {
        const step = dt / WATER_MOOD_S;
        const toward = (value: number, goal: number) =>
          goal > value ? Math.min(goal, value + step) : Math.max(goal, value - step);
        mood.lively = toward(mood.lively, mood.livelyTo);
        mood.gold = toward(mood.gold, mood.goldTo);
        living.uWaterMood.value = mood.lively;
        living.uWaterGold.value = mood.gold;
      }
      if (waterReturn !== null && waterReturn.start !== null) {
        const k = ((time - waterReturn.start) * MS_PER_SECOND) / FIRST_WATER.returnMs;
        if (k >= 1) {
          waterReturn = null;
          living.uWaterReach.value = WATER_REACH_ALL;
        } else {
          // An arrival: quick at first, then it settles (the animate skill's strong ease-out).
          living.uWaterReach.value =
            easeAlong(GARDEN_3D.glide.easeOut, Math.max(0, k)) * (channelFar + FIRST_WATER.edge);
        }
        wetEarth();
      }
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
    resources: {
      geometryOf: geometryFor,
      textureAt: (index) => textures[index] ?? null,
    },
    setOrbit(orbit, aspect, anchor = 'bottom') {
      // The lake's horizon follows the garden as it turns, and its reflection is drawn again.
      lake.setAzimuth(orbit.azimuth);
      // The home garden's view is the whole screen under its sky: nothing to dissolve there.
      fade.setWidth(fadesAtEdges(anchor) ? edgeFadeWidth(orbit.zoom) : 0, aspect);
      const frame = frustumOf(orbit, aspect, anchor);
      // D161: the hair as the last frame drawn wore it, turned over once a frame has been drawn
      // since the context or the ground began.
      const hasHair = isTurnDue && drawnSinceTurnDue >= 1 ? !isHairWorn : isHairWorn;
      placesHair = hasHair;
      const wider = hasHair ? 1 + GARDEN_3D.cameraHair : 1;
      camera.left = frame.left * wider;
      camera.right = frame.right * wider;
      camera.top = frame.top * wider;
      camera.bottom = frame.bottom * wider;
      const [x, y, z] = cameraDirection(orbit);
      camera.position.set(
        target.x + x * distance,
        target.y + y * distance,
        target.z + z * distance,
      );
      camera.up.set(0, 1, 0);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      // The lake's bed finds its horizon and the moon's side on the ground (D165).
      lake.setCamera(camera);
      return hasHair;
    },
    frameDrawn() {
      if (placesHair !== isHairWorn) isTurnDue = false;
      isHairWorn = placesHair;
      if (isTurnDue) drawnSinceTurnDue += 1;
    },
    dispose() {
      growth?.view?.dispose();
      growth = null;
      life.dispose();
      lake.dispose();
      skyView.dispose();
      for (const item of disposables) item.dispose();
      // The shadow map the renderer made for the sun (2048², color and depth: 32 MB of GPU memory):
      // neither the materials above nor `renderer.dispose()` free it (D52).
      sun.shadow.dispose();
    },
  };
}
