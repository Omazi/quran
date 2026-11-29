"""The pack of a level with the Higgsfield objects of mapping.json in place of their kit models: what
the shipped gardens are baked from (owner, 28 November 2026). The level's own pack.json (the kits
alone) and its layout are not changed.

bake.py uses `pack_of` by default. To look at the packs themselves:

usage: python3 -I tools/garden-3d/source/hf-objects/make_packs.py <out-folder>

The source folder of the bake must hold packs/hf-objects/ (the GLB files, outside the repository).
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.dirname(HERE)


def read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def pack_of(level, pack=None, layout=None):
    """The level's pack with its Higgsfield objects. `pack` and `layout` default to the level's own."""
    mapping = read_json(os.path.join(HERE, "mapping.json"))
    folder = SOURCE if str(level) == "1" else os.path.join(SOURCE, f"level-{level}")
    pack = pack if pack is not None else read_json(os.path.join(folder, "pack.json"))
    layout = layout if layout is not None else read_json(os.path.join(folder, "layout.json"))
    for role, spec in mapping["levels"].get(str(level), {}).items():
        # One config per kind of object: its texture size (a lantern is a few pixels wide: 128),
        # the glow of the night garden's lamps (in proportion to their own colours, as the kit
        # lamp did), the water painted on a fountain (one piece: the app drains it in a drought).
        texture = spec.get("textureSize", mapping["textureSize"])
        cfg = "hf" + ("-glow" if spec.get("glow") else "") + ("-water" if spec.get("water") else "") + f"-{texture}"
        material = {}
        if spec.get("glow"):
            material.update({"emissive": "#ffc46b", "emissiveIntensity": 0.9, "emissiveMap": True})
        if spec.get("water"):
            material["drains"] = True
        pack["configs"][cfg] = {"textureSize": texture, **({"materials": {"hf": material}} if material else {})}
        entry = {"file": f"packs/hf-objects/level-{level}/{spec['model']}.glb", "cfg": cfg}
        size = next((i["size"] for i in layout["items"] if i["role"] == role and "size" in i), None)
        if spec.get("fit") == "w" and size and "w" in size:
            entry["fit"] = {"w": size["w"]}  # as wide as the kit model was, whatever its height
            if "hmax" in spec:  # unless it would leave the frame of the pictures (level 1's dome)
                entry["fit"]["hmax"] = spec["hmax"]
        if role == "gate" and size:
            entry["fit"] = size
        pack["roles"][role] = [entry]
    pack["id"] = f"{pack.get('id', 'pack')}+hf-objects"
    return pack


def main(out):
    os.makedirs(out, exist_ok=True)
    for level in read_json(os.path.join(HERE, "mapping.json"))["levels"]:
        path = os.path.join(out, f"level-{level}.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(pack_of(level), f, indent=1)
        print("written", path)


if __name__ == "__main__":
    main(sys.argv[1])
