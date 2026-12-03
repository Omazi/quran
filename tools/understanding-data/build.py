"""Turns the sources of « Comprendre » (D99) into small files, one per surah and per edition, that
the app loads on demand (src/data/understanding).

    python3 -I tools/understanding-data/build.py quranenc  <folder> --edition rashid-fr --version <v>
    python3 -I tools/understanding-data/build.py tafsir-center <quran.db>
    python3 -I tools/understanding-data/build.py index

`quranenc`: the folder holds the 114 answers of QuranEnc's API, `001.json` to `114.json`, each the
answer of https://quranenc.com/api/v1/translation/sura/french_rashid/<surah>, and the version is
the one QuranEnc gives for the translation (https://quranenc.com/api/v1/translations/list/fr).
The French meaning is Rashid Maach's (`rashid-fr`, owner's choice of 3 December 2026, D99);
`hamidullah-fr` stays known to the tool only.
QuranEnc's conditions forbid any change: `translation` and `footnotes` are copied character for
character, and the verse number must match its place.

`tafsir-center`: the base `quran.db` of the Tafsir Center (CC BY 4.0), checked against the SHA-256
its own loader expects (tafsir-mcp, data_loader.py), then the table `tafsir_katheer` (sura, aya,
tafsir): Ibn Kathir, copied untouched. Its files are not bundled: they are published as the GitHub
Release `data-ibn-kathir-ar-v1` and downloaded by the app, a surah at its first opening (D99).

Each command writes `assets/understanding/<edition>/<sss>.json` and `meta.json`, then `index`
rewrites src/data/understanding/bundled-commentary.generated.ts, and prints the sizes.

Pickthall (Project Gutenberg 16955) has no command yet: the book is one text for three
translations, and its layout must be seen before it is cut verse by verse (D99).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
STRUCTURE = ROOT / "assets" / "data" / "structure.json"
OUT = ROOT / "assets" / "understanding"
INDEX = ROOT / "src" / "data" / "understanding" / "bundled-commentary.generated.ts"
TAFSIR_CENTER_SHA256 = "10e61f615ab5e6a3440e8ecc8ba1dc2273d12cd9048752760fe53a44d191cc27"
EDITIONS = ("hamidullah-fr", "rashid-fr", "pickthall-en", "ibn-kathir-ar")


def verse_counts(structure: Path = STRUCTURE) -> list[int]:
    surahs = json.loads(structure.read_text(encoding="utf-8"))["surahs"]
    return [entry["verseCount"] for entry in surahs]


def write_edition(edition: str, version: str | None, surahs: list[list[list[str]]], out: Path) -> None:
    """Writes the 114 files of an edition, compact JSON, and its meta.json."""
    if edition not in EDITIONS:
        raise SystemExit(f"Unknown edition {edition!r}: expected one of {', '.join(EDITIONS)}")
    folder = out / edition
    folder.mkdir(parents=True, exist_ok=True)
    for index, verses in enumerate(surahs, start=1):
        content = {"edition": edition, "surah": index, "verses": verses}
        text = json.dumps(content, ensure_ascii=False, separators=(",", ":"))
        (folder / f"{index:03d}.json").write_text(text, encoding="utf-8")
    (folder / "meta.json").write_text(
        json.dumps({"edition": edition, "version": version}, ensure_ascii=False) + "\n", encoding="utf-8"
    )


def line(text: str, notes: str | None) -> list[str]:
    if text == "":
        return []
    return [text] if not notes else [text, notes]


def from_quranenc(folder: Path, counts: list[int]) -> list[list[list[str]]]:
    surahs = []
    for surah, count in enumerate(counts, start=1):
        answer = json.loads((folder / f"{surah:03d}.json").read_text(encoding="utf-8"))
        rows = answer["result"]
        if len(rows) != count:
            raise SystemExit(f"Surah {surah}: {len(rows)} verses in QuranEnc's answer, {count} expected")
        verses = []
        for place, row in enumerate(rows, start=1):
            if int(row["sura"]) != surah or int(row["aya"]) != place:
                raise SystemExit(f"Surah {surah}, verse {place}: the answer names {row['sura']}:{row['aya']}")
            verses.append(line(row["translation"], row.get("footnotes")))
        surahs.append(verses)
    return surahs


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file:
        while chunk := file.read(1 << 16):
            digest.update(chunk)
    return digest.hexdigest()


def from_tafsir_center(database: Path, counts: list[int], expected_sha256: str | None) -> list[list[list[str]]]:
    if expected_sha256 is not None and sha256(database) != expected_sha256:
        raise SystemExit("quran.db is not the file the Tafsir Center publishes (SHA-256 differs)")
    connection = sqlite3.connect(f"file:{database}?mode=ro", uri=True)
    try:
        rows = connection.execute("SELECT sura, aya, tafsir FROM tafsir_katheer").fetchall()
    finally:
        connection.close()
    surahs: list[list[list[str]]] = [[[] for _ in range(count)] for count in counts]
    for sura, aya, tafsir in rows:
        if not (1 <= sura <= len(counts) and 1 <= aya <= counts[sura - 1]):
            raise SystemExit(f"tafsir_katheer names a verse that does not exist: {sura}:{aya}")
        if surahs[sura - 1][aya - 1]:
            raise SystemExit(f"tafsir_katheer has two rows for {sura}:{aya}")
        surahs[sura - 1][aya - 1] = line(tafsir or "", None)
    return surahs


def ts_string(value: str) -> str:
    """A TypeScript string in single quotes, as prettier writes it."""
    return "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'"


def write_index(out: Path, index: Path) -> list[tuple[str, int]]:
    """Rewrites the TypeScript list of bundled files; returns each edition with its size in bytes."""
    lines = [
        "// Written by tools/understanding-data/build.py: do not edit by hand.",
        "import type { BundledCommentary } from './commentary-repository';",
        "",
        "// A literal `require` per file: the bundler packs each file, and it is parsed only when a",
        "// verse of its surah is opened.",
        "export const BUNDLED_COMMENTARY: BundledCommentary = {",
    ]
    sizes = []
    for edition in EDITIONS:
        folder = out / edition
        if not (folder / "meta.json").exists():
            continue
        meta = json.loads((folder / "meta.json").read_text(encoding="utf-8"))
        files = [folder / f"{surah:03d}.json" for surah in range(1, 115)]
        sizes.append((edition, sum(file.stat().st_size for file in files)))
        relative = Path("..", "..", "..", "assets", "understanding", edition).as_posix()
        lines.append(f"  '{edition}': {{")
        version = "null" if meta["version"] is None else ts_string(meta["version"])
        lines.append(f"    version: {version},")
        lines.append("    surahs: [")
        lines += [f"      () => require('{relative}/{surah:03d}.json')," for surah in range(1, 115)]
        lines.append("    ],")
        lines.append("  },")
    lines.append("};")
    if not sizes:
        lines = lines[:3] + ["export const BUNDLED_COMMENTARY: BundledCommentary = {};"]
    index.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return sizes


def main(argv: list[str]) -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    commands = parser.add_subparsers(dest="command", required=True)
    quranenc = commands.add_parser("quranenc")
    quranenc.add_argument("folder", type=Path)
    quranenc.add_argument("--edition", required=True)
    quranenc.add_argument("--version", required=True)
    center = commands.add_parser("tafsir-center")
    center.add_argument("database", type=Path)
    commands.add_parser("index")
    args = parser.parse_args(argv)

    counts = verse_counts()
    if args.command == "quranenc":
        write_edition(args.edition, args.version, from_quranenc(args.folder, counts), OUT)
    elif args.command == "tafsir-center":
        write_edition("ibn-kathir-ar", None, from_tafsir_center(args.database, counts, TAFSIR_CENTER_SHA256), OUT)
    for edition, size in write_index(OUT, INDEX):
        print(f"{edition}: {size / 1_000_000:.2f} MB in 114 files")


if __name__ == "__main__":
    main(sys.argv[1:])
