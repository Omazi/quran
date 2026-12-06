"""The vertical measures of a font that centring needs, read from the font file itself.

    python3 tools/design-qa/font_band.py <font.ttf> [text]
    python3 tools/design-qa/font_band.py <font.ttf> --surah-titles
    python3 tools/design-qa/font_band.py assets/fonts/AmiriQuran-Regular.ttf --uthmani
    python3 tools/design-qa/font_band.py <Amiri_700Bold.ttf> --amiri-bold-texts

Prints, in ems: the ascent and descent the layout engines use for the line (table `hhea`), and the
band of Arabic letters without marks, from the top of alif-lam down to the bowls of ra and waw
(measured on the shaped glyphs of "سورة ال", or of `text`). With `--surah-titles` the band is the
median over the 114 titles the reader writes ("سورة" and the name of `assets/data/structure.json`):
one title with a deep final mim or a hamza above its alif must not move all the others.
With `--uthmani` it also prints the furthest ink of the 6236 verses of `assets/data/verses/
uthmani.json`, word by word, as the Quran font is given them (`display_text`, the same rule as
`src/ui/quran-display.ts`, D53): the `inkTop` and `inkBottom` of the `quran` font. About a minute.
`src/ui/ink-centre.ts` keeps these numbers for the fonts of framed Arabic titles;
`test_font_band.py` checks they still match the font files.
"""

from __future__ import annotations

import json
import re
import statistics
import sys
from pathlib import Path

from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont, features

BAND_TEXT = "سورة ال"
SIZE = 400  # pixels per em: the measure is good to 1/400 em


def line_metrics(path: str) -> tuple[float, float]:
    font = TTFont(path)
    units = font["head"].unitsPerEm
    return font["hhea"].ascent / units, -font["hhea"].descent / units


def ink_band(path: str, text: str = BAND_TEXT) -> tuple[float, float]:
    """How far the ink of `text` rises above the baseline and falls below it, in ems."""
    if not features.check("raqm"):
        raise RuntimeError("Pillow without libraqm cannot shape Arabic: the band cannot be measured")
    font = ImageFont.truetype(path, SIZE, layout_engine=ImageFont.Layout.RAQM)
    image = Image.new("L", (SIZE * (len(text) + 4), SIZE * 5), 0)
    baseline = SIZE * 3
    ImageDraw.Draw(image).text((SIZE, baseline), text, font=font, fill=255, anchor="ls", direction="rtl", language="ar")
    box = image.point(lambda value: 255 if value >= 128 else 0).getbbox()
    return (baseline - box[1]) / SIZE, (box[3] - baseline) / SIZE


def surah_titles() -> list[str]:
    structure = Path(__file__).resolve().parents[2] / "assets" / "data" / "structure.json"
    return ["سورة " + surah["nameArabic"] for surah in json.loads(structure.read_text())["surahs"]]


def amiri_bold_texts() -> list[str]:
    """Every text the app draws in Amiri Bold through `AmiriBoldText` (D123): the 114 names, alone
    (in gold, in Mémoriser, in the downloads) and as the cartouches write them ("سورة …"), the
    reciters' names (src/domain/audio/reciters.ts), and the Arabic phrases set in it from the
    locale files (`ArabicDisplayText` titles, the shared card's dua). Not the four titles of
    `AppText` in Arabic (D122), which write the whole interface."""
    root = Path(__file__).resolve().parents[2]
    names = [surah["nameArabic"] for surah in json.loads((root / "assets" / "data" / "structure.json").read_text())["surahs"]]
    reciters_source = (root / "src" / "domain" / "audio" / "reciters.ts").read_text()
    reciters = re.findall(r"reciter\(\s*'[^']+',\s*'[^']+',\s*'([^']+)'", reciters_source)
    phrases = set()
    for language in ("ar", "en", "fr"):
        locales = root / "src" / "i18n" / "locales" / language
        phrases.add(json.loads((locales / "home.json").read_text())["complete"]["blessing"])
        phrases.add(json.loads((locales / "gardens.json").read_text())["celebration"]["dua"])
    return names + ["سورة " + name for name in names] + reciters + sorted(phrases)


ARABIC = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]")


def arabic_locale_lines() -> list[tuple[str, str]]:
    """Every line with Arabic letters in the locale files of the Arabic interface, by its key
    ("home:added.title"): a title of `AppText` or a text of `AmiriBoldText` may be any of them
    (D125). A variable (`{{hizb}}`) is left out, a line break splits."""
    root = Path(__file__).resolve().parents[2] / "src" / "i18n" / "locales" / "ar"

    def strings(value, key):
        if isinstance(value, dict):
            for name, inner in value.items():
                yield from strings(inner, f"{key}.{name}" if key else name)
        elif isinstance(value, list):
            for index, inner in enumerate(value):
                yield from strings(inner, f"{key}.{index}")
        elif isinstance(value, str):
            yield key, value

    lines = []
    for file in sorted(root.glob("*.json")):
        for key, text in strings(json.loads(file.read_text()), ""):
            for line in re.sub(r"\{\{[^}]*\}\}", "", text).split("\n"):
                if ARABIC.search(line):
                    lines.append((f"{file.stem}:{key}", line.strip()))
    return lines


def ink_box(path: str, text: str) -> tuple[float, float]:
    """How far `text` rises above the baseline and falls below it, in ems, from the shaped glyphs'
    outlines (a hair more than `ink_band`'s pixels, and cheap for a long line)."""
    font = ImageFont.truetype(path, SIZE, layout_engine=ImageFont.Layout.RAQM)
    box = font.getbbox(text, anchor="ls", direction="rtl", language="ar")
    return -box[1] / SIZE, box[3] / SIZE


# The rule of src/ui/quran-display.ts (D53); test_design_qa.py checks that the two tables agree.
SUBSTITUTIONS = {"\u0657": "\u08F0", "\u065E": "\u08F1", "\u0656": "\u08F2", "\u06EA": "\u065C"}
SAJDA_LINE = "\u06E4"


def display_text(text: str) -> str:
    """The Uthmani text as the app gives it to Amiri Quran: four signs substituted, the line over a
    word of prostration left out."""
    return "".join(SUBSTITUTIONS.get(c, c) for c in text).replace(SAJDA_LINE, "")


def uthmani_ink(path: str) -> tuple[tuple[float, str], tuple[float, str]]:
    """The furthest ink above and below the baseline over every word of the Uthmani text."""
    verses = json.loads((Path(__file__).resolve().parents[2] / "assets" / "data" / "verses" / "uthmani.json").read_text())
    font = ImageFont.truetype(path, SIZE // 2, layout_engine=ImageFont.Layout.RAQM)
    top, bottom = (0.0, ""), (0.0, "")
    for surah, texts in verses.items():
        for number, text in enumerate(texts, 1):
            for word in display_text(text).split(" "):
                box = font.getbbox(word, anchor="rs", direction="rtl", language="ar")
                above, below = -box[1] / (SIZE // 2), box[3] / (SIZE // 2)
                if above > top[0]:
                    top = (above, f"{surah}:{number}")
                if below > bottom[0]:
                    bottom = (below, f"{surah}:{number}")
    return top, bottom


def median_band(path: str, texts: list[str]) -> tuple[float, float]:
    bands = [ink_band(path, text) for text in texts]
    return statistics.median(band[0] for band in bands), statistics.median(band[1] for band in bands)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    ascent, descent = line_metrics(sys.argv[1])
    if "--surah-titles" in sys.argv:
        top, bottom = median_band(sys.argv[1], surah_titles())
    elif "--amiri-bold-texts" in sys.argv:
        top, bottom = ink_band(sys.argv[1])
        measured = [(ink_band(sys.argv[1], text), text) for text in amiri_bold_texts()]
        measured += [(ink_box(sys.argv[1], line), key) for key, line in arabic_locale_lines()]
        (ink_top, _), above = max(measured, key=lambda m: m[0][0])
        (_, ink_bottom), below = max(measured, key=lambda m: m[0][1])
        print(f"inkTop {ink_top:.3f} ({above})  inkBottom {ink_bottom:.3f} ({below})")
    elif "--uthmani" in sys.argv:
        top, bottom = ink_band(sys.argv[1])
        (ink_top, above), (ink_bottom, below) = uthmani_ink(sys.argv[1])
        print(f"inkTop {ink_top:.3f} ({above})  inkBottom {ink_bottom:.3f} ({below})")
    else:
        top, bottom = ink_band(sys.argv[1], *(sys.argv[2:3]))
    print(f"ascent {ascent:.3f}  descent {descent:.3f}  bandTop {top:.3f}  bandBottom {bottom:.3f}")
    print(f"shift = ((bandTop - bandBottom) - (ascent - descent)) / 2 = {((top - bottom) - (ascent - descent)) / 2:+.4f} em")
