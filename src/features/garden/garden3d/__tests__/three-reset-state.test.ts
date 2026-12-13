/**
 * Pourquoi la sonde de D153 abîmait les photos (D155). Sur le simulateur, chaque ligne du sol disait
 * `probe-error="Cannot read property 'width' of undefined"`, et une vingtaine de photos avaient un
 * ciel de bruit bleu et blanc. La sonde finissait par `renderer.resetState()` ; three.js y lit
 * `gl.canvas.width`, et le contexte d'expo-gl n'a pas de `canvas`. La remise à zéro s'arrête donc
 * au milieu : elle a déjà changé l'état du GL (le mélange coupé, le test de profondeur coupé, la
 * fonction de profondeur, les faces cachées…), mais three.js n'a pas encore oublié ce qu'il en
 * croyait. À l'image suivante, il croit le mélange allumé et ne le rallume pas : les couches
 * transparentes du ciel (le grain, noir ou blanc avec un alpha de quelques pour cent) sont écrites
 * telles quelles. C'est le bruit. Prouvé ici avec le vrai `WebGLRenderer` de three.js.
 */
import * as THREE from 'three';

import { recordingGl } from '../test-support/recording-gl';

function rendererOn(gl: WebGL2RenderingContext) {
  // The stand-in three.js gets for a canvas on a phone (garden-renderer.ts).
  const canvas = {
    width: 300,
    height: 600,
    style: {},
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  return new THREE.WebGLRenderer({ canvas: canvas as never, context: gl, alpha: true });
}

describe('three.js resetState on a context without a canvas (expo-gl)', () => {
  it('throws the error the simulator wrote, half way through', () => {
    const { gl } = recordingGl();
    const renderer = rendererOn(gl);
    expect(() => renderer.resetState()).toThrow(/width/);
  });

  it('has turned blending off in the GL, while three.js still believes it on', () => {
    const { gl, calls, constant } = recordingGl();
    const renderer = rendererOn(gl);
    const BLEND = constant('BLEND');
    renderer.state.setBlending(THREE.NormalBlending);
    calls.length = 0;
    expect(() => renderer.resetState()).toThrow();
    expect(calls).toContainEqual(['disable', BLEND]);
    // The next transparent layer: three.js does not turn blending on again.
    calls.length = 0;
    renderer.state.setBlending(THREE.NormalBlending);
    expect(calls).not.toContainEqual(['enable', BLEND]);
  });

  it('leaves the depth function at LESS while three.js believes LEQUAL', () => {
    const { gl, calls, constant } = recordingGl();
    const renderer = rendererOn(gl);
    calls.length = 0;
    expect(() => renderer.resetState()).toThrow();
    expect(calls).toContainEqual(['depthFunc', constant('LESS')]);
    calls.length = 0;
    renderer.state.buffers.depth.setFunc(THREE.LessEqualDepth);
    expect(calls.filter(([name]) => name === 'depthFunc')).toEqual([]);
  });

  it('with a canvas the reset goes to its end, and three.js turns blending on again', () => {
    const { gl, calls, constant } = recordingGl({ canvas: { width: 300, height: 600 } });
    const renderer = rendererOn(gl);
    renderer.state.setBlending(THREE.NormalBlending);
    expect(() => renderer.resetState()).not.toThrow();
    calls.length = 0;
    renderer.state.setBlending(THREE.NormalBlending);
    expect(calls).toContainEqual(['enable', constant('BLEND')]);
  });
});
