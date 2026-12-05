// Pictures of the HOME garden as the app draws it (D111, « L'eau d'abord »): the app's own scene
// (src/features/garden/garden3d, made browser modules by lib/app-modules.mjs with the growth kept),
// alive under the sky of an hour, in the frame of a phone (`stageFrameFor`), with the element that
// grows, the gold plan, the ring of light and the water of the day. Only the garden: the words and
// the glass of the home screen are React Native views, not drawn here.
// The /app/ modules exist only in the page, written when home.py starts.
/* eslint-disable import/no-unresolved */
import { Vector3 } from 'three';

import { DEFAULT_ORBIT } from '/app/features/garden/garden3d/camera-rig.js';
import { earthPlanShown } from '/app/features/garden/garden3d/earth-plan.js';
import { readGardenModel } from '/app/features/garden/garden3d/garden-model.js';
import { createGardenRenderer } from '/app/features/garden/garden3d/garden-renderer.js';
import { buildGardenThree } from '/app/features/garden/garden3d/garden-three.js';
import { parseGlb } from '/app/features/garden/garden3d/glb.js';
import { homeFramingFor, stageFrameFor } from '/app/features/garden/garden3d/stage-frame.js';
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
  garden.setLiving(true);
  current = { canvas, renderer, garden, width, height };
  return { meshes: model.meshes.length };
};

/**
 * One picture. `o`: `hizb` (finished), `growth` of the next element (0: none), `water` and
 * `foliage` of the stage, `hour`, `view` and `room` in points (the phone and the room its layout
 * leaves the garden), `ring` ('pulse' | 'still' | 'hidden') and `ringPlace`, `mood` of the water,
 * `time` (seconds of life), `orbit` (to turn it), `wave` (seconds since a wave of light left).
 * `points`: places of the garden, in metres. Returns the PNG (transparent), the sky's colours, top
 * to bottom, and where each of the points is drawn.
 */
window.picture = (o) => {
  const { canvas, renderer, garden, width, height } = current;
  const stage = { count: o.hizb, water: o.water ?? 0, foliage: o.foliage ?? 0 };
  const sky = skyStateAt(o.hour ?? 10);
  const frame = stageFrameFor(o.view, o.room ?? null, {
    framing: o.framing ?? homeFramingFor(o.hizb),
  });
  garden.setView(o.view.width, o.view.height, width / o.view.width);
  garden.setOrbit({ ...DEFAULT_ORBIT, ...(o.orbit ?? {}) }, width / height, frame);
  garden.showStage(stage);
  garden.showGrowth(o.growth > 0 ? { hizb: o.hizb + 1, growth: o.growth } : null);
  garden.setSky(sky);
  garden.setLife(
    o.life ?? { fireflies: sky.night > 0.5 ? 18 : 0, leaves: 0, butterflies: 0, birds: 0 },
  );
  garden.setPlan(
    o.plan === false
      ? false
      : earthPlanShown({ hizbCompleted: o.hizb, hasFirstWater: o.hizb > 0 || o.growth > 0 }),
  );
  garden.setGrowthRingLook(o.ring ?? 'hidden');
  garden.setGrowthRingPlace(o.ringPlace ?? 'growth');
  garden.setWaterMood(o.mood ?? 'running');
  const time = o.time ?? 3;
  if (o.wave !== undefined) {
    garden.wavePlan(time - o.wave);
    garden.tick(time - 0.001, 0);
  }
  garden.tick(time, 1 / 60);
  renderer.shadowMap.needsUpdate = true;
  renderer.render(garden.backdrop.scene, garden.backdrop.camera);
  renderer.autoClear = false;
  renderer.clearDepth();
  renderer.render(garden.scene, garden.camera);
  renderer.autoClear = true;
  return {
    png: canvas.toDataURL('image/png'),
    sky: [sky.top, sky.mid, sky.low],
    frame,
    // Where the points asked for are drawn, in pixels from the picture's top left (shimmer.py).
    points: (o.points ?? []).map(([x, y, z]) => {
      const at = new Vector3(x, y, z).project(garden.camera);
      return [((at.x + 1) / 2) * width, ((1 - at.y) / 2) * height];
    }),
    night: sky.night,
  };
};

window.ready = true;
