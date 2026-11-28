// Draws pictures of a baked garden with the app's own scene (src/features/garden/garden3d, made
// browser modules by lib/app-modules.mjs and served under /app/): the picture of a stage is the 3D
// garden at rest, at the default orbit, in the frame of the level-1 pictures (D35, D40).
// The /app/ modules exist only in the page, written when render.py starts.
/* eslint-disable import/no-unresolved */
import { DEFAULT_ORBIT } from '/app/features/garden/garden3d/camera-rig.js';
import { readGardenModel } from '/app/features/garden/garden3d/garden-model.js';
import { createGardenRenderer } from '/app/features/garden/garden3d/garden-renderer.js';
import { buildGardenThree } from '/app/features/garden/garden3d/garden-three.js';
import { parseGlb } from '/app/features/garden/garden3d/glb.js';
import { buildDeadDecor, mutedLight } from '/app/features/garden/garden3d/dead-three.js';
import { skyStateAt } from '/app/features/garden/sky/sky-state.js';

let current = null;

window.load = async (url, width, height) => {
  current?.garden.dispose();
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const model = readGardenModel(parseGlb(await response.arrayBuffer()));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
  });
  gl.endFrameEXP = () => undefined;
  const renderer = createGardenRenderer(gl);
  renderer.setSize(width, height, false);
  const garden = buildGardenThree(model);
  garden.setOrbit(DEFAULT_ORBIT, width / height, 'center');
  // The dead garden's decor and the lights it mutes (the first launch's drought pictures).
  const dead = buildDeadDecor(model);
  garden.scene.add(dead.group);
  const lights = [];
  garden.scene.traverse((object) => {
    if (object.isDirectionalLight || object.isHemisphereLight) {
      lights.push({ light: object, intensity: object.intensity, isSun: object.isDirectionalLight });
    }
  });
  current = { canvas, renderer, garden, dead, lights };
  return { meshes: model.meshes.length, textures: model.textures.length, light: model.light };
};

/**
 * A picture of `stage` ({count, water, foliage}), as a PNG data URL with a transparent background.
 * `look.dead` (0 to 1) shows the dead garden's decor; `look.mute` (0 to 1) dims the light as a
 * dead garden does (dead-three.ts `mutedLight`). Both 0 by default: the level pictures.
 */
window.shot = (stage, look = {}) => {
  const { canvas, renderer, garden, dead, lights } = current;
  garden.showStage(stage);
  dead.setDead(look.dead ?? 0);
  const keep = mutedLight(look.mute ?? 0);
  for (const { light, intensity, isSun } of lights) {
    light.intensity = intensity * (isSun ? keep.sun : keep.sky);
  }
  renderer.shadowMap.needsUpdate = true;
  renderer.render(garden.scene, garden.camera);
  return canvas.toDataURL('image/png');
};

/**
 * A picture of the living garden (the home screen's) at an hour of the day, `time` seconds into
 * its life: its light of the hour, its water moving. Returns the PNG and the three colours of the
 * sky behind it, top to bottom, which the page draws under the garden. The garden then goes back
 * to the still one of the pictures.
 */
window.living = (stage, hour, time) => {
  const { canvas, renderer, garden } = current;
  const sky = skyStateAt(hour);
  garden.showStage(stage);
  garden.setLiving(true);
  garden.setSky(sky);
  garden.tick(time, 1 / 60);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(garden.scene, garden.camera);
  const png = canvas.toDataURL('image/png');
  garden.setLiving(false);
  return { png, sky: [sky.top, sky.mid, sky.low] };
};

window.ready = true;
