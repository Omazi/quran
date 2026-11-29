// Trial only: the app's own garden scene (as tools/garden-3d/render-scene.js), plus close-ups.
/* eslint-disable import/no-unresolved */
import * as THREE from 'three';
import { DEFAULT_ORBIT } from '/app/features/garden/garden3d/camera-rig.js';
import { readGardenModel } from '/app/features/garden/garden3d/garden-model.js';
import { createGardenRenderer } from '/app/features/garden/garden3d/garden-renderer.js';
import { buildGardenThree } from '/app/features/garden/garden3d/garden-three.js';
import { parseGlb } from '/app/features/garden/garden3d/glb.js';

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
  current = { canvas, renderer, garden, width, height };
  return { meshes: model.meshes.length, textures: model.textures.length };
};

const draw = (stage) => {
  const { canvas, renderer, garden } = current;
  garden.showStage(stage);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(garden.scene, garden.camera);
  return canvas.toDataURL('image/png');
};

window.shot = (stage) => {
  const { garden, width, height } = current;
  garden.setOrbit(DEFAULT_ORBIT, width / height, 'center');
  return draw(stage);
};

/** The same camera, framed on `point` (metres), `half` metres from its centre to the top edge. */
window.closeup = (stage, point, half) => {
  const { garden, width, height } = current;
  garden.setOrbit(DEFAULT_ORBIT, width / height, 'center');
  const cam = garden.camera;
  cam.updateMatrixWorld(true);
  const p = new THREE.Vector3(...point).applyMatrix4(cam.matrixWorldInverse);
  const aspect = width / height;
  cam.left = p.x - half * aspect;
  cam.right = p.x + half * aspect;
  cam.top = p.y + half;
  cam.bottom = p.y - half;
  cam.updateProjectionMatrix();
  return draw(stage);
};

window.ready = true;
