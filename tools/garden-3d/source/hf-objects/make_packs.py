"""Writes, for each level, its pack.json with the Higgsfield objects of mapping.json in place of their
kit models (a copy: the level's own pack is not changed). The layout stays the level's.

usage: python3 -I tools/garden-3d/source/hf-objects/make_packs.py <out-folder>
then:  bake with --pack <out-folder>/level-N.json (the source folder must hold packs/hf-objects/).
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE = os.path.dirname(HERE)


def main(out):
    mapping = json.load(open(os.path.join(HERE, "mapping.json"), encoding="utf-8"))
    os.makedirs(out, exist_ok=True)
    for level, roles in mapping["levels"].items():
        folder = SOURCE if level == "1" else os.path.join(SOURCE, f"level-{level}")
        pack = json.load(open(os.path.join(folder, "pack.json"), encoding="utf-8"))
        layout = json.load(open(os.path.join(folder, "layout.json"), encoding="utf-8"))
        pack["configs"]["hf"] = {"textureSize": mapping["textureSize"]}
        # The night garden's lamps glow in proportion to their own colours, as the kit lamp did.
        pack["configs"]["hf-glow"] = {"textureSize": mapping["textureSize"],
                                      "materials": {"hf": {"emissive": "#ffc46b", "emissiveIntensity": 0.9, "emissiveMap": True}}}
        for role, spec in roles.items():
            entry = {"file": f"packs/hf-objects/level-{level}/{spec['model']}.glb", "cfg": "hf-glow" if spec.get("glow") else "hf"}
            size = next((i["size"] for i in layout["items"] if i["role"] == role and "size" in i), None)
            if spec.get("fit") == "w" and size and "w" in size:
                entry["fit"] = {"w": size["w"]}  # as wide as the kit model was, whatever its height
            if role == "gate" and size:
                entry["fit"] = size
            pack["roles"][role] = [entry]
        pack["id"] = f"{pack.get('id', 'pack')}+hf-objects"
        with open(os.path.join(out, f"level-{level}.json"), "w", encoding="utf-8") as f:
            json.dump(pack, f, indent=1)
        print("written", os.path.join(out, f"level-{level}.json"))


if __name__ == "__main__":
    main(sys.argv[1])
