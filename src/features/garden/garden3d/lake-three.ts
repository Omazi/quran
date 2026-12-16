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

import { BED_LIGHT, BED_LIT_RANGE, BED_RELIEF, type BedReliefTile } from './bed-relief.generated';
import { bedLookOf, contactCentre, decodeRelief, skyColorAt, tileAxes } from './ground-bed';
import type { GroundInspection } from './ground-check';
import { lakeLookOf, type EarthKind, type GroundKind } from './lake-look';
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
  /** The view the garden is drawn in, in points: the bed is laid on it as the flat ground is. */
  setView(width: number, height: number): void;
  /**
   * The camera as it is placed (`setOrbit`): the bed finds its horizon on the screen and where the
   * moon's light comes from on the ground (D165).
   */
  setCamera(camera: THREE.Camera): void;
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
  dispose(): void;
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

/**
 * The lake's bed (D165, `ground-bed.ts` `bedColorAt`): the same layers as the flat ground lays,
 * in sRGB as it lays them. The relief is read at the point and at its two neighbours across and
 * away (3 reads a pixel): the slope facing the moon catches its light, the slope turned from it
 * and the low places are in shade (tools/ground-bed/make_bed.py `light_of`, the same rule).
 */
const BED_PARS = `varying vec3 vGround;
varying vec2 vScreen;
uniform sampler2D uRelief;
uniform vec4 uTileShape;
uniform vec3 uRelieve;
uniform vec2 uRight;
uniform vec2 uAway;
uniform float uSide;
uniform vec2 uLightDir;
uniform vec3 uNear;
uniform vec3 uFar;
uniform vec3 uHaze;
uniform vec3 uLight;
uniform vec3 uShade;
uniform vec3 uGlowColor;
uniform vec4 uAmounts;
uniform vec2 uLightUnder;
uniform vec2 uView;
uniform float uHorizonY;
uniform vec4 uProfile;
uniform vec4 uGlow;
uniform vec4 uContact;
uniform vec2 uContactAmount;
uniform vec3 uContactShape;
uniform vec2 uUnder;`;

const BED_FRAGMENT = `// The tile's frame: metres across (towards the moon) and away, fixed on the ground.
vec2 tileAt = vec2(uSide * dot(vGround.xz, uRight), dot(vGround.xz, uAway));
vec2 uv = tileAt / uTileShape.x;
float h0 = texture2D(uRelief, uv).r;
float hAcross = texture2D(uRelief, uv + vec2(uTileShape.y, 0.0)).r;
float hAway = texture2D(uRelief, uv + vec2(0.0, uTileShape.y)).r;
vec2 slope = vec2(hAcross - h0, hAway - h0) * uTileShape.z / (uTileShape.x * uTileShape.y);
float facing = -dot(slope, uLightDir);
float litMask = clamp(facing * uRelieve.x, 0.0, uRelieve.z) / uRelieve.z;
float shadeMask = clamp(clamp(-facing * uRelieve.x, 0.0, 1.0) + (1.0 - h0) * uRelieve.y, 0.0, 1.0);
// The profile from the horizon down, in points of the screen.
vec2 point = vec2((vScreen.x + 1.0) * 0.5 * uView.x, (1.0 - vScreen.y) * 0.5 * uView.y);
float below = point.y - uHorizonY;
float farness = smoothstep(0.0, 1.0, 1.0 - below / max(uView.y - uHorizonY, 1.0));
float bedAlpha = smoothstep(0.0, uProfile.x, below);
float hazeShare = uProfile.z * (1.0 - smoothstep(0.0, uProfile.y, below));
float relief = 1.0 - uProfile.w * farness;
vec2 fromGlow = (point - uGlow.xy) / uGlow.zw;
float glow = exp(-dot(fromGlow, fromGlow));
vec3 bed = mix(uNear, uFar, farness);
bed = mix(bed, uGlowColor, uAmounts.x * glow);
bed = mix(bed, uLight, min(1.0, uAmounts.y * (uLightUnder.x + uLightUnder.y * glow)) * litMask * relief);
bed = mix(bed, uShade, uAmounts.z * shadeMask * relief);
// The island's contact shadow, around its square, shifted away from the moon.
vec2 outside = max(abs(vGround.xz - uContact.xy) - uContact.z, 0.0);
float contactDistance = length(outside);
float contact = min(uContactShape.z,
  uContactAmount.x * exp(-contactDistance / uContactShape.x) + uContactAmount.y * exp(-contactDistance / uContactShape.y));
bed = mix(bed, uShade, contact);
bed = mix(bed, uHaze, hazeShare);
// To the renderer's linear light. No cast shadow of the garden on it (D166): its only shade of the
// island is the contact shadow above, the one the flat ground lays.
vec3 bedLinear = sRGBTransferEOTF(vec4(bed, 1.0)).rgb;
float bedShown = bedAlpha * smoothstep(uUnder.x - uUnder.y, uUnder.x, length(vGround.xz));
gl_FragColor = vec4(bedLinear, bedShown);`;

/** A tile of the bed's relief as a texture: one byte a texel, repeated, with its mipmaps. */
function reliefTexture(tile: BedReliefTile): THREE.DataTexture {
  const map = new THREE.DataTexture(
    decodeRelief(tile),
    tile.size,
    tile.size,
    THREE.RedFormat,
    THREE.UnsignedByteType,
  );
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  // Rows go away from the viewer as they are written (make_bed.py): no flip.
  map.flipY = false;
  map.unpackAlignment = 1;
  map.needsUpdate = true;
  return map;
}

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
  water.onBeforeRender = function onBeforeRender(this: THREE.Mesh, ...given) {
    if (!reflectionIsStale) return;
    reflectionIsStale = false;
    drawReflection.apply(this, given);
  };
  group.add(water);

  // --- The lake's bed (D165): the same plane, when the water is not there --------------------------
  // Its colour is the bed's own (`ground-bed.ts`), given by the hour and the screen, never lit by the
  // garden's light (the light of the garden turned the sand grey at night: the owner's « d'un coup
  // c'est gris foncé » of 14 December 2026). It receives none of the garden's cast shadows either
  // (D166): the garden's light grazes the ground at dusk and dawn (16° to 19°), so the palms threw
  // shadows three times their height across the bed, to the horizon and towards the sun the screen
  // draws on the other side; the flat ground never had them. The island's contact shadow stays.
  // The Lambert material is kept only as the program's host (its chunks, its colour space).
  const earthGeometry = flatGeometry();
  earthGeometry.rotateX(-Math.PI / 2);
  const earthMaterial = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: true });
  const reliefMaps = {
    bare: reliefTexture(BED_RELIEF.bare),
    dry: reliefTexture(BED_RELIEF.dry),
  };
  const axes = tileAxes();
  const { bed } = lake;
  const bedUniforms = {
    uRelief: { value: reliefMaps.bare as THREE.Texture },
    // x: metres a tile covers; y: one texel of it; z: the height of a byte of 255; w: unused.
    uTileShape: { value: new THREE.Vector4() },
    uTile: { value: BED_RELIEF.bare.tile },
    // x: the slope's gain; y: the low places' darkening; z: the most light a slope takes.
    uRelieve: { value: new THREE.Vector3() },
    uRight: { value: new THREE.Vector2(...axes.right) },
    uAway: { value: new THREE.Vector2(...axes.away) },
    uSide: { value: 1 },
    uLightDir: { value: new THREE.Vector2(...BED_LIGHT) },
    uNear: { value: new THREE.Vector3() },
    uFar: { value: new THREE.Vector3() },
    uHaze: { value: new THREE.Vector3() },
    uLight: { value: new THREE.Vector3() },
    uShade: { value: new THREE.Vector3() },
    uGlowColor: { value: new THREE.Vector3() },
    // x: the glow's opacity; y: the light's share of a full ridge; z: the shade's; w: unused.
    uAmounts: { value: new THREE.Vector4() },
    uLightUnder: { value: new THREE.Vector2(bed.lightUnder.base, bed.lightUnder.peak) },
    uView: { value: new THREE.Vector2(1, 1) },
    uHorizonY: { value: 0 },
    uProfile: { value: new THREE.Vector4(bed.melt, bed.haze, bed.hazeAmount, bed.reliefFar) },
    uGlow: { value: new THREE.Vector4(0, 0, bed.glow.rx, bed.glow.ry) },
    uContact: { value: new THREE.Vector4(0, 0, GARDEN_3D.island.half, 0) },
    // x: the tight foot's share; y: the wide shade's; z, w: unused.
    uContactAmount: { value: new THREE.Vector2() },
    uContactShape: {
      value: new THREE.Vector3(bed.contact.tight, bed.contact.wide, bed.contact.most),
    },
    // The earth under a lake that arrives: x is where the water reaches (0: all earth), y its rim.
    uUnder: { value: new THREE.Vector2(0, lake.spread.edge) },
  };
  earthMaterial.onBeforeCompile = (compiled) => {
    Object.assign(compiled.uniforms, bedUniforms);
    compiled.vertexShader = compiled.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vGround;\nvarying vec2 vScreen;',
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vGround = (modelMatrix * vec4(transformed, 1.0)).xyz;
vScreen = gl_Position.xy / gl_Position.w;`,
      );
    compiled.fragmentShader = compiled.fragmentShader
      .replace('#include <common>', `#include <common>\n${BED_PARS}`)
      .replace('#include <opaque_fragment>', BED_FRAGMENT);
  };
  earthMaterial.customProgramCacheKey = () => 'lake-bed';
  disposables.push(earthGeometry, earthMaterial, reliefMaps.bare, reliefMaps.dry);
  const earth = new THREE.Mesh(earthGeometry, earthMaterial);
  earth.position.y = lake.earthY;
  earth.receiveShadow = false;
  earth.renderOrder = -1;
  earth.frustumCulled = false;
  group.add(earth);

  // What the bed is worked out from: the hour, the view, where the moon stands, the camera.
  let bedSky: SkyState | null = null;
  const view = { width: 1, height: 1 };
  let bodyPlace: number | null = null;
  const camera = {
    // The horizon's height in clip space (1 at the top of the view, -1 at its foot).
    horizonNdc: 0,
    right: new THREE.Vector2(...axes.right),
    away: new THREE.Vector2(...axes.away),
  };
  const setColour = (name: keyof typeof bedUniforms, hex: string) => {
    const n = Number.parseInt(hex.slice(1, 7), 16);
    (bedUniforms[name].value as THREE.Vector3).set(
      ((n >> 16) & 255) / 255,
      ((n >> 8) & 255) / 255,
      (n & 255) / 255,
    );
  };
  const updateBed = () => {
    const earthKind: EarthKind = kind === 'dry' ? 'dry' : 'bare';
    const tile = BED_RELIEF[earthKind];
    bedUniforms.uRelief.value = reliefMaps[earthKind];
    bedUniforms.uTile.value = tile.tile;
    bedUniforms.uTileShape.value.set(tile.tile, 1 / tile.size, tile.scale, 0);
    bedUniforms.uRelieve.value.set(tile.gain, tile.groove, BED_LIT_RANGE);
    // The moon's side: where the screen draws it (the trailing end; the left in Arabic).
    const horizonY = ((1 - camera.horizonNdc) / 2) * view.height;
    const bodyX = (bodyPlace ?? 1) * view.width;
    const side: 1 | -1 = bodyX < view.width / 2 ? -1 : 1;
    bedUniforms.uSide.value = side;
    bedUniforms.uView.value.set(view.width, view.height);
    bedUniforms.uHorizonY.value = horizonY;
    bedUniforms.uGlow.value.set(bodyX, horizonY + bed.glow.below, bed.glow.rx, bed.glow.ry);
    // The light comes from the moon's side of the screen and from away: in the tile's frame, as
    // the camera turns (`bedSceneOf` at rest gives `BED_LIGHT`).
    const light = camera.right.clone().multiplyScalar(side).addScaledVector(camera.away, bed.lean);
    const lu = side * light.dot(new THREE.Vector2(...axes.right));
    const lv = light.dot(new THREE.Vector2(...axes.away));
    const length = Math.hypot(lu, lv) || 1;
    bedUniforms.uLightDir.value.set(lu / length, lv / length);
    const [cx, cz] = contactCentre(side);
    bedUniforms.uContact.value.set(cx, cz, GARDEN_3D.island.half, 0);
    if (bedSky === null) return;
    const look = bedLookOf(earthKind, bedSky, skyColorAt(bedSky, horizonY, view.height));
    setColour('uNear', look.near);
    setColour('uFar', look.far);
    setColour('uHaze', look.haze);
    setColour('uLight', look.light);
    setColour('uShade', look.shade);
    setColour('uGlowColor', look.glow);
    bedUniforms.uAmounts.value.set(
      look.glowOpacity,
      look.lightAmount * BED_LIT_RANGE,
      look.shadeAmount,
      0,
    );
    bedUniforms.uContactAmount.value.set(look.contactNear, look.contactWide);
  };

  let kind: GroundShown = 'none';
  let spread = { reach: WHOLE_REACH, shown: 1 };
  const isArriving = () => spread.reach < WHOLE_REACH || spread.shown < 1;
  const show = () => {
    water.visible = kind === 'lake';
    // Under a lake that arrives, the bare earth it floods.
    earth.visible = kind === 'dry' || kind === 'bare' || (kind === 'lake' && isArriving());
    group.visible = kind !== 'none';
    const under = bedUniforms.uUnder.value;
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
      // A lake arrives on the bare earth of day one: that is the bed under it.
      updateBed();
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
      bedSky = next;
      updateBed();
      reflectionIsStale = true;
    },
    setView(width, height) {
      if (!(width > 0 && height > 0)) return;
      view.width = width;
      view.height = height;
      updateBed();
    },
    setCamera(seen) {
      seen.updateMatrixWorld();
      const e = seen.matrixWorld.elements;
      camera.right.set(e[0] ?? 1, e[2] ?? 0).normalize();
      camera.away.set(-(e[8] ?? 0), -(e[10] ?? 1)).normalize();
      // The horizon: where the water's plane melts into the sky, straight away from the viewer (the
      // same point as `landingPoints`, seen by this camera).
      const { from, to } = lake.fade.water;
      const reach = (from + to) / 2;
      const at = new THREE.Vector3(camera.away.x * reach, lake.waterY, camera.away.y * reach);
      at.project(seen);
      camera.horizonNdc = at.y;
      updateBed();
    },
    setSunPlace(place) {
      bodyPlace = place;
      updateBed();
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
    dispose() {
      water.dispose();
      waterMaterial.dispose();
      for (const item of disposables) item.dispose();
    },
  };
}
