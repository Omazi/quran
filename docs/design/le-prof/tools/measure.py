"""Measures optical centring and overlaps in the mockup, on real glyph pixels.

For every label in a pill, a button, a chip, a medallion or the surah cartouche, the page is
photographed twice at 2x (text shown, text made transparent): the rows that differ are the ink of
the glyphs. The gaps between that ink and its box (the cartouche: the inner gold rule) are printed
in device pixels; |top - bottom| must be 1 px or less. Then every pair of visible boxes that should
not touch is checked for overlap.

Usage: python3 tools/measure.py              (prints a table; exit 1 if a gap or an overlap fails)
       python3 tools/measure.py --calibrate  (also adds each label's measured residual to js/optical.js)
       python3 tools/measure.py --root DIR   (measures another copy of the mockup)
"""
import io
import sys
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
if '--root' in sys.argv:
    ROOT = Path(sys.argv[sys.argv.index('--root') + 1]).resolve()
CALIBRATE = '--calibrate' in sys.argv
OPTICAL = ROOT / 'js' / 'optical.js'
TOL = 1  # device pixels
ONLY = [a for a in sys.argv[1:] if not a.startswith('--') and a not in sys.argv[sys.argv.index('--root') + 1:sys.argv.index('--root') + 2]] if '--root' in sys.argv else [a for a in sys.argv[1:] if not a.startswith('--')]

SCREENS = [
    ('01 choisir', {}, "await PROF.go('pick')"),
    ('02 chemin', {}, "await PROF.go('path')"),
    ('03 lire', {}, "await PROF.go('read')"),
    ('04 completer', {}, "await PROF.go('gap')"),
    ('07 completer juste', {}, "PROF.holdGap=true; await PROF.go('gap'); await new Promise(r=>setTimeout(r,700)); await PROF.chooseGap(PROF_DATA.gaps[0].answer)"),
    ('08 suite', {}, "await PROF.go('cont')"),
    ('11 suite choix', {}, "await PROF.go('cont'); await new Promise(r=>setTimeout(r,600)); PROF.openContChoices('x')"),
    ('12 quel verset', {}, "await PROF.go('which')"),
    ('20 memoire debut', {}, "await PROF.go('recite'); PROF.seek(-1000)"),
    ('25 memoire rouge', {}, "await PROF.go('recite'); PROF.seek(30400)"),
    ('29 fin', {}, "await PROF.go('end')"),
    ('40 arabe choisir', {'lang': 'ar', 'gender': 'female'}, "await PROF.go('pick')"),
    ('42 arabe fin', {'lang': 'ar', 'gender': 'male'}, "await PROF.go('end')"),
]

# Labels to centre: [container selector, text selector inside it (None: the container's own text)].
TARGETS = [
    ('cartouche', '.cart', '.cart > span'),
    ('titre (pastille)', '.tpill', None),
    ('compteur', '.counter', None),
    ('bouton', '.btn:not(.text)', None),
    ('puce (mot)', '.chip', None),
    ('carte (verset)', '.vcard', None),
    ('Juste', '.ok-mark', None),
    ('mot à revoir', '.rv .rw', None),
    ('médaillon (nom)', '.r-ar', '.r-ar > span'),
    ('étoile (numéro)', '.stp .node', '.stp .node > b'),
    ('anneau (score)', '.e-ring', '.e-ring .pct'),
    ('mot rouge (fond rose)', '#recPage .w.red', None),
]

TAG = r"""(targets) => {
  const out = []; let k = 0;
  const phone = document.getElementById('phone').getBoundingClientRect();
  const cur = document.querySelector('.screen:not(.gone):not(.off-next):not(.off-prev)');
  if (!cur) return out;
  for (const [name, boxSel, textSel] of targets) {
    for (const box of cur.querySelectorAll(boxSel)) {
      const cs = getComputedStyle(box);
      if (cs.visibility === 'hidden' || +cs.opacity === 0 || box.closest('.off,.done,.off2,.away')) continue;
      let r = box.getBoundingClientRect();
      if (r.width < 2 || r.bottom <= phone.top || r.top >= phone.bottom) continue;
      const text = textSel ? box.querySelector(':scope ' + textSel.split(' ').slice(1).join(' ')) || box.querySelector(textSel) : box;
      if (!text || !text.textContent.trim()) continue;
      let ref = r;
      if (name === 'cartouche') ref = box.querySelector('svg rect:nth-of-type(2)').getBoundingClientRect();
      if (name === 'mot rouge (fond rose)') ref = box.querySelector('.pillbg').getBoundingClientRect();
      text.setAttribute('data-m', String(k));
      const oc = text.matches('.oc, .oc-block') ? text : text.querySelector('.oc, .oc-block');
      const key = name === 'mot rouge (fond rose)' ? 'p|' + text.textContent.trim() : oc && oc.dataset.ocKey;
      out.push({ k, key, name, label: text.textContent.trim().slice(0, 24), box: [r.left, r.top, r.width, r.height], ref: [ref.left, ref.top, ref.width, ref.height] });
      k++;
    }
  }
  return out;
}"""

OVERLAP = r"""() => {
  const cur = document.querySelector('.screen:not(.gone):not(.off-next):not(.off-prev)');
  const phone = document.getElementById('phone').getBoundingClientRect();
  const sel = '.top > .round, .tpill, .counter, .cart, .cart-sub, .prompt, .ctx, .verse-big, .shown-v, .next-v, .choices .chip, .vcard, .ok-mark, .speak .btn, .vbar, .invite, .start-mic, .endcard, .resume, .list, .pick-head h1, .lead, .stp .body, .stp .node, .e-btns .btn, .water, .rv';
  const els = [...cur.querySelectorAll(sel)].filter((e) => { const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); return cs.visibility !== 'hidden' && +cs.opacity > 0.05 && !e.closest('.off,.done,.off2,.away,[hidden]') && r.width > 1 && r.height > 1 && r.bottom > phone.top && r.top < phone.bottom; });
  const bad = [];
  for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
    const a = els[i], b = els[j];
    if (a.contains(b) || b.contains(a)) continue;
    // The end card floats over the page on purpose (glass); the page under it is not a collision.
    if ((a.closest('.endcard') ? 1 : 0) !== (b.closest('.endcard') ? 1 : 0)) continue;
    const r = a.getBoundingClientRect(), s = b.getBoundingClientRect();
    const w = Math.min(r.right, s.right) - Math.max(r.left, s.left), h = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
    if (w > 0.5 && h > 0.5) bad.push(`${a.className.split(' ')[0] || a.tagName} / ${b.className.split(' ')[0] || b.tagName} (${w.toFixed(0)}×${h.toFixed(0)} pt)`);
  }
  return bad;
}"""

HIDE = "[data-hide], [data-hide] * { -webkit-text-fill-color: transparent !important; text-shadow: none !important; } [data-hide] .dots i { background: transparent !important; } *, *::before, *::after { animation-play-state: paused !important; }"


def ink_rows(a, b):
    diff = ImageChops.difference(a.convert('RGB'), b.convert('RGB')).convert('L').point(lambda v: 255 if v > 28 else 0)
    box = diff.getbbox()
    return box  # (left, top, right, bottom) or None


def measure_screen(browser, title, settings, script, corrections, residuals):
    failures = 0
    page = browser.new_page(viewport={'width': 1180, 'height': 940}, device_scale_factor=2)
    page.goto((ROOT / 'index.html').as_uri()); page.wait_for_timeout(1100)
    page.add_style_tag(content=HIDE)
    for k, v in settings.items():
        page.evaluate(f"PROF.set('{k}', '{v}')")
    page.evaluate(f"(async () => {{ {script} }})()"); page.wait_for_timeout(1500)
    items = page.evaluate(TAG, TARGETS)
    print(f'\n== {title}')
    for it in items:
        x, y, w, h = it['ref']
        pad = max(30, h)
        clip = {'x': x - pad, 'y': y - pad, 'width': w + 2 * pad, 'height': h + 2 * pad}
        shown = Image.open(io.BytesIO(page.screenshot(clip=clip, timeout=120000)))
        page.evaluate(f"document.querySelector('[data-m=\"{it['k']}\"]').setAttribute('data-hide','')")
        page.wait_for_timeout(30)
        hidden = Image.open(io.BytesIO(page.screenshot(clip=clip, timeout=120000)))
        page.evaluate(f"document.querySelector('[data-m=\"{it['k']}\"]').removeAttribute('data-hide')")
        bb = ink_rows(shown, hidden)
        if bb and (bb[1] <= 1 or bb[3] >= shown.size[1] - 1):
            print(f"  {it['name']:<22} ink touches the edge of the photo: widen the clip"); failures += 1
        if bb is None:
            print(f"  {it['name']:<22} {it['label']:<24} (no ink found)"); continue
        top = bb[1] - pad * 2
        bottom = (h + pad) * 2 - bb[3]
        ok = abs(top - bottom) <= TOL
        if CALIBRATE and it.get('key'):
            residuals.setdefault(it['key'], []).append(-(top - bottom) / 4)
        failures += 0 if ok else 1
        print(f"  {it['name']:<22} {it['label']:<24} haut {top:6.1f}  bas {bottom:6.1f}  écart {top - bottom:+6.1f} px  {'ok' if ok else 'À CORRIGER'}")
    bad = page.evaluate(OVERLAP)
    for b in bad:
        print(f'  CHEVAUCHEMENT {b}')
    failures += len(bad)
    page.close()
    return failures


def main():
    failures = 0
    corrections = {}
    residuals = {}
    if OPTICAL.exists():
        import json, re
        corrections = json.loads(re.search(r'=\s*(\{.*\})', OPTICAL.read_text(), re.S).group(1))
    with sync_playwright() as p:
        for title, settings, script in SCREENS:
            if ONLY and not any(o in title for o in ONLY):
                continue
            for attempt in (1, 2):
                # A fresh browser per screen: the machine is short on memory, and Chromium can crash.
                browser = p.chromium.launch()
                try:
                    failures += measure_screen(browser, title, settings, script, corrections, residuals)
                    break
                except Exception as error:  # noqa: BLE001 - a crash is retried once, then reported
                    print(f'  (essai {attempt} interrompu : {str(error).splitlines()[0]})')
                    if attempt == 2:
                        failures += 1
                finally:
                    browser.close()
    if CALIBRATE:
        import json
        # One label met on several screens gets the mean of its residuals, once.
        for key, values in residuals.items():
            corrections[key] = round(corrections.get(key, 0) + sum(values) / len(values), 2)
        OPTICAL.write_text('/* Optical corrections in CSS px, measured on glyph pixels by tools/measure.py --calibrate. */\n'
                           f'window.PROF_OPTICAL = {json.dumps(corrections, ensure_ascii=False, indent=1, sort_keys=True)};\n')
        print(f'wrote {OPTICAL.name}: {len(corrections)} corrections')
    print(f'\n{failures} problème(s)')
    sys.exit(1 if failures else 0)


if __name__ == '__main__':
    main()
