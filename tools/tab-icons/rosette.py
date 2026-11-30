"""The rosette of the tab bar (D89): the owner's eight-pointed star inside an eight-pointed star,
with two small waves on each side that say « listen » (award mockup `K.rosetteIcon`, not plain).

Writes template images (black on transparent: the system tints them) at 1x, 2x and 3x into
`assets/images/tabs/`. Run from the repository's root:

    python3 tools/tab-icons/rosette.py

Needs `rsvg-convert` (librsvg). The drawing is the mockup's, point for point, in a box one unit
wider on each side so that the outer waves are not cut by its edge.
"""

import math
import pathlib
import subprocess
import tempfile

POINTS = 28  # the icon's size in points: the tab bar's custom icons (Apple Design Resources)
NOTCH = 0.7654  # where the two squares of an 8/2 star cross: cos 45° / cos 22.5°
OUT = pathlib.Path("assets/images/tabs")


def star(radius: float) -> str:
    points = []
    for index in range(16):
        length = radius if index % 2 == 0 else radius * NOTCH
        angle = index * math.pi / 8
        points.append((length * math.sin(angle), -length * math.cos(angle)))
    return "".join(
        f"{'L' if i else 'M'}{x:.3f} {y:.3f}" for i, (x, y) in enumerate(points)
    ) + "Z"


SVG = f"""<svg xmlns="http://www.w3.org/2000/svg" width="{POINTS}" height="{POINTS}"
  viewBox="-13.5 -13.5 27 27" fill="none" stroke="#000" stroke-linejoin="round">
  <path d="{star(6.6)}" stroke-width="1.45"/>
  <path d="{star(2.7)}" stroke-width="1.1"/>
  <path d="M-8.8 -3.3A4.8 4.8 0 0 0 -8.8 3.3M8.8 -3.3A4.8 4.8 0 0 1 8.8 3.3"
    stroke-width="1.5" stroke-linecap="round"/>
  <path d="M-11.2 -5.6A7.7 7.7 0 0 0 -11.2 5.6M11.2 -5.6A7.7 7.7 0 0 1 11.2 5.6"
    stroke-width="1.5" stroke-linecap="round" opacity=".55"/>
</svg>
"""


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        source = pathlib.Path(folder) / "rosette.svg"
        source.write_text(SVG)
        for scale, suffix in ((1, ""), (2, "@2x"), (3, "@3x")):
            target = OUT / f"recognize{suffix}.png"
            subprocess.run(
                ["rsvg-convert", "-z", str(scale), "-o", str(target), str(source)],
                check=True,
            )
            print(target)


if __name__ == "__main__":
    main()
