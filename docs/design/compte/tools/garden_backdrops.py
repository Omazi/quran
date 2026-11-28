"""Renders the backdrops of the account mockup from the validated wow mockup: the real 3D garden of
someone who has just planted it (bare earth), under the day sky and the night sky, without any
interface on it. Usage: python3 garden_backdrops.py /path/to/mockups-wow"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

WOW = Path(sys.argv[1]).resolve()
OUT = Path(__file__).resolve().parent.parent / 'img'
sys.path.insert(0, str(WOW / 'tools'))
import pump  # noqa: E402

ARGS = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
HIDE = """
  .screen, .annots, .fx, .xscrim, .xsheet, .tabbar, .toast { visibility: hidden !important; }
"""
with sync_playwright() as p:
    browser = p.chromium.launch(args=ARGS)
    for name, hour in (('jardin-jour', 13), ('jardin-nuit', 21.5)):
        page = browser.new_page(viewport={'width': 393, 'height': 852}, device_scale_factor=2)
        page.set_default_timeout(300000)
        page.goto((WOW / 'index.html').as_uri() + f'?shot=1&t={hour}')
        page.wait_for_function('document.documentElement.dataset.ready')
        page.wait_for_timeout(1500)
        page.evaluate('FX.setAnnot(false)')
        pump.start(page)
        pump.run(page, '(async () => { await GOTO.account(); })()')
        pump.advance(page, 1500, 250)
        page.add_style_tag(content=HIDE)
        page.wait_for_timeout(300)
        phone = page.locator('.phone')
        phone.screenshot(path=str(OUT / f'{name}.png'))
        print('written', name, flush=True)
        page.close()
    browser.close()
