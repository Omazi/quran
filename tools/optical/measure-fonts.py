"""Measures where the ink of the app's Arabic fonts sits in their line box, for src/ui/optical.ts.

Each text is drawn in Chromium in its own box (the font's natural line box, `line-height: normal`,
which uses the font's ascender and descender as iOS does), photographed with and without its
glyphs; the rows that differ are the ink. The offset of the ink's centre from the box's centre, in
em (positive: the ink sits low), is averaged over the texts each font shows in the app:
  - Amiri Bold (`fontFamily.quranTitle`): "سورة <name>" for the 114 surahs (the cartouches);
  - Amiri Quran (`fontFamily.quran`, D53): every word of Al-Fatiha and of the last 37 surahs (the
    words of the memorization exercises), as `quranDisplayText` gives them to the font.

Usage, from the repository root:  python3 tools/optical/measure-fonts.py
"""
import base64
import io
import json
import statistics
import sys
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
SIZE = 40
FONTS = {
    'quranTitle': ROOT / 'node_modules/@expo-google-fonts/amiri/700Bold/Amiri_700Bold.ttf',
    'quran': ROOT / 'assets/fonts/AmiriQuran-Regular.ttf',
}
# The rule of src/ui/quran-display.ts (D53): the publisher's signs as Amiri Quran draws them.
DISPLAY = str.maketrans({'\u0657': '\u08F0', '\u065E': '\u08F1', '\u0656': '\u08F2', '\u06EA': '\u065C', '\u06E4': None})


def texts():
    structure = json.loads((ROOT / 'assets/data/structure.json').read_text())
    uthmani = json.loads((ROOT / 'assets/data/verses/uthmani.json').read_text())
    titles = [f"سورة {s['nameArabic']}" for s in structure['surahs']]
    words = sorted({w.translate(DISPLAY) for n in [1, *range(78, 115)] for v in uthmani[str(n)] for w in v.split(' ')})
    return {'quranTitle': titles, 'quran': words}


def measure(page, font, items):
    # As data: Chromium refuses a file:// font in a page set from about:blank, and silently draws
    # the text in a fallback font (the first measures, of 27 November 2026, were of that fallback).
    data = base64.b64encode(FONTS[font].read_bytes()).decode('ascii')
    faces = f"@font-face {{ font-family: M; src: url('data:font/ttf;base64,{data}'); }}"
    cells = ''.join(f'<span class="c" id="c{i}">{t}</span>' for i, t in enumerate(items))
    page.set_content(f"""<style>{faces} body {{ margin: 0; background: #fff; }}
      .c {{ display: inline-block; font: {SIZE}px/normal M; color: #000; direction: rtl; margin: 30px 40px; white-space: nowrap; }}
      .h .c {{ color: transparent; }}</style><div id="w">{cells}</div>""")
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(500)
    if page.evaluate("[...document.fonts].some(f => f.status !== 'loaded')"):
        raise RuntimeError(f'{FONTS[font].name} did not load in Chromium')
    boxes = page.evaluate("[...document.querySelectorAll('.c')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height]; })")
    height = page.evaluate('document.body.scrollHeight')
    page.set_viewport_size({'width': 1400, 'height': int(height) + 10})
    shown = Image.open(io.BytesIO(page.screenshot(full_page=True))).convert('L')
    page.evaluate("document.getElementById('w').classList.add('h')")
    hidden = Image.open(io.BytesIO(page.screenshot(full_page=True))).convert('L')
    diff = ImageChops.difference(shown, hidden).point(lambda v: 255 if v > 40 else 0)
    offsets = []
    for x, y, w, h in boxes:
        pad = 24  # marks may leave the line box: look around it
        crop = diff.crop((int((x - pad) * 2), int((y - pad) * 2), int((x + w + pad) * 2), int((y + h + pad) * 2)))
        bb = crop.getbbox()
        if bb is None:
            continue
        ink_top = bb[1] / 2 - pad
        ink_bottom = bb[3] / 2 - pad
        offsets.append(((ink_top + ink_bottom) / 2 - h / 2) / SIZE)
    return offsets


CACHE = Path('/tmp/optical-measure-cache.json')


def measure_batch(font, batch):
    """One batch in its own Playwright: if the driver or Chromium dies, only this batch is lost."""
    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            page = browser.new_page(viewport={'width': 1400, 'height': 900}, device_scale_factor=2)
            return measure(page, font, batch)
        finally:
            try:
                browser.close()
            except Exception:  # noqa: BLE001 - a dead browser needs no closing
                pass


def main():
    cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    result = {}
    for font, items in texts().items():
        offsets, skipped = [], 0
        for start in range(0, len(items), 20):
            key = f'{font}:{start}'
            if key not in cache:
                for attempt in (1, 2, 3):
                    try:
                        cache[key] = measure_batch(font, items[start:start + 20])
                        CACHE.write_text(json.dumps(cache))
                        break
                    except Exception as error:  # noqa: BLE001 - retried, then counted as skipped
                        print(f'  {key}: essai {attempt} interrompu ({str(error).splitlines()[0]})')
            if key in cache:
                offsets += cache[key]
            else:
                skipped += 20
        result[font] = {
            'texts': len(offsets),
            'meanEm': round(statistics.mean(offsets), 4),
            'minEm': round(min(offsets), 4),
            'maxEm': round(max(offsets), 4),
            'skipped': skipped,
        }
        print(font, result[font])
    Path(__file__).with_name('measured.json').write_text(json.dumps(result, indent=1) + '\n')


if __name__ == '__main__':
    main()
