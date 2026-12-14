/**
 * The place the garden rests in (maquette « accueil v2 » of 6 December 2026, D142): a calm lake
 * that meets the sky at the horizon, or a bare earth before the garden's first water and when it
 * thirsts. One plane, drawn under the island, whose colour follows the hour like everything else
 * in the garden (`lake-look.ts`); the only object added to the scene.
 *
 * The lake is a mirror: the garden is drawn a second time, upside down, into a small texture
 * (`GARDEN_3D.lake.reflection.texture`), and the water shows it through its ripples. That second
 * drawing is the only expensive thing here, so it is made again ONLY when something it shows has
 * moved (`invalidate`): at rest, the home garden pays for it once.
 *
 * Nothing here is touched by React: `garden-three.ts` moves it with the rest of the scene.
 */

import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

import { GARDEN_3D } from './config';
import { lakeColors } from '@/ui/sky-tokens';

import type { GroundInspection } from './ground-check';
import { groundLookOf, lakeLookOf, type GroundKind } from './lake-look';
import type { SkyState } from '../sky/sky-state';

export type { GroundKind };

/** What the home screen asks for: a place around the island, or none (every other garden). */
export type GroundShown = GroundKind | 'none';

export interface LakeView {
  /** Drawn with the garden, under the island. */
  readonly group: THREE.Group;
  /** The lake, the dry earth, the bare earth, or nothing at all. */
  setKind(kind: GroundShown): void;
  /** The sky of the hour: the water takes its colours from it. */
  setSky(sky: SkyState): void;
  /** Which way the garden is turned: the plane melts into the sky away from the viewer. */
  setAzimuth(azimuth: number): void;
  /** Moves the ripples to `time` seconds. */
  setTime(time: number): void;
  /**
   * Where the interface draws the sun across the screen, as a share of its width (0 at the
   * leading edge, 1 at the trailing one), or null for no sun: the water carries its path under
   * it. The sun of the home does not stand where the garden's light comes from (it is placed by
   * the layout, `homeSkyBodyCentre`), so the path is placed by the screen and not by the scene.
   */
  setSunPlace(place: number | null): void;
  /**
   * The lake arriving on the earth (D150): the water shows within `reach` metres of the centre,
   * the earth beyond, and all of the water is `shown` (0 to 1, the fade of Reduce Motion). Whole
   * by default: `{ reach: Infinity, shown: 1 }`.
   */
  setSpread(spread: { readonly reach: number; readonly shown: number }): void;
  /** Something the water shows has moved: its reflection is drawn again at the next frame. */
  invalidate(): void;
  /** CHECK BUILD (D153): what the scene holds of the ground, read at the photograph. */
  inspect(): GroundInspection;
  /** CHECK BUILD (D153): the two materials, to ask three.js whether it made their programs. */
  materials(): { readonly water: THREE.Material; readonly earth: THREE.Material };
  /** CHECK BUILD (D157): the reflection, for the check's experiment on the missing water. */
  readonly reflection: LakeReflection;
  dispose(): void;
}

/**
 * CHECK BUILD ONLY (D157): the reflection's seam. The app never calls it: the water draws its
 * reflection itself, in the middle of the garden's render (three.js's `Reflector`, from the
 * water's `onBeforeRender`), when it is stale. The check's experiment (`ground-experiment.ts`)
 * counts those drawings, or turns them off and draws the reflection in a pass of its own.
 */
export interface LakeReflection {
  /** How many times the reflection was drawn again since the lake was made (by either way). */
  redrawn(): number;
  /** Whether the water draws its reflection itself, nested in the render (true: the app's way). */
  setNested(nested: boolean): void;
  /**
   * Draws the reflection now, outside any render, as the water would have in the middle of the
   * next one: only when it is stale and the water is shown in `scene`. True when it was drawn.
   */
  drawNow(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): boolean;
  /** The render target the reflection is drawn into (three.js makes it in half floats). */
  target(): THREE.WebGLRenderTarget;
}

/** Whether three.js would draw `object` in `scene` seen by `camera`: shown, all the way up. */
function isShownIn(object: THREE.Object3D, scene: THREE.Scene, camera: THREE.Camera): boolean {
  if (!object.layers.test(camera.layers)) return false;
  for (let node: THREE.Object3D | null = object; node !== null; node = node.parent) {
    if (!node.visible) return false;
    if (node === scene) return true;
  }
  return false;
}

/** Whether `object` hangs from a scene (a group taken out of it is drawn by nobody). */
function isInAScene(object: THREE.Object3D): boolean {
  for (let node: THREE.Object3D | null = object; node !== null; node = node.parent) {
    if ((node as { isScene?: boolean }).isScene === true) return true;
  }
  return false;
}

/** The plane lies flat, its own `position` being its y: the mockup's `rotateX(-PI/2)`. */
function flatGeometry(): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(GARDEN_3D.lake.size, GARDEN_3D.lake.size);
}

const WATER_VERTEX = `uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vWorld;
varying vec2 vScreen;
#include <common>
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  vScreen = gl_Position.xy / gl_Position.w;
}`;

/**
 * The water, as the validated mockup draws it (`gen/accueil-v2/tools/scene.js`, `waterOf`):
 * a near colour that deepens into a far one, the garden's reflection trembling in it, fine
 * lying ripples that tighten towards the horizon, and a line of light where the water meets the
 * sky. Past the horizon the water melts into the sky (its alpha goes to nothing), so the sky's
 * own gradient, drawn under the garden, finishes the picture.
 */
const WATER_FRAGMENT = `uniform sampler2D tDiffuse;
uniform vec3 uNear;
uniform vec3 uFar;
uniform vec2 uDir;
uniform vec2 uFade;
uniform vec2 uSpan;
uniform float uMix;
uniform vec3 uTint;
uniform float uTime;
uniform vec3 uGlint;
uniform vec3 uHorizonGlow;
uniform vec3 uSunPath;
uniform vec3 uGlitter;
uniform vec3 uGlitterColor;
uniform vec3 uSpread;
varying vec4 vUv;
varying vec3 vWorld;
varying vec2 vScreen;
#include <common>
void main() {
  float along = -dot(vWorld.xz, uDir);
  float t = smoothstep(uSpan.x, uSpan.y, along);
  vec3 base = mix(uNear, uFar, t);
  // Small ripples: the reflection trembles, barely.
  vec2 w = vec2(
    sin(vWorld.x * 1.7 + vWorld.z * 0.6 + uTime),
    cos(vWorld.z * 1.9 - vWorld.x * 0.4 + uTime * 0.8));
  vec4 uv = vUv;
  uv.xy += w * 0.0025 * uv.w;
  vec4 r = texture2DProj(tDiffuse, uv);
  vec3 refl = r.rgb * uTint;
  vec3 col = mix(base, refl, r.a * uMix);
  // Lying ripples: fine bright lines, tighter far away (water, not a flat colour).
  float n = sin(vWorld.x * 0.37 - vWorld.z * 0.53) * 0.6
    + sin(vWorld.x * 1.3 + vWorld.z * 0.9 + uTime) * 0.4;
  float ripple = smoothstep(0.82, 0.98, sin(along * (2.2 + t * 3.0) + n * 1.7));
  col += uGlint * ripple * (0.35 + 0.65 * t) * (1.0 - r.a * 0.7);
  // The sun's own path, under the sun the interface draws (uSunPath: where it stands across the
  // screen, how much of it shows). Widest near the viewer, brightest at the horizon, and broken
  // by the ripples: a path of light on the water, not a stripe.
  float width = uGlitter.y * (1.0 + uGlitter.z * (1.0 - t));
  float across = (vScreen.x - uSunPath.x) / max(width, 0.0001);
  float path = exp(-across * across);
  col += uGlitter.x * uSunPath.y * path * (0.3 + 0.7 * t) * (0.35 + 0.65 * ripple) * uGlitterColor;
  // The horizon: a line of light where the water meets the sky.
  col += uHorizonGlow * smoothstep(uFade.x - 3.0, uFade.x, along)
    * (1.0 - smoothstep(uFade.x, uFade.y, along));
  float alpha = 1.0 - smoothstep(uFade.x, uFade.y, along);
  // The lake arriving on the first day (uSpread: reach, rim, shown): only within its reach.
  alpha *= (1.0 - smoothstep(uSpread.x - uSpread.y, uSpread.x, length(vWorld.xz))) * uSpread.z;
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

/** Past any horizon: the lake is whole. */
const WHOLE_REACH = 1e6;

export function buildLakeView(): LakeView {
  const { lake } = GARDEN_3D;
  const group = new THREE.Group();
  group.name = 'garden-lake';
  const disposables: { dispose(): void }[] = [];

  // --- The water: a mirror, drawn again only when something it shows has moved ------------------
  const waterGeometry = flatGeometry();
  disposables.push(waterGeometry);
  const shader = {
    name: 'LakeWater',
    uniforms: {
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      color: { value: new THREE.Color(1, 1, 1) },
      uNear: { value: new THREE.Color() },
      uFar: { value: new THREE.Color() },
      uDir: { value: new THREE.Vector2(1, 1).normalize() },
      uFade: { value: new THREE.Vector2(lake.fade.water.from, lake.fade.water.to) },
      uSpan: { value: new THREE.Vector2(lake.span.from, lake.span.to) },
      uMix: { value: 0 },
      uTint: { value: new THREE.Color() },
      uTime: { value: 0 },
      uGlint: { value: new THREE.Color() },
      uHorizonGlow: { value: new THREE.Color() },
      // x: where the sun stands across the screen (clip space, −1 to 1); y: how much shows.
      uSunPath: { value: new THREE.Vector3(0, 0, 0) },
      // x: unused, kept for the path's shape; y: its width at the horizon; z: how it widens.
      uGlitter: {
        value: new THREE.Vector3(
          1,
          lakeColors.water.glitter.width,
          lakeColors.water.glitter.spread,
        ),
      },
      uGlitterColor: { value: new THREE.Color() },
      // x: how far the water reaches from the centre; y: its rim; z: how much of it shows.
      uSpread: { value: new THREE.Vector3(WHOLE_REACH, lake.spread.edge, 1) },
    },
    vertexShader: WATER_VERTEX,
    fragmentShader: WATER_FRAGMENT,
  };
  const water = new Reflector(waterGeometry, {
    shader,
    textureWidth: lake.reflection.texture,
    textureHeight: lake.reflection.texture,
    clipBias: 0.003,
    // No multisampled float target: a phone's GL context is not asked for one (D52's lesson).
    multisample: 0,
  });
  const waterMaterial = water.material as THREE.ShaderMaterial;
  waterMaterial.transparent = true;
  water.rotateX(-Math.PI / 2);
  water.position.y = lake.waterY;
  water.renderOrder = -1;
  water.frustumCulled = false;
  const waterUniforms = waterMaterial.uniforms;
  // The reflection is a second drawing of the garden: it is made again only when asked.
  const drawReflection = water.onBeforeRender;
  let reflectionIsStale = true;
  // D157, the check's experiment only: nested is the app's way; the count changes no GL call.
  let isNested = true;
  let redrawn = 0;
  water.onBeforeRender = function onBeforeRender(this: THREE.Mesh, ...given) {
    if (!isNested || !reflectionIsStale) return;
    reflectionIsStale = false;
    redrawn += 1;
    drawReflection.apply(this, given);
  };
  group.add(water);

  // --- The earth: the same plane, in earth, which receives the garden's shadows -----------------
  const earthGeometry = flatGeometry();
  earthGeometry.rotateX(-Math.PI / 2);
  const earthMaterial = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: true });
  const earthUniforms = {
    uDir: { value: new THREE.Vector2(1, 1).normalize() },
    uFade: { value: new THREE.Vector2(lake.fade.earth.from, lake.fade.earth.to) },
    uNear: { value: new THREE.Color() },
    uNearReach: { value: lake.earthNearReach },
    // The earth under a lake that arrives: x is where the water reaches (0: all earth), y its rim.
    uUnder: { value: new THREE.Vector2(0, lake.spread.edge) },
    // Its own glow, far and near (D150): lit, it has the colour the still picture draws.
    uGlow: { value: new THREE.Vector2(lake.earthGlow.far, lake.earthGlow.near) },
  };
  earthMaterial.onBeforeCompile = (compiled) => {
    Object.assign(compiled.uniforms, earthUniforms);
    compiled.vertexShader = compiled.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvGround = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    compiled.fragmentShader = compiled.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vGround;
uniform vec2 uDir;
uniform vec2 uFade;
uniform vec3 uNear;
uniform float uNearReach;
uniform vec2 uUnder;
uniform vec2 uGlow;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float towardsViewer = dot(vGround.xz, uDir);
float earthNear = smoothstep(9.0, 9.0 + uNearReach, towardsViewer);
diffuseColor.rgb = mix(diffuseColor.rgb, uNear, earthNear);
float away = -towardsViewer;
diffuseColor.a *= 1.0 - smoothstep(uFade.x, uFade.y, away);
diffuseColor.a *= smoothstep(uUnder.x - uUnder.y, uUnder.x, length(vGround.xz));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * mix(uGlow.x, uGlow.y, earthNear);`,
      );
  };
  earthMaterial.customProgramCacheKey = () => 'lake-earth';
  disposables.push(earthGeometry, earthMaterial);
  const earth = new THREE.Mesh(earthGeometry, earthMaterial);
  earth.position.y = lake.earthY;
  earth.receiveShadow = true;
  earth.renderOrder = -1;
  earth.frustumCulled = false;
  group.add(earth);

  let kind: GroundShown = 'none';
  let spread = { reach: WHOLE_REACH, shown: 1 };
  const isArriving = () => spread.reach < WHOLE_REACH || spread.shown < 1;
  const show = () => {
    water.visible = kind === 'lake';
    // Under a lake that arrives, the bare earth it floods.
    earth.visible = kind === 'dry' || kind === 'bare' || (kind === 'lake' && isArriving());
    group.visible = kind !== 'none';
    const under = earthUniforms.uUnder.value;
    // The earth is whole unless a lake is arriving on it; a fading lake leaves it whole under it.
    under.x = kind === 'lake' && spread.shown >= 1 ? spread.reach : 0;
    const values = waterUniforms.uSpread?.value as THREE.Vector3 | undefined;
    values?.set(spread.reach, lake.spread.edge, spread.shown);
  };
  show();

  return {
    group,
    setKind(next) {
      if (next === kind) return;
      kind = next;
      show();
      if (kind === 'dry' || kind === 'bare' || kind === 'lake') {
        // A lake arrives on the bare earth of day one: that is the earth under it.
        const look = groundLookOf(kind === 'lake' ? 'bare' : kind);
        earthMaterial.color.set(look.far);
        earthUniforms.uNear.value.set(look.near);
      }
      reflectionIsStale = true;
    },
    setSpread(next) {
      spread = { reach: next.reach, shown: Math.min(1, Math.max(0, next.shown)) };
      show();
      reflectionIsStale = true;
    },
    setSky(next) {
      const look = lakeLookOf(next);
      waterUniforms.uNear?.value.set(look.near);
      waterUniforms.uFar?.value.set(look.far);
      waterUniforms.uTint?.value.set(look.tint);
      waterUniforms.uGlint?.value.set(look.glint);
      waterUniforms.uHorizonGlow?.value.set(look.horizon);
      waterUniforms.uGlitterColor?.value.set(look.glitter);
      if (waterUniforms.uMix !== undefined) waterUniforms.uMix.value = look.reflect;
      reflectionIsStale = true;
    },
    setSunPlace(place) {
      const value = waterUniforms.uSunPath?.value as THREE.Vector3 | undefined;
      // The interface draws the sun at a share of the screen's width; the water wants clip space.
      if (value !== undefined)
        value.set(place === null ? 0 : place * 2 - 1, place === null ? 0 : 1, 0);
    },
    setAzimuth(azimuth) {
      // The island's own corner faces the camera at the rest azimuth: the plane melts into the
      // sky along that diagonal, so the horizon follows the garden as it turns (the mockup's own).
      const towards = azimuth + Math.PI / 4;
      const x = Math.sin(towards);
      const z = Math.cos(towards);
      earthUniforms.uDir.value.set(x, z);
      waterUniforms.uDir?.value.set(x, z);
      reflectionIsStale = true;
    },
    setTime(time) {
      if (waterUniforms.uTime !== undefined) {
        waterUniforms.uTime.value = time * GARDEN_3D.lake.ripple.speed;
      }
    },
    invalidate() {
      reflectionIsStale = true;
    },
    inspect() {
      return {
        kind,
        isInScene: isInAScene(group),
        isGroupVisible: group.visible,
        isWaterVisible: water.visible,
        isEarthVisible: earth.visible,
        waterShown: spread.shown,
        earthOpacity: earthMaterial.opacity,
      };
    },
    materials() {
      return { water: waterMaterial, earth: earthMaterial };
    },
    reflection: {
      redrawn: () => redrawn,
      setNested(nested) {
        isNested = nested;
      },
      drawNow(renderer, scene, camera) {
        if (!reflectionIsStale || !isShownIn(water, scene, camera)) return false;
        // What three.js's render does first: the water's world and the camera's are those of
        // this frame (the Reflector reads both). The Reflector itself hides the water while it
        // draws, keeps the shadows as they are, and puts the render target and viewport back.
        if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
        if (camera.parent === null && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
        reflectionIsStale = false;
        redrawn += 1;
        drawReflection.call(
          water,
          renderer,
          scene,
          camera,
          water.geometry,
          waterMaterial,
          null as unknown as THREE.Group,
        );
        return true;
      },
      target: () => water.getRenderTarget(),
    },
    dispose() {
      water.dispose();
      waterMaterial.dispose();
      for (const item of disposables) item.dispose();
    },
  };
}
