"""Photographs « Écouter » (D103) from the app's web export, on a session made of fakes (no sound
can be played on the machine that takes them: everyayah.com is refused there): the reader with its
listening bar, the word lit, « Répéter », offline; the sheet with the reciters, the player, the
repetition, the downloads. French light and dark, Arabic light, at the mockup's size (393 x 852
points, 2x).

    EXPO_PUBLIC_STATE_PREVIEW=1 npx expo export --platform web --output-dir /tmp/web --clear
    python3 -I tools/listening-shots/shoot.py /tmp/web --out /tmp/listening-shots

On the web the system's sheet is drawn as a page: the photographs check the content, not the sheet.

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
ADDRESSES = [
    ("reader-play", "/reader/245?listen=play"),
    ("reader-verse", "/reader/245?listen=verse"),
    ("reader-repeat", "/reader/245?listen=repeat"),
    ("reader-say-back", "/reader/245?listen=sayBack"),
    ("reader-offline", "/reader/245?listen=offline"),
    ("reciters", "/listen?view=reciters&from=12:80&preview=idle"),
    ("player", "/listen?view=player&preview=play"),
    ("repeat", "/listen?view=repeat&preview=play"),
    ("downloads", "/listen?view=downloads&preview=play"),
    ("downloads-offline", "/listen?view=downloads&preview=offline"),
    ("downloads-cellular", "/listen?view=downloads&preview=cellular"),
]
SHOTS = [("fr", "light"), ("fr", "dark"), ("ar", "light")]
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
    # The reader's page follows the hour (D41): day for the light photographs, night for the dark.
    page.clock.set_fixed_time("2026-12-03T10:00:00" if scheme == "light" else "2026-12-03T22:00:00")
    page.goto(base + "/")
    for _ in range(60):
        page.wait_for_timeout(500)
        try:
            if page.evaluate(FINISH_INTRODUCTION):
                break
        except Exception:
            continue
    for name, address in ADDRESSES:
        page.goto(base + address)
        page.add_style_tag(content=SAFE_AREA)
        if lang == "ar":
            page.evaluate("() => { document.documentElement.dir = 'rtl'; }")
        page.wait_for_timeout(5000)
        target = out / f"{name}-{lang}-{scheme}.png"
        page.screenshot(path=str(target))
        print("wrote", target.name, flush=True)
    context.close()


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("web", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--only", nargs="*", help="names of the addresses to photograph")
    args = parser.parse_args()
    if args.only:
        ADDRESSES[:] = [entry for entry in ADDRESSES if entry[0] in args.only]
    from playwright.sync_api import sync_playwright

    args.out.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    with serve(args.web) as base, sync_playwright() as p:
        browser = p.chromium.launch(args=CHROMIUM)
        for lang, scheme in SHOTS:
            shoot(base, browser, args.out, lang, scheme, errors)
        browser.close()
    (args.out / "errors.json").write_text(json.dumps(errors, ensure_ascii=False, indent=1))
    for line in errors[:10]:
        print("page error:", line)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
