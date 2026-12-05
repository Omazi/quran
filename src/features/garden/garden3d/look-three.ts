/**
 * The look of a garden in the shaders (garden-look.ts): a few lines added to the garden's own
 * materials (`onBeforeCompile`), after the wilt, the growth and the life. No extra pass, no
 * texture: every pixel of the garden is graded where it is drawn, which costs a phone a handful
 * of operations per pixel and nothing per frame.
 *
 * - at the end of every material: the rim, the haze of the far side, the grade;
 * - on the lawns and the earth: broad, slow changes of tone, so that a large flat ground is not
 *   one flat colour;
 * - on paving, masonry and sand: joints, courses and ripples drawn from the place of each pixel
 *   in the garden (no texture), softened where they would be thinner than a pixel;
 * - on what stands on the ground (trees, bushes, walls, lamps): a shade at its foot that fades
 *   upward, which sets it on the ground and gives foliage a body;
 * - on the bare earth: the earth darker where water wets it (D111); for an earth that has no real
 *   soil yet, a fine grain worked out from the place of each pixel, so that a slab seen close is
 *   not a blurred picture (D111); for a real soil (D116), whose grain is in its texture, the
 *   furrows of its raked beds softened where they would be thinner than a few pixels;
 * - on the water: the far water mirrors the sky and the near water shows its depth, with a few
 *   fine ripples, in the still garden as in the living one;
 * - in a drought: the air fills with warm dust and the colours fade toward amber, as an old
 *   photograph does. A dry garden is sad, and still worth looking at.
 *
 * Everything is driven by uniforms shared by every material: one value changes, nothing is
 * rebuilt.
 */

import * as THREE from 'three';

import { GARDEN_3D } from './config';
import { WATER_DISTANCE_GLSL } from './first-water';
import type { GardenLook } from './garden-look';
import type { MaterialTint, ModelSoil } from './garden-model';
import { LIVING_WORLD_SET } from './living-three';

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
  /**
   * The earth wet by the water (D111): how much (0: none), and how far from the centre the water
   * has come, in metres (`setLookWet`).
   */
  readonly uLookWet: { value: THREE.Vector2 };
  /** The water's pieces on the ground: centre (x, z) and half size (x, z), in metres. */
  readonly uLookWetBoxes: { value: THREE.Vector4[] };
  /** What the wet earth's colour is multiplied by. */
  readonly uLookWetTone: { value: THREE.Vector3 };
}

/** A piece of water on the ground: its centre and its half size, in metres. */
export interface WaterBox {
  readonly x: number;
  readonly z: number;
  readonly halfX: number;
  readonly halfZ: number;
}

/** The most pieces of water the wet earth follows (the level-1 channels have three). */
export const WET_BOXES = 4;
/** A box no pixel of a garden is near. */
const NO_BOX = [1e4, 1e4, 0, 0] as const;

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
    uLookWet: { value: new THREE.Vector2(0, 0) },
    uLookWetBoxes: {
      value: Array.from({ length: WET_BOXES }, () => new THREE.Vector4(...NO_BOX)),
    },
    uLookWetTone: { value: new THREE.Vector3(...GARDEN_3D.earth.wet.tone) },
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

/**
 * The earth the water wets (D111, « la terre fonce autour de l'eau »): `amount` 0 to 1 (none:
 * nothing is worked out), around `boxes`, as far from the centre as the water has come (`reach`,
 * metres). Drawn by the earth's own shader: no mesh, no blending, nothing to sort.
 */
export function setLookWet(
  uniforms: LookUniforms,
  wet: { readonly amount: number; readonly reach: number; readonly boxes: readonly WaterBox[] },
): void {
  const shown = wet.boxes.length > 0 && wet.reach > 0 ? Math.min(1, Math.max(0, wet.amount)) : 0;
  uniforms.uLookWet.value.set(shown, wet.reach);
  uniforms.uLookWetBoxes.value.forEach((target, k) => {
    const box = wet.boxes[k];
    if (box === undefined) target.set(...NO_BOX);
    else target.set(box.x, box.z, box.halfX, box.halfZ);
  });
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

const { grain: GRAIN, wet: WET, furrows: FURROWS } = GARDEN_3D.earth;

/** What every earth needs: the earth the water wets. */
const LOOK_WET_PARS = `uniform vec2 uLookWet;
uniform vec4 uLookWetBoxes[ ${WET_BOXES} ];
uniform vec3 uLookWetTone;
${WATER_DISTANCE_GLSL}`;

/** What the grain worked out for an earth without a real soil needs. */
const LOOK_GRAIN_PARS = `float lookHash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float lookNoise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( lookHash( i ), lookHash( i + vec2( 1.0, 0.0 ) ), f.x ),
    mix( lookHash( i + vec2( 0.0, 1.0 ) ), lookHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}`;

/**
 * The earth the water wets (D111), darker around the water's pieces, as far as the water has
 * come. `lookEarth` is the place of the pixel on the ground.
 */
const LOOK_WET = `if ( uLookWet.x > 0.0 ) {
    float lookWetD = 1000.0;
    for ( int k = 0; k < ${WET_BOXES}; k ++ ) {
      vec2 lookQ = abs( lookEarth - uLookWetBoxes[ k ].xy ) - uLookWetBoxes[ k ].zw;
      lookWetD = min( lookWetD, length( max( lookQ, 0.0 ) ) + min( max( lookQ.x, lookQ.y ), 0.0 ) );
    }
    float lookWet = ( 1.0 - smoothstep( 0.0, ${WET.margin.toFixed(2)}, lookWetD ) )
      * ( 1.0 - smoothstep( uLookWet.y, uLookWet.y + ${WET.margin.toFixed(2)}, waterDistance( lookEarth ) ) );
    diffuseColor.rgb *= mix( vec3( 1.0 ), uLookWetTone, lookWet * uLookWet.x );
  }`;

/**
 * The earth of a garden that has no real soil yet (D111). A grain of two sizes, fine specks and
 * soft clods, each fading where it would be thinner than a pixel (no shimmer when the garden
 * turns): the earth's small texture, enlarged by the close frame, read as a blur on a bare slab.
 * Then the earth the water wets.
 */
const LOOK_EARTH = `#include <color_fragment>
{
  vec2 lookEarth = vLivingPosition.xz;
  float lookPixel = max( fwidth( lookEarth.x ), fwidth( lookEarth.y ) ) + 1e-5;
  float lookGrain = ${GRAIN.fineAmount.toFixed(3)} * ( lookHash( floor( lookEarth * ${GRAIN.fine.toFixed(1)} ) ) - 0.5 )
      * clamp( 1.0 / ( lookPixel * ${GRAIN.fine.toFixed(1)} ) - 1.0, 0.0, 1.0 )
    + ${GRAIN.coarseAmount.toFixed(3)} * ( lookNoise( lookEarth * ${GRAIN.coarse.toFixed(1)} + 17.0 ) - 0.5 )
      * clamp( 1.0 / ( lookPixel * ${GRAIN.coarse.toFixed(1)} ) - 1.0, 0.0, 1.0 );
  diffuseColor.rgb *= 1.0 + lookGrain;
  ${LOOK_WET}
}`;

/**
 * Which way the furrows of the raked bed at a place run: along x in the two quarters where x and z
 * have the same sign, along z in the two others, so that they turn from one bed to the next
 * (soil.mjs, `furrowAxis`; a test reads the shipped garden). The shader holds the same rule.
 */
export function furrowsRunAlongX(x: number, z: number): boolean {
  return x * z > 0;
}

/**
 * The real soil (D116). Its grain is its texture's, which the screen's own filtering keeps calm:
 * no grain is worked out over it. Its raked beds are furrows `furrows` metres apart, fine parallel
 * lines that would shimmer when the garden turns or tilts: `lookFurrow` says how much of them is
 * drawn, 1 while a furrow spans enough pixels, down to 0 where it would be thinner than a screen
 * can draw. What counts is how far apart the furrows are across, on the screen: each bed fades by
 * the way its own furrows run (`furrowsRunAlongX`), so a bed whose furrows the tilt squeezes
 * softens while its neighbour, whose furrows still stand apart, stays drawn.
 *
 * The tone then goes to the even tone of the place: as light as the model names in the fourth
 * value of each vertex colour (soil.mjs, `flatOf`; 0 where there is no furrow: the ground around
 * the beds is left as it is), in the hue the model names for the soil (`even`); and the light
 * goes to that of the flat plot (`LOOK_SOIL_NORMAL`). It is the mean of the furrows, so nothing
 * pops as they fade. That fourth value is not an opacity: the earth keeps its material's.
 *
 * No division, and every value taken from a vertex is kept between 0 and 1: seen from low, a
 * furrow's far slope is a sliver, and a screen that smooths edges works its colour out a little
 * past the triangle, where a value read from the vertices can be anything.
 */
const lookSoil = (soil: ModelSoil): string => `vec3 lookBase = diffuseColor.rgb;
#include <color_fragment>
float lookFurrow = 1.0;
{
  vec2 lookEarth = vLivingPosition.xz;
  #ifdef USE_COLOR_ALPHA
    if ( vColor.a > 0.002 ) {
      float lookAcrossX = length( vec2( dFdx( lookEarth.x ), dFdy( lookEarth.x ) ) );
      float lookAcrossZ = length( vec2( dFdx( lookEarth.y ), dFdy( lookEarth.y ) ) );
      float lookPixel = ( lookEarth.x * lookEarth.y > 0.0 ? lookAcrossZ : lookAcrossX ) + 1e-5;
      float lookFurrowPixels = ${soil.furrows.toFixed(3)} / lookPixel;
      lookFurrow = clamp( ( lookFurrowPixels - ${FURROWS.flatAt.toFixed(2)} ) / ${(FURROWS.softFrom - FURROWS.flatAt).toFixed(2)}, 0.0, 1.0 );
      vec3 lookEven = vec3( ${soil.even.map((value) => value.toFixed(4)).join(', ')} ) * clamp( vColor.a, 0.0, 1.0 );
      diffuseColor.rgb = lookBase * mix( lookEven, clamp( vColor.rgb, 0.0, 1.0 ), lookFurrow );
    }
    diffuseColor.a = opacity;
  #endif
  ${LOOK_WET}
}`;

/** The light of a furrow too fine to draw: its slope fades to the flat of the plot. */
const LOOK_SOIL_NORMAL = `#include <normal_fragment_begin>
{
  vec3 lookUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
  normal = normalize( mix( lookUp, normal, lookFurrow ) );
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

/** What is drawn on a surface from the place of each pixel. */
export type SurfacePattern = 'paving' | 'masonry' | 'sand';

export interface Surface {
  /** A lawn, the earth, or what the tool lays on them: slow changes of tone. */
  readonly isGround: boolean;
  /** The bare earth of the plot: the earth the water wets, and its grain or its furrows. */
  readonly isEarth: boolean;
  /**
   * The earth's real soil, as the model names it (D116), or null: an earth without one has a
   * grain worked out in its shader (D111).
   */
  readonly soil: ModelSoil | null;
  readonly pattern: SurfacePattern | null;
  /**
   * The shade at the foot of what stands on the ground: how dark at the very foot (1: none) and
   * up to what height, in metres. Null for the ground itself and for what does not stand on it.
   */
  readonly foot: { readonly shade: number; readonly height: number } | null;
}

/** Materials the bake names for what they are (tools/garden-3d/bake-scene.js). */
const GROUND = /^(ground-|lawn$|earth$|sand$|paving$|masonry$)/;
const NO_FOOT =
  /^(ground-|lawn$|earth$|sand$|paving$|masonry$|slab$|glow$|shade$|pond|water|cover-)/;
const EARTH = /^earth$/;
const PATTERN = /^(paving|masonry|sand)$/;
const FOOT = {
  living: { shade: 0.66, height: 1.25 },
  built: { shade: 0.76, height: 0.55 },
} as const;

/**
 * What a material is made of, from its name, its tint, whether it lives (wilts) and the real soil
 * the model names for it (only the earth has one).
 */
export function surfaceOf(
  name: string,
  tint: MaterialTint,
  lives = false,
  soil: ModelSoil | null = null,
): Surface {
  const pattern = PATTERN.exec(name)?.[1] as SurfacePattern | undefined;
  const isEarth = EARTH.test(name);
  return {
    isGround: tint !== null || GROUND.test(name),
    isEarth,
    soil: isEarth ? soil : null,
    pattern: pattern ?? null,
    foot: tint !== null || NO_FOOT.test(name) ? null : lives ? FOOT.living : FOOT.built,
  };
}

/**
 * Paving: square stones laid in rows, each row half a stone along from the one before, every
 * stone a little its own tone. The joint fades where a stone is only a few pixels wide.
 */
const LOOK_PAVING = `#include <color_fragment>
{
  vec2 lookStone = vLivingPosition.xz / 0.62;
  lookStone.x += 0.5 * mod( floor( lookStone.y ), 2.0 );
  vec2 lookIn = abs( fract( lookStone ) - 0.5 );
  float lookThin = max( fwidth( lookStone.x ), fwidth( lookStone.y ) );
  float lookJoint = smoothstep( 0.465 - lookThin, 0.465 + lookThin, max( lookIn.x, lookIn.y ) );
  float lookTone = fract( sin( dot( floor( lookStone ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  float lookSeen = clamp( 1.0 - lookThin * 5.0, 0.0, 1.0 );
  diffuseColor.rgb *= ( 0.955 + 0.09 * lookTone * lookSeen ) * ( 1.0 - 0.17 * lookJoint * lookSeen );
}`;

/**
 * Masonry: courses of stone on what stands upright (a terrace wall), each stone a little its own
 * tone; what lies flat (the top of the wall) stays plain.
 */
const LOOK_MASONRY = `#include <color_fragment>
{
  vec3 lookUp = normalize( ( vec4( normalize( vNormal ), 0.0 ) * viewMatrix ).xyz );
  float lookWall = 1.0 - smoothstep( 0.5, 0.8, abs( lookUp.y ) );
  vec2 lookAlong = normalize( vec2( -lookUp.z, lookUp.x ) + vec2( 0.0001 ) );
  vec2 lookStone = vec2( dot( vLivingPosition.xz, lookAlong ) / 0.52, vLivingPosition.y / 0.24 );
  lookStone.x += 0.5 * mod( floor( lookStone.y ), 2.0 );
  vec2 lookIn = abs( fract( lookStone ) - 0.5 );
  float lookThin = max( fwidth( lookStone.x ), fwidth( lookStone.y ) );
  float lookJoint = max(
    smoothstep( 0.45 - lookThin, 0.45 + lookThin, lookIn.x ),
    smoothstep( 0.42 - lookThin, 0.42 + lookThin, lookIn.y ) );
  float lookTone = fract( sin( dot( floor( lookStone ), vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  float lookSeen = clamp( 1.0 - lookThin * 4.0, 0.0, 1.0 ) * lookWall;
  diffuseColor.rgb *= ( 1.0 + 0.1 * ( lookTone - 0.5 ) * lookSeen ) * ( 1.0 - 0.2 * lookJoint * lookSeen );
}`;

/** Sand: the ripples the wind leaves, long wavering lines across the plot. */
const LOOK_SAND = `#include <color_fragment>
{
  vec2 lookAt2 = vLivingPosition.xz;
  float lookWave = sin( ( lookAt2.x * 0.8 + lookAt2.y ) * 6.4
    + sin( lookAt2.x * 0.9 - lookAt2.y * 0.7 ) * 2.4 + sin( lookAt2.y * 0.33 ) * 3.0 );
  float lookSeen = clamp( 1.0 - fwidth( lookAt2.x + lookAt2.y ) * 2.0, 0.0, 1.0 );
  diffuseColor.rgb *= 1.0 + ( smoothstep( -0.3, 1.0, lookWave ) - 0.5 ) * 0.085 * lookSeen;
}`;

const LOOK_PATTERNS: Readonly<Record<SurfacePattern, string>> = {
  paving: LOOK_PAVING,
  masonry: LOOK_MASONRY,
  sand: LOOK_SAND,
};

/** The shade at the foot: `vLookFoot` is the height above the foot, in metres. */
const LOOK_FOOT = `#include <color_fragment>
diffuseColor.rgb *= mix( uLookFoot.x, 1.0, smoothstep( 0.0, uLookFoot.y, vLookFoot ) );`;

/**
 * The height of a vertex above the foot of what it belongs to: an instance stands where its
 * matrix puts it; anything else stands on the plot.
 */
const LOOK_FOOT_VERTEX = `${LIVING_WORLD_SET}
  #ifdef USE_INSTANCING
    vLookFoot = livingWorld.y - ( modelMatrix * instanceMatrix[ 3 ] ).y;
  #else
    vLookFoot = livingWorld.y;
  #endif`;

export interface LookOptions extends Surface {
  readonly isWater: boolean;
}

/** Adds the look to a material's shaders. Call from `onBeforeCompile`, last. */
export function injectLook(
  shader: THREE.WebGLProgramParametersWithUniforms,
  uniforms: LookUniforms,
  options: LookOptions,
): void {
  Object.assign(shader.uniforms, uniforms);
  const { foot, pattern } = options;
  const needsPlace = options.isGround || options.isEarth || options.isWater || pattern !== null;
  const hasPlace = shader.fragmentShader.includes('varying vec3 vLivingPosition;');
  const pars = [
    LOOK_PARS,
    needsPlace && !hasPlace ? 'varying vec3 vLivingPosition;' : '',
    foot === null ? '' : 'uniform vec2 uLookFoot;\nvarying float vLookFoot;',
    options.isEarth ? LOOK_WET_PARS : '',
    options.isEarth && options.soil === null ? LOOK_GRAIN_PARS : '',
  ];
  let fragment = shader.fragmentShader.replace(
    '#include <common>',
    `#include <common>\n${pars.filter((line) => line !== '').join('\n')}`,
  );
  if (options.isGround) fragment = fragment.replace('#include <color_fragment>', LOOK_GROUND);
  if (options.isEarth) {
    // A real soil has its grain in its texture: one grain, never two (D116).
    const { soil } = options;
    fragment = fragment.replace(
      '#include <color_fragment>',
      soil === null ? LOOK_EARTH : lookSoil(soil),
    );
    if (soil !== null) {
      fragment = fragment.replace('#include <normal_fragment_begin>', LOOK_SOIL_NORMAL);
    }
  }
  if (pattern !== null) {
    fragment = fragment.replace('#include <color_fragment>', LOOK_PATTERNS[pattern]);
  }
  if (options.isWater) fragment = fragment.replace('#include <color_fragment>', LOOK_WATER);
  if (foot !== null) {
    shader.uniforms.uLookFoot = { value: new THREE.Vector2(foot.shade, foot.height) };
    fragment = fragment.replace('#include <color_fragment>', LOOK_FOOT);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vLookFoot;')
      .replace(LIVING_WORLD_SET, LOOK_FOOT_VERTEX);
  }
  shader.fragmentShader = fragment.replace('#include <tonemapping_fragment>', LOOK_GRADE);
}
