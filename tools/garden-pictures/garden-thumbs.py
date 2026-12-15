"""
The thumbnails of the level gardens, shipped with the app (D163): a small set of pictures for each
level 2 to 7, so that a friend's card, a badge and "Mes jardins" draw the garden of its level in
its state without downloading the pack of that level (25 to 37 MB).

    python3 -I tools/garden-pictures/garden-thumbs.py [--source dist/garden-art] [--work DIR]
    python3 -I tools/garden-pictures/garden-thumbs.py --verify

For each level, the pack is read from --source (dist/garden-art/level-N.gardenpack) when it is
there, else downloaded from the first address of src/data/garden-art/garden-art.json into --work,
checked against its size and SHA-256, read, then deleted: one pack on the disk at a time.

What is kept of a pack (src/features/gardens/garden-thumbs-config.json, read by the app too):
  - the sampled steps COUNTS (hizb completed); the app draws the nearest one;
  - at each step, the four leaf states (hNN-f0 to hNN-f3: full leaf, dull, half bare, bare),
    because a thirsty friend must look thirsty on their card;
  - at each step but the bare earth, the two waters (hNN-w1 still, hNN-w2 flowing), laid over
    the dry picture as in the full set. The water of full leaf (hNN-f0-wL) serves every leaf
    state: the four differ by about one per cent of a channel (measured on level 3, D163).
Each picture is reduced to WIDTH pixels (the friend's card is 250 points wide: 2 pixels a point)
and written in WebP at QUALITY.

Writes assets/images/garden/thumbs/level-N/*.webp and src/features/gardens/garden-thumbs.generated.ts
(a static require for each picture: Metro needs them written out). --verify fails when a picture
of the table or of a level, a leaf state or a sampled step is missing. Needs Pillow, like
pixels.py (a tool of the person who regenerates, not a dependency of the app).
"""

import argparse
import hashlib
import io
import json
import os
import struct
import sys
import tempfile
import urllib.request

TOOL = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(TOOL))
MANIFEST = os.path.join(REPO, "src", "data", "garden-art", "garden-art.json")
CONFIG = os.path.join(REPO, "src", "features", "gardens", "garden-thumbs-config.json")
OUT = os.path.join(REPO, "assets", "images", "garden", "thumbs")
TABLE = os.path.join(REPO, "src", "features", "gardens", "garden-thumbs.generated.ts")
SOURCE_SIZE = (1170, 816)


def config():
    with open(CONFIG, encoding="utf-8") as file:
        return json.load(file)


def names(counts):
    """The file names of a level's set: every leaf state of every step, the waters past the bare earth."""
    base = [f"h{count:02d}-f{leaf}" for count in counts for leaf in range(4)]
    water = [f"h{count:02d}-w{level}" for count in counts if count > 0 for level in (1, 2)]
    return base, water


def read_pack(path, entry):
    from PIL import Image  # only to write: --verify needs no Pillow

    with open(path, "rb") as file:
        data = file.read()
    if len(data) != entry["bytes"] or hashlib.sha256(data).hexdigest() != entry["sha256"]:
        raise SystemExit(f"{path}: not the pack of the manifest")
    if data[:8] != b"JGARDEN1":
        raise SystemExit(f"{path}: not a garden pack")
    length = struct.unpack("<I", data[8:12])[0]
    header = json.loads(data[12 : 12 + length].decode("ascii"))
    start = 12 + length
    files = {item["path"]: item for item in header["files"]}

    def picture(name):
        item = files[name]
        image = Image.open(io.BytesIO(data[start + item["offset"] : start + item["offset"] + item["length"]]))
        image.load()
        if image.size != SOURCE_SIZE:
            raise SystemExit(f"{path}: {name} is {image.size}, not {SOURCE_SIZE}")
        return image

    return picture


def pack_of(level, entry, source, work):
    """The path of the level's pack, and whether it was downloaded (then deleted after use)."""
    local = os.path.join(source, entry["file"]) if source else None
    if local and os.path.exists(local):
        return local, False
    path = os.path.join(work, entry["file"])
    with urllib.request.urlopen(entry["urls"][0]) as response, open(path, "wb") as file:
        while True:
            chunk = response.read(1 << 20)
            if not chunk:
                break
            file.write(chunk)
    return path, True


def write_level(level, picture, settings):
    from PIL import Image

    width, quality = settings["width"], settings["quality"]
    height = round(SOURCE_SIZE[1] * width / SOURCE_SIZE[0])
    folder = os.path.join(OUT, f"level-{level}")
    os.makedirs(folder, exist_ok=True)
    for old in os.listdir(folder):
        if old.endswith(".webp"):
            os.remove(os.path.join(folder, old))
    written = 0
    for count in settings["counts"]:
        for leaf in range(4):
            image = picture(f"base/h{count:02d}-f{leaf}.webp").resize((width, height), Image.LANCZOS)
            path = os.path.join(folder, f"h{count:02d}-f{leaf}.webp")
            image.save(path, "WEBP", quality=quality, method=6)
            written += os.path.getsize(path)
        if count == 0:
            continue
        for water in (1, 2):
            image = picture(f"water/h{count:02d}-f0-w{water}.webp").resize((width, height), Image.LANCZOS)
            path = os.path.join(folder, f"h{count:02d}-w{water}.webp")
            image.save(path, "WEBP", quality=quality, method=6)
            written += os.path.getsize(path)
    return written


def table(settings):
    base, water = names(settings["counts"])
    lines = [
        "/* generated by tools/garden-pictures/garden-thumbs.py: do not edit by hand. */",
        "/**",
        " * The thumbnails of the level gardens 2 to 7, shipped with the app (D163): every leaf state of",
        " * each sampled step, and its two waters. Metro needs each require written out.",
        " */",
        "",
        "/** What `require` gives for an image: an asset number. */",
        "type PictureAsset = number;",
        "",
        "export interface ThumbnailAssets {",
        "  /** `hNN-fF`: the dry garden of the step NN, leaf state F. */",
        "  readonly base: Readonly<Record<string, PictureAsset>>;",
        "  /** `hNN-wL`: its water, still (1) or flowing (2). */",
        "  readonly water: Readonly<Record<string, PictureAsset>>;",
        "}",
        "",
        "export const GARDEN_THUMB_ASSETS: Readonly<Record<number, ThumbnailAssets>> = {",
    ]
    for level in settings["levels"]:
        path = f"../../../assets/images/garden/thumbs/level-{level}"
        lines.append(f"  {level}: {{")
        lines.append("    base: {")
        lines += [f"      '{name}': require('{path}/{name}.webp')," for name in base]
        lines.append("    },")
        lines.append("    water: {")
        lines += [f"      '{name}': require('{path}/{name}.webp')," for name in water]
        lines.append("    },")
        lines.append("  },")
    lines.append("};")
    return "\n".join(lines) + "\n"


def verify(settings):
    """The missing pictures: of a level, a leaf state or a sampled step, or of the table."""
    base, water = names(settings["counts"])
    missing = []
    for level in settings["levels"]:
        for name in base + water:
            if not os.path.exists(os.path.join(OUT, f"level-{level}", f"{name}.webp")):
                missing.append(f"level-{level}/{name}.webp")
    if not os.path.exists(TABLE) or open(TABLE, encoding="utf-8").read() != table(settings):
        missing.append(os.path.relpath(TABLE, REPO))
    return missing


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", default=os.path.join(REPO, "dist", "garden-art"))
    parser.add_argument("--work", default=None, help="where a downloaded pack waits (deleted after use)")
    parser.add_argument("--verify", action="store_true")
    args = parser.parse_args()
    settings = config()
    if args.verify:
        missing = verify(settings)
        for name in missing:
            print(f"missing: {name}")
        return 1 if missing else 0
    with open(MANIFEST, encoding="utf-8") as file:
        manifest = json.load(file)
    work = args.work or tempfile.mkdtemp(prefix="garden-thumbs-")
    total = 0
    for level in settings["levels"]:
        entry = manifest["levels"][str(level)]
        path, downloaded = pack_of(level, entry, args.source, work)
        try:
            written = write_level(level, read_pack(path, entry), settings)
        finally:
            if downloaded:
                os.remove(path)
        total += written
        print(f"level {level}: {written} bytes", flush=True)
    with open(TABLE, "w", encoding="utf-8") as file:
        file.write(table(settings))
    print(f"all levels: {total} bytes; wrote {os.path.relpath(TABLE, REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
