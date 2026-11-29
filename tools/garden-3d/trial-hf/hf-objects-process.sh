#!/bin/bash
# usage: process2.sh idx url : download, 512 px texture, welded, <= budget triangles, into the source packs
set -e
cd /home/claude/gen/hf-v2; mkdir -p raw
idx=$1; url=$2
read _ lvl name _ < <(awk -v i=$idx '$1==i' jobs.txt)
case $name in lantern|lamp) t=3500;; fountain|bridge|gate|arbor) t=5000;; *) t=10000;; esac
out=/home/claude/gen/garden3d/packs/hf-objects/level-$lvl/$name.glb
curl -sS -o raw/$idx.glb "$url"
python3 -I /home/claude/gen/hf-trial/scripts/texture.py raw/$idx.glb raw/$idx.jpg 512 >/dev/null
r=$(node /home/claude/gen/hf-trial/scripts/decimate.mjs raw/$idx.glb $out $t raw/$idx.jpg 0.1 | tail -1)
echo "L$lvl $name: ${r#written $out: }"
rm -f raw/$idx.glb raw/$idx.jpg
