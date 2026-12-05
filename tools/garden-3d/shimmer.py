"""Measures how much the raked earth of a garden shimmers when the garden turns (D116).

The furrows of the real soil (lib/soil.mjs) are fine parallel lines: once a furrow is only a few
pixels wide, a screen cannot draw it, and the lines crawl as the garden turns or tilts. The app
softens them before that (look-three.ts, `lookSoil`). This tool looks at the result, with the
app's own scene (home-scene.js), at several sizes, tilts and turns:

- it draws a few frames of the bare earth, each 0.03 degree further round (what a contemplated
  garden turns in a frame), at the phone's two pixels a point: what the phone shows;
- it draws the same frames three times finer and averages them down: what a perfect screen would
  show of the same garden, furrows whole;
- in each pair of raked beds (the two whose furrows run one way, the two whose furrows run the
  other), it compares how much a pixel changes from a frame to the next. A garden that turns
  always changes a little; where the phone changes more than the perfect screen, lines crawl.

usage:
  python3 -I tools/garden-3d/shimmer.py [--out <folder for the first frame of each view>]

One line per view and pair of beds: the pixels a furrow spans, the change from frame to frame on
the phone and on the perfect screen (in thousandths of the full scale), their ratio (about 1 or
less: calm; well over 1: shimmer), how much of the furrows the phone still draws (the contrast
inside the beds, phone over perfect), and the tone of the beds on both (a softened furrow must
keep the tone of the furrows it replaces). Nothing it writes is shipped.
"""
import argparse
import base64
import io
import math
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageChops, ImageDraw, ImageStat

TOOL = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, TOOL)
from bake import CHROMIUM_ARGS, output_of, serve  # noqa: E402

# The phone's two pixels a point (D52), and the perfect screen: three times finer, averaged down.
PHONE = 2
FINE = 3
# A garden contemplated turns 0.033 radian a second (config.ts `contemplate`): 0.03 degree a frame.
FRAMES = 8
STEP_DEG = 0.03
REST = 38
# name, view in points (the garden's room is the whole view), tilt in degrees, turn in degrees
# from the angle at rest (0: every furrow runs along a diagonal of the picture; 45: two beds have
# theirs across the picture, where a low tilt squeezes them most, two have theirs upright).
VIEWS = [
    ("repos, iPhone 393", (393, 520), REST, 0),
    ("repos, petit iPhone 320", (320, 440), REST, 0),
    ("repos, tourne de 45", (393, 520), REST, 45),
    ("penche au plus bas (22)", (393, 520), 22, 0),
    ("penche 22, tourne de 45", (393, 520), 22, 45),
    ("penche 22, tourne 45, petit iPhone", (320, 440), 22, 45),
    ("sous la butee (16), tourne de 45", (393, 520), 16, 45),
    ("releve au plus haut (58)", (393, 520), 58, 0),
    ("vue de 200 points, repos", (200, 280), REST, 0),
    ("vue de 200 points, penche 22, 45", (200, 280), 22, 45),
]
# The raked beds (lib/soil.mjs SOIL_DEFAULTS): from, to, metres between two furrows; measured a
# little in from their rims, where the earth rises.
BED = {"from": 2.28, "to": 7.74, "every": 0.4, "inset": 0.6}
# The two beds whose furrows run along x, the two whose furrows run along z (soil.mjs furrowAxis).
PAIRS = [("x", [(1, 1), (-1, -1)]), ("z", [(1, -1), (-1, 1)])]


def luminance(image):
    return image.convert("RGB").convert("L")


def job_of(view, elevation, turn, points=None):
    return {
        "view": {"width": view[0], "height": view[1]}, "room": None, "framing": "island",
        "hizb": 0, "growth": 0, "water": 0, "hour": 10, "plan": False, "ring": "hidden",
        "life": {"fireflies": 0, "leaves": 0, "butterflies": 0, "birds": 0},
        "orbit": {"azimuth": math.radians(turn), "elevation": math.radians(elevation)},
        "points": points or [],
    }


def frames_of(page, glb, view, scale, elevation, turn):
    """The frames of one view at `scale` pixels a point, averaged down to the phone's pixels."""
    page.evaluate("([u, w, h]) => window.load(u, w, h)", [glb, view[0] * scale, view[1] * scale])
    frames = []
    for k in range(FRAMES):
        result = page.evaluate("(o) => window.picture(o)", job_of(view, elevation, turn + k * STEP_DEG))
        frame = Image.open(io.BytesIO(base64.b64decode(result["png"].split(",", 1)[1]))).convert("RGBA")
        if scale != PHONE:
            frame = frame.resize((view[0] * PHONE, view[1] * PHONE), Image.BOX)
        frames.append(frame)
    return frames


def corners_of(sx, sz):
    a, b = BED["from"] + BED["inset"], BED["to"] - BED["inset"]
    return [[sx * a, 0, sz * a], [sx * b, 0, sz * a], [sx * b, 0, sz * b], [sx * a, 0, sz * b]]


def beds_on_screen(page, glb, view, elevation, turn):
    """For each pair of beds: its mask on the phone's picture, and the pixels a furrow spans."""
    page.evaluate("([u, w, h]) => window.load(u, w, h)", [glb, view[0] * PHONE, view[1] * PHONE])
    out = []
    for axis, quarters in PAIRS:
        mask = Image.new("L", (view[0] * PHONE, view[1] * PHONE), 0)
        mid = (BED["from"] + BED["to"]) / 2
        # Two furrows side by side at the middle of a bed, and the way they run.
        sx, sz = quarters[0]
        here = [sx * mid, 0, sz * mid]
        along = [here[0] + 1, 0, here[2]] if axis == "x" else [here[0], 0, here[2] + 1]
        across = [here[0], 0, here[2] + BED["every"]] if axis == "x" else [here[0] + BED["every"], 0, here[2]]
        points = [here, along, across] + [corner for q in quarters for corner in corners_of(*q)]
        drawn = page.evaluate("(o) => window.picture(o).points", job_of(view, elevation, turn, points))
        p, a, c = drawn[:3]
        run = (a[0] - p[0], a[1] - p[1])
        length = math.hypot(*run)
        # From a furrow to the next, at a right angle to the way they run on the screen.
        pixels = abs((c[0] - p[0]) * run[1] - (c[1] - p[1]) * run[0]) / length
        draw = ImageDraw.Draw(mask)
        for k in range(len(quarters)):
            draw.polygon([tuple(v) for v in drawn[3 + 4 * k: 7 + 4 * k]], fill=255)
        out.append((axis, mask, pixels))
    return out


def change(frames, mask):
    """How much a pixel of the beds changes from a frame to the next, in thousandths."""
    total = 0.0
    for before, after in zip(frames, frames[1:]):
        difference = ImageChops.difference(luminance(before), luminance(after))
        total += ImageStat.Stat(difference, mask).mean[0]
    return total / (len(frames) - 1) / 255 * 1000


def stat(frames, mask):
    """The tone of the beds and the contrast inside them, over the frames."""
    stats = [ImageStat.Stat(luminance(f), mask) for f in frames]
    return sum(s.mean[0] for s in stats) / len(stats), sum(s.stddev[0] for s in stats) / len(stats)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out")
    parser.add_argument("--level", type=int, default=1)
    args = parser.parse_args()
    glb = os.path.abspath(output_of(args.level))
    if args.out:
        os.makedirs(args.out, exist_ok=True)
    from playwright.sync_api import sync_playwright

    with tempfile.TemporaryDirectory() as app:
        subprocess.run(["node", os.path.join(TOOL, "lib", "app-modules.mjs"), app], check=True)
        roots = {"/app/": app, "/glb/": os.path.dirname(glb)}
        with serve(TOOL, roots) as base, sync_playwright() as p:
            browser = p.chromium.launch(args=CHROMIUM_ARGS)
            page = browser.new_page()
            logs = []
            page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}"))
            page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
            page.goto(base + "/repo/tools/garden-3d/home.html")
            page.wait_for_function("window.ready === true", timeout=60000)
            url = "/glb/" + os.path.basename(glb)
            print(f"{'vue':36} {'sillons':7} {'px/sillon':>9} {'telephone':>9} {'parfait':>8} {'rapport':>7}"
                  f" {'dessine':>7} {'ton tel.':>8} {'ton parf.':>9}")
            for index, (name, view, elevation, turn) in enumerate(VIEWS):
                try:
                    beds = beds_on_screen(page, url, view, elevation, turn)
                    phone = frames_of(page, url, view, PHONE, elevation, turn)
                    fine = frames_of(page, url, view, PHONE * FINE, elevation, turn)
                except Exception:
                    print("\n".join(logs[-40:]))
                    raise
                for axis, mask, pixels in beds:
                    on_phone, perfect = change(phone, mask), change(fine, mask)
                    (tone_phone, contrast_phone), (tone_fine, contrast_fine) = stat(phone, mask), stat(fine, mask)
                    print(
                        f"{name:36} {'le long de ' + axis:7.12} {pixels:9.1f} {on_phone:9.2f} {perfect:8.2f}"
                        f" {on_phone / max(perfect, 1e-6):7.2f} {contrast_phone / max(contrast_fine, 1e-6):7.0%}"
                        f" {tone_phone:8.1f} {tone_fine:9.1f}",
                        flush=True,
                    )
                if args.out:
                    for tag, frames in (("telephone", phone), ("parfait", fine)):
                        frames[0].save(os.path.join(args.out, f"{index + 1:02d}-{tag}.png"))
            for line in [line for line in logs if "error" in line.lower()][:20]:
                print("log:", line[:400])
            browser.close()


if __name__ == "__main__":
    main()
