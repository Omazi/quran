"""Trial only: extract the image of a one-image GLB, resized to <= N px, as JPEG. usage: texture.py in.glb out.jpg N"""
import io, json, struct, sys
from PIL import Image
src, dst, size = sys.argv[1], sys.argv[2], int(sys.argv[3])
b = open(src, "rb").read()
L = struct.unpack("<I", b[12:16])[0]
j = json.loads(b[20:20 + L])
v = j["bufferViews"][j["images"][0]["bufferView"]]
o = 20 + L + 8 + v.get("byteOffset", 0)
im = Image.open(io.BytesIO(b[o:o + v["byteLength"]])).convert("RGB")
im.thumbnail((size, size), Image.LANCZOS)
im.save(dst, "JPEG", quality=90)
print(dst, im.size)
