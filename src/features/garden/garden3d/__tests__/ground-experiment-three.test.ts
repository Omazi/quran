/**
 * L'essai du sol (D155) avec le vrai three.js : chaque variante compose deux images du vrai jardin
 * (le modèle livré, son lac, son ciel) par le vrai `WebGLRenderer`, sur un contexte qui ne dessine
 * rien mais note tout (sans `canvas`, comme celui d'expo-gl). Rien ne lève, et la caméra et le sol
 * reviennent comme ils étaient : une variante qui casserait l'image ne sera pas découverte au
 * simulateur, deux heures plus tard.
 */
import { createGardenRenderer } from '../garden-renderer';
import { readGardenModel } from '../garden-model';
import { buildGardenThree } from '../garden-three';
import { createCheckFrames, GROUND_VARIANTS } from '../ground-experiment';
import { parseGlb } from '../glb';
import { shippedGardenBytes } from '../test-support/shipped-model';
import { recordingGl } from '../test-support/recording-gl';

const MODEL = readGardenModel(parseGlb(shippedGardenBytes()));

describe.each(GROUND_VARIANTS)('the variant « %s » on the real three.js', (variant) => {
  it('draws two frames of the real garden, and leaves the camera and the ground as they were', () => {
    const { gl, calls } = recordingGl();
    const renderer = createGardenRenderer(gl as never);
    const three = buildGardenThree(MODEL);
    three.setLiving(true);
    three.setGround('lake');
    three.setOrbit({ azimuth: Math.PI / 4, elevation: 0.66, zoom: 1, panX: 0, panY: 0 }, 0.46);
    const camera = three.camera;
    const before = {
      position: camera.position.toArray(),
      near: camera.near,
      far: camera.far,
      scale: three.ground.group.scale.toArray(),
    };
    // The sky's pass is drawn first, as on the home: the variants between the passes are tried.
    expect(three.backdrop.isVisible()).toBe(true);
    const frames = createCheckFrames(variant);
    const silence = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      for (let k = 0; k < 2; k += 1) {
        expect(frames.draw(renderer, gl as never, three)).toBe(true);
      }
    } finally {
      silence.mockRestore();
      warn.mockRestore();
    }
    expect(frames.errors()).toEqual([]);
    // Only the full reset gives the context the canvas three.js reads; the partial one must not.
    expect((gl as { canvas?: unknown }).canvas !== undefined).toBe(variant === 'reset-state');
    expect({
      position: camera.position.toArray(),
      near: camera.near,
      far: camera.far,
      scale: three.ground.group.scale.toArray(),
    }).toEqual(before);
    // Two frames handed to the screen.
    expect(calls.filter(([name]) => name === 'endFrameEXP')).toHaveLength(2);
    expect(calls.some(([name]) => name === 'drawElements' || name === 'drawArrays')).toBe(true);
    three.dispose();
    renderer.dispose();
  });
});
