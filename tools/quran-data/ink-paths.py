#!/usr/bin/env python3
"""Writes the basmala (1:1) as the outlines of its glyphs, sorted as a calligrapher writes them.

The first page of the first launch writes the basmala in gold ink (docs/DECISIONS.md, D61): the
skeleton of the letters word by word from right to left (rasm), the dots of each word (i'jam), then
the vowel signs (tashkil), then the end-of-verse ornament. A text view cannot be written stroke by
stroke, so the line is drawn from the outlines of the very font the app shows the Quran in.

Nothing is typed here: the text is verse 1:1 of the app's own data (assets/data/verses/uthmani.json),
shaped by HarfBuzz with the app's own font (assets/fonts/AmiriQuran-Regular.ttf, SIL OFL 1.1), and
each glyph's outline is copied as it is. A glyph is split by its components only: the first
component of a letter is its skeleton, a small later component is a dot.

    python3 tools/quran-data/ink-paths.py            writes assets/data/ink/basmala.json
    python3 tools/quran-data/ink-paths.py --verify   fails when the file is not what it would write

Units: thousandths of an em, y down, the baseline at y = 0, x from the left of the line as shaped
(visual order: the ornament first, the first word last).

Needs fontTools (MIT) and uharfbuzz (Apache-2.0). Used to make the file only; nothing here ships.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / "assets" / "fonts" / "AmiriQuran-Regular.ttf"
VERSES = ROOT / "assets" / "data" / "verses" / "uthmani.json"
OUT = ROOT / "assets" / "data" / "ink" / "basmala.json"
SURAH, VERSE = 1, 1
END_OF_AYAH = "۝"
DIGITS = "٠١٢٣٤٥٦٧٨٩"
# A later component of a letter no larger than this is a dot (font units); a larger one is a
# stroke of the letter itself.
DOT_MAX = (330, 230)
# GDEF class 3: a mark (a vowel sign, a sukun, a shadda, a small alif).
MARK_CLASS = 3
# The wasla over the alif is a component of its letter, and a reading sign: written with the vowels.
WASLA = "glyph00332"


def load():
    font = TTFont(str(FONT))
    if font["head"].unitsPerEm != 1000:
        raise SystemExit("The outlines are stored in thousandths of an em: the font has another grid.")
    return font, hb.Font(hb.Face(hb.Blob.from_file_path(str(FONT))))


def outline(glyphs, name, dx, dy, transform=None):
    """The SVG path (y down) and the bounds of a glyph drawn at (dx, dy)."""
    recording = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(recording)
    a, b, c, d = (
        (transform[0][0], transform[0][1], transform[1][0], transform[1][1]) if transform else (1, 0, 0, 1)
    )
    matrix = (a, -b, c, -d, dx, -dy)  # the font's y goes up, the drawing's goes down
    path = SVGPathPen(glyphs, ntos=lambda value: str(int(round(value))))
    bounds = BoundsPen(glyphs)
    recording.replay(TransformPen(path, matrix))
    recording.replay(TransformPen(bounds, matrix))
    return path.getCommands(), bounds.bounds


def pieces(font, name, x, y):
    """A glyph as (role, path, bounds): its skeleton, its dots, or a sign."""
    glyphs = font.getGlyphSet()
    glyph = font["glyf"][name]
    is_mark = font["GDEF"].table.GlyphClassDef.classDefs.get(name, 0) == MARK_CLASS
    if is_mark or not glyph.isComposite():
        path, bounds = outline(glyphs, name, x, y)
        return [("mark" if is_mark else "rasm", path, bounds)] if bounds else []
    found = []
    for index, component in enumerate(glyph.components):
        path, bounds = outline(
            glyphs, component.glyphName, x + component.x, y + component.y, getattr(component, "transform", None)
        )
        if not bounds:
            continue
        width, height = bounds[2] - bounds[0], bounds[3] - bounds[1]
        role = "rasm"
        if index > 0 and width < DOT_MAX[0] and height < DOT_MAX[1]:
            role = "dot"
        if component.glyphName == WASLA:
            role = "mark"
        found.append((role, path, bounds))
    return found


def shape(shaper, text, direction):
    buffer = hb.Buffer()
    buffer.add_str(text)
    buffer.guess_segment_properties()
    buffer.direction = direction
    hb.shape(shaper, buffer, {})
    return buffer


def union(boxes):
    return [
        int(round(min(box[0] for box in boxes))),
        int(round(min(box[1] for box in boxes))),
        int(round(max(box[2] for box in boxes))),
        int(round(max(box[3] for box in boxes))),
    ]


def build() -> dict:
    font, shaper = load()
    order = font.getGlyphOrder()
    text = json.loads(VERSES.read_text(encoding="utf8"))[str(SURAH)][VERSE - 1]
    word_count = len(text.split(" "))
    # In visual order, left to right: the ornament with its number, the font's space, the words.
    x = 0
    ayah = []
    mark = END_OF_AYAH + "".join(DIGITS[int(digit)] for digit in str(VERSE))
    run = shape(shaper, mark, "ltr")
    for info, position in zip(run.glyph_infos, run.glyph_positions):
        for _, path, bounds in pieces(font, order[info.codepoint], x + position.x_offset, position.y_offset):
            ayah.append((path, bounds))
        x += position.x_advance
    space = shape(shaper, " ", "rtl").glyph_positions[0].x_advance
    x += space
    word_of = []
    word = 0
    for character in text:
        word_of.append(word)
        if character == " ":
            word += 1
    found = []
    run = shape(shaper, text, "rtl")
    for info, position in zip(run.glyph_infos, run.glyph_positions):
        name = order[info.codepoint]
        if name != "space":
            for role, path, bounds in pieces(font, name, x + position.x_offset, position.y_offset):
                found.append((word_of[info.cluster], role, path, bounds))
        x += position.x_advance

    def signs(role):
        # As the hand writes them: from right to left.
        chosen = [piece for piece in found if piece[1] == role]
        chosen.sort(key=lambda piece: -(piece[3][0] + piece[3][2]) / 2)
        return [{"word": piece[0], "d": piece[2], "box": union([piece[3]])} for piece in chosen]

    words = []
    for index in range(word_count):
        rasm = [piece for piece in found if piece[0] == index and piece[1] == "rasm"]
        everything = [piece[3] for piece in found if piece[0] == index]
        words.append(
            {
                "rasm": "".join(piece[2] for piece in rasm),
                "rasmBox": union([piece[3] for piece in rasm]),
                "box": union(everything),
            }
        )
    everything = [piece[3] for piece in found] + [bounds for _, bounds in ayah]
    return {
        "source": "Amiri Quran (assets/fonts/AmiriQuran-Regular.ttf, SIL OFL 1.1), verse 1:1 of assets/data/verses/uthmani.json, tools/quran-data/ink-paths.py",
        "surah": SURAH,
        "verse": VERSE,
        "text": text,
        "unitsPerEm": 1000,
        "advance": x,
        "ink": union(everything),
        "words": words,
        "dots": signs("dot"),
        "marks": signs("mark"),
        "ayah": {"d": "".join(path for path, _ in ayah), "box": union([bounds for _, bounds in ayah])},
    }


def main() -> int:
    written = json.dumps(build(), ensure_ascii=False, separators=(",", ":")) + "\n"
    if "--verify" in sys.argv[1:]:
        if not OUT.exists() or OUT.read_text(encoding="utf8") != written:
            print(f"{OUT.relative_to(ROOT)} is not what this tool writes: run it again.")
            return 1
        print(f"{OUT.relative_to(ROOT)}: up to date.")
        return 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(written, encoding="utf8")
    data = json.loads(written)
    print(
        f"{OUT.relative_to(ROOT)}: {len(written.encode('utf8'))} bytes, {len(data['words'])} words, "
        f"{len(data['dots'])} dots, {len(data['marks'])} signs, ink {data['ink']}, advance {data['advance']}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
