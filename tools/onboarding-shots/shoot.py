"""Photographs every page of the first launch from the app's web export, on three iPhone sizes,
and checks that nothing covers anything (owner, 27 November 2026: "no overlaps anywhere").

Since D113 the first launch is four pages; page 3 is photographed again after a touch on its
garden (the water back), page 4 again with « Me le rappeler » off. The eleven pages of Réglages ›
Revoir la présentation need a finished introduction, which a fresh web export does not have: they
are photographed by the iOS check (tools/ci/screens.py, `intro-revue-*`).

    npx expo export --platform web --output-dir /tmp/web
    python3 -I tools/onboarding-shots/shoot.py /tmp/web --out /tmp/onboarding-shots [--rtl] [--dark]

The pages are turned as a finger does: a horizontal drag on the pager (from right to left, from
left to right with --rtl). On each page, once it has settled, every visible piece of text and
every card is measured in the page (its box on screen, its opacity through its parents) and the
pairs that intersect are reported. The safe areas of each iPhone are given to the app as the
phone would (the CSS `env(safe-area-inset-*)` the app reads on the web).

It writes `<size>/<NN>-<page>.png` and `report.json` in the output folder, prints the overlaps,
and ends with a non-zero status when there is one.

Needs Python with Playwright and its Chromium.
"""

from __future__ import annotations

import argparse
import contextlib
import functools
import http.server
import json
import sys
import threading
from pathlib import Path

# The three iPhones the owner named, with their safe areas (points).
SIZES = {
    "375x667": {"width": 375, "height": 667, "top": 20, "bottom": 0},
    "390x844": {"width": 390, "height": 844, "top": 47, "bottom": 34},
    # The size of the ui-award mockups (iPhone 15, D98).
    "393x852": {"width": 393, "height": 852, "top": 59, "bottom": 34},
    "430x932": {"width": 430, "height": 932, "top": 59, "bottom": 34},
}
# The four pages of the first launch (D113: src/features/onboarding/pages.ts, FIRST_LAUNCH_PAGES).
PAGES = ["bareEarth", "gardens", "drought", "setup"]
# Page 2 grows alone (2.2 s), steps back (0.5 s) and shows the gardens to come (1.35 s); page 3
# dries (1.4 s) and its drop comes (0.4 s). A software-drawn browser runs late: a margin.
SETTLE_MS = {"bareEarth": 7500, "gardens": 5200, "drought": 3200}
# What a page shows once touched: (suffix, what to touch, how long to wait).
TOUCHED = {
    "drought": ("eau-revenue", '[data-testid="onboarding-touch-garden"]', 2600),
    "setup": ("rappel-coupe", '[role="switch"]', 800),
}
RECOGNITION = PAGES.index("recognition") if "recognition" in PAGES else -1
# The recognition story's moments (recognition-story.ts), photographed one by one: each waits for
# the state line under the rosette to say its moment (the clock of a software-drawn browser runs
# late), then for a beat of the moment.
STORY_SHOTS = [
    ("a-toucher", "Touche pour écouter", 450),
    ("b-battement", "J’écoute…", 1300),
    ("c-trouve", "Trouvé", 200),
    ("d-carte", "Al-Kahf", 900),
]
STORY_SAYS_AR = {"a-toucher": "المس للاستماع", "b-battement": "أستمع…", "c-trouve": "وُجد", "d-carte": "الآية"}
STATE = '[data-testid="onboarding-recognition-state"]'
CHROMIUM = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

# Measured in the page: the text boxes and the cards, with their opacity through their parents.
MEASURE = r"""
() => {
  const W = innerWidth, H = innerHeight;
  const opacityOf = (el) => {
    let o = 1;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const s = getComputedStyle(e);
      if (s.display === 'none' || s.visibility === 'hidden') return 0;
      o *= parseFloat(s.opacity || '1');
    }
    return o;
  };
  // The words of the mushaf page are one block (each word is its own Text so that the highlight
  // can be measured, and a text box of the Quran font is taller than its line: its glyphs are not).
  const blockOf = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const id = e.getAttribute && e.getAttribute('data-testid');
      if (id && !/^onboarding-word-/.test(id)) return id;
    }
    return 'page';
  };
  const onScreen = (r) => r.width > 0.5 && r.height > 0.5 && r.right > 1 && r.left < W - 1 &&
    r.bottom > 1 && r.top < H - 1;
  const texts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || el.closest('[aria-hidden="true"]') && !el.closest('[data-testid^="onboarding"]')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    const opacity = opacityOf(el);
    if (opacity < 0.15 || !onScreen(r)) continue;
    texts.push({ text: n.textContent.trim().slice(0, 40), block: blockOf(el),
      box: [r.left, r.top, r.right, r.bottom], opacity });
  }
  const CARDS = ['onboarding-mushaf', 'onboarding-follow-bar', 'onboarding-found-card',
    'onboarding-recognition-tap', 'onboarding-pager-indicator', 'onboarding-swipe-hint',
    'onboarding-goal', 'onboarding-reminders', 'onboarding-finish', 'onboarding-friends-week',
    'onboarding-memorial-parts'];
  const cards = [];
  for (const id of CARDS) {
    for (const el of document.querySelectorAll(`[data-testid="${id}"]`)) {
      const r = el.getBoundingClientRect(); const opacity = opacityOf(el);
      if (opacity < 0.15 || !onScreen(r)) continue;
      cards.push({ block: id, box: [r.left, r.top, r.right, r.bottom], opacity });
    }
  }
  return { texts, cards };
}
"""


# The word highlight of the voice page (MOTION-SPEC.md §4): read every 60 ms; whenever it rests
# (the same box twice in a row), it must sit on one word, its width plus 6 pt either side
# (`voiceStoryLayout.pagePillPad`), centred on the word's line.
HIGHLIGHT = r"""
() => {
  const box = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const pill = document.querySelector('[data-testid="onboarding-word-highlight"]');
  if (!pill) return null;
  let o = 1; for (let e = pill; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity || '1');
  const words = [...document.querySelectorAll('[data-testid^="onboarding-word-"]')]
    .filter((el) => /onboarding-word-\d+$/.test(el.getAttribute('data-testid')))
    .map((el) => ({ index: +el.getAttribute('data-testid').split('-').pop(), box: box(el) }));
  return { pill: box(pill), opacity: o, words };
}
"""
PILL_PAD = 6.0


def highlight_errors(samples: list) -> dict:
    """How far the resting highlight is from the word it sits on, over the samples."""
    rests, worst, misses = 0, 0.0, []
    previous = None
    for sample in samples:
        if not sample or sample["opacity"] < 0.9:
            previous = None
            continue
        pill = sample["pill"]
        if previous is not None and max(abs(a - b) for a, b in zip(pill, previous)) < 0.5:
            rests += 1
            best = None
            for word in sample["words"]:
                w = word["box"]
                error = max(
                    abs(pill[0] - (w[0] - PILL_PAD)),
                    abs(pill[2] - (w[2] + PILL_PAD)),
                    abs((pill[1] + pill[3]) / 2 - (w[1] + w[3]) / 2),
                )
                if best is None or error < best[0]:
                    best = (error, word["index"])
            if best is not None:
                worst = max(worst, best[0])
                if best[0] > 1.0:
                    misses.append({"word": best[1], "error": round(best[0], 2)})
        previous = pill
    return {"rests": rests, "worst": round(worst, 2), "misses": misses[:10]}


def intersection(a, b) -> float:
    w = min(a[2], b[2]) - max(a[0], b[0])
    h = min(a[3], b[3]) - max(a[1], b[1])
    return w * h if w > 0.5 and h > 0.5 else 0.0


def inside(a, b, slack=1.0) -> bool:
    return a[0] >= b[0] - slack and a[1] >= b[1] - slack and a[2] <= b[2] + slack and a[3] <= b[3] + slack


def overlaps(measure: dict) -> list[str]:
    """Texts of different blocks that intersect, and texts or cards that a card covers."""
    found = []
    texts, cards = measure["texts"], measure["cards"]
    for i, a in enumerate(texts):
        for b in texts[i + 1:]:
            if a["block"] == b["block"]:
                continue
            area = intersection(a["box"], b["box"])
            if area > 4:
                found.append(f'texte « {a["text"]} » ({a["block"]}) sur « {b["text"]} » ({b["block"]}) : {area:.0f} pt²')
    for card in cards:
        for t in texts:
            if inside(t["box"], card["box"]) or t["block"] == card["block"]:
                continue
            if t["block"].startswith(card["block"]):
                continue
            area = intersection(t["box"], card["box"])
            if area > 4:
                found.append(f'{card["block"]} couvre « {t["text"]} » ({t["block"]}) : {area:.0f} pt²')
    for i, a in enumerate(cards):
        for b in cards[i + 1:]:
            if inside(a["box"], b["box"]) or inside(b["box"], a["box"]):
                continue
            area = intersection(a["box"], b["box"])
            if area > 4:
                found.append(f'{a["block"]} sur {b["block"]} : {area:.0f} pt²')
    return found


@contextlib.contextmanager
def serve(folder: Path):
    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def send_head(self):
            # A single-page app: every address that is not a file is the app.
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


def safe_area_css(size: dict) -> str:
    return (
        'body > div[style*="safe-area-inset-top"] {'
        f' padding-top: {size["top"]}px !important; padding-bottom: {size["bottom"]}px !important; }}'
    )


def turn_page(page, size: dict, rtl: bool) -> None:
    """A finger's swipe across the pager: 60 % of the width in 220 ms, then lifted."""
    y = size["height"] * 0.55
    start, end = (size["width"] * 0.8, size["width"] * 0.2)
    if rtl:
        start, end = end, start
    page.mouse.move(start, y)
    page.mouse.down()
    steps = 12
    for k in range(1, steps + 1):
        page.mouse.move(start + (end - start) * k / steps, y)
        page.wait_for_timeout(18)
    page.mouse.up()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("web", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--rtl", action="store_true", help="the app in Arabic (right to left)")
    parser.add_argument("--dark", action="store_true", help="the phone in the dark appearance")
    parser.add_argument("--sizes", nargs="*", default=list(SIZES))
    args = parser.parse_args()
    from playwright.sync_api import sync_playwright

    # A run for some sizes keeps what an earlier run wrote for the others (a long run can be
    # split, and a browser can be killed by a busy machine).
    previous = args.out / "report.json"
    report: dict = json.loads(previous.read_text()) if previous.exists() else {}
    problems = 0
    with serve(args.web) as base, sync_playwright() as p:
        browser = p.chromium.launch(args=CHROMIUM)
        for name in args.sizes:
            size = SIZES[name]
            folder = args.out / name
            folder.mkdir(parents=True, exist_ok=True)
            context = browser.new_context(
                viewport={"width": size["width"], "height": size["height"]},
                device_scale_factor=2,
                locale="ar" if args.rtl else "fr-FR",
                color_scheme="dark" if args.dark else "light",
                is_mobile=False,
                has_touch=False,
            )
            page = context.new_page()
            errors: list[str] = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(base + "/")
            page.add_style_tag(content=safe_area_css(size))
            page.wait_for_selector('[data-testid="onboarding-pager-pages"]', timeout=180_000)
            page.wait_for_timeout(2500)
            results = []
            for index, page_id in enumerate(PAGES):
                if index > 0:
                    turn_page(page, size, args.rtl)
                    page.wait_for_timeout(SETTLE_MS.get(page_id, 1400))
                else:
                    # The first page opens on the first drop (D61): its dawn, about 7.5 s in.
                    page.wait_for_timeout(SETTLE_MS.get(page_id, 0))
                if page_id == "voice":
                    samples = []
                    for _ in range(110):
                        samples.append(page.evaluate(HIGHLIGHT))
                        page.wait_for_timeout(60)
                    fit = highlight_errors(samples)
                    print(f"[{name}] surbrillance : {fit['rests']} positions de repos, écart max {fit['worst']} pt")
                    report.setdefault("highlight", {})[name] = fit
                    if fit["misses"] or fit["rests"] == 0:
                        print(f"[{name}] surbrillance hors du mot : {fit['misses']}")
                        problems += 1
                shots = STORY_SHOTS if index == RECOGNITION else [("", None, 0)]
                for suffix, says, after in shots:
                    if says is not None:
                        if args.rtl:
                            says = STORY_SAYS_AR[suffix]
                        page.wait_for_function(
                            "([sel, text]) => (document.querySelector(sel)?.textContent || '').includes(text)",
                            arg=[STATE, says],
                            timeout=30_000,
                        )
                        page.wait_for_timeout(after)
                    label = f"{index + 1:02d}-{page_id}" + (f"-{suffix}" if suffix else "")
                    page.screenshot(path=str(folder / f"{label}.png"))
                    measure = page.evaluate(MEASURE)
                    found = overlaps(measure)
                    results.append({"page": label, "overlaps": found, "measure": measure})
                    for line in found:
                        print(f"[{name}] {label}: {line}")
                    problems += len(found)
                if page_id in TOUCHED:
                    suffix, target, after = TOUCHED[page_id]
                    page.click(target)
                    page.wait_for_timeout(after)
                    label = f"{index + 1:02d}-{page_id}-{suffix}"
                    page.screenshot(path=str(folder / f"{label}.png"))
                    measure = page.evaluate(MEASURE)
                    found = overlaps(measure)
                    results.append({"page": label, "overlaps": found, "measure": measure})
                    for line in found:
                        print(f"[{name}] {label}: {line}")
                    problems += len(found)
            report[name] = {**report.get(name, {}), "pages": results, "errors": errors}
            args.out.mkdir(parents=True, exist_ok=True)
            previous.write_text(json.dumps(report, ensure_ascii=False, indent=1))
            if errors:
                print(f"[{name}] page errors: {errors[:3]}")
            context.close()
        browser.close()
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=1))
    print(f"{problems} chevauchement(s)." if problems else "Aucun chevauchement.")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
