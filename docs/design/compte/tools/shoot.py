"""Photographs every state of the account mockup (393 x 852 points, 2x) in French and Arabic, day and
night, measures each one with the polish audit of the repo (tools/design-qa, POLISH-CHECKLIST.md),
and checks that nothing overlaps or leaves the screen.

    python3 docs/design/compte/tools/shoot.py [--no-audit] [state ids...]

Writes shots/<lang>-<theme>/<nn>-<state>.png, a contact sheet per folder (00-planche.png), and
shots/audit.txt. Ends with a non-zero status if a defect is found."""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
REPO = ROOT.parents[2]
sys.path.insert(0, str(REPO / 'tools' / 'design-qa'))
import audit  # noqa: E402

COMBOS = [('fr', 'day', 'fr-jour'), ('fr', 'night', 'fr-nuit'), ('ar', 'day', 'ar-jour'), ('ar', 'night', 'ar-nuit')]

# Pairs of things that must not overlap: every visible leaf (text, button, field, icon) inside the
# phone, against every other one that is not its ancestor or descendant. Also: inside the phone,
# and above the keyboard when it is up.
OVERLAPS = r"""() => {
  const phone = document.querySelector('.phone').getBoundingClientRect();
  const kb = document.querySelector('.kb');
  const kbTop = kb ? kb.getBoundingClientRect().top : Infinity;
  const panel = document.querySelector('.panel');
  const sel = '.panel h2, .panel .lead, .panel .btn, .panel .field > span, .panel .box, .panel .msg, .panel .meter, .panel .hint, .panel .forgot, .panel .foot, .panel .notice, .panel .preview, .panel .example, .panel .small, .panel .seg, .panel .round, .panel .star, .panel .mail-art, .panel .frow .lbl, .panel .frow .v, .panel .frow .st, .panel .avail, .panel .rules, .panel .chip, .toast';
  const items = [...document.querySelectorAll(sel)].filter((e) => e.checkVisibility() && !e.closest('[hidden]'));
  const boxes = items.map((e) => ({ e, r: e.getBoundingClientRect(), name: (e.className.baseVal ?? e.className) + ' «' + (e.textContent || '').trim().slice(0, 28) + '»' }));
  const out = [];
  const p = panel && !panel.hidden ? panel.getBoundingClientRect() : null;
  for (const b of boxes) {
    const r = b.r;
    if (r.left < phone.left - 0.5 || r.right > phone.right + 0.5 || r.top < phone.top - 0.5 || r.bottom > phone.bottom + 0.5) out.push('hors de l’écran : ' + b.name);
    if (p && b.e.closest('.panel') && (r.left < p.left + 8 || r.right > p.right - 8 || r.bottom > p.bottom - 8 || r.top < p.top + 4)) out.push('trop près du bord du panneau : ' + b.name + ` (${Math.round(r.left - p.left)}, ${Math.round(p.right - r.right)}, ${Math.round(p.bottom - r.bottom)})`);
    if (r.bottom > kbTop + 0.5) out.push('sous le clavier : ' + b.name);
  }
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
    const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 0.5 && h > 0.5) out.push(`chevauchement : ${a.name} / ${b.name} (${w.toFixed(1)} x ${h.toFixed(1)})`);
  }
  // Every text must fit its line: nothing cut.
  for (const e of document.querySelectorAll('.panel .btn span, .panel .seg button, .panel .field > span, .toast span')) {
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') out.push('tronqué : ' + e.textContent);
    const r = e.getBoundingClientRect(), parent = e.parentElement.getBoundingClientRect();
    if (r.width > parent.width + 0.5) out.push('déborde : ' + e.textContent);
  }
  return out;
}"""


def contact_sheet(folder: Path, columns: int = 5, width: int = 240):
    """00-planche.png: every shot of a folder, in order, with its name under it."""
    from PIL import Image, ImageDraw, ImageFont
    shots = sorted(f for f in folder.glob('[0-9]*.png') if f.stem != '00-planche')
    if not shots:
        return
    height = round(width * 852 / 393)
    rows = (len(shots) + columns - 1) // columns
    sheet = Image.new('RGB', (columns * (width + 16) + 16, rows * (height + 40) + 16), (15, 18, 17))
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.load_default()
    for i, path in enumerate(shots):
        x, y = 16 + (i % columns) * (width + 16), 16 + (i // columns) * (height + 40)
        sheet.paste(Image.open(path).convert('RGB').resize((width, height), Image.LANCZOS), (x, y))
        draw.text((x, y + height + 6), path.stem, fill=(200, 205, 200), font=font)
    sheet.save(folder / '00-planche.png', optimize=True)


def main(argv):
    do_audit = '--no-audit' not in argv
    only = [a for a in argv if not a.startswith('--')]
    out_root = ROOT / 'shots'
    report = []
    defects = 0
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 393, 'height': 852}, device_scale_factor=2)
        page.set_default_timeout(120000)
        for lang, theme, folder in COMBOS:
            out = out_root / folder
            out.mkdir(parents=True, exist_ok=True)
            page.goto((ROOT / 'index.html').as_uri() + f'?shot=1&theme={theme}&lang={lang}&s=choice')
            page.wait_for_function('document.documentElement.dataset.ready')
            states = page.evaluate('ACCOUNT.STATES')
            for s in states:
                if only and s['id'] not in only:
                    continue
                name = f"{s['n']}-{s['id']}"
                page.goto((ROOT / 'index.html').as_uri() + f"?shot=1&theme={theme}&lang={lang}&s={s['id']}")
                page.wait_for_function('document.documentElement.dataset.ready')
                page.wait_for_timeout(150)
                page.screenshot(path=str(out / f'{name}.png'))
                problems = page.evaluate(OVERLAPS)
                lines = [f'[DÉFAUT] {x}' for x in problems]
                if do_audit:
                    # The raw measures go to a temporary folder (large); the findings go to shots/audit.txt.
                    found = audit.audit_page(page, name, Path('/tmp/compte-audit') / folder, {'root': '.phone', 'frame': '.phone'})
                    for f in found:
                        mark = 'DÉFAUT' if f['defect'] else 'à voir'
                        lines.append(f"[{mark}] {f['rule']} : « {f['text']} » ({f['where']}) : {f['measure']}" + (f" || pixels : {f['pixels']}" if f.get('pixels') else ''))
                    defects += sum(1 for f in found if f['defect'])
                defects += len(problems)
                report.append(f'== {folder}/{name}: ' + ('rien à signaler' if not lines else f'{len(lines)} remarque(s)'))
                report.extend('   ' + x for x in lines)
                print(report[-1 - len(lines)], flush=True)
                for x in lines:
                    print('   ' + x, flush=True)
        browser.close()
    if not only:
        for _, _, folder in COMBOS:
            contact_sheet(out_root / folder)
    if not only and do_audit:
        (out_root / 'audit.txt').write_text('\n'.join(report) + f'\n\nDéfauts : {defects}\n')
    print(f'Défauts : {defects}')
    return 1 if defects else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
