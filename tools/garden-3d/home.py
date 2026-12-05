"""Pictures of the HOME garden as the app draws it (D111, « L'eau d'abord »): the app's own 3D
scene, alive under the sky of an hour, in the frame of a phone, with the element that grows, the
gold plan, the ring of light and the water of the day. To look at, beside the mockups: nothing
here is shipped. Only the garden is drawn (the words and the glass are React Native views).

usage:
  python3 -I tools/garden-3d/home.py --out <folder> [--jobs jobs.json] [--only name,name]

Without --jobs, the states of « L'eau d'abord » and of the first tree (STATES below), each by day
and by night.
A job: {"name", "hizb", "growth", "water", "foliage", "hour", "ring", "ringPlace", "mood", ...}
(home-scene.js `picture`). Needs Python with Playwright and its Chromium, Pillow, and node.
"""
import argparse
import base64
import io
import json
import os
import subprocess
import sys
import tempfile

from PIL import Image

TOOL = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, TOOL)
from bake import CHROMIUM_ARGS, output_of, serve  # noqa: E402

# The mockups' phone (393 x 852 points), drawn at 2 pixels a point as the app's GL view (D52), and
# the room its layout leaves the garden: under the header, over the « Aujourd'hui » block.
VIEW = {"width": 393, "height": 852}
ROOM = {"top": 150, "bottom": 690}
SCALE = 2
DAY, NIGHT = 10.0, 21.5
QUALITY = 88


def page_of(n):
    """The growth of the first hizb after n of its 11 pages."""
    return n / 11


# name, hizb finished, growth of the next, water, ring, ring place, mood of the water
STATES = [
    ("01-jour-1-avant-de-lire", 0, 0.0, 0, "pulse", "centre", "running"),
    ("02-1-page", 0, page_of(1), 0, "pulse", "growth", "running"),
    ("03-3-pages", 0, page_of(3), 0, "pulse", "growth", "running"),
    ("04-6-pages", 0, page_of(6), 0, "pulse", "growth", "running"),
    ("05-6-pages-le-matin", 0, page_of(6), 0, "pulse", "growth", "calm"),
    ("06-6-pages-objectif-atteint", 0, page_of(6), 0, "pulse", "growth", "golden"),
    ("07-10-pages", 0, page_of(10), 0, "pulse", "growth", "running"),
    ("08-11-pages-hizb-1-termine", 1, 1 / 11, 2, "pulse", "growth", "running"),
    ("09-hizb-3-termine", 3, 0.4, 2, "pulse", "growth", "running"),
    ("10-jeune-jardin-a-sec", 1, 0.2, 0, "pulse", "centre", "calm"),
    # The first tree, right after the water (D116): ten pages of the eleven of hizb 2, then the
    # tree standing and the first page of its bed.
    ("11-hizb-2-dix-pages-l-arbre-pousse", 1, 10 / 11, 2, "pulse", "growth", "running"),
    ("12-hizb-2-termine-l-arbre", 2, 1 / 10, 2, "pulse", "growth", "running"),
]


def jobs_of(states):
    jobs = []
    for name, hizb, growth, water, ring, place, mood in states:
        for tag, hour in (("jour", DAY), ("nuit", NIGHT)):
            jobs.append({
                "name": f"{name}-{tag}", "hizb": hizb, "growth": growth, "water": water,
                "hour": hour, "ring": ring, "ringPlace": place, "mood": mood,
            })
    return jobs


def gradient(size, colours):
    """The sky behind the garden: its three colours, top to bottom."""
    w, h = size
    stops = [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in colours]
    column = Image.new("RGB", (1, h))
    for y in range(h):
        t = y / max(1, h - 1) * (len(stops) - 1)
        k = min(int(t), len(stops) - 2)
        f = t - k
        column.putpixel((0, y), tuple(round(stops[k][i] + (stops[k + 1][i] - stops[k][i]) * f) for i in range(3)))
    return column.resize((w, h))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("--jobs")
    parser.add_argument("--only")
    parser.add_argument("--level", type=int, default=1)
    args = parser.parse_args()
    jobs = json.load(open(args.jobs, encoding="utf-8")) if args.jobs else jobs_of(STATES)
    if args.only:
        wanted = args.only.split(",")
        jobs = [job for job in jobs if any(job["name"].startswith(w) for w in wanted)]
    glb = os.path.abspath(output_of(args.level))
    os.makedirs(args.out, exist_ok=True)
    from playwright.sync_api import sync_playwright

    size = (VIEW["width"] * SCALE, VIEW["height"] * SCALE)
    with tempfile.TemporaryDirectory() as app:
        subprocess.run(["node", os.path.join(TOOL, "lib", "app-modules.mjs"), app], check=True)
        roots = {"/app/": app, "/glb/": os.path.dirname(glb)}
        with serve(TOOL, roots) as base, sync_playwright() as p:
            browser = p.chromium.launch(args=CHROMIUM_ARGS)
            page = browser.new_page()
            logs = []
            page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}"))
            page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
            try:
                page.goto(base + "/repo/tools/garden-3d/home.html")
                page.wait_for_function("window.ready === true", timeout=60000)
                page.evaluate("([u, w, h]) => window.load(u, w, h)", ["/glb/" + os.path.basename(glb), size[0], size[1]])
                for job in jobs:
                    job = {"view": VIEW, "room": ROOM, **job}
                    result = page.evaluate("(o) => window.picture(o)", job)
                    garden = Image.open(io.BytesIO(base64.b64decode(result["png"].split(",", 1)[1]))).convert("RGBA")
                    card = gradient(size, result["sky"]).convert("RGBA")
                    card.alpha_composite(garden)
                    path = os.path.join(args.out, job["name"] + ".jpg")
                    card.convert("RGB").save(path, "JPEG", quality=QUALITY)
                    print("written:", path, flush=True)
            except Exception:
                print("\n".join(logs[-40:]))
                raise
            finally:
                errors = [line for line in logs if "error" in line.lower() or "warn" in line.lower()]
                for line in errors[:20]:
                    print("log:", line[:400])
            browser.close()


if __name__ == "__main__":
    main()
