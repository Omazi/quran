"""Photographs the first launch in motion from the app's web export, at the size of an iPhone 13
(390 × 844 points), in dark and light, and measures the Quran text against the
boxes that hold it (owner, 28 November 2026: the recited line was cut under its letters, and an
ordinary flick played the garden's growth in the time of the swipe).

    npx expo export --platform web --output-dir /tmp/web
    python3 -I tools/onboarding-shots/motion.py /tmp/web --out /tmp/onboarding-motion

It writes, in the output folder:

- `<dark|light>/NN-<page>.png`: each of the ten pages at rest;
- `<dark|light>/mid-swipe/…`: a finger holding the page a quarter, half and three quarters of the
  way to the next (the scroll offset is simulated by a drag that is not released);
- `<dark|light>/flick/<name>-<ms>.png`: an ordinary flick to the next page, photographed 0, 100,
  200, 300, 400, 600, 900 and 1200 ms after the finger lifts, and three flicks in a row. The page's
  clock is the browser's, stepped by hand (Playwright's `clock`), so each picture is the frame of
  its millisecond whatever the speed of the machine;
- `report.json`: for every word of the recited line and of the mushaf page, its ink (the pixels
  its glyphs draw, found by photographing the text and then hiding it) against the box of its
  text, and the pill against the ink of its word; and where the scene and the page were on each
  frame of a flick.

It ends with a non-zero status when a glyph leaves the box of its text, when the pill does not
hold its word, or when the garden moved with the finger.

What it cannot show. The web export has no safe areas (Expo Router's web provider gives zero
insets): everything sits 47 points higher than on the iPhone, with the same distances between the
pieces. And a browser does not cut a text at the box of its text as iOS does: this is why the
ink is measured against that box instead of being looked for in the picture.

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

from PIL import Image, ImageChops

SIZE = {"width": 390, "height": 844}
# Pixels a point: 2 by default (a software-drawn browser at 3 needs more memory than a busy
# machine has); `--scale 3` gives the iPhone's own.
SCALE = 2
PAGES = [
    "bareEarth", "growing", "hizb60", "drying", "dead", "revival", "voice", "recognition",
    "friends", "readsArabic", "setup",
]
CHROMIUM = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
FLICK_FRAMES_MS = [0, 100, 200, 300, 400, 600, 900, 1200]

# Where the stage is: read from the styles the app writes at every frame.
STATE = r"""
() => {
  const q = (id) => document.querySelector(`[data-testid="${id}"]`);
  const opacity = (el) => (el ? parseFloat(getComputedStyle(el).opacity || '1') : null);
  const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const layers = {};
  for (const el of document.querySelectorAll('[data-testid^="onboarding-garden-"]')) {
    const id = el.getAttribute('data-testid').slice('onboarding-garden-'.length);
    if (id === 'plane') continue;
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
    layers[id] = { opacity: +opacity(el).toFixed(3), y: +m.f.toFixed(2), scaleY: +m.d.toFixed(3) };
  }
  const garden = q('onboarding-garden');
  const copies = {};
  for (const el of document.querySelectorAll('[data-testid^="onboarding-copy-"]')) {
    copies[el.getAttribute('data-testid').slice('onboarding-copy-'.length)] = +el.getBoundingClientRect().left.toFixed(1);
  }
  const lit = [...document.querySelectorAll('[data-testid^="onboarding-verse-word-"]')]
    .filter((el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity || '1'); return o > 0.75; })
    .map((el) => +el.getAttribute('data-testid').split('-').pop());
  return { layers, gardenRect: rect(garden), gardenOpacity: opacity(garden), copies, lit };
}
"""

# The boxes of the Quran texts of the recited line and of the mushaf page, and the pill's.
BOXES = r"""
(prefix) => {
  const visible = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === 'none') return 0; o *= parseFloat(s.opacity || '1'); } return o; };
  const box = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const words = [];
  for (const el of document.querySelectorAll(`[data-testid^="${prefix}"]`)) {
    const id = el.getAttribute('data-testid');
    if (!/\d+$/.test(id)) continue;
    const o = visible(el);
    if (o < 0.2) continue;
    // The text itself: the element, or its first text child (a word of the mushaf page is a view
    // around its texts).
    const text = el.childElementCount === 0 ? el : el.firstElementChild;
    const s = getComputedStyle(text);
    words.push({ id, text: el.textContent, box: box(text), opacity: +o.toFixed(2),
      lineHeight: parseFloat(s.lineHeight), fontSize: parseFloat(s.fontSize), fontFamily: s.fontFamily });
  }
  const pills = [];
  for (const el of document.querySelectorAll('[data-testid="onboarding-verse-pill"]')) {
    const o = visible(el);
    if (o < 0.05) continue;
    const rs = [...el.children].map((c) => c.getBoundingClientRect());
    pills.push({ box: [Math.min(...rs.map((r) => r.left)), Math.min(...rs.map((r) => r.top)),
      Math.max(...rs.map((r) => r.right)), Math.max(...rs.map((r) => r.bottom))], opacity: +o.toFixed(3) });
  }
  // What could clip the texts: every ancestor that hides its overflow, up to the document.
  const clips = [];
  const first = document.querySelector(`[data-testid^="${prefix}"]`);
  for (let e = first && first.parentElement; e && e.nodeType === 1; e = e.parentElement) {
    const s = getComputedStyle(e);
    if (s.overflow !== 'visible' || s.overflowY !== 'visible') clips.push({ id: e.getAttribute('data-testid'), box: box(e) });
  }
  return { words, pills, clips };
}
"""


@contextlib.contextmanager
def serve(folder: Path):
    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def handle(self):
            # A browser that closes its tab drops its connections: nothing to report.
            with contextlib.suppress(ConnectionError):
                super().handle()

        def send_head(self):
            path = Path(self.translate_path(self.path))
            if not path.exists():
                self.path = "/index.html"
            return super().send_head()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(folder)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_address[1]}"
    finally:
        server.shutdown()


class Clock:
    """The page's clock, stepped by hand once `hold()` is called."""

    def __init__(self, page):
        self.page = page
        self.held = False

    def hold(self):
        # 50 ms from now (Playwright's Python takes seconds): then time stands still.
        now = self.page.evaluate("Date.now()")
        self.page.clock.pause_at((now + 50) / 1000)
        self.held = True

    def run(self, ms: int):
        """Advances the page by `ms`, a frame at a time, leaving the pictures the time to load."""
        left = ms
        while left > 0:
            step = min(16, left)
            self.page.clock.run_for(step)
            left -= step
        time.sleep(0.03)

    def release(self):
        self.page.clock.resume()
        self.held = False


def drag(page, share_from: float, share_to: float, clock: Clock | None, ms: int = 130, lift: bool = True):
    """A finger across the pager, from a share of the width to another, in about `ms`."""
    y = SIZE["height"] * 0.58
    start, end = SIZE["width"] * share_from, SIZE["width"] * share_to
    page.mouse.move(start, y)
    page.mouse.down()
    steps = max(4, ms // 16)
    for k in range(1, steps + 1):
        page.mouse.move(start + (end - start) * k / steps, y)
        if clock is not None and clock.held:
            page.clock.run_for(16)
            time.sleep(0.008)
        else:
            page.wait_for_timeout(16)
    if lift:
        page.mouse.up()


def shot(page, path: Path) -> Image.Image:
    path.parent.mkdir(parents=True, exist_ok=True)
    data = page.screenshot(path=str(path))
    return Image.open(io.BytesIO(data)).convert("RGB")


def ink_of(page, prefix: str) -> tuple[dict, Image.Image]:
    """The boxes of the texts, and the pixels their glyphs draw (shown minus hidden)."""
    boxes = page.evaluate(BOXES, prefix)
    shown = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    tag = page.add_style_tag(
        content=f'[data-testid^="{prefix}"], [data-testid^="{prefix}"] * {{ color: transparent !important; }}'
    )
    hidden = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    tag.evaluate("(el) => el.remove()")
    diff = ImageChops.difference(shown, hidden).convert("L").point(lambda v: 255 if v > 14 else 0)
    return boxes, diff


def ink_of_each(page, prefix: str) -> tuple[dict, dict]:
    """The same for texts set on several rows: each word hidden alone, so its ink is its own."""
    boxes = page.evaluate(BOXES, prefix)
    shown = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
    diffs = {}
    for word in boxes["words"]:
        tag = page.add_style_tag(
            content=f'[data-testid="{word["id"]}"], [data-testid="{word["id"]}"] * {{ color: transparent !important; }}'
        )
        hidden = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
        tag.evaluate("(el) => el.remove()")
        diffs[word["id"]] = ImageChops.difference(shown, hidden).convert("L").point(lambda v: 255 if v > 14 else 0)
    return boxes, diffs


# How far around the box of a text its ink is looked for, in points.
AROUND = 40


def check_ink(boxes: dict, diff, label: str) -> tuple[list, list, list]:
    """Each word's ink against the box of its text; the pill against the ink of its word."""
    results, problems = [], []
    for word in boxes["words"]:
        left, top, right, bottom = word["box"]
        # The ink of this word: the columns of its box (words of a row do not overlap sideways),
        # and the rows around it; or its own picture when each word was hidden alone.
        own = diff[word["id"]] if isinstance(diff, dict) else diff
        first = max(0, round((top - AROUND) * SCALE))
        column = own.crop((round(left * SCALE), first, round(right * SCALE), round((bottom + AROUND) * SCALE)))
        found = column.getbbox()
        if found is None:
            continue
        ink_top, ink_bottom = (first + found[1]) / SCALE, (first + found[3]) / SCALE
        above, below = ink_top - top, bottom - ink_bottom
        entry = {
            "word": word["id"], "text": word["text"], "box": [round(v, 2) for v in word["box"]],
            "ink": [round(ink_top, 2), round(ink_bottom, 2)], "roomAbove": round(above, 2),
            "roomBelow": round(below, 2), "lineHeight": word["lineHeight"], "fontSize": word["fontSize"],
            "boxHeight": round(bottom - top, 2),
        }
        results.append(entry)
        if above < 0.5 or below < 0.5:
            problems.append(f"{label}: l'encre de « {word['text']} » sort de sa boîte (haut {above:.1f}, bas {below:.1f} pt)")
        if (bottom - top) + 0.5 < word["lineHeight"]:
            problems.append(f"{label}: la boîte de « {word['text']} » ({bottom - top:.1f} pt) est plus courte que sa ligne ({word['lineHeight']:.1f} pt)")
        for clip in boxes["clips"]:
            c = clip["box"]
            if ink_top < c[1] - 0.5 or ink_bottom > c[3] + 0.5:
                problems.append(f"{label}: « {word['text']} » est coupé par {clip['id']}")
    pills = []
    for pill in boxes["pills"] if not isinstance(diff, dict) else []:
        pl, pt, pr, pb = pill["box"]
        # The ink of the word under the pill, sideways too.
        wide = diff.crop((round(pl * SCALE), round((pt - 30) * SCALE), round(pr * SCALE), round((pb + 30) * SCALE)))
        fw = wide.getbbox()
        ink = [pl + fw[0] / SCALE, pt - 30 + fw[1] / SCALE, pl + fw[2] / SCALE, pt - 30 + fw[3] / SCALE]
        air = {"left": ink[0] - pl, "top": ink[1] - pt, "right": pr - ink[2], "bottom": pb - ink[3]}
        pills.append({
            "pill": [round(v, 2) for v in pill["box"]], "size": [round(pr - pl, 2), round(pb - pt, 2)],
            "ink": [round(v, 2) for v in ink], "air": {k: round(v, 2) for k, v in air.items()},
            "opacity": pill["opacity"],
        })
        if min(air["top"], air["bottom"]) < 2:
            problems.append(f"{label}: la pastille ne contient pas son mot (air haut {air['top']:.1f}, bas {air['bottom']:.1f} pt)")
        if abs(air["top"] - air["bottom"]) > 6:
            problems.append(f"{label}: le mot n'est pas centré dans sa pastille (haut {air['top']:.1f}, bas {air['bottom']:.1f} pt)")
    return results, problems, pills


def check_flick(label: str, timeline: dict, single: bool) -> list:
    """An ordinary flick: the page is in at once, the garden never blinks, and its growth is not
    played in the time of the swipe (it has barely begun at 100 ms, is not over at 400 ms)."""
    problems = []
    rest = timeline["repos"]
    for at, state in timeline.items():
        if single and state["gardenOpacity"] is not None and state["gardenOpacity"] < 0.98:
            problems.append(f"{label}: le jardin s'efface à {at} ms (opacité {state['gardenOpacity']})")
    if not single:
        return problems
    start = timeline["0"]
    # The page that comes: its words are within 30 points of their place 200 ms after the release.
    for page_id, left in rest["copies"].items():
        if abs(left - 24) < 1 and abs(timeline["200"]["copies"].get(page_id, 999) - left) > 30:
            problems.append(f"{label}: la page n'est pas arrivée à 200 ms")
    def changed(state):
        return sum(
            abs(look["opacity"] - start["layers"].get(layer, {"opacity": 0})["opacity"])
            for layer, look in state["layers"].items()
        )
    if changed(timeline["100"]) > 0.25:
        problems.append(f"{label}: le jardin a déjà changé 100 ms après le geste")
    whole = {layer for layer, look in rest["layers"].items() if look["opacity"] > 0.99}
    at_400 = timeline["400"]["layers"]
    if whole and all(at_400.get(layer, {"opacity": 0})["opacity"] > 0.99 for layer in whole) and whole != {
        layer for layer, look in start["layers"].items() if look["opacity"] > 0.99
    }:
        problems.append(f"{label}: la croissance est déjà finie à 400 ms")
    return problems


def open_app(browser, base: str, scheme: str):
    context = browser.new_context(
        viewport={"width": SIZE["width"], "height": SIZE["height"]},
        device_scale_factor=SCALE,
        locale="fr-FR",
        color_scheme=scheme,
        is_mobile=False,
        has_touch=False,
    )
    page = context.new_page()
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.clock.install()
    page.goto(base + "/")
    page.wait_for_selector('[data-testid="onboarding-pager-pages"]', timeout=240_000)
    page.wait_for_timeout(3000)
    return context, page, errors


def go_to(page, index: int, at: int) -> int:
    """Turns the pages one flick at a time from page `at` to page `index`, and lets each settle."""
    while at < index:
        drag(page, 0.82, 0.2, None)
        page.wait_for_timeout(2600)
        at += 1
    while at > index:
        drag(page, 0.2, 0.82, None)
        page.wait_for_timeout(2600)
        at -= 1
    return at


def main() -> int:
    global SCALE
    parser = argparse.ArgumentParser()
    parser.add_argument("web", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--schemes", nargs="*", default=["dark", "light"])
    parser.add_argument("--only", nargs="*", default=["pages", "mid", "flick"])
    parser.add_argument("--scale", type=int, default=2)
    args = parser.parse_args()
    SCALE = args.scale
    from playwright.sync_api import sync_playwright

    previous = args.out / "report.json"
    report: dict = json.loads(previous.read_text()) if previous.exists() else {}
    problems: list[str] = []
    with serve(args.web) as base, sync_playwright() as p:
        browser = p.chromium.launch(args=CHROMIUM)
        for scheme in args.schemes:
            folder = args.out / scheme
            entry = report.setdefault(scheme, {})

            if "pages" in args.only:
                context, page, errors = open_app(browser, base, scheme)
                at = 0
                inks = {}
                for index, name in enumerate(PAGES):
                    at = go_to(page, index, at)
                    if name == "voice":
                        # The demonstration reads its page: a few words in, the highlight is on one.
                        page.wait_for_timeout(2500)
                    label = f"{index + 1:02d}-{name}"
                    shot(page, folder / f"{label}.png")
                    if index <= 5:
                        clock = Clock(page)
                        clock.hold()
                        boxes, diff = ink_of(page, "onboarding-verse-word-")
                        clock.release()
                        words, found, pills = check_ink(boxes, diff, f"{scheme} {label}")
                        inks[label] = {"words": words, "pills": pills, "clips": boxes["clips"]}
                        problems += found
                    if name == "voice":
                        # Time stands still while each word is hidden in turn.
                        clock = Clock(page)
                        clock.hold()
                        boxes, diffs = ink_of_each(page, "onboarding-word-")
                        clock.release()
                        words, found, pills = check_ink(boxes, diffs, f"{scheme} {label}")
                        inks[label] = {"words": words, "clips": boxes["clips"]}
                        problems += found
                entry["ink"] = inks
                entry["errors"] = errors
                context.close()

            if "mid" in args.only:
                context, page, errors = open_app(browser, base, scheme)
                at = 0
                held = {}
                for start, name in [(0, "terre-nue-vers-eau"), (1, "eau-vers-murs"), (4, "mort-vers-eau-revient"), (5, "revient-vers-voix")]:
                    at = go_to(page, start, at)
                    before = page.evaluate(STATE)
                    y = SIZE["height"] * 0.58
                    x0 = SIZE["width"] * 0.9
                    x = x0
                    page.mouse.move(x, y)
                    page.mouse.down()
                    frames = {}
                    for quarter in (25, 50, 75):
                        # The first 8 points of a drag are its dead zone (a tap stays a tap).
                        target = x0 - SIZE["width"] * quarter / 100 - 8
                        for k in range(1, 9):
                            page.mouse.move(x + (target - x) * k / 8, y)
                            page.wait_for_timeout(30)
                        x = target
                        # The finger holds the page: a second later nothing of the garden has grown.
                        page.wait_for_timeout(1000)
                        shot(page, folder / "mid-swipe" / f"{start + 1:02d}-{name}-{quarter}.png")
                        frames[str(quarter)] = page.evaluate(STATE)
                    # Back where it was, then let go: the page returns.
                    for k in range(1, 9):
                        page.mouse.move(x + (x0 - x) * k / 8, y)
                        page.wait_for_timeout(30)
                    page.mouse.up()
                    page.wait_for_timeout(1500)
                    held[name] = {"rest": before, "held": frames}
                    grown = [
                        f"{quarter} %: {layer}"
                        for quarter, state in frames.items()
                        for layer, look in state["layers"].items()
                        if abs(look["opacity"] - before["layers"].get(layer, {"opacity": 0})["opacity"]) > 0.02
                        or abs(look["y"] - before["layers"].get(layer, {"y": 0})["y"]) > 0.5
                    ]
                    if grown:
                        problems.append(f"{scheme} {name}: le jardin a changé sous le doigt ({', '.join(grown[:4])})")
                entry["midSwipe"] = held
                context.close()

            if "flick" in args.only:
                flicks = {}
                for name, start, count in [("01-vers-eau", 0, 1), ("02-vers-murs", 1, 1), ("05-eau-revient", 4, 1), ("3-coups-de-suite", 0, 3)]:
                    context, page, errors = open_app(browser, base, scheme)
                    go_to(page, start, 0)
                    clock = Clock(page)
                    clock.hold()
                    clock.run(200)
                    timeline = {}
                    # Several flicks: the frames of each are numbered, so they sort in time.
                    part = (lambda n: f"-{n + 1}") if count > 1 else (lambda n: "")
                    for n in range(count):
                        drag(page, 0.78, 0.3, clock, ms=110)
                        if n < count - 1:
                            # The next flick comes 180 ms after the finger lifts.
                            for at_ms in (0, 100):
                                if at_ms:
                                    clock.run(100)
                                shot(page, folder / "flick" / f"{name}{part(n)}-{at_ms:04d}.png")
                                timeline[f"{n + 1}:{at_ms}"] = page.evaluate(STATE)
                            clock.run(80)
                    elapsed = 0
                    for at_ms in FLICK_FRAMES_MS:
                        clock.run(at_ms - elapsed)
                        elapsed = at_ms
                        shot(page, folder / "flick" / f"{name}{part(count - 1)}-{at_ms:04d}.png")
                        timeline[str(at_ms)] = page.evaluate(STATE)
                    clock.run(1500)
                    shot(page, folder / "flick" / f"{name}{part(count - 1)}-repos.png")
                    timeline["repos"] = page.evaluate(STATE)
                    problems += check_flick(f"{scheme} {name}", timeline, single=count == 1)
                    flicks[name] = timeline
                    clock.release()
                    context.close()
                entry["flick"] = flicks
            args.out.mkdir(parents=True, exist_ok=True)
            previous.write_text(json.dumps(report, ensure_ascii=False, indent=1))
        browser.close()
    for line in problems:
        print(line)
    print(f"{len(problems)} défaut(s)." if problems else "Aucun défaut.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
