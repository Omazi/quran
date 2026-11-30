"""
The six gardens to come of the first launch's third page (D81), at the size the page shows them.

    python3 -I tools/garden-pictures/gardens-to-come.py <folder of the level renders>

« Une khatma, un nouveau jardin. » shows the complete garden of level 1 in front and, far behind
it, the complete gardens of levels 2 to 7 in their own colours (owner's decision of 30 November
2026 on the « présentation v2 » mockup). Levels 2 to 7 are not in the app (they are downloaded,
D46): these six small pictures are. The folder holds `l2-s4.webp` … `l7-s4.webp`: the complete
garden of each level (60 hizb, its water flowing) drawn by the app's own 3D scene
(tools/garden-3d/render.py, garden v2 of D60) on its flat background, the background keyed out to
transparency (the mockups' `prep_assets.py`). Their provenance and licences are those of the
garden models: assets/images/onboarding/NOTICE.txt.

Each is made 420 x 293 (two pixels per point of the largest, about 150 points wide on an iPhone of
393 points, with room for a larger phone): 0.49 MB decoded each, 2.95 MB for the six, less than
two of the stage's own garden pictures (828 x 577, 1.9 MB each, D66). Same proportions as the set
(1170 / 816). Needs Pillow (a tool of the person who regenerates, not a dependency of the app).
"""

import os
import sys

from PIL import Image

TOOL = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(TOOL))
OUT = os.path.join(REPO, "assets", "images", "onboarding", "gardens")

SOURCE = (1170, 816)
WIDTH = 420
HEIGHT = round(WIDTH * SOURCE[1] / SOURCE[0])
QUALITY = 86
LEVELS = range(2, 8)


def main(folder: str) -> None:
    os.makedirs(OUT, exist_ok=True)
    for level in LEVELS:
        path = os.path.join(folder, f"l{level}-s4.webp")
        picture = Image.open(path).convert("RGBA")
        if picture.size != SOURCE:
            raise SystemExit(f"{path} is {picture.size}, not {SOURCE}")
        small = picture.convert("RGBa").resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS).convert("RGBA")
        small.save(os.path.join(OUT, f"level-{level}.webp"), "WEBP", quality=QUALITY, method=6)
    print(f"wrote {len(LEVELS)} pictures of {WIDTH} x {HEIGHT} to {OUT}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
