"""Photographs the screens of « Lire pour un défunt » (D59) from the app's web export, in French
and in Arabic, by day and at night, at the mockup's size (393 x 852 points, 2x).

    npx expo export --platform web --output-dir /tmp/web --clear
    python3 -I tools/memorial-shots/shoot.py /tmp/web --out /tmp/memorial-shots [--only khatma]

The hour is the browser's clock (Paris): 10:00 gives the dawn, 15:30 the dusk, 21:30 the night
(`memorialMoodAt`). The screens show the demonstration's khatmas (`demo-abdallah`, and the completed
`demo-abdallah-complete`), as the Proches tab shows its demonstration with no server. The reader is
opened by the khatma's own « Lire ma part » button.

Needs Python with Playwright and its Chromium.
"""

from __future__ import annotations

import argparse
import contextlib
import datetime
import functools
import http.server
import json
import sys
import threading
from pathlib import Path

SIZE = {"width": 393, "height": 852, "top": 59, "bottom": 34}
CHROMIUM = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
PARIS = datetime.timezone(datetime.timedelta(hours=1))
HOURS = {"jour": (10, 0), "crepuscule": (15, 30), "nuit": (21, 30)}
DEMO = "demo-abdallah"

# name, address, hour of the "day" shot, what to do before the shot
SCREENS = [
    ("00-entree-coran", "/quran", "jour", "entry"),
    ("01-presentation", "/memorial", "jour", None),
    ("01b-son-prenom", "/memorial/new", "jour", None),
    ("02-son-jardin-est-ne", f"/memorial/{DEMO}/born", "jour", None),
    ("03-choisis-ta-part", f"/memorial/{DEMO}/choose", "jour", "select17"),
    ("03b-le-juz-17-est-a-toi", f"/memorial/{DEMO}/choose", "jour", "take17"),
    ("04-la-khatma-partagee", f"/memorial/{DEMO}", "jour", None),
    ("06-lire-sa-part", f"/memorial/{DEMO}", "jour", "read"),
    ("07-douas", f"/memorial/{DEMO}/duas", "jour", None),
    ("08-les-30-juz-sont-lus", f"/memorial/{DEMO}-complete", "crepuscule", None),
]


@contextlib.contextmanager
def serve(folder: Path):
    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def handle(self):
            # A screenshot that ends a page cuts its downloads: not an error of the app.
            with contextlib.suppress(ConnectionError):
                super().handle()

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


SAFE_AREA = (
    'body > div[style*="safe-area-inset-top"] {'
    f' padding-top: {SIZE["top"]}px !important; padding-bottom: {SIZE["bottom"]}px !important; }}'
)

# Past the first launch: the app's own first-launch settings, with the introduction marked done.
FINISH_INTRODUCTION = r"""
() => {
  const raw = localStorage.getItem('app-data');
  if (!raw) return false;
  const data = JSON.parse(raw);
  data.settings.onboardingCompleted = true;
  localStorage.setItem('app-data', JSON.stringify(data));
  return true;
}
"""


def shoot(base: str, browser, out: Path, lang: str, mood: str, only: str | None, errors: list) -> None:
    for name, address, day_hour, action in SCREENS:
        if only and only not in name:
            continue
        target = out / f"{name}-{lang}-{mood}.png"
        if target.exists() and not only:
            continue  # a run cut short goes on where it stopped
        for attempt in range(2):
            try:
                shoot_one(base, browser, target, lang, mood, address, day_hour, action, errors)
                break
            except Exception as error:  # a software-drawn page can crash on a busy machine
                print(f"retry {target.name}: {str(error).splitlines()[0]}", flush=True)


def shoot_one(base, browser, target, lang, mood, address, day_hour, action, errors) -> None:
    """One screen, in its own browser context, at the hour of its mood."""
    name = target.stem
    hour = HOURS["nuit"] if mood == "nuit" else HOURS[day_hour]
    context = browser.new_context(
        viewport={"width": SIZE["width"], "height": SIZE["height"]},
        device_scale_factor=2,
        locale="ar" if lang == "ar" else "fr-FR",
        timezone_id="Europe/Paris",
    )
    context.clock.install(time=datetime.datetime(2026, 11, 28, *hour, tzinfo=PARIS))
    context.clock.resume()
    page = context.new_page()
    page.on("pageerror", lambda e, n=name: errors.append(f"{lang}/{mood}/{n}: {e}"))
    page.goto(base + "/")
    for _ in range(60):
        page.wait_for_timeout(500)
        try:
            if page.evaluate(FINISH_INTRODUCTION):
                break
        except Exception:  # the first launch moves to the introduction meanwhile
            continue
    page.goto(base + address)
    page.add_style_tag(content=SAFE_AREA)
    if lang == "ar":
        # React Native for the web keeps `I18nManager.isRTL` false (the phone mirrors the app at
        # launch): the page is told the direction, as the phone's layout engine is.
        page.evaluate("() => { document.documentElement.dir = 'rtl'; }")
    page.wait_for_timeout(5000)
    if action == "entry":
        page.get_by_test_id("memorial-entry").scroll_into_view_if_needed()
        page.wait_for_timeout(600)
    if action in ("select17", "take17"):
        page.get_by_test_id("memorial-cell-17").click()
        page.wait_for_timeout(500)
    if action == "take17":
        page.get_by_test_id("memorial-choose-take").click()
        page.wait_for_timeout(800)
    if action == "read":
        page.get_by_test_id("memorial-khatma-read").click()
        page.wait_for_timeout(6000)
    page.screenshot(path=str(target))
    print("wrote", target.name, flush=True)
    context.close()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("web", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--only")
    parser.add_argument("--langs", nargs="*", default=["fr", "ar"])
    parser.add_argument("--moods", nargs="*", default=["jour", "nuit"])
    args = parser.parse_args()
    from playwright.sync_api import sync_playwright

    args.out.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    with serve(args.web) as base, sync_playwright() as p:
        browser = p.chromium.launch(args=CHROMIUM)
        for lang in args.langs:
            for mood in args.moods:
                shoot(base, browser, args.out, lang, mood, args.only, errors)
        browser.close()
    (args.out / "errors.json").write_text(json.dumps(errors, ensure_ascii=False, indent=1))
    for line in errors[:10]:
        print("page error:", line)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
