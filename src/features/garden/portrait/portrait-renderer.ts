/**
 * The portrait's GPU part (D133): the garden's own renderer (`createGardenRenderer`), drawing one
 * still image per state into a target, its gold glow, and the fade from the image on screen to
 * the new one. Loaded with the first GL context only (`portrait-surface.ts`), never in the tests.
 *
 * - **The scene** is drawn into `scene` (sRGB, as on screen: no banding in the night's darks),
 *   with the canvas's antialiasing in a browser (expo-gl has none: `renderbufferStorageMultisample`
 *   is not implemented there).
 * - **The glow** (`outils/lueurs.py`, made in the scene): the silhouettes of the glowing elements
 *   into `mask` (half size), blurred two ways into `blur` (a quarter): a narrow light for the
 *   glow, a wide one for what a touched element keeps lit. The composition lays the gold around
 *   each silhouette, never on it, and dims the rest for a touched element.
 * - **The fade**: what is on screen is kept in `prev` (`bake`), the new image fades in over it
 *   (`present`), and a request during a fade starts again from what is on screen.
 */

import type { ExpoWebGLRenderingContext } from 'expo-gl';
import * as THREE from 'three';

import { palette } from '@/ui/tokens';

import { createGardenRenderer } from '../garden3d/garden-renderer';
import { queuesFrames, waitForGlThread } from '../garden3d/gl-thread';

/** How the image of a state is composed: its glow and its dimming, in points of the view. */
export interface PortraitLook {
  /** How strong the gold is around the silhouettes: 0, no glow. */
  readonly glow: number;
  readonly glowGain: number;
  readonly glowSigmaPt: number;
  readonly glowMax: number;
  /** How much the garden outside the touched element darkens: 0, nothing dimmed. */
  readonly dim: number;
  readonly dimGain: number;
  readonly dimSigmaPt: number;
  /** Over how many points the view's edges dissolve. */
  readonly edgePt: number;
}

export interface PortraitGpu {
  readonly renderer: THREE.WebGLRenderer;
  /** The drawing buffer in pixels and the view in points; false while the buffer is empty. */
  resize(
    buffer: { width: number; height: number },
    view: { width: number; height: number },
  ): boolean;
  /** Draws a state (the garden and its masks) into the targets: nothing reaches the screen. */
  draw(
    garden: { readonly scene: THREE.Scene; readonly camera: THREE.Camera },
    masks: { readonly scene: THREE.Scene },
    look: PortraitLook,
  ): boolean;
  /** Keeps what the screen shows at `t` of the fade (the image before, the new one at 1). */
  bake(t: number): void;
  /** Shows the fade at `t` (0: the image before, 1: the new one) and hands the frame over. */
  present(t: number): void;
  dispose(): void;
}

const QUAD_VERTEX = `varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

/** Taps on each side of the blur, and the spread of its weights in taps (3 sigmas at the end). */
const BLUR_TAPS = 7;
const BLUR_SPREAD = BLUR_TAPS / 2.5;

/**
 * One pass of a two-way blur: channel R narrow (the glow), G wide (the light kept around a touched
 * element). The first pass reads the silhouette (R) for both; the second the first pass's R and G.
 */
const BLUR_FRAGMENT = `uniform sampler2D uSource;
uniform vec2 uStepA;
uniform vec2 uStepB;
uniform float uSecond;
varying vec2 vUv;
void main() {
  float a = 0.0;
  float b = 0.0;
  float w = 0.0;
  for ( int i = -${BLUR_TAPS}; i <= ${BLUR_TAPS}; i ++ ) {
    float x = float( i );
    float k = exp( -x * x / ${(2 * BLUR_SPREAD * BLUR_SPREAD).toFixed(3)} );
    a += k * texture2D( uSource, vUv + uStepA * x ).r;
    vec4 s = texture2D( uSource, vUv + uStepB * x );
    b += k * mix( s.r, s.g, uSecond );
    w += k;
  }
  gl_FragColor = vec4( a / w, b / w, 0.0, 1.0 );
}`;

/**
 * The image on screen: the new state composed (in sRGB, as the mockup's tool did on its images),
 * over the image before by `uT`, the view's edges dissolved. The scene target holds linear light,
 * premultiplied (it is sRGB-encoded in memory and decoded when read); the screen takes sRGB,
 * premultiplied, as three.js writes it when it draws there itself.
 */
const PRESENT_FRAGMENT = `uniform sampler2D uScene;
uniform sampler2D uPrev;
uniform sampler2D uMask;
uniform sampler2D uBlur;
uniform float uT;
uniform float uHasMask;
uniform float uGlow;
uniform float uGlowGain;
uniform float uGlowMax;
uniform float uDim;
uniform float uDimGain;
uniform vec3 uGold;
uniform vec2 uEdge;
uniform float uEdgeOn;
varying vec2 vUv;
vec3 toSrgb( vec3 c ) {
  return mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
}
vec4 composed() {
  vec4 c = texture2D( uScene, vUv );
  if ( c.a <= 0.0 ) return vec4( 0.0 );
  vec3 s = toSrgb( clamp( c.rgb / c.a, 0.0, 1.0 ) );
  if ( uHasMask > 0.5 ) {
    float inside = texture2D( uMask, vUv ).r;
    vec2 b = texture2D( uBlur, vUv ).rg;
    float glow = clamp( clamp( b.r * uGlowGain, 0.0, 1.0 ) * ( 1.0 - inside ) * uGlow, 0.0, uGlowMax );
    float kept = clamp( b.g * uDimGain, 0.0, 1.0 );
    s *= 1.0 - uDim * ( 1.0 - kept );
    s = s * ( 1.0 - glow ) + uGold * glow;
  }
  return vec4( s * c.a, c.a );
}
void main() {
  vec4 now = composed();
  vec4 shown = uT >= 1.0 ? now : mix( texture2D( uPrev, vUv ), now, uT );
  if ( uEdgeOn > 0.5 ) {
    vec2 e = smoothstep( vec2( 0.0 ), uEdge, vUv ) * smoothstep( vec2( 0.0 ), uEdge, 1.0 - vUv );
    shown *= e.x * e.y;
  }
  gl_FragColor = shown;
}`;

function quadScene(material: THREE.Material): {
  scene: THREE.Scene;
  geometry: THREE.BufferGeometry;
} {
  const geometry = new THREE.PlaneGeometry(2, 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return { scene, geometry };
}

/** sRGB values of a token colour, 0 to 1, as the composition mixes them. */
function srgbOf(hex: string): THREE.Vector3 {
  const channel = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16) / 255;
  return new THREE.Vector3(channel(1), channel(3), channel(5));
}

export function createPortraitRenderer(gl: ExpoWebGLRenderingContext): PortraitGpu {
  const renderer = createGardenRenderer(gl);
  const isBrowser = !queuesFrames(gl);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const target = (options: THREE.RenderTargetOptions) => new THREE.WebGLRenderTarget(1, 1, options);
  // The scene: sRGB in memory, as the screen; antialiased where the GL can (a browser).
  const scene = target({ colorSpace: THREE.SRGBColorSpace, samples: isBrowser ? 4 : 0 });
  const mask = target({ depthBuffer: false });
  const blurH = target({ depthBuffer: false });
  const blur = target({ depthBuffer: false });
  // The image on screen, as the screen holds it (sRGB, premultiplied), and its next copy.
  let prev = target({ depthBuffer: false });
  let nextPrev = target({ depthBuffer: false });

  const blurMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uSource: { value: null },
      uStepA: { value: new THREE.Vector2() },
      uStepB: { value: new THREE.Vector2() },
      uSecond: { value: 0 },
    },
    vertexShader: QUAD_VERTEX,
    fragmentShader: BLUR_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  const presentUniforms = {
    uScene: { value: scene.texture },
    uPrev: { value: prev.texture },
    uMask: { value: mask.texture },
    uBlur: { value: blur.texture },
    uT: { value: 1 },
    uHasMask: { value: 0 },
    uGlow: { value: 0 },
    uGlowGain: { value: 1 },
    uGlowMax: { value: 1 },
    uDim: { value: 0 },
    uDimGain: { value: 1 },
    uGold: { value: srgbOf(palette.goldA.light) },
    uEdge: { value: new THREE.Vector2() },
    uEdgeOn: { value: 1 },
  };
  const presentMaterial = new THREE.ShaderMaterial({
    uniforms: presentUniforms,
    vertexShader: QUAD_VERTEX,
    fragmentShader: PRESENT_FRAGMENT,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  const blurQuad = quadScene(blurMaterial);
  const presentQuad = quadScene(presentMaterial);
  let view = { width: 0, height: 0 };

  const pass = (into: THREE.WebGLRenderTarget | null, quad: { scene: THREE.Scene }) => {
    renderer.setRenderTarget(into);
    renderer.render(quad.scene, camera);
  };

  return {
    renderer,
    resize(buffer, size) {
      if (!(buffer.width > 0 && buffer.height > 0 && size.width > 0 && size.height > 0)) {
        return false;
      }
      view = size;
      const half = (value: number, by: number) => Math.max(1, Math.round(value / by));
      if (scene.width !== buffer.width || scene.height !== buffer.height) {
        renderer.setSize(buffer.width, buffer.height, false);
        scene.setSize(buffer.width, buffer.height);
        prev.setSize(buffer.width, buffer.height);
        nextPrev.setSize(buffer.width, buffer.height);
        mask.setSize(half(buffer.width, 2), half(buffer.height, 2));
        blurH.setSize(half(buffer.width, 4), half(buffer.height, 4));
        blur.setSize(half(buffer.width, 4), half(buffer.height, 4));
      }
      return true;
    },
    draw(garden, masks, look) {
      if (view.width === 0) return false;
      const hasMask = look.glow > 0 || look.dim > 0;
      if (hasMask) {
        renderer.setRenderTarget(mask);
        renderer.render(masks.scene, garden.camera);
        // A sigma in points, as a share of the view: the same light at any pixel density.
        const step = (sigmaPt: number, x: number, y: number) =>
          new THREE.Vector2(
            (x * sigmaPt) / view.width / BLUR_SPREAD,
            (y * sigmaPt) / view.height / BLUR_SPREAD,
          );
        const uniforms = blurMaterial.uniforms;
        uniforms.uSource!.value = mask.texture;
        uniforms.uStepA!.value = step(look.glowSigmaPt, 1, 0);
        uniforms.uStepB!.value = step(look.dimSigmaPt, 1, 0);
        uniforms.uSecond!.value = 0;
        pass(blurH, blurQuad);
        uniforms.uSource!.value = blurH.texture;
        uniforms.uStepA!.value = step(look.glowSigmaPt, 0, 1);
        uniforms.uStepB!.value = step(look.dimSigmaPt, 0, 1);
        uniforms.uSecond!.value = 1;
        pass(blur, blurQuad);
      }
      renderer.setRenderTarget(scene);
      renderer.render(garden.scene, garden.camera);
      renderer.setRenderTarget(null);
      presentUniforms.uHasMask.value = hasMask ? 1 : 0;
      presentUniforms.uGlow.value = look.glow;
      presentUniforms.uGlowGain.value = look.glowGain;
      presentUniforms.uGlowMax.value = look.glowMax;
      presentUniforms.uDim.value = look.dim;
      presentUniforms.uDimGain.value = look.dimGain;
      presentUniforms.uEdge.value.set(look.edgePt / view.width, look.edgePt / view.height);
      return true;
    },
    bake(t) {
      presentUniforms.uT.value = t;
      presentUniforms.uPrev.value = prev.texture;
      presentUniforms.uEdgeOn.value = 0;
      pass(nextPrev, presentQuad);
      [prev, nextPrev] = [nextPrev, prev];
      presentUniforms.uPrev.value = prev.texture;
      renderer.setRenderTarget(null);
    },
    present(t) {
      // Never more than one frame waits for expo-gl's GL thread (D52).
      if (!isBrowser) waitForGlThread(gl);
      presentUniforms.uT.value = t;
      presentUniforms.uEdgeOn.value = 1;
      pass(null, presentQuad);
      gl.endFrameEXP();
    },
    dispose() {
      for (const item of [scene, mask, blurH, blur, prev, nextPrev]) item.dispose();
      blurMaterial.dispose();
      presentMaterial.dispose();
      blurQuad.geometry.dispose();
      presentQuad.geometry.dispose();
      renderer.dispose();
    },
  };
}
