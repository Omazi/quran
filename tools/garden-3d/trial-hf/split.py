"""Trial only: keep the triangles of a one-texture GLB whose texel (at the triangle's UV centroid) is
not green: what the tree would be once its leaves fall. usage: split.py in.glb out.glb"""
import io, json, struct, sys
import numpy as np
from PIL import Image
src, dst = sys.argv[1:3]
b = open(src, "rb").read(); L = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + L]); B = 20 + L + 8
def acc(i, dt, c):
    a = j["accessors"][i]; v = j["bufferViews"][a["bufferView"]]; o = B + v.get("byteOffset", 0) + a.get("byteOffset", 0)
    return np.frombuffer(b, dtype=dt, count=a["count"] * c, offset=o).reshape(-1, c) if c > 1 else np.frombuffer(b, dtype=dt, count=a["count"], offset=o)
p = j["meshes"][0]["primitives"][0]
idx = acc(p["indices"], np.uint32, 1).reshape(-1, 3); uv = acc(p["attributes"]["TEXCOORD_0"], np.float32, 2)
v = j["bufferViews"][j["images"][0]["bufferView"]]; o = B + v.get("byteOffset", 0)
im = np.asarray(Image.open(io.BytesIO(b[o:o + v["byteLength"]])).convert("HSV"))
c = uv[idx].mean(axis=1); H, W = im.shape[:2]
px = im[np.clip((c[:, 1] * H).astype(int), 0, H - 1), np.clip((c[:, 0] * W).astype(int), 0, W - 1)]
hue = px[:, 0].astype(float) * 360 / 255; sat = px[:, 1].astype(int)
leaf = (hue > 50) & (hue < 170) & (sat > 40)
print(f"triangles {len(idx)}: leaves {leaf.sum()}, trunk and rest {(~leaf).sum()}")
keep = idx[~leaf].astype(np.uint32)
ia = j["accessors"][p["indices"]]; iv = j["bufferViews"][ia["bufferView"]]
start = B + iv.get("byteOffset", 0)
nb = bytearray(b); nb[start:start + keep.nbytes] = keep.tobytes()
ia["count"] = int(keep.size)
js = json.dumps(j).encode(); js += b" " * ((4 - len(js) % 4) % 4)
binc = bytes(nb[B:])
out = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(binc)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(binc), 0x004E4942) + binc
open(dst, "wb").write(out)
