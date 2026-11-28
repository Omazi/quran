"""Photographs the APP's memorization screens, rendered for the web, next to the mockup
(../rendu-web/, 393 x 852 points at 2x, like ../shots/).

Build first, from the repository root, a test build (the simulated voice plays the recital):
  EXPO_ROUTER_APP_ROOT=$PWD/src/app EXPO_PUBLIC_STATE_PREVIEW=1 \
    npx expo export --platform web --output-dir /tmp/web-prof
(EXPO_ROUTER_APP_ROOT matters in a git worktree whose node_modules is a link to the main checkout:
without it, expo-router finds the routes of the main checkout, not of the worktree.)
then:  python3 docs/design/le-prof/tools/shoot-app.py [/tmp/web-prof]

It serves the export (every address falls back to index.html), sets the stored progress of
memorization in the page's storage, and opens each address.
"""
import functools
import http.server
import json
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'rendu-web'
SITE = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/web-prof').resolve()
PORT = 8765
PROGRESS_KEY = 'memorize.progress.v1'
ALL_OPEN = {'version': 1, 'surahs': {'1': {'read': 1, 'gaps': 0.86, 'continue': 0.86, 'which-verse': 0.83}}}
FRESH = {'version': 1, 'surahs': {'1': {'read': 1, 'gaps': 0.86, 'continue': 0.86}}}

# name, address, stored progress, language, wait ms, action (JS, run before waiting)
SHOTS = [
    ('02-choisir', '/memorize', FRESH, 'fr', 3000, None),
    ('03-chemin', '/memorize/1', FRESH, 'fr', 3000, None),
    ('04-lire', '/memorize/1/read', FRESH, 'fr', 3000, None),
    ('05-completer', '/memorize/1/gaps', FRESH, 'fr', 3000, None),
    ('06-suite', '/memorize/1/continue', FRESH, 'fr', 3000, None),
    ('07-quel-verset', '/memorize/1/which-verse', ALL_OPEN, 'fr', 3000, None),
    ('08-memoire-page-blanche', '/memorize/1/by-heart?scenario=recital-slip', ALL_OPEN, 'fr', 3000, None),
    ('09-memoire-ecoute', '/memorize/1/by-heart?scenario=recital-slip', ALL_OPEN, 'fr', 9000, 'BEGIN'),
    ('10-memoire-rouge', '/memorize/1/by-heart?scenario=recital-slip', ALL_OPEN, 'fr', 0, 'RED'),
    ('11-memoire-fin', '/memorize/1/by-heart?scenario=recital-slip', ALL_OPEN, 'fr', 0, 'END'),
    ('12-chemin-arabe', '/memorize/1', FRESH, 'ar', 3000, None),
]


class Spa(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = Path(self.translate_path(self.path))
        if not path.exists():
            self.path = '/index.html'
        return super().send_head()

    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(Spa, directory=str(SITE))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def shoot_one(p, name, address, progress, language, wait, action, errors):
    browser = p.chromium.launch()
    try:
        context = browser.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2,
                                      locale='ar' if language == 'ar' else 'fr-FR', is_mobile=True, has_touch=True)
        context.add_init_script(f"localStorage.setItem({json.dumps(PROGRESS_KEY)}, {json.dumps(json.dumps(progress))});")
        page = context.new_page()
        page.on('pageerror', lambda e: errors.append(f'{name}: {e}'))
        page.goto(f'http://127.0.0.1:{PORT}{address}')
        page.wait_for_timeout(2500)
        if action in ('BEGIN', 'RED', 'END'):
            page.get_by_test_id('memorize-begin').click()
            if action == 'RED':
                page.get_by_test_id('memorize-say-again').wait_for(timeout=120000)
                page.wait_for_timeout(300)
            elif action == 'END':
                page.get_by_test_id('memorize-end').wait_for(timeout=180000)
                page.wait_for_timeout(800)
        elif action:
            page.evaluate(action)
        page.wait_for_timeout(wait)
        page.screenshot(path=str(OUT / f'{name}.png'), timeout=120000)
    finally:
        try:
            browser.close()
        except Exception:  # noqa: BLE001
            pass


def main():
    only = sys.argv[2:]
    OUT.mkdir(exist_ok=True)
    server = serve()
    errors = []
    with sync_playwright() as p:
        for shot in SHOTS:
            if only and not any(o in shot[0] for o in only):
                continue
            for attempt in (1, 2):
                try:
                    shoot_one(p, *shot, errors)
                    print('shot', shot[0])
                    break
                except Exception as error:  # noqa: BLE001
                    print(f'  {shot[0]}: essai {attempt} interrompu ({str(error).splitlines()[0]})')
    server.shutdown()
    for error in errors:
        print('PAGE ERROR', error)


if __name__ == '__main__':
    main()
