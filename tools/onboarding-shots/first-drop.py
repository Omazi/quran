"""Photographs the first drop and the skies of the first launch from the app's web export, at the
size of an iPhone 13 (390 × 844 points), in light and dark (docs/DECISIONS.md, D61).

    npx expo export --platform web --output-dir /tmp/web
    python3 -I tools/onboarding-shots/first-drop.py /tmp/web --out /tmp/first-drop

It writes, for each appearance (`light`, `dark`):

- `sequence/NN-<moment>-<ms>.png`: the first page at the key times of its moment, counted from the
  instant the launch's water starts to leave. The page's clock is the browser's, stepped by hand
  (Playwright's `clock`), so each picture is the frame of its millisecond;
- `skip/…`: a touch during the writing, then 0, 160 and 400 ms later (the dawn state);
- `reduced/…`: the same page with Reduce Motion (a crossfade, no stroke and no drop);
- `skies/NN-<page>.png`: the six pages of the garden's story at rest, each under its sky;
- `report.json`: for each sky, the contrast of the words measured on the picture (the ink's
  colour against the pixels around the words), and for the basmala, its ink against its box.

It ends with a non-zero status when a measured contrast is under 4.5:1 (3:1 for the end-of-verse
ornament, a drawing).

What it cannot show: the web export has no safe areas (everything sits 47 points higher than on
the iPhone), no haptics and no sound, and a browser is not an iPhone's renderer.

Needs Python with Playwright and its Chromium, and Pillow.
"""

from __future__ import annotations

import argparse
import contextlib
import functools
import http.server
import io
import json
import sys
import threading
import time
from pathlib import Path

from PIL import Image

SIZE = {"width": 390, "height": 844}
SCALE = 2
CHROMIUM = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
# The key times of the moment (first-drop.ts), in milliseconds after the launch starts to leave.
SEQUENCE = [
    ("nuit", 200),
    ("encre", 1000),
    ("encre-fin", 1700),
    ("goutte-prete", 2250),
    ("goutte-tombe", 2750),
    ("impact", 3080),
    ("mirage", 3700),
    ("mirage-part", 4600),
    ("aube", 5600),
    ("repos", 9500),
]
PAGES = ["bareEarth", "growing", "hizb60", "drying", "dead", "revival"]
SKIES = ["dawn", "morning", "afternoon", "thirst", "ash", "dawnAgain"]

OPACITY = r"""
(id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null;
  let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity || '1');
  return o; }
"""
# The words of the page shown and the colour they are written in, with their boxes.
WORDS = r"""
() => {
  const out = [];
  const seen = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none') return 0; o *= parseFloat(s.opacity || '1'); } return o; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement; if (!el) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    if (r.width < 2 || r.right < 2 || r.left > innerWidth - 2 || r.bottom < 0 || r.top > innerHeight) continue;
    const opacity = seen(el); if (opacity < 0.9) continue;
    let block = ''; for (let e = el; e; e = e.parentElement) { const id = e.getAttribute && e.getAttribute('data-testid'); if (id) { block = id; break; } }
    out.push({ text: n.textContent.trim().slice(0, 30), block, color: getComputedStyle(el).color,
      size: parseFloat(getComputedStyle(el).fontSize), box: [r.left, r.top, r.right, r.bottom] });
  }
  return out;
}
"""
INK_BOXES = r"""
() => { const box = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const line = document.querySelector('[data-testid="first-drop-ink"]');
  return line ? { line: box(line) } : null; }
"""


@contextlib.contextmanager
def serve(folder: Path):
    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def send_head(self):
            path = Path(self.translate_path(self.path))
            if not path.exists():
                self.path = "/index.html"
            return super().send_head()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(folder)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_address[1]}"
    finally:
        server.shutdown()


def luminance(rgb) -> float:
    def linear(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    r, g, b = (linear(v) for v in rgb[:3])
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(a, b) -> float:
    la, lb = luminance(a), luminance(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


def parse_color(css: str):
    inner = css[css.index("(") + 1 : css.index(")")].replace(",", " ").replace("/", " ").split()
    return tuple(float(v) for v in inner[:3])


def shot(page, path: Path) -> Image.Image:
    path.parent.mkdir(parents=True, exist_ok=True)
    data = page.screenshot()
    path.write_bytes(data)
    return Image.open(io.BytesIO(data)).convert("RGB")


def measured_contrast(image: Image.Image, word: dict) -> float:
    """The ink's colour against the background around the word: the pixels of a frame 3 points
    out of its box (the sky there), the least contrast of its four sides."""
    left, top, right, bottom = (v * SCALE for v in word["box"])
    ink = parse_color(word["color"])
    out = 3 * SCALE
    worst = 99.0
    width, height = image.size
    for x0, y0, x1, y1 in (
        (left, top - out, right, top - out + 1),
        (left, bottom + out, right, bottom + out + 1),
        (left - out, top, left - out + 1, bottom),
        (right + out, top, right + out + 1, bottom),
    ):
        x0, y0 = max(0, int(x0)), max(0, int(y0))
        x1, y1 = min(width, int(x1) + 1), min(height, int(y1) + 1)
        if x1 <= x0 or y1 <= y0:
            continue
        pixels = list(image.crop((x0, y0, x1, y1)).get_flattened_data())
        mean = tuple(sum(p[k] for p in pixels) / len(pixels) for k in range(3))
        worst = min(worst, contrast(ink, mean))
    return round(worst, 2)


class Clock:
    def __init__(self, page):
        self.page = page

    def hold(self):
        now = self.page.evaluate("Date.now()")
        self.page.clock.pause_at((now + 20) / 1000)

    def run(self, ms: float):
        left = int(round(ms))
        while left > 0:
            step = min(16, left)
            self.page.clock.run_for(step)
            left -= step
        time.sleep(0.05)

    def release(self):
        self.page.clock.resume()


def open_app(browser, base: str, scheme: str, reduced: bool, held: bool):
    context = browser.new_context(
        viewport=SIZE,
        device_scale_factor=SCALE,
        locale="fr-FR",
        color_scheme=scheme,
        reduced_motion="reduce" if reduced else "no-preference",
        # A finger: the page resolves its moment on a touch, which a mouse does not give.
        has_touch=True,
    )
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.clock.install()
    page.goto(base + "/")
    page.wait_for_selector('[data-testid="launch-overlay"]', timeout=240_000)
    clock = Clock(page)
    if held:
        clock.hold()
        # To the instant the launch starts to leave: the first drop's clock starts there.
        for _ in range(600):
            if page.query_selector('[data-testid="onboarding-pager-pages"]') is not None:
                opacity = page.evaluate(OPACITY, "launch-overlay")
                if opacity is None or opacity < 0.999:
                    break
            clock.run(16)
    return context, page, clock, errors


def swipe(page):
    y = SIZE["height"] * 0.58
    start, end = SIZE["width"] * 0.8, SIZE["width"] * 0.2
    page.mouse.move(start, y)
    page.mouse.down()
    for k in range(1, 9):
        page.mouse.move(start + (end - start) * k / 8, y)
        page.wait_for_timeout(16)
    page.mouse.up()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("web", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--only", nargs="*", default=["sequence", "skip", "reduced", "skies"])
    parser.add_argument("--schemes", nargs="*", default=["light", "dark"])
    args = parser.parse_args()
    from playwright.sync_api import sync_playwright

    previous = args.out / "report.json"
    report: dict = json.loads(previous.read_text()) if previous.exists() else {}
    problems = 0
    with serve(args.web) as base, sync_playwright() as p:
        browser = p.chromium.launch(args=CHROMIUM)
        for scheme in args.schemes:
            folder = args.out / scheme
            entry = report.setdefault(scheme, {})
            if "sequence" in args.only:
                context, page, clock, errors = open_app(browser, base, scheme, False, True)
                elapsed = 0
                frames = {}
                for index, (name, at_ms) in enumerate(SEQUENCE):
                    clock.run(at_ms - elapsed)
                    elapsed = at_ms
                    image = shot(page, folder / "sequence" / f"{index + 1:02d}-{name}-{at_ms:05d}.png")
                    frames[name] = {
                        "night": page.evaluate(OPACITY, "first-drop-night"),
                        "ink": page.evaluate(INK_BOXES),
                    }
                    if name == "repos":
                        words = page.evaluate(WORDS)
                        frames[name]["words"] = [
                            {**w, "contrast": measured_contrast(image, w)} for w in words
                        ]
                entry["sequence"] = frames
                entry["errors"] = errors
                context.close()
            if "skip" in args.only:
                context, page, clock, errors = open_app(browser, base, scheme, False, True)
                clock.run(900)
                shot(page, folder / "skip" / "01-avant-0900.png")
                page.touchscreen.tap(195, 500)
                clock.run(16)
                for at_ms, name in ((0, "02-toucher"), (160, "03-160ms"), (400, "04-400ms")):
                    clock.run(at_ms if at_ms == 0 else (160 if at_ms == 160 else 240))
                    shot(page, folder / "skip" / f"{name}.png")
                entry["skip"] = {
                    "night": page.evaluate(OPACITY, "first-drop-night"),
                    "copy": page.evaluate(OPACITY, "onboarding-copy-bareEarth"),
                }
                context.close()
            if "reduced" in args.only:
                context, page, clock, errors = open_app(browser, base, scheme, True, True)
                elapsed = 0
                for index, (name, at_ms) in enumerate((("encre", 500), ("fondu", 1200), ("repos", 4000))):
                    clock.run(at_ms - elapsed)
                    elapsed = at_ms
                    shot(page, folder / "reduced" / f"{index + 1:02d}-{name}-{at_ms:05d}.png")
                entry["reduced"] = {"fall": page.query_selector('[data-testid="first-drop-fall"]') is not None}
                context.close()
            if "skies" in args.only:
                context, page, clock, errors = open_app(browser, base, scheme, False, False)
                page.wait_for_selector('[data-testid="onboarding-pager-pages"]', timeout=240_000)
                # The first drop plays to its end; then each page at rest.
                page.wait_for_function(
                    "() => !document.querySelector('[data-testid=\"first-drop-night\"]')", timeout=60_000
                )
                page.wait_for_timeout(800)
                skies = {}
                for index, (page_id, sky) in enumerate(zip(PAGES, SKIES)):
                    if index > 0:
                        swipe(page)
                        page.wait_for_timeout(4200)
                    image = shot(page, folder / "skies" / f"{index + 1:02d}-{page_id}-{sky}.png")
                    words = [
                        {**w, "contrast": measured_contrast(image, w)}
                        for w in page.evaluate(WORDS)
                        if w["block"].startswith("onboarding") and "caption" not in w["block"]
                    ]
                    skies[sky] = {"words": words, "top": image.getpixel((20, 4)), "bottom": image.getpixel((20, SIZE["height"] * SCALE - 8))}
                    for w in words:
                        # The end-of-verse ornament is a drawing, not a word: 3:1 (graphics).
                        w["least"] = 3.0 if w["text"].startswith("\u06dd") else 4.5
                        if w["contrast"] < w["least"]:
                            problems += 1
                            print(f"[{scheme}] {sky}: « {w['text']} » ({w['block']}) {w['contrast']}:1")
                entry["skies"] = skies
                entry["errors"] = errors
                context.close()
            args.out.mkdir(parents=True, exist_ok=True)
            previous.write_text(json.dumps(report, ensure_ascii=False, indent=1))
        browser.close()
    print(f"{problems} contraste(s) sous 4,5." if problems else "Tous les contrastes mesurés sont à 4,5 ou plus.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
