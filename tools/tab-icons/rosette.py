"""The rosette of the tab bar (D89, redrawn by D106): a filled eight-pointed star with two waves
on each side that say « listen » (audit-az mockup, kit.js `K.rosette`, owner's answer 1 of
4 December 2026: « la redessiner pleine, à sa place »). The star of D89 was drawn in outline around
a smaller star, and at 24 points it read as the settings gear (audit 74); filled, it reads as a star.

Writes template images (black on transparent: the system tints them) at 1x, 2x and 3x into
`assets/images/tabs/`. Run from the repository's root:

    python3 tools/tab-icons/rosette.py

Needs `rsvg-convert` (librsvg). The drawing is the mockup's, point for point, in a box one unit
wider on each side so that the outer waves are not cut by its edge (they reach 15.9), at the 28
points of a tab bar's custom icon.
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
  viewBox="-16 -16 32 32" fill="none" stroke="#000" stroke-linecap="round">
  <path d="{star(7.6)}" fill="#000" stroke="none"/>
  <path d="M-10.4 -4.2A9.3 9.3 0 0 0 -10.4 4.2M10.4 -4.2A9.3 9.3 0 0 1 10.4 4.2"
    stroke-width="1.7"/>
  <path d="M-13.5 -6.4A13.6 13.6 0 0 0 -13.5 6.4M13.5 -6.4A13.6 13.6 0 0 1 13.5 6.4"
    stroke-width="1.5" opacity=".5"/>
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
