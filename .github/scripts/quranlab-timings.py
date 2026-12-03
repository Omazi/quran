"""Converts the QuranLab word timings (parquet) into the app's compact timing files (D102, format 1).

    python3 quranlab-timings.py <raw quranlab folder> <repo root>

Output: assets/recitation-timings/<reciter>/<SSS>.json, the same shape as tools/recitation-timings:
{"format":1,"reciter":..,"surah":..,"verses":[[first word, last word, gap, length, ...], ...]},
words counted from 1, `lastWord` included, gap = ms since the end of the run before (or since the
start of the recording), length = ms. QuranLab gives word_start (from 0) and word_end (the word after
the last one) and start_ms / end_ms from the start of the verse recording.

Runs that go back in words, start before the end of the run before, or end before they start are
left out and counted, as tools/recitation-timings does. Prints a report of the differences from the
app's Uthmani text (assets/data/verses/uthmani.json, words split on spaces).
"""

import json
import sys
from pathlib import Path

import pyarrow.parquet as pq

# QuranLab folder -> app reciter id (src/domain/audio/reciters.ts) and the EveryAyah folder.
RECITERS = {
    "maher-al-muaiqly": ("maher-al-muaiqly", "MaherAlMuaiqly128kbps"),
    "saad-al-ghamdi": ("saad-al-ghamdi", "Ghamadi_40kbps"),
    "yasser-al-dosari": ("yasser-ad-dosari", "Yasser_Ad-Dussary_128kbps"),
}


def compact(segments):
    groups, left = [], 0
    previous_end, previous_last = 0, 0
    for seg in segments or []:
        first, last = seg["word_start"] + 1, seg["word_end"]
        start, end = seg["start_ms"], seg["end_ms"]
        if not (first > previous_last and last >= first and start >= previous_end and end >= start):
            left += 1
            continue
        groups += [first, last, start - previous_end, end - start]
        previous_end, previous_last = end, last
    return groups, left


def main(raw: Path, root: Path) -> None:
    structure = json.loads((root / "assets/data/structure.json").read_text(encoding="utf-8"))
    counts = [s["verseCount"] for s in structure["surahs"]]
    uthmani = json.loads((root / "assets/data/verses/uthmani.json").read_text(encoding="utf-8"))
    for folder, (reciter, everyayah) in RECITERS.items():
        table = pq.read_table(raw / "files" / folder / "train-00000-of-00001.parquet")
        rows = table.to_pylist()
        by_key = {r["verse_key"]: r for r in rows}
        stats = dict(left=0, untimed=0, more=0, fewer=0, folder_ok=0, missing=0, words_not_covered=0)
        examples = {"more": [], "fewer": [], "untimed": []}
        out = root / "assets/recitation-timings" / reciter
        out.mkdir(parents=True, exist_ok=True)
        for surah, count in enumerate(counts, start=1):
            verses = []
            for ayah in range(1, count + 1):
                row = by_key.get(f"{surah}:{ayah}")
                if row is None:
                    stats["missing"] += 1
                    verses.append([])
                    continue
                if f"/{everyayah}/" in row["audio_url"]:
                    stats["folder_ok"] += 1
                groups, left = compact(row["segments"])
                stats["left"] += left
                shown = len(uthmani[str(surah)][ayah - 1].split(" "))
                if not groups:
                    stats["untimed"] += 1
                    examples["untimed"].append(f"{surah}:{ayah}")
                else:
                    last_word = groups[-3]
                    if last_word > shown:
                        stats["more"] += 1
                        examples["more"].append(f"{surah}:{ayah} timed {last_word} words, text {shown}")
                    elif last_word < shown:
                        stats["fewer"] += 1
                        examples["fewer"].append(f"{surah}:{ayah} timed {last_word} words, text {shown}")
                verses.append(groups)
            text = json.dumps({"format": 1, "reciter": reciter, "surah": surah, "verses": verses}, separators=(",", ":"))
            (out / f"{surah:03d}.json").write_text(text, encoding="utf-8")
        print(f"{reciter} (QuranLab {folder}, EveryAyah {everyayah}): rows {len(rows)}, rows whose audio_url uses the folder "
              f"{stats['folder_ok']}, missing verses {stats['missing']}, runs left out {stats['left']}, verses without timings "
              f"{stats['untimed']}, verses timing MORE words than the app's Uthmani text {stats['more']}, FEWER {stats['fewer']}")
        for name, items in examples.items():
            if items:
                print(f"  {name}: {len(items)} verses, first ones: {items[:12]}")


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
