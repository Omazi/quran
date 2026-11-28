"""Photographs the APP's account states, rendered for the web, next to the mockup
(../rendu-web/<lang>-<sky>/, 393 x 852 points at 2x, like ../shots/).

Build first, from the repository root, a test build (the preview of the states is in it):
  EXPO_ROUTER_APP_ROOT=$PWD/src/app EXPO_PUBLIC_STATE_PREVIEW=1 \
    npx expo export --platform web --output-dir /tmp/web-account
(EXPO_ROUTER_APP_ROOT matters in a git worktree whose node_modules is a link to the main checkout.)
then:  python3 docs/design/compte/tools/shoot-app.py [/tmp/web-account]

Each state is the app's own screen with a fixed model (src/features/account/dev-preview), opened by
`?accountPreview=<state>&sky=day|night`. The garden behind is the app's picture of a new garden
(D35), not the living 3D garden of the home: the web has no account and no 3D here.
Arabic is NOT mirrored on the web: react-native-web has no right-to-left layout (its I18nManager
is always left to right); the phone mirrors the whole app at launch (I18nManager.forceRTL).
"""
import functools
import http.server
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'rendu-web'
SITE = Path(sys.argv[1] if len(sys.argv) > 1 else '/tmp/web-account').resolve()
PORT = 8766
STATES = [
    'choice', 'apple-loading', 'up', 'up-typing', 'up-loading', 'up-used', 'up-weak', 'in',
    'in-loading', 'in-wrong', 'in-offline', 'forgot', 'forgot-loading', 'inbox', 'new', 'expired',
    'profile', 'profile-checking', 'profile-taken', 'profile-invalid', 'profile-short', 'gender', 'done',
]
VERSIONS = [('fr', 'day', 'fr-jour'), ('fr', 'night', 'fr-nuit'), ('ar', 'day', 'ar-jour'),
            ('ar', 'night', 'ar-nuit'), ('en', 'day', 'en-jour')]


class Spa(http.server.SimpleHTTPRequestHandler):
    def send_head(self):
        path = Path(self.translate_path(self.path.split('?')[0]))
        if not path.exists():
            self.path = '/index.html'
        return super().send_head()

    def log_message(self, *args):
        pass


def main():
    handler = functools.partial(Spa, directory=str(SITE))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    errors = []
    only = set(sys.argv[2:])
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for language, sky, folder in VERSIONS:
            if only and folder not in only:
                continue
            target = OUT / folder
            target.mkdir(parents=True, exist_ok=True)
            context = browser.new_context(
                viewport={'width': 393, 'height': 852}, device_scale_factor=2,
                locale={'fr': 'fr-FR', 'ar': 'ar', 'en': 'en-US'}[language],
                color_scheme='dark' if sky == 'night' else 'light', is_mobile=True, has_touch=True)
            page = context.new_page()
            page.on('pageerror', lambda e, f=folder: errors.append(f'{f}: {e}'))
            for index, state in enumerate(STATES, start=1):
                # The first route redirects (the address loses its query): the page keeps it too.
                query = f'accountPreview={state}&sky={sky}'
                page.goto(f'http://127.0.0.1:{PORT}/')
                page.evaluate(f"sessionStorage.setItem('accountPreview', '{query}')")
                page.goto(f'http://127.0.0.1:{PORT}/?{query}')
                page.wait_for_timeout(2600 if index == 1 else 1400)
                page.screenshot(path=str(target / f'{index:02d}-{state}.png'))
            context.close()
        browser.close()
    server.shutdown()
    for error in errors:
        print('page error:', error)
    print('done', OUT)


if __name__ == '__main__':
    main()
