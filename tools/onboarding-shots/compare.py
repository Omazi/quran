"""Puts each page of the app's first launch next to the validated mockup's picture of it.

    python3 -I tools/onboarding-shots/compare.py <shots folder>/390x844 <mockup shots folder> --out <folder>

Writes `<NN>-<page>.png`: the app on the left, the mockup (maquette-wow `shots/`) on the right,
both at 390 points wide, and `planche.png` with every pair.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw

# The app's page and the mockup's picture of the same moment (maquette-wow tools/shoot.py names).
PAIRS = [
    ("01-bareEarth", "63-presentation-01-terre-nue"),
    ("06-hizb60", "65-presentation-06-complet"),
    ("08-wilting", "66-presentation-08-il-fane"),
    ("10-dead", "67-presentation-10-terre-morte"),
    ("11-revival", "68-presentation-11-revit"),
    ("12-voice", "69-presentation-12-voix"),
    ("13-recognition-a-toucher", "70a-presentation-13-toucher"),
    ("13-recognition-b-battement", "70b-presentation-13-battement"),
    ("13-recognition-c-trouve", "70c-presentation-13-trouve"),
    ("13-recognition-d-carte", "70d-presentation-13-carte"),
    ("14-friends", "71-presentation-14-proches"),
    ("16-reminders", "72-presentation-16-rappels"),
]
WIDTH = 390
LABEL = 28


def fit(path: Path) -> Image.Image:
    image = Image.open(path).convert("RGB")
    return image.resize((WIDTH, round(image.height * WIDTH / image.width)), Image.LANCZOS)


def pair(app: Image.Image, mockup: Image.Image, name: str) -> Image.Image:
    height = max(app.height, mockup.height) + LABEL
    sheet = Image.new("RGB", (WIDTH * 2 + 12, height), (245, 245, 245))
    draw = ImageDraw.Draw(sheet)
    draw.text((8, 8), f"Appli : {name}", fill=(20, 20, 20))
    draw.text((WIDTH + 20, 8), "Maquette validée", fill=(20, 20, 20))
    sheet.paste(app, (0, LABEL))
    sheet.paste(mockup, (WIDTH + 12, LABEL))
    return sheet


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("app", type=Path)
    parser.add_argument("mockup", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    sheets = []
    for app_name, mockup_name in PAIRS:
        app_path, mockup_path = args.app / f"{app_name}.png", args.mockup / f"{mockup_name}.png"
        if not app_path.exists() or not mockup_path.exists():
            print("missing:", app_path if not app_path.exists() else mockup_path)
            continue
        sheet = pair(fit(app_path), fit(mockup_path), app_name)
        sheet.save(args.out / f"{app_name}.png")
        sheets.append(sheet)
    if sheets:
        small = [s.resize((s.width // 2, s.height // 2), Image.LANCZOS) for s in sheets]
        columns = 3
        rows = (len(small) + columns - 1) // columns
        cell_w, cell_h = max(s.width for s in small), max(s.height for s in small)
        board = Image.new("RGB", (cell_w * columns, cell_h * rows), (255, 255, 255))
        for k, s in enumerate(small):
            board.paste(s, ((k % columns) * cell_w, (k // columns) * cell_h))
        board.save(args.out / "planche.png")
        print("written:", args.out / "planche.png")


if __name__ == "__main__":
    main()
