// Bakes the level-1 garden into one GLB for the app (docs/DECISIONS.md D40).
//
// It is the picture builder of /home/claude/gen/garden3d/tool/garden.js, which rendered every
// garden picture of the app (D35), run once per stage (60 element counts x 3 water levels x 4
// foliage stages) without drawing anything: each piece of every stage is recorded with the stages
// where it is drawn. Then the pieces are merged, one mesh per material, in an order that keeps the
// pieces of one stage together, and written with their stages. The app shows a stage by drawing
// ranges of these meshes: no model to place, no file to decode on the phone.
//
// Runs in a browser page (bake.html, driven by bake.py): the source models are FBX and GLB files,
// read by three.js's loaders, which need a DOM.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { coverInputOf, scatterCover, seeded } from './lib/cover.mjs';
import { BinaryBuilder, writeGlb } from './lib/glb.mjs';
import { groundHeight, standingHeight } from './lib/ground.mjs';
import {
  bedSoilMesh,
  clodMesh,
  evenHue,
  groundMesh,
  kerbMesh,
  scatterSoil,
  SOIL_DEFAULTS,
  soilTexture,
  stonesMesh,
  tilledMesh,
} from './lib/soil.mjs';
import {
  comboOf,
  encodeVisibility,
  FOLIAGE_STAGES,
  MAX_COUNT,
  WATER_LEVELS,
} from './lib/visibility.mjs';

// ---------------------------------------------------------------------------------------------
// Settings of the picture builder, unchanged (garden.js, render_app.py)
// ---------------------------------------------------------------------------------------------

const COLORS = {
  earth: 0xc9a67e,
  earthDry: 0xbfa98c,
  slabSide: 0xb08a66,
  border: 0xddd3c2,
  paving: 0xe9e0d0,
  curb: 0xd3c8b5,
  soil: 0x9a7650,
  lawn: 0xa9c47f,
  lawnDry: 0xcbb37c,
  water: 0x6cc3d0,
  waterLow: 0x7fb3b6,
  dryBed: 0xbfae98,
};
const LIVING = /^(tree\.|flowers|roses|grass|bush|lily)/;
const isLeaf = (material) => /lea(f|ves)|flower|petal/i.test(material.name);
const isWater = (material) => /water/i.test(material.name);
/**
 * Pines and palms do not shed in a drought: their needles and fronds stay and turn brown with the
 * wilt. Bare, their models are poles; browned, they are dead trees, which is what must be seen.
 */
const isEvergreen = (material) => /^(PineTree|PalmTree)_Leaves/i.test(material.name);
/** What a bare tree, or a faded flower, no longer shows. */
const sheds = (material) => isLeaf(material) && !isEvergreen(material);
/** render_app.py FOLIAGE: how the plants look, from full leaf to bare branches. */
const FOLIAGE = [{}, { wilt: 0.5 }, { wilt: 0.8, leafless: 0.5 }, { wilt: 1.0, leafless: 1.0 }];
/** render_app.py WATER: 0 dry, 1 low, 2 flowing. */
const WATER = [false, 'low', true];
/** Size of the baked textures: enough for a garden on a phone screen, zoomed in. */
const TEXTURE_SIZE = { cutout: 256, plain: 128 };
/**
 * Pieces outside the stages, that the app places itself: the seed mound and its sprout, drawn at
 * the foot of a tree from the first page of its hizb (owner, 25 November 2026: "2 or 3 pages
 * read, he must see a small sprout"). Kenney's nature kit, CC0, like the rest of the garden. Each
 * is baked standing on y = 0, centred, at its own size in metres; the app scales it.
 */
const PROPS = [
  {
    name: 'sprout',
    // Kenney's own colours are a teal green and a pink earth: the garden's soil and a leaf green
    // close to the trees' instead, so that the sprout belongs to the tree it becomes.
    colors: { dirt: COLORS.soil, dirtDark: 0x86653f, grass: 0x74ad3c },
    files: [
      'packs/kenney-shorepine/3d/nature/crops_dirtSingle.glb',
      'packs/kenney-shorepine/3d/nature/crops_leafsStageA.glb',
    ],
  },
];
/** A prop's material that is earth: it does not wilt with the plants. */
const isEarth = (material) => /dirt|soil/i.test(material.name);

// ---------------------------------------------------------------------------------------------
// Loading (lib.js of the picture builder, same matte material for every pack)
// ---------------------------------------------------------------------------------------------

let source = '/gen/';
const gltfLoader = new GLTFLoader();
const textureLoader = new THREE.TextureLoader();
const modelCache = new Map();
const textureCache = new Map();

function url(path) {
  return source + path.replace(/^\/tool\//, 'tool/');
}

function loadTexture(path) {
  if (!textureCache.has(path)) {
    textureCache.set(
      path,
      textureLoader.loadAsync(url(path)).then((t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        return t;
      }),
    );
  }
  return textureCache.get(path);
}

function matte(src, override) {
  const m = new THREE.MeshLambertMaterial({ name: src.name });
  if (src.color) m.color.copy(src.color);
  if (src.map) m.map = src.map;
  m.vertexColors = !!src.vertexColors;
  m.side = src.side ?? THREE.FrontSide;
  m.transparent = false;
  if (src.alphaTest > 0) m.alphaTest = src.alphaTest;
  if (src.transparent && src.opacity < 0.98) {
    m.transparent = true;
    m.opacity = src.opacity;
    m.depthWrite = false;
  } else if (src.transparent && src.map) {
    m.alphaTest = 0.5;
  }
  if (
    src.emissive &&
    src.emissiveIntensity > 0 &&
    src.emissive.r + src.emissive.g + src.emissive.b > 0
  ) {
    m.emissive.copy(src.emissive);
    m.emissiveIntensity = Math.min(src.emissiveIntensity, 1);
  }
  if (override) {
    if (override.color) m.color.set(override.color);
    // One plain colour instead of a kit's colour map: a lantern of grey stone, a dark hedge.
    if (override.flat) m.map = null;
    if (override.alphaTest !== undefined) m.alphaTest = override.alphaTest;
    if (override.doubleSided) m.side = THREE.DoubleSide;
    // Water painted in the model's own texture (a fountain in one piece): the app drains it.
    if (override.drains) m.userData.drains = true;
    if (override.opacity !== undefined) {
      m.transparent = true;
      m.opacity = override.opacity;
      m.depthWrite = false;
    }
    // A light of the night garden (D46): the material glows, in proportion to its own colours
    // when `emissiveMap` (the panes of a lantern glow, its metal stays dark).
    if (override.emissive) {
      m.emissive.set(override.emissive);
      m.emissiveIntensity = override.emissiveIntensity ?? 1;
      if (override.emissiveMap) m.userData.emissiveMap = true;
    }
  }
  return m;
}

function loadModel(path, cfg = {}) {
  const key = path + '|' + (cfg.upAxis || 'y') + '|' + (cfg.key || '');
  if (modelCache.has(key)) return modelCache.get(key);
  const promise = (async () => {
    let root;
    const isFbx = /\.fbx$/i.test(path);
    if (isFbx) {
      const manager = new THREE.LoadingManager();
      manager.setURLModifier((u) =>
        /\.(png|jpe?g|tga|tif|bmp|psd)$/i.test(u)
          ? 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
          : u,
      );
      root = await new FBXLoader(manager).loadAsync(url(path));
    } else {
      root = (await gltfLoader.loadAsync(url(path))).scene;
    }
    const overrides = cfg.materials || {};
    const jobs = [];
    const seen = new Map();
    root.traverse((o) => {
      if (o.isLight || o.isCamera) o.visible = false;
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const out = list.map((src) => {
        if (seen.has(src)) return seen.get(src);
        const ov = overrides[src.name];
        const base = isFbx
          ? { name: src.name, color: new THREE.Color(1, 1, 1), side: src.side }
          : src;
        if (isFbx && !ov && src.color) base.color = src.color.clone();
        const m = matte(base, ov);
        // A model painted in one texture (Higgsfield trial): baked at the size its pack asks for.
        if (cfg.textureSize && m.map) m.map.userData.bakeSize = cfg.textureSize;
        if (ov && ov.map)
          jobs.push(
            loadTexture(ov.map).then((t) => {
              m.map = t;
            }),
          );
        seen.set(src, m);
        return m;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    await Promise.all(jobs);
    if (cfg.upAxis === 'z') {
      const holder = new THREE.Group();
      root.rotation.x = -Math.PI / 2;
      holder.add(root);
      root = holder;
    }
    root.updateMatrixWorld(true);
    return root;
  })();
  modelCache.set(key, promise);
  return promise;
}

// ---------------------------------------------------------------------------------------------
// Templates: a model standing on y = 0, its size, and its meshes (garden.js buildTemplate)
// ---------------------------------------------------------------------------------------------

async function buildTemplate(entry, pack) {
  const cfgOf = (e) => {
    const name = e.cfg ?? entry.cfg ?? '';
    const base = (pack.configs && pack.configs[name]) || {};
    return { ...base, key: name, ...(e.up ? { upAxis: e.up } : {}) };
  };
  const group = new THREE.Group();
  for (const part of entry.parts || [entry]) {
    const obj = (await loadModel(part.file, cfgOf(part))).clone(true);
    const holder = new THREE.Group();
    holder.add(obj);
    if (part.pos) holder.position.fromArray(part.pos);
    if (part.yaw) holder.rotation.y = THREE.MathUtils.degToRad(part.yaw);
    if (part.scale) holder.scale.setScalar(part.scale);
    group.add(holder);
  }
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const inner = new THREE.Group();
  inner.add(group);
  group.position.y -= box.min.y;
  if ((entry.anchor || 'center') === 'center') {
    group.position.x -= center.x;
    group.position.z -= center.z;
  }
  inner.updateMatrixWorld(true);
  // Every drawable mesh of the template, with its place in the template.
  const meshes = [];
  inner.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    let shown = true;
    for (let p = o; p; p = p.parent) if (!p.visible) shown = false;
    if (shown) meshes.push({ mesh: o, matrix: o.matrixWorld.clone() });
  });
  return { size, entry, meshes };
}

const state = { layout: null, templates: new Map() };

async function setup(layout, pack) {
  state.layout = layout;
  state.cover = null;
  state.soilScatter = null;
  state.clods = null;
  state.templates.clear();
  for (const role of new Set(layout.items.map((i) => i.role))) {
    const entries = pack.roles[role];
    if (!entries || entries.length === 0) continue;
    const list = [];
    for (const [index, entry] of entries.entries()) {
      const template = await buildTemplate(
        { anchor: role.startsWith('tree.') ? 'origin' : 'center', ...entry },
        pack,
      );
      list.push({ ...template, id: `${role}#${index}` });
    }
    state.templates.set(role, list);
  }
}

function fitScale(t, size, entry) {
  const W = Math.max(t.size.x, t.size.z);
  const H = t.size.y;
  let s = 1;
  if (size.h !== undefined) {
    s = size.h / H;
    if (size.wmax !== undefined && s * W > size.wmax) s = size.wmax / W;
  } else if (size.w !== undefined) {
    s = size.w / W;
    if (size.hmax !== undefined && s * H > size.hmax) s = size.hmax / H;
  }
  return s * (entry.scale ?? 1);
}

// ---------------------------------------------------------------------------------------------
// One stage: the pieces drawn (garden.js neutral() and build(), recording instead of drawing)
// ---------------------------------------------------------------------------------------------

/** Rounded, so that one piece seen in two stages has the same key in both. */
function matrixKey(matrix) {
  return matrix.elements.map((v) => Math.round(v * 1e5) / 1e5).join(',');
}

/**
 * Records the pieces of one stage. `emit(key, spec)` is called once per drawn mesh part: `key`
 * is the same for the same part in every stage, `spec` describes how to make it (called once).
 */
function collectStage({ count, water: waterLevel, foliage: foliageStage }, emit) {
  const { layout, templates } = state;
  const opts = { hizb: count, ...FOLIAGE[foliageStage], water: WATER[waterLevel] };
  if (count === 0 && foliageStage === 3) opts.earthDry = 1; // the dead earth (render_app.py)
  const water = opts.water !== false;
  const unlocked = new Set(layout.catalogue.filter((e) => e.hizb <= count).map((e) => e.id));
  const has = (id) => unlocked.has(id);
  const P = layout.plot;
  const H = P.half;

  // Neutral ground: plain geometry of the picture builder (garden.js neutral()).
  // The key holds everything that makes the piece what it is (its size and place in `shape`,
  // its colour): a channel's water is another piece, at another height and in another colour,
  // when the water level changes.
  const neutral = (key, make, material, flags, shape = []) =>
    emit(
      `n|${key}|${JSON.stringify(material)}|${shape.map((v) => Math.round(v * 1e4)).join(',')}`,
      () => ({ kind: 'neutral', make, material, ...flags }),
    );
  const box = (key, w, h, d, color, x, y, z, name) =>
    neutral(
      key,
      () => new THREE.BoxGeometry(w, h, d).translate(x, y, z),
      { color, ...(name ? { name } : {}) },
      { cast: true, receive: true },
      [w, h, d, x, y, z],
    );
  const flat = (key, w, d, color, x, y, z, textured = false, tint = null) =>
    neutral(
      key,
      () => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z),
      { color, textured, repeat: textured ? Math.max(1, w / 9) : 1, tint },
      { cast: false, receive: true },
      [w, d, x, y, z],
    );
  const disc = (key, r, color, x, y, z) =>
    neutral(
      key,
      () => new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2).translate(x, y, z),
      { color },
      { cast: false, receive: true },
      [r, x, y, z],
    );

  // The plot: its sides, and its top of mottled earth, which turns dry on the dead earth.
  neutral(
    'slab-sides',
    () => slabSidesGeometry(squareOutline(H), P.slab, slabColors(COLORS.slabSide, COLORS.earth), 1),
    { color: 0xffffff, name: 'slab', vertexColors: true },
    { cast: false, receive: true },
  );
  const bw = P.border.w,
    bh = P.border.h;
  // The real soil (lib/soil.mjs, D116), when the layout asks for it: a fine grain, the earth of
  // the future beds raked into furrows, a kerb of laid stones. Without `layout.soil`, the mottled
  // slab and the plain border of the gardens baked before it.
  const soil = layout.soil ?? null;
  // The earth of the real soil: one material, so one draw, for the ground, the raked beds and the
  // fresh earth of the beds. `soil`: what the app needs to soften furrows too fine to draw, their
  // spacing and the hue of their even tone.
  const soilEarth = soil && {
    color: hex(soil.earth ?? SOIL_DEFAULTS.earth),
    colorAlt: COLORS.earthDry,
    texture: 'soil',
    repeat: 1,
    tint: 'dead',
    vertexColors: true,
    soil: { furrows: (soil.furrows ?? SOIL_DEFAULTS.furrows).every, even: evenHue(soil) },
  };
  const onEarth = { cast: false, receive: true };
  if (soil) {
    neutral('soil-ground', () => geometryOfMesh(groundMesh(P, soil)), soilEarth, onEarth);
    // The raked earth of a bed is there until the bed is.
    for (const id of Object.keys(P.beds)) {
      if (has(id)) continue;
      neutral(
        `soil-tilled-${id}`,
        () => geometryOfMesh(tilledMesh(P, id, soil)),
        soilEarth,
        onEarth,
      );
    }
    neutral(
      'kerb',
      () => geometryOfMesh(kerbMesh(P, soil)),
      { color: COLORS.border, vertexColors: true },
      { cast: true, receive: true },
    );
    // The stones are one piece in the kerb's material: no draw of their own, at any stage.
    neutral(
      'soil-stones',
      () => geometryOfMesh(stonesMesh(P, { ...soil, kerbColor: COLORS.border })),
      { color: COLORS.border, vertexColors: true },
      { cast: true, receive: true },
    );
  } else {
    neutral(
      'slab-top',
      () => onlyGroup(new THREE.BoxGeometry(2 * H, P.slab, 2 * H).translate(0, -P.slab / 2, 0), 2),
      { color: COLORS.earth, colorAlt: COLORS.earthDry, textured: true, repeat: 2, tint: 'dead' },
      { cast: false, receive: true },
    );
    [
      [2 * H, bw, 0, H - bw / 2],
      [2 * H, bw, 0, -H + bw / 2],
      [bw, 2 * H - 2 * bw, H - bw / 2, 0],
      [bw, 2 * H - 2 * bw, -H + bw / 2, 0],
    ].forEach(([w, d, x, z], k) => box('border' + k, w, bh, d, COLORS.border, x, bh / 2, z));
  }
  for (const [id, [sx, sz]] of Object.entries(P.beds)) {
    if (!has(id)) continue;
    const a = P.bed.from,
      b = P.bed.to,
      len = b - a,
      mid = (a + b) / 2;
    // The fresh earth the bed is planted in: with the real soil, it takes the soil's grain and is
    // one mesh with the earth around it (a box 6 cm high throws no shadow worth a draw).
    if (soil) {
      neutral('soil-' + id, () => geometryOfMesh(bedSoilMesh(P, id, soil)), soilEarth, onEarth);
    } else box('soil-' + id, len, 0.06, len, COLORS.soil, sx * mid, 0.03, sz * mid);
    // The lawn colour follows the foliage (lerp to the dry lawn): a colour the app sets.
    flat('lawn-' + id, len - 0.3, len - 0.3, COLORS.lawn, sx * mid, 0.062, sz * mid, true, 'wilt');
  }
  if (has('paving')) {
    const a = P.walk.from,
      b = P.walk.to,
      R = H - bw;
    for (const s of [-1, 1]) {
      box('walk-x' + s, b - a, 0.08, 2 * R, COLORS.paving, (s * (a + b)) / 2, 0.04, 0, 'paving');
      box('walk-z' + s, 2 * R, 0.08, b - a, COLORS.paving, 0, 0.04, (s * (a + b)) / 2, 'paving');
    }
    box('plaza', 2 * P.walk.plaza, 0.08, 2 * P.walk.plaza, COLORS.paving, 0, 0.041, 0, 'paving');
  }
  if (has('channels')) {
    const cw = P.channel.water,
      cc = P.channel.curb,
      reach = P.channel.reach;
    const bwat = P.basin.water,
      bc = P.basin.curb,
      top = 0.17;
    const armFrom = bwat + bc,
      armLen = reach - armFrom,
      armMid = (reach + armFrom) / 2;
    for (const s of [-1, 1]) {
      for (const side of [-1, 1]) {
        box(
          `curb-a${s}${side}`,
          cc,
          top,
          armLen,
          COLORS.curb,
          side * (cw + cc / 2),
          top / 2,
          s * armMid,
        );
        box(
          `curb-b${s}${side}`,
          armLen,
          top,
          cc,
          COLORS.curb,
          s * armMid,
          top / 2,
          side * (cw + cc / 2),
        );
      }
      box(`curb-c${s}`, 2 * (cw + cc), top, cc, COLORS.curb, 0, top / 2, s * (reach + cc / 2));
      box(`curb-d${s}`, cc, top, 2 * (cw + cc), COLORS.curb, s * (reach + cc / 2), top / 2, 0);
      const rim = bwat + bc / 2,
        seg = bwat + bc - cw - cc;
      for (const side of [-1, 1]) {
        box(
          `rim-a${s}${side}`,
          seg,
          top,
          bc,
          COLORS.curb,
          side * (cw + cc + seg / 2),
          top / 2,
          s * rim,
        );
        box(
          `rim-b${s}${side}`,
          bc,
          top,
          seg,
          COLORS.curb,
          s * rim,
          top / 2,
          side * (cw + cc + seg / 2),
        );
      }
    }
    const low = water && opts.water === 'low';
    const color = !water ? COLORS.dryBed : low ? COLORS.waterLow : COLORS.water;
    const y = !water ? 0.085 : low ? 0.092 : 0.125;
    flat('channel-x', 2 * cw, 2 * reach, color, 0, y, 0);
    flat('channel-z', 2 * reach, 2 * cw, color, 0, y, 0);
    flat('basin', 2 * bwat, 2 * bwat, color, 0, y, 0);
    if (water && !low) {
      // Flowing water has depth: darker down the middle of each channel and of the basin.
      const deep = mixHex(shade(COLORS.water, 0.8), 0x2f6f9a, 0.22);
      const edge = Math.min(0.16, cw * 0.3);
      const deepFlat = (key, w, d) =>
        neutral(
          key,
          () => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, y + 0.0015, 0),
          { color: deep, name: 'water-deep' },
          { cast: false, receive: true },
          [w, d, y],
        );
      deepFlat('channel-x-deep', 2 * (cw - edge), 2 * (reach - edge));
      deepFlat('channel-z-deep', 2 * (reach - edge), 2 * (cw - edge));
      deepFlat('basin-deep', 2 * (bwat - 2 * edge), 2 * (bwat - 2 * edge));
    }
  }
  if (has('springs')) {
    for (const [x, z] of P.springs.at) {
      const r = P.springs.water,
        c = P.springs.curb;
      neutral(
        `spring-rim${x},${z}`,
        () => new THREE.CylinderGeometry(r + c, r + c, 0.17, 40).translate(x, 0.085, z),
        { color: COLORS.curb },
        { cast: true, receive: true },
        [r, c, x, z],
      );
      disc(
        `spring${x},${z}`,
        r,
        !water ? COLORS.dryBed : opts.water === 'low' ? COLORS.waterLow : COLORS.water,
        x,
        opts.water === 'low' ? 0.12 : 0.176,
        z,
      );
    }
  }
  const waterLevelY = 0.125;

  // Models (garden.js build()).
  const pick = (role, variant) => {
    const list = templates.get(role);
    return list ? list[variant % list.length] : null;
  };
  const place = (
    key,
    t,
    role,
    x,
    y,
    z,
    yawRad,
    scale,
    { leafless = false, dry = false, living = false, cast = true } = {},
  ) => {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y + (t.entry.dy ?? 0), z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawRad),
      scale,
    );
    const mk = matrixKey(matrix);
    let shown = 0;
    t.meshes.forEach(({ mesh, matrix: local }, meshIndex) => {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((material, slot) => {
        // garden.js place(): bare trees and faded flowers lose their leaf material; a dry garden
        // hides a model's own water (only on meshes with a single material, as there).
        if (leafless && sheds(material)) return;
        if (dry && !Array.isArray(mesh.material) && isWater(material)) return;
        shown += 1;
        emit(`t|${key}|${role}|${mk}|${meshIndex}|${slot}|${living ? 1 : 0}`, () => ({
          kind: 'model',
          // What instances of one model part share: the part, its material, its life.
          part: `${t.id}|${meshIndex}|${slot}|${living ? 1 : 0}`,
          mesh,
          slot,
          material,
          placement: matrix.clone(),
          local: local.clone(),
          matrix: matrix.clone().multiply(local),
          living,
          cast,
          receive: true,
        }));
      });
    });
    return shown;
  };

  const wallT = pick('wall', 0);
  const wallItem = layout.items.find((i) => i.role === 'wall');
  const wallScale = wallT ? fitScale(wallT, wallItem.size, wallT.entry) : 1;
  const gateT = pick('gate', 0);
  const gateAxis = gateT
    ? gateT.entry.lengthAxis || (gateT.size.x >= gateT.size.z ? 'x' : 'z')
    : 'x';
  const gateScale = gateT
    ? gateT.entry.fit
      ? fitScale(gateT, gateT.entry.fit, gateT.entry)
      : wallScale * (gateT.entry.scale ?? 1)
    : 1;
  const gateWidth = gateT ? gateT.size[gateAxis] * gateScale : null;

  // The ground of the stage at a place (lib/ground.mjs): the paving, a bed's lawn, the earth.
  const groundY = (x, z) => groundHeight(P, x, z, has);
  if (soil) {
    // The real soil has its own stones (above) and, on each raked bed, clods that leave with it.
    const clods = clodTemplates(soil);
    soilScatter(P, soil).clods.forEach((clod, k) => {
      if (has(clod.element)) return;
      place(
        'clod' + k,
        clods[clod.variant % clods.length],
        'cover.clod',
        clod.x,
        clod.y,
        clod.z,
        THREE.MathUtils.degToRad(clod.yaw),
        new THREE.Vector3(clod.scale, clod.scale, clod.scale),
        { cast: false },
      );
    });
  }
  // Pebbles on the bare earth, the same in every picture (the gardens before the real soil).
  const pebble = soil ? null : pick('rock', 0);
  if (pebble) {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const reach = P.half - 1.2;
    for (let k = 0; k < 26; k += 1) {
      const x = (rnd() * 2 - 1) * reach,
        z = (rnd() * 2 - 1) * reach,
        yaw = rnd() * 360,
        s = 0.05 + rnd() * 0.09;
      if (
        groundY(x, z) > 0 ||
        (has('channels') &&
          ((Math.abs(x) < P.channel.reach + 0.6 && Math.abs(z) < 1.2) ||
            (Math.abs(z) < P.channel.reach + 0.6 && Math.abs(x) < 1.2)))
      )
        continue;
      const scale = s * fitScale(pebble, { h: 1 }, pebble.entry);
      const t = pick('rock', k);
      place(
        'pebble' + k,
        t,
        'rock',
        x,
        0,
        z,
        THREE.MathUtils.degToRad(yaw + (t.entry.yaw ?? 0)),
        new THREE.Vector3(scale, scale, scale),
      );
    }
  }
  let carpetTop = 0;
  const trees = layout.items.filter((i) => /^tree\./.test(i.role));
  const bare = new Set(
    trees.filter(
      (_, k) => (k * 7) % trees.length < Math.round((opts.leafless ?? 0) * trees.length),
    ),
  );
  layout.items.forEach((item, itemIndex) => {
    if (!has(item.element)) return;
    const t = pick(item.role, item.variant || 0);
    if (!t) return;
    // The wilt is a value the app sets per foliage stage: a living piece is the same in every stage.
    const living = LIVING.test(item.role);
    const key = 'item' + itemIndex;
    if (item.line) {
      const isWall = item.role === 'wall';
      const lineScale = isWall ? wallScale : fitScale(t, item.size, t.entry);
      const axis = t.entry.lengthAxis || (t.size.x >= t.size.z ? 'x' : 'z');
      const len = t.size[axis] * lineScale;
      const from = new THREE.Vector2(...item.line.from),
        to = new THREE.Vector2(...item.line.to);
      const dir = to.clone().sub(from);
      const total = dir.length();
      dir.normalize();
      let runs = [[0, total]];
      if (item.gap) {
        const gapW = isWall ? (gateWidth ?? item.gap.default) : item.gap.default;
        const gapC = new THREE.Vector2(...item.gap.at).sub(from).dot(dir);
        runs = [
          [0, gapC - gapW / 2],
          [gapC + gapW / 2, total],
        ];
      }
      const lineY = groundY(0, 0);
      const baseYaw = Math.atan2(-dir.y, dir.x) + (axis === 'z' ? Math.PI / 2 : 0);
      runs.forEach(([a, b], run) => {
        const L = b - a;
        const n = Math.max(1, Math.round(L / len));
        const stretch = L / (n * len);
        for (let k = 0; k < n; k += 1) {
          const c = a + (k + 0.5) * (L / n);
          const scale = new THREE.Vector3(lineScale, lineScale, lineScale);
          if (axis === 'x') scale.x *= stretch;
          else scale.z *= stretch;
          place(
            `${key}-${run}-${k}`,
            t,
            item.role,
            from.x + dir.x * c,
            lineY,
            from.y + dir.y * c,
            baseYaw + THREE.MathUtils.degToRad(t.entry.yaw ?? 0),
            scale,
          );
          const band = (axis === 'x' ? t.size.z : t.size.x) * lineScale + 0.8;
          const [bx, by, bz] = [from.x + dir.x * c, lineY + 0.004, from.y + dir.y * c];
          neutral(
            `${key}-${run}-${k}-shade`,
            () =>
              shadeBandGeometry(L / n, band)
                .rotateY(-Math.atan2(dir.y, dir.x))
                .translate(bx, by, bz),
            SHADE,
            { cast: false, receive: false },
            [L / n, band, bx, by, bz],
          );
        }
      });
      return;
    }
    let s;
    let yaw = item.yaw || 0;
    if (item.role === 'gate') {
      s = gateScale;
      if (gateAxis === 'z') yaw += 90;
    } else {
      s = fitScale(t, t.entry.fit || item.size, t.entry);
    }
    // A thing stands on the ground that was there when it came (lib/ground.mjs, D116): the first
    // tree, planted before its bed, keeps its foot in the earth when the bed is laid around it.
    // The shade at its foot lies on the ground of the stage.
    let y = standingHeight(P, layout.catalogue, item, has);
    const shadeY = groundY(item.x, item.z);
    if (item.dy === 'on-carpet') y += carpetTop;
    else if (item.dy === 'on-water') y = opts.water === false ? 0.085 : waterLevelY;
    else if (typeof item.dy === 'number') y += item.dy;
    if (item.role === 'lily' && opts.water === false) return;
    const leafless =
      bare.has(item) || ((opts.leafless ?? 0) >= 1 && /^(flowers|roses)/.test(item.role));
    const shown = place(
      key,
      t,
      item.role,
      item.x,
      y,
      item.z,
      THREE.MathUtils.degToRad(yaw + (t.entry.yaw ?? 0)),
      new THREE.Vector3(s, s, s),
      {
        leafless,
        dry: opts.water === false,
        living,
      },
    );
    // Nothing stands there once a flower has faded whole: no shade without what casts it.
    if (shown > 0 && !NO_SHADE.test(item.role) && item.dy === undefined) {
      const r = shadeRadius(item.role, Math.max(t.size.x, t.size.z) * s);
      neutral(
        `${key}-shade`,
        () => glowGeometry(r, 20, SHADE_RINGS).translate(item.x, shadeY + 0.004, item.z),
        SHADE,
        { cast: false, receive: false },
        [r, item.x, shadeY, item.z],
      );
    }
    if (item.role === 'carpet') carpetTop = t.size.y * s;
    if (item.role === 'waterfall') {
      const W = layout.plot.waterfall;
      const h = t.size.y * s,
        w = Math.min(t.size.x * s * 0.42, 0.8);
      const front = item.z + (t.size.z * s) / 2 + 0.02;
      if (opts.water !== false) {
        neutral(
          `${key}-sheet`,
          () => new THREE.PlaneGeometry(w, h * 0.92).translate(item.x, h * 0.46, front),
          { color: COLORS.water },
          { cast: false, receive: false },
          [w, h, item.x, front],
        );
      }
      neutral(
        `${key}-pool-rim`,
        () =>
          new THREE.CylinderGeometry(W.pool + 0.16, W.pool + 0.16, 0.17, 40).translate(
            item.x,
            y + 0.085,
            front + W.pool * 0.75,
          ),
        { color: COLORS.curb },
        { cast: true, receive: true },
        [W.pool, item.x, y, front],
      );
      disc(
        `${key}-pool`,
        W.pool,
        opts.water === false ? COLORS.dryBed : COLORS.water,
        item.x,
        y + 0.176,
        front + W.pool * 0.75,
      );
    }
  });

  // The ground cover (lib/cover.mjs): grass and wild flowers in the four beds, pebbles and straw
  // on the bare earth. The beds are squares; the walks and the channels cover the rest.
  const lawns = Object.entries(P.beds).map(([id, [sx, sz]]) => {
    const a = P.bed.from + 0.15,
      b = P.bed.to - 0.15;
    const xs = [sx * a, sx * b].sort((u, v) => u - v),
      zs = [sz * a, sz * b].sort((u, v) => u - v);
    return {
      element: id,
      points: [
        [xs[0], zs[0]],
        [xs[1], zs[0]],
        [xs[1], zs[1]],
        [xs[0], zs[1]],
      ],
      y: 0,
      h: 0.062,
    };
  });
  const R = H - bw;
  const walk = P.walk.to;
  const shapes = [
    { kind: 'box', at: [0, 0, 0], size: [2 * walk, 0.08, 2 * R] },
    { kind: 'box', at: [0, 0, 0], size: [2 * R, 0.08, 2 * walk] },
    { kind: 'box', at: [0, 0, 0], size: [2 * P.walk.plaza, 0.08, 2 * P.walk.plaza] },
    ...P.springs.at.map(([x, z]) => ({
      kind: 'cyl',
      at: [x, 0, z],
      r: P.springs.water + P.springs.curb,
      h: 0.17,
    })),
    // The waterfall's pool, in front of its rock.
    { kind: 'cyl', at: [P.waterfall.at[0], 0, P.waterfall.at[1] + 1], r: 1.5, h: 0.17 },
  ];
  const cover = coverOf(
    { lawns, shapes, items: layout.items, plot: { shape: 'square', half: H, margin: bw + 0.25 } },
    coverPalette(COLORS.lawn, COLORS.earth, layout.cover?.palette),
    { seed: 1, ...(layout.cover?.scatter ?? {}) },
    layout.cover?.flowerKinds,
  );
  placeCover(cover, {
    has,
    leafless: (opts.leafless ?? 0) >= 1,
    place,
    dry: opts.water === false,
    // The real soil has its own stones and clods on the bare earth.
    skip: soil ? ['pebble', 'straw'] : [],
  });
}

// ---------------------------------------------------------------------------------------------
// The real soil (lib/soil.mjs): its meshes as geometries, its clods as models
// ---------------------------------------------------------------------------------------------

/** A mesh of lib/soil.mjs (plain lists) as a geometry. */
function geometryOfMesh(mesh) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(mesh.normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(mesh.colors, 4));
  if (mesh.uvs.length > 0)
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(mesh.uvs, 2));
  geometry.setIndex(mesh.indices);
  return geometry;
}

/** The places of the real soil's clods, worked out once per bake. */
function soilScatter(plot, soil) {
  if (!state.soilScatter) state.soilScatter = scatterSoil(plot, soil);
  return state.soilScatter;
}

/** The two clods, as models `place` can instance: made once per bake. */
function clodTemplates(soil) {
  if (!state.clods) {
    const material = new THREE.MeshLambertMaterial({ name: 'cover-clod', vertexColors: true });
    state.clods = [0, 1].map((variant) => ({
      id: `cover.clod#${variant}`,
      entry: {},
      size: new THREE.Vector3(1, 1, 1),
      meshes: [
        {
          mesh: new THREE.Mesh(geometryOfMesh(clodMesh(variant, soil)), material),
          matrix: new THREE.Matrix4(),
        },
      ],
    }));
  }
  return state.clods;
}

// ---------------------------------------------------------------------------------------------
// What makes the plot a small world: its cut sides, its ground cover, the depth of its water
// ---------------------------------------------------------------------------------------------

/** A colour (0xRRGGBB) mixed toward another. */
function mixHex(a, b, t) {
  return new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
}
/** A colour made darker (and a little cooler, as earth in shade) or lighter. */
function shade(color, amount) {
  const c = new THREE.Color(color);
  const hsl = c.getHSL({});
  return c.setHSL(hsl.h, Math.min(1, hsl.s * (amount < 1 ? 1.08 : 0.92)), hsl.l * amount).getHex();
}

/**
 * The sides of the plot, cut through the ground like a slice of earth: a lip under the surface,
 * dark topsoil, the earth itself, a darker base set back so that the block seems to stand on
 * its own shadow, and stones caught in the cut. The lines between the layers wander. One mesh,
 * its colours in its vertices: one draw. `outline` is the plot's edge, [[x, z, nx, nz], ...] in
 * order (a corner is two points, one per side); `closed` joins the last point to the first.
 */
function slabSidesGeometry(outline, depth, colors, seed) {
  const random = seeded(seed);
  const phase = [random() * 6, random() * 6, random() * 6];
  const wander = (t, k) =>
    Math.sin(t * 1.9 + phase[k]) * 0.5 + Math.sin(t * 4.3 + phase[(k + 1) % 3] * 2) * 0.3;
  // Each layer: where it starts, as a share of the depth; how far it wanders; how far it stands
  // out from the plot's edge at its top.
  const layers = [
    { at: 0, wander: 0, out: 0.03, color: colors.lip },
    { at: 0.12, wander: 0.01, out: 0.03, color: colors.lip },
    { at: 0.12, wander: 0.01, out: 0, color: colors.topsoil },
    { at: 0.34, wander: 0.05, out: 0, color: colors.topsoil },
    { at: 0.34, wander: 0.05, out: 0, color: colors.earth },
    { at: 0.8, wander: 0.03, out: 0, color: colors.earthDeep },
    { at: 0.8, wander: 0.03, out: -0.06, color: colors.base },
    { at: 1, wander: 0, out: -0.15, color: colors.baseDeep },
  ];
  const positions = [];
  const normals = [];
  const cols = [];
  const index = [];
  const color = new THREE.Color();
  let along = 0;
  const rows = outline.map(([x, z, nx, nz, ex = 0, ez = 0], i) => {
    if (i > 0) along += Math.hypot(x - outline[i - 1][0], z - outline[i - 1][1]);
    const first = positions.length / 3;
    layers.forEach((layer, k) => {
      // The bottom of a layer and the top of the next are one line: the same wandering.
      const line = Math.floor((k + 1) / 2);
      const y =
        -depth * layer.at + (layer.wander > 0 ? wander(along, line % 3) * layer.wander * 2 : 0);
      positions.push(
        x + (nx + ex) * layer.out,
        Math.max(-depth, Math.min(0, y)),
        z + (nz + ez) * layer.out,
      );
      normals.push(nx, 0.12, nz);
      color.setHex(layer.color);
      cols.push(color.r, color.g, color.b, 1);
    });
    return first;
  });
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const [x, z] = outline[i];
    const [x2, z2] = outline[i + 1];
    if (Math.hypot(x2 - x, z2 - z) < 1e-6) continue; // a corner: two points at one place
    for (let k = 0; k + 1 < layers.length; k += 2) {
      const a = rows[i] + k,
        b = rows[i + 1] + k;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // The top of the lip, where it stands out of the plot's edge: without it one sees through.
  const lipOut = layers[0].out;
  color.setHex(colors.lip);
  const capRows = outline.map(([x, z, nx, nz, ex = 0, ez = 0]) => {
    const first = positions.length / 3;
    positions.push(x, 0, z, x + (nx + ex) * lipOut, 0, z + (nz + ez) * lipOut);
    normals.push(0, 1, 0, 0, 1, 0);
    cols.push(color.r, color.g, color.b, 1, color.r, color.g, color.b, 1);
    return first;
  });
  for (let i = 0; i + 1 < capRows.length; i += 1) {
    const a = capRows[i],
      b = capRows[i + 1];
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  // Stones caught in the cut: small blocks standing a little out of the side.
  const stone = new THREE.Color();
  for (let i = 0; i + 1 < outline.length; i += 1) {
    const [x, z, nx, nz] = outline[i];
    const [x2, z2] = outline[i + 1];
    const length = Math.hypot(x2 - x, z2 - z);
    if (length < 1e-6) continue;
    const count = Math.round(length * 0.42 + random() * 0.8);
    for (let k = 0; k < count; k += 1) {
      const t = 0.1 + random() * 0.8;
      const w = 0.09 + random() * 0.2,
        h = 0.045 + random() * 0.07;
      const y = -depth * (0.42 + random() * 0.34);
      const cx = x + (x2 - x) * t,
        cz = z + (z2 - z) * t;
      const tx = (x2 - x) / length,
        tz = (z2 - z) / length;
      const out = 0.012 + random() * 0.02;
      stone.setHex(random() < 0.5 ? colors.stone : colors.stoneDark);
      const first = positions.length / 3;
      // An irregular hexagon, flat against the side, its middle pushed out.
      const ring = 6;
      positions.push(cx + nx * out, y, cz + nz * out);
      normals.push(nx, 0.25, nz);
      cols.push(stone.r, stone.g, stone.b, 1);
      for (let r = 0; r < ring; r += 1) {
        const a = (r / ring) * Math.PI * 2 + random() * 0.5;
        const ru = (w / 2) * (0.75 + random() * 0.4),
          rv = (h / 2) * (0.75 + random() * 0.4);
        positions.push(
          cx + tx * Math.cos(a) * ru + nx * 0.004,
          y + Math.sin(a) * rv,
          cz + tz * Math.cos(a) * ru + nz * 0.004,
        );
        normals.push(
          nx * 0.8 + tx * Math.cos(a) * 0.5,
          0.2 + Math.sin(a) * 0.5,
          nz * 0.8 + tz * Math.cos(a) * 0.5,
        );
        const dark = 0.82 + 0.1 * Math.sin(a);
        cols.push(stone.r * dark, stone.g * dark, stone.b * dark, 1);
      }
      for (let r = 0; r < ring; r += 1)
        index.push(first, first + 1 + r, first + 1 + ((r + 1) % ring));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(cols, 4));
  geometry.setIndex(index);
  return geometry;
}

/** The edge of a square plot of half-side `H`: points every `step` metres, each side with its normal. */
function squareOutline(H, step = 0.6) {
  // Each side: from, to, its normal, and the normals of the sides before and after it. At a
  // corner a point moves with both sides, so that layers set in or out still meet there.
  const sides = [
    [-H, H, H, H, 0, 1, -1, 0, 1, 0],
    [H, H, H, -H, 1, 0, 0, 1, 0, -1],
    [H, -H, -H, -H, 0, -1, 1, 0, -1, 0],
    [-H, -H, -H, H, -1, 0, 0, -1, 0, 1],
  ];
  const out = [];
  for (const [ax, az, bx, bz, nx, nz, px, pz, qx, qz] of sides) {
    const n = Math.round(Math.hypot(bx - ax, bz - az) / step);
    for (let k = 0; k <= n; k += 1) {
      const [ex, ez] = k === 0 ? [px, pz] : k === n ? [qx, qz] : [0, 0];
      out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, nx, nz, ex, ez]);
    }
  }
  return out;
}

function roundOutline(R, segments = 96) {
  const out = [];
  for (let k = 0; k <= segments; k += 1) {
    const a = -(k / segments) * Math.PI * 2;
    out.push([Math.cos(a) * R, Math.sin(a) * R, Math.cos(a), Math.sin(a)]);
  }
  return out;
}

/** The colours of the cut, from the colour of the plot's side and of its top. */
function slabColors(side, top) {
  return {
    lip: shade(mixHex(top, side, 0.45), 0.9),
    topsoil: shade(side, 0.76),
    earth: shade(side, 1.04),
    earthDeep: shade(side, 0.94),
    base: shade(side, 0.8),
    baseDeep: shade(side, 0.62),
    stone: mixHex(shade(side, 1.12), 0xd9d2c4, 0.22),
    stoneDark: mixHex(shade(side, 0.8), 0x8c867c, 0.25),
  };
}

/** The signed area of a polygon [[x, z], ...]: positive when it turns counter-clockwise. */
function signedArea(points) {
  let area = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1)
    area += points[j][0] * points[i][1] - points[i][0] * points[j][1];
  return area / 2;
}

/**
 * A polygon drawn `d` metres inside another (each point moved along the bisector of its two
 * sides), or null when the polygon is too narrow for it: a point that leaves the polygon.
 */
function insetPolygon(points, d) {
  const n = points.length;
  const sign = signedArea(points) > 0 ? 1 : -1;
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const [px, pz] = points[(i + n - 1) % n];
    const [x, z] = points[i];
    const [qx, qz] = points[(i + 1) % n];
    let ax = x - px,
      az = z - pz,
      bx = qx - x,
      bz = qz - z;
    const al = Math.hypot(ax, az) || 1,
      bl = Math.hypot(bx, bz) || 1;
    ax /= al;
    az /= al;
    bx /= bl;
    bz /= bl;
    // Inward normals of the two sides, and their bisector.
    let nx = -(az + bz) * sign,
      nz = (ax + bx) * sign;
    const nl = Math.hypot(nx, nz);
    if (nl < 1e-6) return null;
    nx /= nl;
    nz /= nl;
    const cos = Math.max(0.35, nx * (-az * sign) + nz * (ax * sign));
    out.push([x + (nx * d) / cos, z + (nz * d) / cos]);
  }
  for (const [x, z] of out) if (!pointInPolygon(x, z, points)) return null;
  if (Math.sign(signedArea(out)) !== sign || Math.abs(signedArea(out)) < 0.05) return null;
  return out;
}

function pointInPolygon(x, z, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, zi] = points[i];
    const [xj, zj] = points[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** How wide a polygon is, roughly: twice its area over its outline (a river's width, a pond's radius). */
function widthOfPolygon(points) {
  let outline = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1)
    outline += Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]);
  return (2 * Math.abs(signedArea(points))) / (outline || 1);
}

/**
 * The layers of a water surface, from its bank inward: pale shallows along the edge, the water's
 * own colour, and a deeper colour in the middle of a pond wide enough. `name` is the material's
 * (living-three.ts moves what is named `pond`).
 */
function waterLayers(shapeOfWater, color, isLow) {
  const shore = mixHex(color, isLow ? 0xd8cdb4 : 0xf2fbf6, isLow ? 0.3 : 0.42);
  const deep = mixHex(shade(color, 0.8), 0x2f6f9a, 0.22);
  const layers = [];
  if (shapeOfWater.kind === 'disc') {
    const r = shapeOfWater.r;
    const edge = Math.min(0.12, r * 0.16);
    layers.push({ shape: shapeOfWater, color: shore, name: 'pond-shore' });
    layers.push({ shape: { ...shapeOfWater, r: r - edge }, color, name: 'pond' });
    if (r > 1.2 && !isLow)
      layers.push({ shape: { ...shapeOfWater, r: r * 0.58 }, color: deep, name: 'pond-deep' });
    return layers;
  }
  const points = shapeOfWater.points;
  const width = widthOfPolygon(points);
  const inner = insetPolygon(points, Math.min(0.13, width * 0.13));
  if (inner === null) return [{ shape: shapeOfWater, color, name: 'pond' }];
  layers.push({ shape: shapeOfWater, color: shore, name: 'pond-shore' });
  layers.push({ shape: { ...shapeOfWater, points: inner }, color, name: 'pond' });
  const middle = width > 1.5 && !isLow ? insetPolygon(points, width * 0.36) : null;
  if (middle !== null)
    layers.push({ shape: { ...shapeOfWater, points: middle }, color: deep, name: 'pond-deep' });
  return layers;
}

// --- Ground cover: small models made here, placed by lib/cover.mjs, drawn by instancing.

const UP = new THREE.Vector3(0, 1, 0);

/** Pushes one triangle, with a colour per corner, into the lists of a geometry being made. */
function pushTriangle(lists, corners, normal) {
  for (const { at, color } of corners) {
    lists.positions.push(at.x, at.y, at.z);
    lists.normals.push(normal.x, normal.y, normal.z);
    lists.colors.push(color.r, color.g, color.b, 1);
  }
}

/** One blade: a narrow leaf from the ground, bent outward, pointed, darker at its foot. */
function pushBlade(lists, random, { height, width, lean, direction, from, base, tip }) {
  const out = new THREE.Vector3(Math.cos(direction), 0, Math.sin(direction));
  const side = new THREE.Vector3(-out.z, 0, out.x);
  const foot = out.clone().multiplyScalar(from);
  const middle = foot
    .clone()
    .addScaledVector(out, lean * height * 0.32)
    .setY(height * 0.55);
  const top = foot
    .clone()
    .addScaledVector(out, lean * height)
    .setY(height);
  const half = side.clone().multiplyScalar(width / 2);
  const a = foot.clone().sub(half),
    b = foot.clone().add(half);
  const c = middle.clone().addScaledVector(half, -0.72),
    d = middle.clone().addScaledVector(half, 0.72);
  const between = base.clone().lerp(tip, 0.6);
  // The blades are lit as the ground they stand on (mostly from above), each a little its own way.
  const normal = UP.clone()
    .addScaledVector(out, 0.3 + random() * 0.25)
    .normalize();
  pushTriangle(
    lists,
    [
      { at: a, color: base },
      { at: b, color: base },
      { at: d, color: between },
    ],
    normal,
  );
  pushTriangle(
    lists,
    [
      { at: a, color: base },
      { at: d, color: between },
      { at: c, color: between },
    ],
    normal,
  );
  pushTriangle(
    lists,
    [
      { at: c, color: between },
      { at: d, color: between },
      { at: top, color: tip },
    ],
    normal,
  );
}

function geometryOfLists(lists) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(lists.positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(lists.normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(lists.colors, 4));
  return geometry;
}
const newLists = () => ({ positions: [], normals: [], colors: [] });

/** A tuft of grass: a handful of blades fanning out of one foot. */
function tuftGeometry(seed, { blades, height, base, tip }) {
  const random = seeded(seed);
  const lists = newLists();
  for (let k = 0; k < blades; k += 1) {
    pushBlade(lists, random, {
      height: height * (0.55 + random() * 0.5),
      width: 0.055 + random() * 0.035,
      lean: 0.2 + random() * 0.6,
      direction: ((k + random() * 0.7) / blades) * Math.PI * 2,
      from: 0.015 + random() * 0.03,
      base,
      tip: tip.clone().lerp(base, random() * 0.25),
    });
  }
  return geometryOfLists(lists);
}

/**
 * A few wild flowers: thin stems, each with a small six-petalled head turned a little to the
 * light. `petals`: the colour of each head in turn (a clump may mix two colours). One geometry:
 * stems, leaves and heads are drawn together.
 */
function flowerGeometry(seed, { petals, hearts, stem, leaf }) {
  const random = seeded(seed);
  const lists = newLists();
  const count = petals.length;
  for (let k = 0; k < count; k += 1) {
    const direction = ((k + random() * 0.6) / count) * Math.PI * 2;
    const reach = 0.04 + random() * 0.09;
    const height = 0.2 + random() * 0.18;
    pushBlade(lists, random, {
      height,
      width: 0.028,
      lean: reach / height,
      direction,
      from: 0.01,
      base: stem,
      tip: stem,
    });
    const centre = new THREE.Vector3(
      Math.cos(direction) * (0.01 + reach),
      height,
      Math.sin(direction) * (0.01 + reach),
    );
    const tilt = new THREE.Vector3(
      Math.cos(direction) * 0.35,
      1,
      Math.sin(direction) * 0.35,
    ).normalize();
    const u = new THREE.Vector3().crossVectors(tilt, new THREE.Vector3(1, 0, 0.3)).normalize();
    const v = new THREE.Vector3().crossVectors(tilt, u);
    const radius = 0.062 + random() * 0.03;
    const top = centre.clone().addScaledVector(tilt, radius * 0.38);
    const sides = 6;
    for (let p = 0; p < sides; p += 1) {
      const a0 = (p / sides) * Math.PI * 2,
        a1 = ((p + 1) / sides) * Math.PI * 2;
      const rim = (a, r) =>
        centre
          .clone()
          .addScaledVector(u, Math.cos(a) * r)
          .addScaledVector(v, Math.sin(a) * r);
      const light = petals[k].clone().lerp(new THREE.Color(1, 1, 1), p % 2 === 0 ? 0.12 : 0);
      pushTriangle(
        lists,
        [
          { at: top, color: hearts[k] },
          { at: rim(a0, radius), color: light },
          { at: rim(a1, radius), color: light },
        ],
        tilt,
      );
    }
  }
  for (let k = 0; k < 2; k += 1) {
    pushBlade(lists, random, {
      height: 0.12 + random() * 0.08,
      width: 0.06,
      lean: 0.7,
      direction: random() * Math.PI * 2,
      from: 0.01,
      base: stem,
      tip: leaf,
    });
  }
  return geometryOfLists(lists);
}

/** A pebble: a few flat faces, half in the ground. */
function pebbleGeometry(seed, { light, dark }) {
  const random = seeded(seed);
  const source = new THREE.IcosahedronGeometry(0.1, 0);
  const position = source.attributes.position;
  const moved = new Map();
  const lists = newLists();
  const squash = new THREE.Vector3(1 + random() * 0.5, 0.5 + random() * 0.2, 0.85 + random() * 0.3);
  const corner = (i) => {
    const v = new THREE.Vector3().fromBufferAttribute(position, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!moved.has(key))
      moved.set(
        key,
        v
          .clone()
          .multiplyScalar(0.8 + random() * 0.4)
          .multiply(squash)
          .setY(v.y * squash.y + 0.022),
      );
    return moved.get(key);
  };
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    const normal = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    const tone = light.clone().lerp(dark, 0.5 - normal.y * 0.5);
    pushTriangle(
      lists,
      [a, b, c].map((at) => ({ at, color: tone })),
      normal,
    );
  }
  return geometryOfLists(lists);
}

const linearColor = (value) => new THREE.Color(hex(value));

/**
 * The cover's models, as the templates of the packs' models (`buildTemplate`): `kind` to its
 * variants. `palette`: the garden's grass (foot and tip), its flowers, its stones, its straw.
 */
function coverTemplates(palette, flowerKinds = 3) {
  const material = (name, extra = {}) =>
    Object.assign(
      new THREE.MeshLambertMaterial({ name, vertexColors: true, side: THREE.DoubleSide }),
      extra,
    );
  const grass = material('cover-grass');
  const blooms = material('cover-flowers');
  if (palette.glow) {
    blooms.emissive.set(hex(palette.glow));
    blooms.emissiveIntensity = palette.glowIntensity ?? 0.5;
  }
  const stone = material('cover-stone', { side: THREE.FrontSide });
  const straw = material('cover-straw');
  const template = (id, meshes) => ({
    id,
    entry: {},
    size: new THREE.Vector3(1, 1, 1),
    meshes: meshes.map((mesh) => ({ mesh, matrix: new THREE.Matrix4() })),
  });
  // Few variants of each kind: each is one draw, and a phone pays for every draw.
  const [foot, tip] = palette.grass.map(linearColor);
  const tufts = [0, 1].map((k) =>
    template(`cover.tuft#${k}`, [
      new THREE.Mesh(
        tuftGeometry(31 + k, {
          blades: 7 + k * 3,
          height: 0.25 + 0.09 * k,
          base: foot.clone().lerp(tip, k * 0.12),
          tip: tip.clone().offsetHSL((k - 0.5) * 0.024, 0, (k - 0.5) * 0.05),
        }),
        grass,
      ),
    ]),
  );
  // Three clumps, each mostly of one colour with a head of the next: four colours in three draws.
  const colors = palette.flowers.map(linearColor);
  const hearts = palette.flowers.map((_, k) => linearColor(palette.hearts?.[k] ?? '#f6c945'));
  const of = (list, k) => list[k % list.length];
  // (Two clumps where a garden has no draw to spare: the four colours still, two by two.)
  const flowers = [0, 1, 2].slice(0, flowerKinds).map((k) => {
    const heads =
      flowerKinds < 3 ? [k * 2, k * 2 + 1, k * 2] : k === 2 ? [2, 3, 2, 3] : [k, k, k + 1];
    return template(`cover.flower#${k}`, [
      new THREE.Mesh(
        flowerGeometry(71 + k, {
          petals: heads.map((h) => of(colors, h)),
          hearts: heads.map((h) => of(hearts, h)),
          stem: foot.clone().lerp(tip, 0.35),
          leaf: tip,
        }),
        blooms,
      ),
    ]);
  });
  const [stoneLight, stoneDark] = palette.stone.map(linearColor);
  const pebbles = [
    template('cover.pebble#0', [
      new THREE.Mesh(pebbleGeometry(91, { light: stoneLight, dark: stoneDark }), stone),
    ]),
  ];
  const [strawFoot, strawTip] = palette.straw.map(linearColor);
  const straws = [
    template('cover.straw#0', [
      new THREE.Mesh(
        tuftGeometry(51, { blades: 4, height: 0.27, base: strawFoot, tip: strawTip }),
        straw,
      ),
    ]),
  ];
  return { tuft: tufts, flower: flowers, bloom: flowers, pebble: pebbles, straw: straws };
}

/** The palette of a garden's cover: the layout's own (`cover`), over colours taken from its lawn. */
function coverPalette(lawn, earth, own = {}) {
  return {
    grass: [shade(lawn, 0.7), mixHex(shade(lawn, 1.08), 0xe9e27a, 0.1)],
    flowers: ['#ffffff', '#ffd84a', '#f58fb0', '#b89cf0'],
    stone: [mixHex(earth, 0xe8e2d6, 0.55), mixHex(earth, 0x6f6a62, 0.5)],
    straw: [shade(mixHex(earth, 0xb8a060, 0.5), 0.8), mixHex(earth, 0xe6d08a, 0.6)],
    ...own,
  };
}

/** The places of the cover of the garden being baked, and its models: made once per bake. */
function coverOf(input, palette, options, flowerKinds = 3) {
  if (!state.cover) {
    const variants = { flower: flowerKinds, bloom: flowerKinds };
    state.cover = {
      places: scatterCover(input, { ...options, variants }),
      templates: coverTemplates(palette, flowerKinds),
    };
  }
  return state.cover;
}

/** How the look of a level is written in the file (garden-look.ts): colours as numbers. */
function lookOfLayout(look) {
  if (!look) return null;
  return {
    key: look.key,
    fill: look.fill,
    fillTint: hex(look.fillTint),
    bounceTint: hex(look.bounceTint),
    shadow: look.shadow,
    rim: { color: hex(look.rim.color), strength: look.rim.strength },
    haze: { color: hex(look.haze.color), amount: look.haze.amount },
    grade: {
      contrast: look.grade.contrast,
      saturation: look.grade.saturation,
      shadows: hex(look.grade.shadows),
      highlights: hex(look.grade.highlights),
    },
  };
}

// ---------------------------------------------------------------------------------------------
// The gardens of levels 2 to 7 (D46): the same stages, a ground the layout describes
// ---------------------------------------------------------------------------------------------

/**
 * Roles of living plants in a level garden: their colours fade with the foliage (the picture
 * tool's wilt), and the trees among them (`tree.`) lose their leaves in a drought.
 */
const LIVING_LEVEL = /^(tree\.|flowers|roses|grass|bush|lily|plant|reeds|petals|hedge)/;

const hex = (value) => (typeof value === 'string' ? parseInt(value.replace('#', ''), 16) : value);

/** A flat polygon of the ground, `points` [[x, z], ...], from `y` to `y + h`. */
function polygonGeometry(points, y, h) {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(h, 0.002),
    bevelEnabled: false,
    curveSegments: 1,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y, 0);
  return geometry;
}

/** A ring of the ground, between radii `r1` and `r2`, from `y` to `y + h`. */
function ringGeometry(r1, r2, y, h, segments = 72) {
  const shape = new THREE.Shape().absarc(0, 0, r2, 0, Math.PI * 2, false);
  shape.holes.push(new THREE.Path().absarc(0, 0, r1, 0, Math.PI * 2, true));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: false,
    curveSegments: segments,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y, 0);
  return geometry;
}

/**
 * The light a lamp throws on the ground: a disc bright at its middle that fades to nothing at
 * its rim (the fade is in the vertices' alpha: no texture, no hard edge).
 */
function glowGeometry(radius, segments, rings = GLOW_RINGS) {
  const positions = [];
  const normals = [];
  const colors = [];
  const index = [];
  rings.forEach(([share, alpha]) => {
    for (let k = 0; k < segments; k += 1) {
      const a = (k / segments) * Math.PI * 2;
      positions.push(Math.cos(a) * radius * share, 0, Math.sin(a) * radius * share);
      normals.push(0, 1, 0);
      colors.push(1, 1, 1, alpha);
    }
  });
  for (let r = 0; r + 1 < rings.length; r += 1) {
    for (let k = 0; k < segments; k += 1) {
      const a = r * segments + k,
        b = r * segments + ((k + 1) % segments);
      index.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  return geometry;
}
/** How a glow fades from its middle (share of the radius, alpha). */
const GLOW_RINGS = [
  [0, 1],
  [0.25, 0.82],
  [0.5, 0.46],
  [0.75, 0.16],
  [1, 0],
];
/** A halo is brightest in a small heart and falls fast: light in the air, not on a surface. */
const HALO_RINGS = [
  [0, 1],
  [0.18, 0.7],
  [0.42, 0.28],
  [0.7, 0.08],
  [1, 0],
];
/** The shade at a foot holds under the thing, then fades. */
const SHADE_RINGS = [
  [0, 1],
  [0.5, 0.92],
  [0.78, 0.42],
  [1, 0],
];

/** Several geometries with positions, normals and colours, as one. */
function joined(geometries) {
  const positions = [];
  const normals = [];
  const colors = [];
  const index = [];
  for (const g of geometries) {
    const base = positions.length / 3;
    positions.push(...g.attributes.position.array);
    normals.push(...g.attributes.normal.array);
    colors.push(...g.attributes.color.array);
    for (let i = 0; i < g.index.count; i += 1) index.push(base + g.index.getX(i));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  return geometry;
}

/**
 * The halo of a lamp: light hanging in the air around it. Three discs that cross (one lying, two
 * standing), each fading to nothing: from wherever the garden is seen, a soft ball of light.
 */
function haloGeometry(radius, segments = 20) {
  const disc = () => glowGeometry(radius, segments, HALO_RINGS);
  return joined([
    disc(),
    disc()
      .rotateX(Math.PI / 2)
      .rotateY(Math.PI / 4),
    disc()
      .rotateX(Math.PI / 2)
      .rotateY(-Math.PI / 4),
  ]);
}

/** The shade under a wall or a hedge: a band along it, dark under it, fading on both sides. */
function shadeBandGeometry(length, width) {
  const rows = [
    [-0.5, 0],
    [-0.22, 0.85],
    [0, 1],
    [0.22, 0.85],
    [0.5, 0],
  ];
  const positions = [];
  const normals = [];
  const colors = [];
  const index = [];
  rows.forEach(([share, alpha]) => {
    for (const end of [-0.5, 0.5]) {
      positions.push(end * length, 0, share * width);
      normals.push(0, 1, 0);
      colors.push(1, 1, 1, alpha);
    }
  });
  for (let r = 0; r + 1 < rows.length; r += 1) {
    const a = r * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  return geometry;
}

/**
 * The shade at the foot of what stands on the ground (soft, the colour of the sky's shadows):
 * what sets a tree or a wall on its ground rather than above it. One material, one mesh.
 */
const SHADE = { color: 0x1c2244, name: 'shade', vertexColors: true, opacity: 0.36 };
/** Roles that lie on the ground or on something else: nothing to set down. */
const NO_SHADE = /^(lily|carpet|cushion|stepping-stones|bridge|boat|cover\.)/;
/** How wide the shade of a placed model is, from its footprint `width` in metres. */
function shadeRadius(role, width) {
  if (/^tree\./.test(role)) return Math.min(1.15, Math.max(0.45, width * 0.3));
  if (LIVING_LEVEL.test(role)) return Math.max(0.28, width * 0.6);
  return Math.max(0.3, width * 0.66);
}

/** The geometry of one shape of a level's ground (layout `neutral`), lowered by `dy`. */
function shapeGeometry(s, dy) {
  const [x, y, z] = s.at ?? [0, 0, 0];
  switch (s.kind) {
    case 'poly':
      return polygonGeometry(s.points, (s.y ?? 0) + dy, s.h ?? 0.02);
    case 'box':
      return new THREE.BoxGeometry(...s.size)
        .rotateY(THREE.MathUtils.degToRad(s.yaw ?? 0))
        .translate(x, y + s.size[1] / 2 + dy, z);
    case 'cyl':
      return new THREE.CylinderGeometry(s.r, s.r2 ?? s.r, s.h, s.segments ?? 40).translate(
        x,
        y + s.h / 2 + dy,
        z,
      );
    case 'ring':
      return ringGeometry(s.r1, s.r2, y + dy, s.h).translate(x, 0, z);
    case 'disc':
      return new THREE.CircleGeometry(s.r, s.segments ?? 40)
        .rotateX(-Math.PI / 2)
        .translate(x, y + dy, z);
    case 'glow':
      return glowGeometry(s.r, s.segments ?? 32).translate(x, y + dy, z);
    case 'halo':
      return haloGeometry(s.r).translate(x, y, z);
    case 'mound':
      return new THREE.SphereGeometry(1, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(...s.r)
        .rotateY(THREE.MathUtils.degToRad(s.yaw ?? 0))
        .translate(x, y + dy, z);
    case 'sheet':
      return new THREE.PlaneGeometry(s.size[0], s.size[1])
        .rotateY(THREE.MathUtils.degToRad(s.yaw ?? 0))
        .translate(x, y, z);
    default:
      throw new Error(`Unknown ground shape "${s.kind}"`);
  }
}

/**
 * Records the pieces of one stage of a level garden (layout version 2): the plot, the shapes of
 * its ground and water (`neutral`), then the models (`items`), each with its element. Water
 * shapes change with the water level (flowing, low and paler, dry bed); lawns dry with the
 * foliage; the earth dies with the garden; trees lose their leaves, flowers fade.
 */
function collectLevelStage({ count, water: waterLevel, foliage: foliageStage }, emit) {
  const { layout, templates } = state;
  const C = Object.fromEntries(
    Object.entries({ ...COLORS, ...(layout.colors ?? {}) }).map(([k, v]) => [k, hex(v)]),
  );
  const opts = { ...FOLIAGE[foliageStage], water: WATER[waterLevel] };
  const wet = opts.water !== false;
  const low = opts.water === 'low';
  const unlocked = new Set(layout.catalogue.filter((e) => e.hizb <= count).map((e) => e.id));
  const has = (id) => id === null || id === undefined || unlocked.has(id);
  const P = layout.plot;

  const neutral = (key, make, material, flags, shape = []) =>
    emit(
      `n|${key}|${JSON.stringify(material)}|${shape.map((v) => Math.round(v * 1e4)).join(',')}`,
      () => ({ kind: 'neutral', make, material, ...flags }),
    );

  // The plot: its sides, its top of mottled earth (dead once the garden has died), its border.
  const sides = { color: hex(P.side) };
  const top = {
    color: hex(P.top),
    colorAlt: hex(P.topDry ?? C.earthDry),
    textured: true,
    repeat: P.shape === 'round' ? 2 : 2,
    tint: 'dead',
    ...(P.sand ? { name: 'sand' } : {}),
  };
  // The sides: a cut through the ground (slabSidesGeometry), the same in every stage.
  const cut = { color: 0xffffff, name: 'slab', vertexColors: true };
  const cutColors = slabColors(hex(P.side), hex(P.top));
  if (P.shape === 'round') {
    const make = () =>
      new THREE.CylinderGeometry(P.half, P.half, P.slab, 96).translate(0, -P.slab / 2, 0);
    neutral(
      'slab-sides',
      () => slabSidesGeometry(roundOutline(P.half), P.slab, cutColors, layout.level ?? 1),
      cut,
      { cast: false, receive: true },
    );
    neutral('slab-top', () => onlyGroup(make(), 1), top, { cast: false, receive: true });
    if (P.border) {
      neutral(
        'border',
        () => ringGeometry(P.half - P.border.w, P.half, 0, P.border.h, 96),
        { color: hex(P.border.color) },
        { cast: true, receive: true },
      );
    }
  } else {
    const H = P.half;
    const make = () => new THREE.BoxGeometry(2 * H, P.slab, 2 * H).translate(0, -P.slab / 2, 0);
    neutral(
      'slab-sides',
      () => slabSidesGeometry(squareOutline(H), P.slab, cutColors, layout.level ?? 1),
      cut,
      { cast: false, receive: true },
    );
    neutral('slab-top', () => onlyGroup(make(), 2), top, { cast: false, receive: true });
    if (P.border) {
      const bw = P.border.w,
        bh = P.border.h;
      [
        [2 * H, bw, 0, H - bw / 2],
        [2 * H, bw, 0, -H + bw / 2],
        [bw, 2 * H - 2 * bw, H - bw / 2, 0],
        [bw, 2 * H - 2 * bw, -H + bw / 2, 0],
      ].forEach(([w, d, x, z], k) =>
        neutral(
          'border' + k,
          () => new THREE.BoxGeometry(w, bh, d).translate(x, bh / 2, z),
          { color: hex(P.border.color) },
          { cast: true, receive: true },
          [w, bh, d, x, z],
        ),
      );
    }
  }

  // The ground and the water.
  (layout.neutral ?? []).forEach((s, index) => {
    if (!has(s.element)) return;
    let color = hex(s.color);
    let dy = 0;
    if (s.water) {
      // Water stays where it is: lowered, it would sink under its own bank.
      const drop = s.drop ?? 0;
      if (s.kind === 'sheet' && !wet) return; // a waterfall without water is only its rocks
      if (!wet) {
        color = hex(s.dryColor ?? C.dryBed);
        dy = -drop;
      } else if (low) {
        color = hex(s.lowColor ?? C.waterLow);
        dy = s.kind === 'sheet' ? 0 : -drop / 2;
      }
    }
    if (s.onlyWet && !wet) return;
    // What only a garden in leaf shows (the moonlight a white tree catches).
    if (s.leafy && (opts.leafless ?? 0) >= 1) return;
    const isFlat = ['poly', 'disc', 'glow', 'halo', 'sheet'].includes(s.kind);
    const materialOf = (shapeColor, name) => ({
      color: shapeColor,
      ...(name ? { name } : {}),
      ...(s.lawn
        ? { textured: true, repeat: 1 / 9, tint: 'wilt', colorAlt: hex(s.dryColor ?? C.lawnDry) }
        : s.textured
          ? { textured: true, repeat: 1 / 9 }
          : {}),
      ...(s.opacity !== undefined ? { opacity: s.opacity } : {}),
      ...(s.emissive
        ? { emissive: hex(s.emissive), emissiveIntensity: s.emissiveIntensity ?? 1 }
        : {}),
      ...(s.kind === 'sheet' ? { doubleSided: true } : {}),
      ...(s.kind === 'glow' || s.kind === 'halo' ? { vertexColors: true, name: 'glow' } : {}),
      ...(s.paved
        ? { name: 'paving' }
        : s.masonry
          ? { name: 'masonry' }
          : s.sand
            ? { name: 'sand' }
            : {}),
    });
    const flags = {
      cast: s.cast ?? (!isFlat && !s.water),
      receive: s.receive ?? (s.kind !== 'glow' && s.kind !== 'halo'),
    };
    // Open water has depth: shallows along its bank, a deeper middle (waterLayers).
    if (s.water && wet && (s.kind === 'poly' || s.kind === 'disc') && s.opacity === undefined) {
      waterLayers(s, color, low).forEach((layer, k) => {
        const lifted =
          layer.shape.kind === 'disc'
            ? {
                ...layer.shape,
                at: [layer.shape.at[0], layer.shape.at[1] + 0.0015 * k, layer.shape.at[2]],
              }
            : { ...layer.shape, h: (layer.shape.h ?? 0.02) + 0.0015 * k };
        neutral(
          `s${index}-w${k}`,
          () => shapeGeometry(lifted, dy),
          materialOf(layer.color, layer.name),
          flags,
          [dy],
        );
      });
      return;
    }
    neutral(
      `s${index}`,
      () => shapeGeometry(s, dy),
      materialOf(color, s.water && wet && s.kind === 'sheet' ? 'pond-fall' : undefined),
      flags,
      [dy],
    );
  });

  // Models.
  const pick = (role, variant) => {
    const list = templates.get(role);
    return list ? list[variant % list.length] : null;
  };
  const place = (key, t, role, x, y, z, yawRad, scale, { leafless, dry, living, cast = true }) => {
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y + (t.entry.dy ?? 0), z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawRad),
      scale,
    );
    const mk = matrixKey(matrix);
    let shown = 0;
    t.meshes.forEach(({ mesh, matrix: local }, meshIndex) => {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((material, slot) => {
        if (leafless && sheds(material)) return;
        if (dry && !Array.isArray(mesh.material) && isWater(material)) return;
        shown += 1;
        emit(`t|${key}|${role}|${mk}|${meshIndex}|${slot}|${living ? 1 : 0}`, () => ({
          kind: 'model',
          part: `${t.id}|${meshIndex}|${slot}|${living ? 1 : 0}`,
          mesh,
          slot,
          material,
          placement: matrix.clone(),
          local: local.clone(),
          matrix: matrix.clone().multiply(local),
          living,
          cast,
          receive: true,
        }));
      });
    });
    return shown;
  };
  const trees = layout.items.filter((i) => /^tree\./.test(i.role));
  const bare = new Set(
    trees.filter(
      (_, k) => (k * 7) % trees.length < Math.round((opts.leafless ?? 0) * trees.length),
    ),
  );
  const waterDy = !wet ? -0.03 : low ? -0.015 : 0;
  layout.items.forEach((item, itemIndex) => {
    if (!has(item.element)) return;
    const t = pick(item.role, item.variant || 0);
    if (!t) return;
    if (item.role.startsWith('lily') && !wet) return;
    if (item.onlyWet && !wet) return;
    const living = LIVING_LEVEL.test(item.role);
    const key = 'item' + itemIndex;
    const stretch = item.stretch ?? [1, 1, 1];
    if (item.line) {
      const lineScale = fitScale(t, item.size, t.entry);
      const axis = t.entry.lengthAxis || (t.size.x >= t.size.z ? 'x' : 'z');
      const len = t.size[axis] * lineScale;
      const from = new THREE.Vector2(...item.line.from),
        to = new THREE.Vector2(...item.line.to);
      const dir = to.clone().sub(from);
      const total = dir.length();
      dir.normalize();
      let runs = [[0, total]];
      if (item.gap) {
        const gapC = new THREE.Vector2(...item.gap.at).sub(from).dot(dir);
        runs = [
          [0, gapC - item.gap.width / 2],
          [gapC + item.gap.width / 2, total],
        ];
      }
      const baseYaw = Math.atan2(-dir.y, dir.x) + (axis === 'z' ? Math.PI / 2 : 0);
      runs.forEach(([a, b], run) => {
        const L = b - a;
        if (L < len * 0.4) return;
        const n = Math.max(1, Math.round(L / len));
        const along = L / (n * len);
        for (let k = 0; k < n; k += 1) {
          const c = a + (k + 0.5) * (L / n);
          const scale = new THREE.Vector3(lineScale, lineScale * stretch[1], lineScale);
          if (axis === 'x') scale.x *= along;
          else scale.z *= along;
          place(
            `${key}-${run}-${k}`,
            t,
            item.role,
            from.x + dir.x * c,
            item.y ?? 0,
            from.y + dir.y * c,
            baseYaw + THREE.MathUtils.degToRad(t.entry.yaw ?? 0),
            scale,
            { leafless: false, dry: !wet, living },
          );
          if (!NO_SHADE.test(item.role)) {
            const band = (axis === 'x' ? t.size.z : t.size.x) * lineScale + 0.8;
            const [bx, by, bz] = [from.x + dir.x * c, (item.y ?? 0) + 0.004, from.y + dir.y * c];
            neutral(
              `${key}-${run}-${k}-shade`,
              () =>
                shadeBandGeometry(L / n, band)
                  .rotateY(-Math.atan2(dir.y, dir.x))
                  .translate(bx, by, bz),
              SHADE,
              { cast: false, receive: false },
              [L / n, band, bx, by, bz],
            );
          }
        }
      });
      return;
    }
    const s = fitScale(t, t.entry.fit || item.size, t.entry);
    const y = (item.y ?? 0) + (item.onWater ? waterDy : 0);
    const leafless =
      bare.has(item) || ((opts.leafless ?? 0) >= 1 && /^(flowers|roses)/.test(item.role));
    const shown = place(
      key,
      t,
      item.role,
      item.x,
      y,
      item.z,
      THREE.MathUtils.degToRad((item.yaw ?? 0) + (t.entry.yaw ?? 0)),
      new THREE.Vector3(s * stretch[0], s * stretch[1], s * stretch[2]),
      { leafless, dry: !wet, living },
    );
    if (shown > 0 && !NO_SHADE.test(item.role) && !item.onWater && item.shade !== false) {
      const r = shadeRadius(item.role, Math.max(t.size.x, t.size.z) * s);
      const at = [item.x, (item.y ?? 0) + 0.004, item.z];
      neutral(
        `${key}-shade`,
        () => glowGeometry(r, 20, SHADE_RINGS).translate(...at),
        SHADE,
        { cast: false, receive: false },
        [r, ...at],
      );
    }
  });

  // The ground cover: tufts and wild flowers on the lawns, pebbles and straw on the bare earth.
  const firstLawn = (layout.neutral ?? []).find((s) => s.lawn);
  const cover = coverOf(
    coverInputOf(layout),
    coverPalette(hex(firstLawn?.color ?? C.lawn), hex(P.top), layout.cover?.palette),
    { seed: layout.level ?? 1, ...(layout.cover?.scatter ?? {}) },
    layout.cover?.flowerKinds,
  );
  placeCover(cover, { has, leafless: (opts.leafless ?? 0) >= 1, place, dry: !wet });
}

/**
 * Places the cover of one stage. Grass and flowers live (they wilt, and sway in the wind);
 * flowers fade once the garden is bare; pebbles and straw stay as they are. Nothing of the
 * cover casts a shadow: too small to matter, and one pass less to draw.
 */
function placeCover(cover, { has, leafless, place, dry, skip = [] }) {
  cover.places.forEach((c, k) => {
    if (skip.includes(c.kind)) return;
    if (c.element !== null && !has(c.element)) return;
    if (c.until !== null && has(c.until)) return;
    const isFlower = c.kind === 'flower' || c.kind === 'bloom';
    if (isFlower && leafless) return;
    const list = cover.templates[c.kind];
    const t = list[c.variant % list.length];
    place(
      `cover${k}`,
      t,
      `cover.${c.kind}`,
      c.x,
      c.y,
      c.z,
      THREE.MathUtils.degToRad(c.yaw),
      new THREE.Vector3(c.scale, c.scale * (0.85 + ((k * 37) % 30) / 100), c.scale),
      { leafless: false, dry, living: c.kind !== 'pebble' && c.kind !== 'straw', cast: false },
    );
  });
}

/** A box geometry without the faces of one group (the top of the plot, which has its own colour). */
function withoutGroup(geometry, groupIndex) {
  const keep = geometry.groups.filter((_, i) => i !== groupIndex);
  return subsetOfGroups(geometry, keep);
}
function onlyGroup(geometry, groupIndex) {
  return subsetOfGroups(geometry, [geometry.groups[groupIndex]]);
}
function subsetOfGroups(geometry, groups) {
  const index = [];
  for (const g of groups)
    for (let i = g.start; i < g.start + g.count; i += 1) index.push(geometry.index.getX(i));
  const out = geometry.clone();
  out.setIndex(index);
  out.clearGroups();
  return out;
}

// ---------------------------------------------------------------------------------------------
// Every stage, then the pieces with their stages
// ---------------------------------------------------------------------------------------------

function collectAllStages() {
  const pieces = new Map();
  const stride = WATER_LEVELS * FOLIAGE_STAGES;
  // Level 1 keeps the picture builder's own ground; the gardens of levels 2 to 7 describe theirs.
  const collect = state.layout.version === 2 ? collectLevelStage : collectStage;
  for (let count = 0; count <= MAX_COUNT; count += 1) {
    for (let water = 0; water < WATER_LEVELS; water += 1) {
      for (let foliage = 0; foliage < FOLIAGE_STAGES; foliage += 1) {
        const combo = comboOf(water, foliage);
        collect({ count, water, foliage }, (key, spec) => {
          let piece = pieces.get(key);
          if (!piece) {
            piece = { key, spec: spec(), stages: new Uint8Array((MAX_COUNT + 1) * stride) };
            pieces.set(key, piece);
          }
          piece.stages[count * stride + combo] = 1;
        });
      }
    }
  }
  return [...pieces.values()].map((piece) => ({
    ...piece,
    items: encodeVisibility((count, combo) => piece.stages[count * stride + combo] === 1),
  }));
}

// ---------------------------------------------------------------------------------------------
// Materials and geometry
// ---------------------------------------------------------------------------------------------

/** An id for a texture: what it shows, so that two files with the same image share it. */
function textureId(texture) {
  if (typeof texture === 'string') return texture; // 'mottled', 'soil': drawn by this tool
  const image = texture.image;
  return image.currentSrc || image.src || pixelHash(pixelsOf(image, 32, false));
}

function pixelHash(bytes) {
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i += 1) h = Math.imul(h ^ bytes[i], 16777619) >>> 0;
  return 'pixels:' + h.toString(16);
}

/** One material of the app. Pieces whose materials have the same properties share it. */
function materialOf(spec) {
  if (spec.kind === 'neutral') {
    const m = spec.material;
    const material = {
      name:
        m.name ??
        (m.tint === 'wilt'
          ? 'lawn'
          : m.tint === 'dead'
            ? 'earth'
            : 'ground-' + m.color.toString(16).padStart(6, '0')),
      color: m.color,
      colorAlt: m.tint === 'wilt' ? (m.colorAlt ?? COLORS.lawnDry) : (m.colorAlt ?? null),
      tint: m.tint ?? null,
      texture: m.texture ?? (m.textured ? 'mottled' : null),
      uvScale: m.repeat ?? 1,
      alphaTest: 0,
      doubleSided: !!m.doubleSided,
      transparent: m.opacity !== undefined && m.opacity < 1,
      opacity: m.opacity ?? 1,
      emissive: m.emissive ?? 0,
      emissiveIntensity: m.emissiveIntensity ?? 0,
      vertexColors: !!m.vertexColors,
      wilts: false,
      cast: spec.cast,
      receive: spec.receive,
      ...(m.soil ? { soil: m.soil } : {}),
    };
    return { ...material, key: materialKey(material) };
  }
  const m = spec.material;
  const material = {
    name: m.name || 'material',
    color: m.color.getHex(),
    colorAlt: null,
    tint: null,
    texture: m.map ? m.map : null,
    uvScale: 1,
    alphaTest: m.alphaTest || 0,
    doubleSided: m.side === THREE.DoubleSide,
    transparent: !!m.transparent,
    opacity: m.opacity ?? 1,
    emissive: m.emissive ? m.emissive.getHex() : 0,
    emissiveIntensity: m.emissiveIntensity ?? 0,
    vertexColors: !!m.vertexColors,
    wilts: spec.living,
    cast: spec.cast,
    receive: spec.receive,
    ...(m.userData?.emissiveMap ? { emissiveMap: true } : {}),
    ...(m.userData?.drains ? { drains: true } : {}),
  };
  return { ...material, key: materialKey(material) };
}

function materialKey(m) {
  return JSON.stringify([
    m.name,
    m.color,
    m.colorAlt,
    m.tint,
    m.texture ? textureId(m.texture) : null,
    m.alphaTest,
    m.doubleSided,
    m.transparent,
    m.opacity,
    m.emissive,
    m.vertexColors,
    m.wilts,
    m.cast,
    m.receive,
    ...(m.emissiveMap ? ['emissiveMap'] : []),
    ...(m.drains ? ['drains'] : []),
    ...(m.soil ? ['soil', m.soil.furrows, ...m.soil.even] : []),
  ]);
}

/**
 * The triangles of one piece in the space `matrix` takes them to, with shared vertices welded
 * (the FBX loader gives three vertices per triangle). Positions, normals, uvs, colours, indices.
 */
function geometryOf(spec, material, matrix) {
  let geometry, start, count;
  if (spec.kind === 'neutral') {
    geometry = spec.make();
    if (!geometry.index) geometry = indexed(geometry);
    start = 0;
    count = geometry.index.count;
  } else {
    geometry = spec.mesh.geometry;
    if (!geometry.index) geometry = indexed(geometry);
    start = 0;
    count = geometry.index.count;
    if (Array.isArray(spec.mesh.material)) {
      const groups = geometry.groups.filter((g) => (g.materialIndex ?? 0) === spec.slot);
      const index = [];
      for (const g of groups)
        for (let i = g.start; i < g.start + g.count; i += 1) index.push(geometry.index.getX(i));
      geometry = geometry.clone();
      geometry.setIndex(index);
      count = index.length;
    }
  }
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix);
  const flip = matrix.determinant() < 0;
  const pos = geometry.attributes.position,
    nor = geometry.attributes.normal;
  const uv = geometry.attributes.uv,
    col = geometry.attributes.color;
  // A texture drawn by this tool ('mottled', 'soil') has no transform of its own.
  const texture =
    material.texture && typeof material.texture !== 'string' ? material.texture : null;
  if (texture) texture.updateMatrix();
  const welded = new Map();
  const remap = new Map();
  const out = { positions: [], normals: [], uvs: [], colors: [], indices: [] };
  const v = new THREE.Vector3(),
    n = new THREE.Vector3(),
    t = new THREE.Vector2();
  const vertex = (i) => {
    if (remap.has(i)) return remap.get(i);
    v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
    if (nor) n.fromBufferAttribute(nor, i).applyMatrix3(normalMatrix).normalize();
    else n.set(0, 1, 0);
    const attrs = [v.x, v.y, v.z, n.x, n.y, n.z];
    if (material.texture) {
      if (uv) t.fromBufferAttribute(uv, i);
      else t.set(0, 0);
      if (texture) t.applyMatrix3(texture.matrix);
      attrs.push(t.x * material.uvScale, t.y * material.uvScale);
    }
    if (material.vertexColors) {
      if (col)
        attrs.push(col.getX(i), col.getY(i), col.getZ(i), col.itemSize > 3 ? col.getW(i) : 1);
      else attrs.push(1, 1, 1, 1);
    }
    // Two vertices the same once quantised are one: positions to 1/10 mm, normals to 1/100.
    const key = attrs.map((a, k) => Math.round(a * (k < 3 ? 1e4 : k < 6 ? 100 : 1e4))).join(',');
    let index = welded.get(key);
    if (index === undefined) {
      index = out.positions.length / 3;
      welded.set(key, index);
      out.positions.push(attrs[0], attrs[1], attrs[2]);
      out.normals.push(attrs[3], attrs[4], attrs[5]);
      let k = 6;
      if (material.texture) {
        out.uvs.push(attrs[k], attrs[k + 1]);
        k += 2;
      }
      if (material.vertexColors)
        out.colors.push(attrs[k], attrs[k + 1], attrs[k + 2], attrs[k + 3]);
    }
    remap.set(i, index);
    return index;
  };
  for (let i = start; i < start + count; i += 3) {
    const a = vertex(geometry.index.getX(i)),
      b = vertex(geometry.index.getX(i + 1)),
      c = vertex(geometry.index.getX(i + 2));
    if (a === b || b === c || a === c) continue; // degenerate after welding
    if (flip) out.indices.push(a, c, b);
    else out.indices.push(a, b, c);
  }
  return out;
}

function indexed(geometry) {
  const g = geometry.clone();
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}

// ---------------------------------------------------------------------------------------------
// Textures: raw pixels, so that the phone never decodes an image
// ---------------------------------------------------------------------------------------------

/** The mottled texture of the earth and the lawn (garden.js mottled()), drawn the same way. */
function mottledCanvas() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, size, size);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i += 1) {
    const x = rnd() * size,
      y = rnd() * size,
      r = 5 + rnd() * 26;
    const light = rnd() > 0.5;
    for (const dx of [-size, 0, size])
      for (const dy of [-size, 0, size]) {
        const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, light ? 'rgba(255,255,255,0.16)' : 'rgba(110,110,110,0.13)');
        g.addColorStop(1, 'rgba(128,128,128,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
  }
  return canvas;
}

/**
 * The pixels of a texture, `size` x `size`, RGBA, first row at v = 0 (a data texture of three.js
 * with flipY false reads them so). An image loaded with flipY true has its top row at v = 1.
 */
function pixelsOf(image, size, flipY) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  if (flipY) {
    ctx.translate(0, size);
    ctx.scale(1, -1);
  }
  ctx.drawImage(image, 0, 0, size, size);
  return new Uint8Array(ctx.getImageData(0, 0, size, size).data.buffer);
}

// ---------------------------------------------------------------------------------------------
// The GLB
// ---------------------------------------------------------------------------------------------

const GL = {
  BYTE: 5120,
  UNSIGNED_BYTE: 5121,
  SHORT: 5122,
  UNSIGNED_SHORT: 5123,
  UNSIGNED_INT: 5125,
  FLOAT: 5126,
  ARRAY_BUFFER: 34962,
  ELEMENT_ARRAY_BUFFER: 34963,
};
/** A model part placed at least this many times is drawn by instancing; others are merged. */
const INSTANCING_MIN = 2;

function linear(hex) {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

const popcount = (m) => m.toString(2).replace(/0/g, '').length;
/** Pieces shown in the most water and foliage states first, then by the count they appear at. */
const byStages = (a, b) => {
  const ia = a.items[0],
    ib = b.items[0];
  return (
    popcount(ib.comboMask) - popcount(ia.comboMask) ||
    ib.comboMask - ia.comboMask ||
    ia.from - ib.from ||
    ib.until - ia.until
  );
};

async function bake(layout, pack, sourcePrefix) {
  source = sourcePrefix;
  const started = performance.now();
  await setup(layout, pack);
  const pieces = collectAllStages().filter((p) => p.items.length > 0);

  // Model parts placed several times are instanced; everything else is merged by material.
  const byPart = new Map();
  for (const piece of pieces) {
    if (piece.spec.kind !== 'model') continue;
    if (!byPart.has(piece.spec.part)) byPart.set(piece.spec.part, []);
    byPart.get(piece.spec.part).push(piece);
  }
  const instanced = [...byPart.values()].filter((list) => list.length >= INSTANCING_MIN);
  const instancedPieces = new Set(instanced.flat());
  const merged = new Map();
  for (const piece of pieces) {
    if (instancedPieces.has(piece)) continue;
    const material = materialOf(piece.spec);
    if (!merged.has(material.key)) merged.set(material.key, { material, pieces: [] });
    merged.get(material.key).pieces.push(piece);
  }

  // The meshes: geometry once, then instances (or one identity instance for a merged mesh).
  const meshes = [];
  for (const group of merged.values()) {
    group.pieces.sort(byStages);
    // A model placed once is merged where it stands (its world matrix); the plain shapes are made
    // in place already.
    const parts = group.pieces.map((piece) => ({
      piece,
      geometry: geometryOf(
        piece.spec,
        group.material,
        piece.spec.kind === 'model' ? piece.spec.matrix : new THREE.Matrix4(),
      ),
    }));
    meshes.push({ kind: 'merged', material: group.material, parts });
  }
  // The props: merged per material, each with its name, outside the stages.
  for (const prop of PROPS) {
    const template = await buildTemplate(
      { anchor: 'center', parts: prop.files.map((file) => ({ file })) },
      pack,
    );
    const byMaterial = new Map();
    template.meshes.forEach(({ mesh, matrix }) => {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((material, slot) => {
        const spec = {
          kind: 'model',
          mesh,
          slot,
          material,
          local: matrix,
          living: !isEarth(material),
          cast: true,
          receive: true,
        };
        let m = materialOf(spec);
        const color = prop.colors?.[m.name];
        if (color !== undefined) m = { ...m, color, key: materialKey({ ...m, color }) };
        if (!byMaterial.has(m.key)) byMaterial.set(m.key, { material: m, parts: [] });
        byMaterial.get(m.key).parts.push({ piece: null, geometry: geometryOf(spec, m, matrix) });
      });
    });
    for (const group of byMaterial.values())
      meshes.push({ kind: 'prop', prop: prop.name, material: group.material, parts: group.parts });
  }
  for (const list of instanced) {
    list.sort(byStages);
    const first = list[0].spec;
    const material = materialOf(first);
    meshes.push({
      kind: 'instanced',
      material,
      parts: [{ piece: null, geometry: geometryOf(first, material, first.local) }],
      instances: list.map((piece) => ({ placement: piece.spec.placement, items: piece.items })),
    });
  }

  // Textures used by the meshes, each once.
  const textures = [];
  const textureIndex = new Map();
  const textureFor = (texture) => {
    const id = textureId(texture);
    if (!textureIndex.has(id)) {
      let image, flipY, name, size;
      if (texture === 'soil') {
        // The grain of the real soil (lib/soil.mjs): its pixels are computed, not drawn.
        size = state.layout.soil?.textureSize ?? SOIL_DEFAULTS.textureSize;
        textures.push({ name: 'soil', size, pixels: soilTexture(size) });
        textureIndex.set(id, textures.length - 1);
        return textureIndex.get(id);
      }
      if (texture === 'mottled') {
        image = mottledCanvas();
        flipY = false;
        name = 'mottled';
        size = TEXTURE_SIZE.plain;
      } else {
        image = texture.image;
        flipY = texture.flipY;
        const src = image.currentSrc || image.src || '';
        name = src
          ? decodeURIComponent(src.split('/').pop())
          : (meshes.find((m) => m.material.texture === texture)?.material.name ?? 'texture');
        const cutout = meshes.some(
          (m) =>
            m.material.texture && textureId(m.material.texture) === id && m.material.alphaTest > 0,
        );
        // A palette texture (Kenney's colormap) is small already: kept at its size.
        size = Math.min(
          image.width,
          texture.userData?.bakeSize ?? (cutout ? TEXTURE_SIZE.cutout : TEXTURE_SIZE.plain),
        );
      }
      textures.push({ name, size, pixels: pixelsOf(image, size, flipY) });
      textureIndex.set(id, textures.length - 1);
    }
    return textureIndex.get(id);
  };

  const builder = new BinaryBuilder();
  const json = {
    asset: { version: '2.0', generator: 'Jannatuk tools/garden-3d/bake-scene.js' },
    extensionsUsed: ['KHR_mesh_quantization', 'EXT_mesh_gpu_instancing'],
    extensionsRequired: ['KHR_mesh_quantization'],
    scene: 0,
    scenes: [{ name: `garden-level-${layout.level ?? 1}`, nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    accessors: [],
    bufferViews: null,
    buffers: null,
    extras: {
      garden: {
        version: 2,
        textures: [],
        stages: { counts: MAX_COUNT + 1, water: WATER_LEVELS, foliage: FOLIAGE_STAGES },
        // A garden with a light of its own (the night garden): the app uses it instead of the day's.
        ...(layout.light ? { light: layout.light } : {}),
        // The look of the garden (garden-look.ts): its light shaped, its picture graded.
        ...(layout.look ? { look: lookOfLayout(layout.look) } : {}),
      },
    },
  };
  const accessor = (bufferView, componentType, count, type, extra = {}) => {
    json.accessors.push({ bufferView, componentType, count, type, ...extra });
    return json.accessors.length - 1;
  };

  const report = { triangles: { stored: 0, fullGarden: 0 }, instanced: 0, merged: 0, props: 0 };
  for (const mesh of meshes) {
    const m = mesh.material;
    const parts = mesh.parts;
    let extent = 0;
    for (const { geometry } of parts)
      for (const value of geometry.positions) extent = Math.max(extent, Math.abs(value));
    const scale = extent > 0 ? extent : 1;
    const vertexCount = parts.reduce((n, p) => n + p.geometry.positions.length / 3, 0);
    const indexCount = parts.reduce((n, p) => n + p.geometry.indices.length, 0);
    if (indexCount === 0) continue;
    report.triangles.stored += indexCount / 3;
    const big = vertexCount > 65535;
    const positions = new Int16Array(vertexCount * 4);
    const normals = new Int8Array(vertexCount * 4);
    const uvs = m.texture ? new Float32Array(vertexCount * 2) : null;
    const colors = m.vertexColors ? new Uint8Array(vertexCount * 4) : null;
    const indices = big ? new Uint32Array(indexCount) : new Uint16Array(indexCount);
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    const items = [];
    let vBase = 0,
      iBase = 0;
    for (const { piece, geometry } of parts) {
      const n = geometry.positions.length / 3;
      for (let k = 0; k < n; k += 1) {
        for (let a = 0; a < 3; a += 1) {
          const q = Math.round((geometry.positions[k * 3 + a] / scale) * 32767);
          positions[(vBase + k) * 4 + a] = q;
          min[a] = Math.min(min[a], q);
          max[a] = Math.max(max[a], q);
          normals[(vBase + k) * 4 + a] = Math.round(geometry.normals[k * 3 + a] * 127);
        }
        if (uvs) {
          uvs[(vBase + k) * 2] = geometry.uvs[k * 2];
          uvs[(vBase + k) * 2 + 1] = geometry.uvs[k * 2 + 1];
        }
        if (colors)
          for (let a = 0; a < 4; a += 1)
            colors[(vBase + k) * 4 + a] = Math.round(geometry.colors[k * 4 + a] * 255);
      }
      for (let k = 0; k < geometry.indices.length; k += 1)
        indices[iBase + k] = geometry.indices[k] + vBase;
      // A merged mesh: [first index, index count, from, until, combos] per piece.
      if (piece)
        for (const item of piece.items)
          items.push(iBase, geometry.indices.length, item.from, item.until, item.comboMask);
      vBase += n;
      iBase += geometry.indices.length;
    }
    const attributes = {
      POSITION: accessor(
        builder.add(positions, { byteStride: 8, target: GL.ARRAY_BUFFER }),
        GL.SHORT,
        vertexCount,
        'VEC3',
        {
          normalized: true,
          min: min.map((q) => q / 32767),
          max: max.map((q) => q / 32767),
        },
      ),
      NORMAL: accessor(
        builder.add(normals, { byteStride: 4, target: GL.ARRAY_BUFFER }),
        GL.BYTE,
        vertexCount,
        'VEC3',
        { normalized: true },
      ),
    };
    if (uvs)
      attributes.TEXCOORD_0 = accessor(
        builder.add(uvs, { target: GL.ARRAY_BUFFER }),
        GL.FLOAT,
        vertexCount,
        'VEC2',
      );
    if (colors)
      attributes.COLOR_0 = accessor(
        builder.add(colors, { target: GL.ARRAY_BUFFER }),
        GL.UNSIGNED_BYTE,
        vertexCount,
        'VEC4',
        { normalized: true },
      );
    const indexAccessor = accessor(
      builder.add(indices, { target: GL.ELEMENT_ARRAY_BUFFER }),
      big ? GL.UNSIGNED_INT : GL.UNSIGNED_SHORT,
      indexCount,
      'SCALAR',
    );

    json.materials.push({
      name: m.name,
      pbrMetallicRoughness: {
        baseColorFactor: [...linear(m.color), m.opacity],
        metallicFactor: 0,
        roughnessFactor: 1,
      },
      doubleSided: m.doubleSided,
      ...(m.alphaTest > 0
        ? { alphaMode: 'MASK', alphaCutoff: m.alphaTest }
        : m.transparent
          ? { alphaMode: 'BLEND' }
          : {}),
      extras: {
        color: m.color,
        colorAlt: m.colorAlt,
        tint: m.tint,
        texture: m.texture ? textureFor(m.texture) : null,
        alphaTest: m.alphaTest,
        doubleSided: m.doubleSided,
        transparent: m.transparent,
        opacity: m.opacity,
        emissive: m.emissive,
        emissiveIntensity: m.emissiveIntensity,
        vertexColors: m.vertexColors,
        wilts: m.wilts,
        ...(m.emissiveMap ? { emissiveMap: true } : {}),
        ...(m.drains ? { drains: true } : {}),
        // The real soil (lib/soil.mjs): the spacing of its furrows, the hue of their even tone.
        ...(m.soil ? { soil: m.soil } : {}),
      },
    });
    json.meshes.push({
      name: m.name,
      primitives: [
        { attributes, indices: indexAccessor, material: json.materials.length - 1, mode: 4 },
      ],
    });
    const node = {
      name: m.name,
      mesh: json.meshes.length - 1,
      extras: {
        kind: mesh.kind,
        positionScale: scale,
        castShadow: m.cast,
        receiveShadow: m.receive,
      },
    };
    if (mesh.kind === 'prop') {
      // Placed by the app (the sprout): no stage, its name instead.
      report.props += 1;
      node.name = `${mesh.prop}-${m.name}`;
      node.scale = [scale, scale, scale];
      node.extras.prop = mesh.prop;
      node.extras.items = [];
    } else if (mesh.kind === 'merged') {
      report.merged += 1;
      report.triangles.fullGarden += fullGardenTriangles(items);
      node.scale = [scale, scale, scale];
      node.extras.items = items;
    } else {
      report.instanced += 1;
      // EXT_mesh_gpu_instancing: one translation, rotation and scale per instance. The scale of
      // the quantised positions is in each instance's scale.
      const n = mesh.instances.length;
      const tr = new Float32Array(n * 3),
        ro = new Float32Array(n * 4),
        sc = new Float32Array(n * 3);
      const p = new THREE.Vector3(),
        q = new THREE.Quaternion(),
        s = new THREE.Vector3();
      const instanceItems = [];
      mesh.instances.forEach((instance, k) => {
        instance.placement.decompose(p, q, s);
        tr.set([p.x, p.y, p.z], k * 3);
        ro.set([q.x, q.y, q.z, q.w], k * 4);
        sc.set([s.x * scale, s.y * scale, s.z * scale], k * 3);
        for (const item of instance.items)
          instanceItems.push(k, item.from, item.until, item.comboMask);
      });
      // The geometry was baked with the part's place in its model: the instance only places it.
      report.triangles.fullGarden +=
        (indexCount / 3) *
        mesh.instances.filter((i) =>
          i.items.some((it) => it.until > MAX_COUNT && it.comboMask & (1 << comboOf(2, 0))),
        ).length;
      node.extensions = {
        EXT_mesh_gpu_instancing: {
          attributes: {
            TRANSLATION: accessor(builder.add(tr), GL.FLOAT, n, 'VEC3'),
            ROTATION: accessor(builder.add(ro), GL.FLOAT, n, 'VEC4'),
            SCALE: accessor(builder.add(sc), GL.FLOAT, n, 'VEC3'),
          },
        },
      };
      node.extras.instanceItems = instanceItems;
    }
    json.nodes.push(node);
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }
  for (const t of textures) {
    const bufferView = builder.add(t.pixels);
    json.extras.garden.textures.push({
      name: t.name,
      width: t.size,
      height: t.size,
      format: 'rgba8',
      bufferView,
    });
  }
  json.bufferViews = builder.bufferViews;
  const bin = builder.bytes();
  json.buffers = [{ byteLength: bin.length }];
  const glb = writeGlb(json, bin);

  let binary = '';
  for (let i = 0; i < glb.length; i += 0x8000)
    binary += String.fromCharCode(...glb.subarray(i, i + 0x8000));
  return {
    glb: btoa(binary),
    report: {
      bytes: glb.length,
      textureBytes: textures.reduce((n, t) => n + t.pixels.length, 0),
      nodes: json.nodes.length,
      ...report,
      pieces: pieces.length,
      textures: textures.map((t) => `${t.name} ${t.size}`),
      seconds: Math.round((performance.now() - started) / 100) / 10,
    },
  };
}

/** Triangles a merged mesh draws for the full garden with flowing water and full leaf. */
function fullGardenTriangles(items) {
  let n = 0;
  const combo = comboOf(2, 0);
  for (let i = 0; i < items.length; i += 5) {
    if (items[i + 2] <= MAX_COUNT && items[i + 3] > MAX_COUNT && (items[i + 4] >> combo) & 1)
      n += items[i + 1] / 3;
  }
  return n;
}

window.bake = bake;
window.ready = true;
