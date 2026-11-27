/**
 * The look of a garden in the shaders (garden-look.ts): a few lines added to the garden's own
 * materials (`onBeforeCompile`), after the wilt, the growth and the life. No extra pass, no
 * texture: every pixel of the garden is graded where it is drawn, which costs a phone a handful
 * of operations per pixel and nothing per frame.
 *
 * - at the end of every material: the rim, the haze of the far side, the grade;
 * - on the lawns and the earth: broad, slow changes of tone, so that a large flat ground is not
 *   one flat colour;
 * - on the water: the far water mirrors the sky and the near water shows its depth, with a few
 *   fine ripples, in the still garden as in the living one;
 * - in a drought: the air fills with warm dust and the colours fade toward amber, as an old
 *   photograph does. A dry garden is sad, and still worth looking at.
 *
 * Everything is driven by uniforms shared by every material: one value changes, nothing is
 * rebuilt.
 */

import * as THREE from 'three';

import type { GardenLook } from './garden-look';

export interface LookUniforms {
  /** The rim's colour times its strength. */
  readonly uLookRim: { value: THREE.Color };
  /** The air's colour, and in `w` how much the far side fades toward it. */
  readonly uLookHaze: { value: THREE.Vector4 };
  /** Where the haze starts, as a distance from the camera, and one over its depth. */
  readonly uLookDepth: { value: THREE.Vector2 };
  readonly uLookShadows: { value: THREE.Vector3 };
  readonly uLookHighlights: { value: THREE.Vector3 };
  /** Contrast, saturation. */
  readonly uLookGrade: { value: THREE.Vector2 };
  /** How dry the garden is, 0 (in leaf) to 1 (bare): `setLookDrought`. */
  readonly uLookDry: { value: number };
}

/** The haze starts at the middle of the plot and is whole at its far corner. */
const HAZE = { before: 0, depth: 12 } as const;

export function newLookUniforms(): LookUniforms {
  return {
    uLookRim: { value: new THREE.Color(0, 0, 0) },
    uLookHaze: { value: new THREE.Vector4(1, 1, 1, 0) },
    uLookDepth: { value: new THREE.Vector2(0, 1) },
    uLookShadows: { value: new THREE.Vector3(1, 1, 1) },
    uLookHighlights: { value: new THREE.Vector3(1, 1, 1) },
    uLookGrade: { value: new THREE.Vector2(0, 1) },
    uLookDry: { value: 0 },
  };
}

const scratch = new THREE.Color();

/** A tint of the grade: 0x808080 is 1, lighter is more (garden-look.ts). */
function tintInto(target: THREE.Vector3, tint: number): void {
  target.set(((tint >> 16) & 0xff) / 128, ((tint >> 8) & 0xff) / 128, (tint & 0xff) / 128);
}

export interface LookMoment {
  /** The air's colour at this hour, instead of the look's own (0xRRGGBB or `#rrggbb`). */
  readonly haze?: THREE.ColorRepresentation;
  /** How much of the rim the hour leaves, 0 to 1. */
  readonly rim?: number;
}

/** Sets the uniforms of a look, for a camera `cameraDistance` metres from the garden's centre. */
export function applyLook(
  uniforms: LookUniforms,
  look: GardenLook,
  cameraDistance: number,
  moment: LookMoment = {},
): void {
  uniforms.uLookRim.value
    .setHex(look.rim.color)
    .multiplyScalar(look.rim.strength * (moment.rim ?? 1));
  scratch.set(moment.haze ?? look.haze.color);
  uniforms.uLookHaze.value.set(scratch.r, scratch.g, scratch.b, look.haze.amount);
  uniforms.uLookDepth.value.set(cameraDistance - HAZE.before, 1 / HAZE.depth);
  tintInto(uniforms.uLookShadows.value, look.grade.shadows);
  tintInto(uniforms.uLookHighlights.value, look.grade.highlights);
  uniforms.uLookGrade.value.set(look.grade.contrast, look.grade.saturation);
}

/** The drought of a stage, 0 to 1 (the wilt of its foliage). */
export function setLookDrought(uniforms: LookUniforms, wilt: number): void {
  uniforms.uLookDry.value = Math.min(1, Math.max(0, wilt));
}

const LOOK_PARS = `uniform float uLookDry;
uniform vec3 uLookRim;
uniform vec4 uLookHaze;
uniform vec2 uLookDepth;
uniform vec3 uLookShadows;
uniform vec3 uLookHighlights;
uniform vec2 uLookGrade;`;

/**
 * After the light: the rim, the haze, the grade. `normal` is in view space and the camera is
 * orthographic, so a surface faces the eye by its `z`.
 */
const LOOK_GRADE = `{
  vec3 lookColor = gl_FragColor.rgb;
  float lookEdge = 1.0 - abs( normal.z );
  lookColor += diffuseColor.rgb * uLookRim * ( lookEdge * lookEdge * lookEdge );
  float lookFar = clamp( ( vViewPosition.z - uLookDepth.x ) * uLookDepth.y, 0.0, 1.0 );
  vec3 lookAir = mix( uLookHaze.rgb, uLookHaze.rgb * vec3( 1.04, 0.9, 0.7 ), 0.7 * uLookDry );
  lookColor = mix( lookColor, lookAir, min( lookFar * uLookHaze.a * ( 1.0 + 0.5 * uLookDry ), 1.0 ) );
  float lookLum = dot( lookColor, vec3( 0.2126, 0.7152, 0.0722 ) );
  lookColor = mix( lookColor, lookLum * vec3( 1.17, 1.0, 0.74 ), 0.26 * uLookDry );
  lookColor = mix( vec3( lookLum ), lookColor, uLookGrade.y );
  lookColor *= mix( uLookShadows, uLookHighlights, smoothstep( 0.02, 0.55, lookLum ) );
  vec3 lookCurve = sqrt( clamp( lookColor, 0.0, 1.0 ) );
  lookCurve = mix( lookCurve, lookCurve * lookCurve * ( 3.0 - 2.0 * lookCurve ), uLookGrade.x );
  gl_FragColor.rgb = lookCurve * lookCurve;
}
#include <tonemapping_fragment>`;

/** Lawns and earth: two slow waves of tone and a drift from warm to cool across the plot. */
const LOOK_GROUND = `#include <color_fragment>
{
  vec2 lookAt = vLivingPosition.xz;
  float lookBroad = sin( lookAt.x * 0.55 + 1.7 ) * sin( lookAt.y * 0.47 - 0.6 )
    + 0.5 * sin( ( lookAt.x + lookAt.y ) * 1.3 + 2.1 ) * sin( ( lookAt.x - lookAt.y ) * 1.1 );
  diffuseColor.rgb *= 1.0 + 0.06 * lookBroad;
  diffuseColor.rgb *= mix( vec3( 1.035, 1.0, 0.93 ), vec3( 0.965, 1.0, 1.04 ),
    0.5 + 0.5 * sin( lookAt.x * 0.31 - lookAt.y * 0.27 ) );
}`;

/**
 * Water: lighter where it is far (the sky in it), deeper where it is near, and a few short
 * glints lying across the view (the garden's diagonal is the picture's horizontal).
 */
const LOOK_WATER = `#include <color_fragment>
{
  float lookSky = clamp( ( vViewPosition.z - uLookDepth.x + 9.0 ) * 0.055, 0.0, 1.0 );
  diffuseColor.rgb = mix( diffuseColor.rgb * 0.86, diffuseColor.rgb * 1.1 + vec3( 0.03, 0.045, 0.05 ), lookSky );
  float lookU = vLivingPosition.x + vLivingPosition.z;
  float lookV = vLivingPosition.x - vLivingPosition.z;
  float lookLine = sin( lookU * 7.0 + sin( lookV * 0.8 ) * 2.2 );
  float lookDash = sin( lookV * 2.6 + lookU * 1.3 + sin( lookU * 0.6 ) * 2.0 );
  diffuseColor.rgb += vec3( 0.1, 0.11, 0.11 )
    * smoothstep( 0.93, 1.0, lookLine ) * smoothstep( 0.55, 0.95, lookDash );
}`;

export interface LookOptions {
  /** A lawn or the earth of the plot. */
  readonly isGround: boolean;
  readonly isWater: boolean;
}

/** Adds the look to a material's fragment shader. Call from `onBeforeCompile`, last. */
export function injectLook(
  shader: THREE.WebGLProgramParametersWithUniforms,
  uniforms: LookUniforms,
  options: LookOptions,
): void {
  Object.assign(shader.uniforms, uniforms);
  const needsPlace = options.isGround || options.isWater;
  const hasPlace = shader.fragmentShader.includes('varying vec3 vLivingPosition;');
  let fragment = shader.fragmentShader.replace(
    '#include <common>',
    `#include <common>\n${LOOK_PARS}${needsPlace && !hasPlace ? '\nvarying vec3 vLivingPosition;' : ''}`,
  );
  if (options.isGround) fragment = fragment.replace('#include <color_fragment>', LOOK_GROUND);
  if (options.isWater) fragment = fragment.replace('#include <color_fragment>', LOOK_WATER);
  shader.fragmentShader = fragment.replace('#include <tonemapping_fragment>', LOOK_GRADE);
}
