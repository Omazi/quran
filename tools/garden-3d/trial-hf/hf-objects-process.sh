#!/bin/bash
# usage: process.sh idx url  -> downloads the GLB, 512 px texture, <=10k triangles, into the source packs
set -e
cd /home/claude/gen/hf-objects
idx=$1; url=$2
read lvl name < <(python3 -c "import json;i=json.load(open('items.json'))['items'][$idx];print(i[0],i[1])")
out=/home/claude/gen/garden3d/packs/hf-objects/level-${lvl#l}/$name.glb
[ -f "$out" ] && { echo "have $out"; exit 0; }
mkdir -p $(dirname $out)
curl -sS -o raw/$idx.glb "$url"
python3 -I /home/claude/gen/hf-trial/scripts/texture.py raw/$idx.glb raw/$idx.jpg 512 >/dev/null
case $name in lantern|lamp) t=4000;; *) t=10000;; esac
node /home/claude/gen/hf-trial/scripts/decimate.mjs raw/$idx.glb $out $t raw/$idx.jpg | tail -1
rm -f raw/$idx.glb raw/$idx.jpg
