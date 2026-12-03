"""Photographs the sheet of a verse, « Comprendre » (D99), from the app's web export, with the
example texts of the preview (the real texts are not in the app yet): French, English and Arabic,
light and dark, at the mockup's size (393 x 852 points, 2x).

    EXPO_PUBLIC_STATE_PREVIEW=1 npx expo export --platform web --output-dir /tmp/web --clear
    python3 -I tools/verse-sheet-shots/shoot.py /tmp/web --out /tmp/verse-sheet-shots

On the web the system's sheet is drawn as a page: the photographs check the content, not the sheet.

With the real texts (D99, « Données du 3 décembre »):

    python3 -I tools/verse-sheet-shots/shoot.py /tmp/web --out /tmp/shots --real --release <folder>

`--real` opens the real sheets (Rashid Maach in French, Ibn Kathir in Arabic). Ibn Kathir is
downloaded by the app from the GitHub Release; this machine cannot reach it, so the photographs
answer those requests themselves with the files of `<folder>` (001.json to 114.json, the release's
files): a fake download that runs through the app's real code (SHA-256 check included). They also
photograph the « downloading » state (the answer is held back) and the « offline » one (refused).

The web build of 3 December 2026 stops at launch: « Apparence » (src/features/settings/appearance.ts,
D95) calls `Appearance.setColorScheme`, which React Native for the web does not have. That folder
belongs to another step: the photographs make the call optional in the bundle they serve, and
nothing else (`OPTIONAL_SCHEME`).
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

SIZE = {"width": 393, "height": 852, "top": 59, "bottom": 34}
CHROMIUM = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
ADDRESS = "/verse?surah=18&verse=10&preview=sample"
SHOTS = [("fr", "light"), ("fr", "dark"), ("ar", "light"), ("ar", "dark"), ("en", "light")]
LOCALES = {"fr": "fr-FR", "en": "en-US", "ar": "ar"}

SAFE_AREA = (
    'body > div[style*="safe-area-inset-top"] {'
    f' padding-top: {SIZE["top"]}px !important; padding-bottom: {SIZE["bottom"]}px !important; }}'
)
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


@contextlib.contextmanager
def serve(folder: Path):
    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def send_head(self):
            if not Path(self.translate_path(self.path)).exists():
                self.path = "/index.html"
            return super().send_head()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(folder)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_address[1]}"
    finally:
        server.shutdown()


def optional_scheme(route) -> None:
    """Serves the bundle with `Appearance.setColorScheme(...)` turned into an optional call."""
    response = route.fetch()
    body = response.text().replace(".setColorScheme(", ".setColorScheme?.(")
    route.fulfill(response=response, body=body)


def shoot(base: str, browser, out: Path, lang: str, scheme: str, errors: list) -> None:
    context = browser.new_context(
        viewport={"width": SIZE["width"], "height": SIZE["height"]},
        device_scale_factor=2,
        locale=LOCALES[lang],
        color_scheme=scheme,
        timezone_id="Europe/Paris",
    )
    page = context.new_page()
    page.route("**/_expo/static/js/web/*.js", optional_scheme)
    page.on("pageerror", lambda e: errors.append(f"{lang}/{scheme}: {e}"))
    page.goto(base + "/")
    for _ in range(60):
        page.wait_for_timeout(500)
        try:
            if page.evaluate(FINISH_INTRODUCTION):
                break
        except Exception:
            continue
    page.goto(base + ADDRESS)
    page.add_style_tag(content=SAFE_AREA)
    if lang == "ar":
        page.evaluate("() => { document.documentElement.dir = 'rtl'; }")
    page.wait_for_timeout(6000)
    target = out / f"verse-sheet-{lang}-{scheme}.png"
    page.screenshot(path=str(target))
    print("wrote", target.name, flush=True)
    context.close()


RELEASE = "https://github.com/Omazi/quran/releases/download/data-ibn-kathir-ar-v1/"
# name, language, scheme, address, how the release answers, what to do before the photograph
REAL_SHOTS = [
    ("fr-18-10-light", "fr", "light", "/verse?surah=18&verse=10", "serve", None),
    ("fr-18-10-dark", "fr", "dark", "/verse?surah=18&verse=10", "serve", None),
    ("fr-1-7-light", "fr", "light", "/verse?surah=1&verse=7", "serve", None),
    ("ar-18-10-light", "ar", "light", "/verse?surah=18&verse=10", "serve", None),
    ("ar-18-10-dark", "ar", "dark", "/verse?surah=18&verse=10", "serve", None),
    ("ar-18-23-group", "ar", "light", "/verse?surah=18&verse=23", "serve", None),
    ("ar-1-1-introduction-folded", "ar", "light", "/verse?surah=1&verse=1", "serve", None),
    ("ar-1-1-introduction-open", "ar", "light", "/verse?surah=1&verse=1", "serve", "open"),
    ("ar-103-1-downloading", "ar", "light", "/verse?surah=103&verse=1", "hold", None),
    ("ar-103-1-offline", "ar", "dark", "/verse?surah=103&verse=1", "refuse", None),
]


def shoot_real(base: str, browser, out: Path, release: Path, shot: tuple, errors: list) -> None:
    name, lang, scheme, address, answer, action = shot
    context = browser.new_context(
        viewport={"width": SIZE["width"], "height": SIZE["height"]},
        device_scale_factor=2,
        locale=LOCALES[lang],
        color_scheme=scheme,
        timezone_id="Europe/Paris",
    )
    page = context.new_page()
    page.route("**/_expo/static/js/web/*.js", optional_scheme)
    requests: list[str] = []

    def release_route(route):
        requests.append(route.request.url)
        if answer == "refuse":
            route.abort("internetdisconnected")
        elif answer == "hold":
            pass  # never answered: the sheet stays in its « downloading » state
        else:
            file = release / route.request.url.rsplit("/", 1)[1]
            route.fulfill(status=200, body=file.read_bytes(), headers={"Access-Control-Allow-Origin": "*"})

    page.route(RELEASE + "*", release_route)
    page.on("pageerror", lambda e: errors.append(f"{name}: {e}"))
    page.goto(base + "/")
    for _ in range(60):
        page.wait_for_timeout(500)
        try:
            if page.evaluate(FINISH_INTRODUCTION):
                break
        except Exception:
            continue
    page.goto(base + address)
    page.add_style_tag(content=SAFE_AREA)
    if lang == "ar":
        page.evaluate("() => { document.documentElement.dir = 'rtl'; }")
    page.wait_for_timeout(8000)
    if action == "open":
        page.get_by_test_id("verse-sheet-tafsir-introduction").click()
        page.wait_for_timeout(3000)
    target = out / f"real-{name}.png"
    page.screenshot(path=str(target))
    print("wrote", target.name, "release requests:", [r.rsplit("/", 1)[1] for r in requests], flush=True)
    context.close()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("web", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--real", action="store_true")
    parser.add_argument("--release", type=Path)
    args = parser.parse_args()
    if args.real and args.release is None:
        parser.error("--real needs --release <folder of the release's files>")
    from playwright.sync_api import sync_playwright

    args.out.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    with serve(args.web) as base, sync_playwright() as p:
        browser = p.chromium.launch(args=CHROMIUM)
        if args.real:
            for shot in REAL_SHOTS:
                shoot_real(base, browser, args.out, args.release, shot, errors)
        else:
            for lang, scheme in SHOTS:
                shoot(base, browser, args.out, lang, scheme, errors)
        browser.close()
    (args.out / "errors.json").write_text(json.dumps(errors, ensure_ascii=False, indent=1))
    for line in errors[:10]:
        print("page error:", line)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
