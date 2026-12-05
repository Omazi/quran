/**
 * The living garden in the shaders (maquette-wow, `garden.js`, validated by the owner on 27
 * November 2026): water that flows outward from the fountain along the channels and takes the
 * colour of the sky, glints and glows softly at night; trees, flowers and bushes that sway in the
 * wind. A few lines added to the garden's own materials (`onBeforeCompile`), the model unchanged.
 *
 * Everything is driven by uniforms shared by every material: one value changes, nothing is
 * rebuilt. `uLife` at 0 is the still garden of the pictures (a friend's garden, the tests); at 1,
 * the home garden.
 */

import * as THREE from 'three';

import { palette } from '@/ui/tokens';

import { FIRST_WATER, WATER_DISTANCE_GLSL, WATER_REACH_ALL } from './first-water';
import type { PieceRole } from './garden-model';

export interface LivingUniforms {
  /** Seconds of life: the wind and the water move with it. */
  readonly uTime: { value: number };
  /** 0: the still garden of the pictures; 1: alive. */
  readonly uLife: { value: number };
  /** How much it is night: the water glows a little. */
  readonly uNight: { value: number };
  /** The water's colour under the sky (`SkyState.water`). */
  readonly uSkyTint: { value: THREE.Color };
  /** The phone's tilt (tilt.ts): the glints on the water move with it, as a reflection does. */
  readonly uTilt: { value: THREE.Vector2 };
  /**
   * How far from the garden's centre the water shows, in metres (`waterDistance`, first-water.ts):
   * the first hizb's water advances with its pages, and water comes back to a dry bed from the
   * basin (D111). `WATER_REACH_ALL` at rest: all the water.
   */
  readonly uWaterReach: { value: number };
  /** What lies past the reach: the dug earth of a channel being made, or its dry bed. */
  readonly uWaterBed: { value: THREE.Color };
  /** 0 to 1: the water arriving in a fade (Reduce Motion: no advance, a short fade). */
  readonly uWaterShown: { value: number };
  /**
   * The water of the day (D111, presentation only): 0, calm in the morning, paler and without
   * lights; 1, running, once a page was read today.
   */
  readonly uWaterMood: { value: number };
  /** 0 to 1: the lights on the water take the gold of the day's line, once the goal is reached. */
  readonly uWaterGold: { value: number };
  readonly uWaterGoldTint: { value: THREE.Color };
}

/**
 * The water's look by the day (D111). `dryBed`: the bed of a channel without water (bake-scene.js
 * COLORS, the material `ground-bfae98`), what shows where water has not come back yet. `calm`:
 * how much paler the morning's water is, towards `calmTint` times its own light. `gold`: how much
 * stronger the lights are once they are gold, so that the reward is seen.
 */
export const WATER_LOOK = {
  dryBed: 0xbfae98,
  calm: 0.34,
  calmTint: [0.9, 0.95, 0.96] as const,
  gold: 1.6,
} as const;

export function newLivingUniforms(): LivingUniforms {
  return {
    uTime: { value: 0 },
    uLife: { value: 0 },
    uNight: { value: 0 },
    uSkyTint: { value: new THREE.Color(0xbfdff0) },
    uTilt: { value: new THREE.Vector2(0, 0) },
    uWaterReach: { value: WATER_REACH_ALL },
    uWaterBed: { value: new THREE.Color(WATER_LOOK.dryBed) },
    uWaterShown: { value: 1 },
    uWaterMood: { value: 1 },
    uWaterGold: { value: 0 },
    uWaterGoldTint: { value: new THREE.Color(palette.goldA.light) },
  };
}

/** The water of the channels, the fountain and the springs (bake-scene.js COLORS: not the dry bed). */
const CHANNEL_WATER = /^ground-(6cc3d0|7fb3b6)$|^water(-deep)?$/i;
/** The open water of the gardens of levels 2 to 7 (bake-scene.js: ponds, rivers, their shallows). */
const OPEN_WATER = /^pond(-[a-z]+)?$/i;

/** Water in channels flows outward from the fountain; open water only ripples where it is. */
export type WaterKind = 'channels' | 'open';

export function waterKindOf(name: string): WaterKind | null {
  if (CHANNEL_WATER.test(name)) return 'channels';
  return OPEN_WATER.test(name) ? 'open' : null;
}

export function isWaterMaterial(name: string): boolean {
  return waterKindOf(name) !== null;
}

/** How much each part sways: what grows sways, what is built stands. */
export function swayOfRole(role: PieceRole): number {
  return role === 'built' ? 0 : 1;
}

/**
 * Where the vertex shader has the vertex's place in the garden (`livingWorld`, in metres): the
 * look adds what it needs of it right after this line (look-three.ts).
 */
export const LIVING_WORLD_SET = 'vLivingPosition = livingWorld.xyz;';

/**
 * The sway, in world space (the mockup's `PROJECT`): the higher a vertex, the further it moves,
 * each plant on its own phase, in gusts. Replaces three.js's `project_vertex`.
 */
const SWAY_VERTEX = `
  vec4 livingWorld = vec4( transformed, 1.0 );
  #ifdef USE_BATCHING
    livingWorld = batchingMatrix * livingWorld;
  #endif
  #ifdef USE_INSTANCING
    livingWorld = instanceMatrix * livingWorld;
  #endif
  livingWorld = modelMatrix * livingWorld;
  if (uSway > 0.0 && uLife > 0.0) {
    float height = max(livingWorld.y - 0.15, 0.0);
    float phase = livingWorld.x * 0.31 + livingWorld.z * 0.23;
    float gust = 0.75 + 0.25 * sin(uTime * 0.37 + livingWorld.x * 0.05);
    float reach = 0.016 * pow(height, 1.25) * uSway * gust * uLife;
    livingWorld.x += sin(uTime * 1.25 + phase) * reach;
    livingWorld.z += cos(uTime * 1.05 + phase * 1.3) * reach * 0.8;
  }
  ${LIVING_WORLD_SET}
  vec4 mvPosition = viewMatrix * livingWorld;
  gl_Position = projectionMatrix * mvPosition;`;

/**
 * The water (the mockup's `WATER`): bands that flow outward along each channel, a slow caustic and
 * a few glints, over the water's colour mixed with the sky's.
 */
const WATER_PARS = `uniform float uWaterReach;
uniform vec3 uWaterBed;
uniform float uWaterShown;
uniform float uWaterMood;
uniform float uWaterGold;
uniform vec3 uWaterGoldTint;
${WATER_DISTANCE_GLSL}`;

/**
 * How much of the water shows at this pixel (D111): all of it inside the reach, none past it,
 * thinning out over the last `FIRST_WATER.edge` metres.
 */
const WATER_REVEAL = `float waterShown = uWaterShown * ( 1.0 - smoothstep( uWaterReach - ${FIRST_WATER.edge.toFixed(2)}, uWaterReach, waterDistance( vLivingPosition.xz ) ) );`;

/** The lights on the water: white by default, the gold of the day's line once the goal is reached. */
const WATER_LIGHT = `vec3 waterLight = mix( vec3( 0.86, 0.97, 1.0 ), uWaterGoldTint * ${WATER_LOOK.gold.toFixed(2)}, uWaterGold ) * uWaterMood;`;

/** The calm water of the morning: paler, towards its own light. */
const WATER_CALM = `{
  float waterLum = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
  vec3 waterPale = vec3( ${WATER_LOOK.calmTint.map((v) => v.toFixed(2)).join(', ')} ) * ( 0.35 + waterLum );
  diffuseColor.rgb = mix( diffuseColor.rgb, waterPale, ${WATER_LOOK.calm.toFixed(2)} * ( 1.0 - uWaterMood ) * uLife );
}`;

/** Past the reach the bed shows, lit as the water would be: no hole, no second mesh. */
const WATER_BED = `diffuseColor.rgb = mix( uWaterBed, diffuseColor.rgb, waterShown );`;

const WATER_FRAGMENT = `#include <color_fragment>
${WATER_REVEAL}
if (uLife > 0.0) {
  vec2 p = vLivingPosition.xz;
  bool alongX = abs(p.x) > abs(p.y);
  float along = alongX ? abs(p.x) : abs(p.y);
  float across = alongX ? p.y : p.x;
  float wobble = sin(across * 7.0 + along * 1.3 + uTime * 0.8) * 0.12;
  float f = fract(along * 0.55 - uTime * 0.38 + wobble);
  float band = smoothstep(0.0, 0.12, f) * smoothstep(0.42, 0.12, f);
  float caustic = sin(p.x * 3.3 + uTime * 1.3) * sin(p.y * 2.9 - uTime * 1.1);
  vec2 seen = p + uTilt * 0.6;
  float glint = pow(max(sin(seen.x * 5.0 + uTime * 1.6) * sin(seen.y * 6.0 - uTime * 1.3), 0.0), 10.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, uSkyTint, 0.22 * uLife);
  ${WATER_CALM}
  ${WATER_LIGHT}
  diffuseColor.rgb += waterLight * (band * 0.13 + max(caustic, 0.0) * 0.06 + glint * 0.12) * uLife;
}
${WATER_BED}`;

/**
 * Open water (a pond, a river): no channel to follow, so nothing flows from the middle. Two slow
 * crossing swells and the same glints, over the water's colour mixed with the sky's.
 */
const OPEN_WATER_FRAGMENT = `#include <color_fragment>
${WATER_REVEAL}
if (uLife > 0.0) {
  vec2 p = vLivingPosition.xz;
  float swell = sin(p.x * 2.1 + uTime * 0.6 + sin(p.y * 1.7 - uTime * 0.4))
    * sin(p.y * 2.4 - uTime * 0.5 + sin(p.x * 1.3 + uTime * 0.3));
  vec2 seen = p + uTilt * 0.6;
  float glint = pow(max(sin(seen.x * 5.0 + uTime * 1.6) * sin(seen.y * 6.0 - uTime * 1.3), 0.0), 10.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, uSkyTint, 0.22 * uLife);
  ${WATER_CALM}
  ${WATER_LIGHT}
  diffuseColor.rgb += waterLight * (max(swell, 0.0) * 0.07 + glint * 0.12) * uLife;
}
${WATER_BED}`;

const WATER_GLOW = `#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(0.10, 0.42, 0.52) * uNight * 0.55 * uLife * waterShown * ( 0.45 + 0.55 * uWaterMood );`;

export interface LivingOptions {
  /** 0 for what does not sway. */
  readonly sway: number;
  /** How the material's water moves, or null when it is not water. */
  readonly water: WaterKind | null;
}

/** Adds the life to a material's shaders. Call from `onBeforeCompile`, after any other change. */
export function injectLiving(
  shader: THREE.WebGLProgramParametersWithUniforms,
  uniforms: LivingUniforms,
  options: LivingOptions,
): void {
  shader.uniforms.uTime = uniforms.uTime;
  shader.uniforms.uLife = uniforms.uLife;
  shader.uniforms.uSway = { value: options.sway };
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      '#include <common>\nuniform float uTime;\nuniform float uLife;\nuniform float uSway;\nvarying vec3 vLivingPosition;',
    )
    .replace('#include <project_vertex>', SWAY_VERTEX);
  if (options.water === null) return;
  shader.uniforms.uNight = uniforms.uNight;
  shader.uniforms.uSkyTint = uniforms.uSkyTint;
  shader.uniforms.uTilt = uniforms.uTilt;
  shader.uniforms.uWaterReach = uniforms.uWaterReach;
  shader.uniforms.uWaterBed = uniforms.uWaterBed;
  shader.uniforms.uWaterShown = uniforms.uWaterShown;
  shader.uniforms.uWaterMood = uniforms.uWaterMood;
  shader.uniforms.uWaterGold = uniforms.uWaterGold;
  shader.uniforms.uWaterGoldTint = uniforms.uWaterGoldTint;
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>\nuniform float uTime;\nuniform float uLife;\nuniform float uNight;\nuniform vec3 uSkyTint;\nuniform vec2 uTilt;\n${WATER_PARS}\nvarying vec3 vLivingPosition;`,
    )
    .replace(
      '#include <color_fragment>',
      options.water === 'open' ? OPEN_WATER_FRAGMENT : WATER_FRAGMENT,
    )
    .replace('#include <emissivemap_fragment>', WATER_GLOW);
}

/**
 * What is built with the first water (the stone edges of the channels): drawn only as far as the
 * water's reach and `FIRST_WATER.stoneLead` ahead of it, so that the bed is laid from the basin
 * outward with the pages, the same on the four arms (D111). Call from `onBeforeCompile`, last.
 */
export function injectWaterLead(
  shader: THREE.WebGLProgramParametersWithUniforms,
  uniforms: LivingUniforms,
): void {
  shader.uniforms.uWaterReach = uniforms.uWaterReach;
  const hasPlace = shader.fragmentShader.includes('varying vec3 vLivingPosition;');
  shader.fragmentShader = shader.fragmentShader.replace(
    'void main() {',
    `uniform float uWaterReach;
${hasPlace ? '' : 'varying vec3 vLivingPosition;'}
${WATER_DISTANCE_GLSL}
void main() {
  if ( waterDistance( vLivingPosition.xz ) > uWaterReach + ${FIRST_WATER.stoneLead.toFixed(2)} ) discard;`,
  );
}
