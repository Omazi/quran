// Trial only: GLB (one mesh, one primitive, POSITION/NORMAL/TEXCOORD_0, one image) -> simplified
// GLB, with an optional replacement image. meshoptimizer (MIT).
// usage: node decimate.mjs in.glb out.glb maxTriangles [image.jpg]
import fs from 'node:fs';
import { MeshoptSimplifier as S } from '/home/claude/quran/node_modules/meshoptimizer/index.js';

const [input, output, maxTris, imagePath, errorArg] = process.argv.slice(2);
const maxError = errorArg ? Number(errorArg) : 0.02;
const buf = fs.readFileSync(input);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
const binStart = 20 + jsonLen + 8;
const bin = buf.subarray(binStart);
const prim = json.meshes[0].primitives[0];
const read = (index, Type, comps) => {
  const a = json.accessors[index];
  const v = json.bufferViews[a.bufferView];
  const off = (v.byteOffset || 0) + (a.byteOffset || 0);
  const n = a.count * comps;
  const out = new Type(n);
  const src = new Type(
    bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + n * Type.BYTES_PER_ELEMENT),
  );
  out.set(src);
  return out;
};
const ia = json.accessors[prim.indices];
const IndexType = ia.componentType === 5125 ? Uint32Array : Uint16Array;
let indices = Uint32Array.from(read(prim.indices, IndexType, 1));
const pos = read(prim.attributes.POSITION, Float32Array, 3);
const nor = read(prim.attributes.NORMAL, Float32Array, 3);
const uv = read(prim.attributes.TEXCOORD_0, Float32Array, 2);
// Weld: vertices with the same position and UV (to 1e-5) become one; their normals are averaged.
{
  const key = new Map();
  const remapW = new Uint32Array(pos.length / 3);
  const sumN = [];
  let m = 0;
  for (let v = 0; v < remapW.length; v += 1) {
    const k = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], uv[v * 2], uv[v * 2 + 1]]
      .map((x) => Math.round(x * 1e5))
      .join(',');
    let r = key.get(k);
    if (r === undefined) {
      r = m++;
      key.set(k, r);
      pos.copyWithin(r * 3, v * 3, v * 3 + 3);
      uv.copyWithin(r * 2, v * 2, v * 2 + 2);
      sumN[r] = [0, 0, 0];
    }
    sumN[r][0] += nor[v * 3];
    sumN[r][1] += nor[v * 3 + 1];
    sumN[r][2] += nor[v * 3 + 2];
    remapW[v] = r;
  }
  for (let r = 0; r < m; r += 1) {
    const [x, y, z] = sumN[r];
    const l = Math.hypot(x, y, z) || 1;
    nor[r * 3] = x / l;
    nor[r * 3 + 1] = y / l;
    nor[r * 3 + 2] = z / l;
  }
  for (let i = 0; i < indices.length; i += 1) indices[i] = remapW[indices[i]];
  console.log(`welded ${remapW.length} -> ${m} vertices`);
  globalThis.__welded = m;
}
const before = indices.length / 3;
await S.ready;
if (before > Number(maxTris)) {
  const [out, err] = S.simplify(
    indices,
    pos.subarray(0, globalThis.__welded * 3),
    3,
    Number(maxTris) * 3,
    maxError,
    [],
  );
  indices = out;
  console.log(`simplified ${before} -> ${indices.length / 3} triangles (error ${err.toFixed(4)})`);
} else console.log(`kept ${before} triangles`);
// Compact the vertices.
const remap = new Int32Array(pos.length / 3).fill(-1);
let n = 0;
for (let i = 0; i < indices.length; i += 1) if (remap[indices[i]] < 0) remap[indices[i]] = n++;
const P = new Float32Array(n * 3),
  N = new Float32Array(n * 3),
  T = new Float32Array(n * 2);
for (let v = 0; v < remap.length; v += 1) {
  const r = remap[v];
  if (r < 0) continue;
  P.set(pos.subarray(v * 3, v * 3 + 3), r * 3);
  N.set(nor.subarray(v * 3, v * 3 + 3), r * 3);
  T.set(uv.subarray(v * 2, v * 2 + 2), r * 2);
}
const I = new Uint32Array(indices.length);
for (let i = 0; i < indices.length; i += 1) I[i] = remap[indices[i]];
// Image bytes.
const imgView = json.bufferViews[json.images[0].bufferView];
const image = imagePath
  ? fs.readFileSync(imagePath)
  : Buffer.from(
      bin.subarray(imgView.byteOffset || 0, (imgView.byteOffset || 0) + imgView.byteLength),
    );
// Write.
const parts = [];
let offset = 0;
const views = [];
const add = (bytes, target) => {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  views.push({
    buffer: 0,
    byteOffset: offset,
    byteLength: b.length,
    ...(target ? { target } : {}),
  });
  parts.push(b);
  offset += b.length;
  const pad = (4 - (offset % 4)) % 4;
  if (pad) {
    parts.push(Buffer.alloc(pad));
    offset += pad;
  }
  return views.length - 1;
};
const min = [Infinity, Infinity, Infinity],
  max = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < n; i += 1)
  for (let k = 0; k < 3; k += 1) {
    min[k] = Math.min(min[k], P[i * 3 + k]);
    max[k] = Math.max(max[k], P[i * 3 + k]);
  }
const vP = add(P, 34962),
  vN = add(N, 34962),
  vT = add(T, 34962),
  vI = add(I, 34963),
  vImg = add(image);
const out = {
  asset: { version: '2.0', generator: 'hf-trial decimate (meshoptimizer)' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [
    {
      primitives: [
        { attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 },
      ],
    },
  ],
  materials: [{ ...json.materials[0], name: json.materials[0].name || 'hf' }],
  textures: [{ sampler: 0, source: 0 }],
  samplers: json.samplers || [{}],
  images: [
    {
      mimeType: imagePath && imagePath.endsWith('.png') ? 'image/png' : 'image/jpeg',
      bufferView: vImg,
    },
  ],
  accessors: [
    { bufferView: vP, componentType: 5126, count: n, type: 'VEC3', min, max },
    { bufferView: vN, componentType: 5126, count: n, type: 'VEC3' },
    { bufferView: vT, componentType: 5126, count: n, type: 'VEC2' },
    { bufferView: vI, componentType: 5125, count: I.length, type: 'SCALAR' },
  ],
  bufferViews: views,
  buffers: [{ byteLength: offset }],
};
let js = Buffer.from(JSON.stringify(out), 'utf8');
js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const binAll = Buffer.concat(parts);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + js.length + 8 + binAll.length, 8);
const c1 = Buffer.alloc(8);
c1.writeUInt32LE(js.length, 0);
c1.writeUInt32LE(0x4e4f534a, 4);
const c2 = Buffer.alloc(8);
c2.writeUInt32LE(binAll.length, 0);
c2.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(output, Buffer.concat([header, c1, js, c2, binAll]));
console.log(
  `written ${output}: ${I.length / 3} triangles, ${n} vertices, ${(offset / 1024).toFixed(0)} KB`,
);
