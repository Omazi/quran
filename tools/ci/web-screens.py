"""Photographs the web export of the check's build with the plan of the iOS check (D117).

    EXPO_PUBLIC_SCREEN_CHECK=1 npx expo export --platform web --output-dir <dist>
    python3 tools/ci/web-screens.py <dist> <out> [--match ecran-jeune,ecran-jardin] [--only name,...]
        [--viewport 402x874]

For a machine without a Mac: the same seeds, hours and screens as `tools/ci/screens.py` gives the
simulator, asked through the page's address (src/features/screen-check/launch-arguments.ts), in
one browser profile for all the pictures, as the simulator keeps one install between launches.
The home screen is photographed when the app says its word (`rest`, `moment ...`: the lines of
`globalThis.screenCheckState`), as `wait-screen.py` does on the simulator; every other screen
after its wait in seconds. Needs Python with Playwright and its Chromium (no graphics card:
SwiftShader). What a browser does not show: the status bar, the system's tab bar, and expo-gl's
own drawing (docs/BUILD.md).

An export made from a work copy whose `node_modules` is a link finds no route (« No routes
found »): export from a copy that holds a real copy of `expo-router`.
"""

import argparse
import functools
import http.server
import importlib.util
import os
import pathlib
import shutil
import socketserver
import sys
import tempfile
import threading
import time

HERE = pathlib.Path(__file__).resolve().parent
CHROMIUM_ARGS = ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
# An iPhone of today, in points.
VIEWPORT = {"width": 393, "height": 852}
SETTLE_MS = 1000
POLL_MS = 250
# D153: the app writes a line on the garden's ground before its word (`ground <verdict> ...`), and,
# when the ground was not seen, `later ground ...` 8 s after it: printed with the picture's name.
GROUND_PREFIXES = ("ground ", "later ground ")
LATER_WAIT_MS = 10_000


def ground_lines(lines):
    return [line for line in lines if line.startswith(GROUND_PREFIXES)]


def viewport_of(text):
    width, _, height = text.partition("x")
    return {"width": int(width), "height": int(height)}


def load_screens():
    spec = importlib.util.spec_from_file_location("screens", HERE / "screens.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class SinglePage(http.server.SimpleHTTPRequestHandler):
    """The export is one page: every address that is not a file is the app."""

    def log_message(self, *args):
        pass

    def send_head(self):
        if not os.path.isfile(self.translate_path(self.path)):
            self.path = "/index.html"
        return super().send_head()


def serve(root):
    handler = functools.partial(SinglePage, directory=str(root))
    server = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    server.daemon_threads = True
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def address(base, shot):
    query = [f"screenCheckGo={shot.screen}"]
    if shot.page is not None:
        query.append(f"screenCheckPage={shot.page}")
    if shot.script:
        query.append(f"screenCheckScript={shot.script}")
    if shot.seed:
        query.append(f"screenCheckSeed={shot.seed}")
    if shot.hour:
        query.append(f"screenCheckHour={shot.hour}")
    return f"{base}/?{'&'.join(query)}"


def wanted(shot, only, match):
    name = shot.name[: -len(".png")]
    if only:
        return name in only
    return any(name.startswith(prefix) for prefix in match)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("dist", help="the folder of the web export")
    parser.add_argument("out", help="where the pictures go")
    parser.add_argument("--only", default="", help="names of the plan, separated by commas")
    parser.add_argument("--match", default="ecran-jeune,ecran-jardin", help="beginnings of names")
    parser.add_argument("--scale", type=float, default=2, help="pixels per point")
    parser.add_argument("--profile", default="", help="a browser profile to keep; a new one otherwise")
    parser.add_argument("--viewport", default="", help="points, as 402x874; an iPhone of today otherwise")
    args = parser.parse_args()
    screens = load_screens()
    from playwright.sync_api import sync_playwright

    only = [name for name in args.only.split(",") if name]
    match = [name for name in args.match.split(",") if name]
    os.makedirs(args.out, exist_ok=True)
    viewport = viewport_of(args.viewport) if args.viewport else VIEWPORT
    profile = args.profile or tempfile.mkdtemp(prefix="web-screens-")
    server = serve(args.dist)
    base = f"http://127.0.0.1:{server.server_address[1]}"
    try:
        with sync_playwright() as playwright:
            for shot in screens.SHOTS:
                if not wanted(shot, only, match):
                    continue
                name = shot.name[: -len(".png")]
                # One launch per picture, the profile kept: what a launch leaves, the next finds.
                context = playwright.chromium.launch_persistent_context(
                    profile,
                    args=CHROMIUM_ARGS,
                    viewport=viewport,
                    device_scale_factor=args.scale,
                    locale=screens.LANGUAGES[shot.language][0].replace("_", "-"),
                    color_scheme=shot.look,
                    reduced_motion="no-preference",
                )
                page = context.pages[0] if context.pages else context.new_page()
                start = time.monotonic()
                page.goto(address(base, shot))
                said = ""
                if shot.signal:
                    while time.monotonic() - start < shot.timeout:
                        try:
                            lines = page.evaluate("() => globalThis.screenCheckState || []")
                        except Exception:
                            # The app reloads itself once to mirror its layout (Arabic): look again.
                            lines = []
                        hits = [line for line in lines if line == shot.signal or line.startswith(shot.signal + " ")]
                        if hits:
                            said = hits[0]
                            break
                        page.wait_for_timeout(POLL_MS)
                    page.wait_for_timeout(SETTLE_MS)
                else:
                    page.wait_for_timeout((screens.DEFAULT_WAIT + shot.wait) * 1000)
                page.screenshot(path=os.path.join(args.out, f"{name}.png"))
                grounds = []
                if shot.signal:
                    lines = page.evaluate("() => globalThis.screenCheckState || []")
                    grounds = ground_lines(lines)
                    if grounds and not grounds[0].startswith("ground seen"):
                        page.wait_for_timeout(LATER_WAIT_MS)
                        grounds = ground_lines(page.evaluate("() => globalThis.screenCheckState || []"))
                waited = f"{time.monotonic() - start:.1f} s"
                if shot.signal and not said:
                    print(f"{name}: no {shot.signal!r} after {waited}; photographed anyway", flush=True)
                else:
                    print(f"{name}: {said or 'waited'} ({waited})", flush=True)
                for line in grounds:
                    print(f"{name}: {line}", flush=True)
                context.close()
    finally:
        server.shutdown()
        if not args.profile:
            shutil.rmtree(profile, ignore_errors=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
