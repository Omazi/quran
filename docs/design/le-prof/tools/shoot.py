"""Photographs the mockup's screens into ../shots: the phone alone (393 x 852 points, 2x), plus
00-planche.png, the whole page with its panel.

Usage: python3 tools/shoot.py            (all)
       python3 tools/shoot.py memoire fin (only names containing these words)

The recital is drawn from a virtual clock: PROF.seek(ms) shows exactly that moment.
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'shots'
RED = 29900      # the second clearly wrong word: the right word turns red (data.js frames)
FIX = 31400      # the red word said again
HINT1 = 13980    # first letter of ٱلدِّينِ after 3 s of silence
HINT2 = 26520    # the whole of ٱلۡمُسۡتَقِيمَ, faintly, after 7 s

# name, settings, script (awaited), wait ms after
SHOTS = [
    ('01-choisir', {}, "await PROF.go('pick')", 1300),
    ('02-chemin', {}, "await PROF.go('path')", 1300),
    ('03-lire', {}, "await PROF.go('read')", 1300),
    ('04-completer', {}, "await PROF.go('gap')", 1300),
    ('05-completer-mauvais-choix', {}, "await PROF.go('gap'); await new Promise(r=>setTimeout(r,700)); PROF.slow=8; const ex=PROF_DATA.gaps[0]; PROF.chooseGap((ex.answer+1)%4)", 1300),
    ('06-completer-le-mot-vole', {}, "await PROF.go('gap'); await new Promise(r=>setTimeout(r,700)); PROF.slow=8; PROF.chooseGap(PROF_DATA.gaps[0].answer)", 1700),
    ('07-completer-juste', {}, "PROF.holdGap=true; await PROF.go('gap'); await new Promise(r=>setTimeout(r,700)); PROF.chooseGap(PROF_DATA.gaps[0].answer)", 1100),
    ('08-suite-question', {}, "await PROF.go('cont')", 1300),
    ('09-suite-a-voix-haute', {}, "await PROF.go('cont'); await new Promise(r=>setTimeout(r,600)); PROF.speakCont('right')", 1900),
    ('10-suite-juste', {}, "await PROF.go('cont'); await new Promise(r=>setTimeout(r,600)); PROF.speakCont('right')", 4400),
    ('11-suite-mal-entendue', {}, "await PROF.go('cont-unsure')", 3600),
    ('12-quel-verset', {}, "await PROF.go('which')", 1300),
    ('13-quel-verset-juste', {}, "await PROF.go('which'); await new Promise(r=>setTimeout(r,700)); PROF.chooseWhich(PROF_DATA.whichVerse.find(w=>w.verse===5).answer)", 1300),
    ('20-memoire-page-blanche', {}, "await PROF.go('recite'); PROF.seek(-1000)", 1300),
    ('21-memoire-a-l-ecoute', {}, "await PROF.go('recite'); PROF.seek(2600)", 1300),
    ('22-memoire-l-encre-ecrit', {}, "await PROF.go('recite'); PROF.seek(27330)", 700),
    ('23-memoire-premiere-lettre', {}, f"await PROF.go('recite'); PROF.seek({HINT1 + 700})", 700),
    ('24-memoire-mot-souffle', {}, f"await PROF.go('recite'); PROF.seek({HINT2 + 500})", 700),
    ('25-memoire-mot-en-rouge', {}, f"await PROF.go('recite'); PROF.seek({RED - 40}); await new Promise(r=>setTimeout(r,300)); PROF.play({RED - 40}); await new Promise(r=>setTimeout(r,420)); PROF.pause()", 300),
    ('26-memoire-rouge-lave', {}, f"await PROF.go('recite'); PROF.seek({FIX + 230})", 500),
    ('27-memoire-rouge-repris', {}, f"await PROF.go('recite'); PROF.seek({FIX + 1600})", 700),
    ('28-fin-la-goutte', {}, "await PROF.go('recite'); const s=PROF.state; PROF.seek(s.CARD_AT + 650 + 380)", 700),
    ('29-fin', {}, "await PROF.go('end')", 1600),
    ('30-nuit-memoire-rouge', {'theme': 'night'}, f"await PROF.go('recite'); PROF.seek({RED + 400})", 600),
    ('31-nuit-fin', {'theme': 'night'}, "await PROF.go('end')", 1600),
    ('32-nuit-completer', {'theme': 'night'}, "await PROF.go('gap')", 1300),
    ('33-nuit-chemin', {'theme': 'night'}, "await PROF.go('path')", 1300),
    ('40-arabe-femme-choisir', {'lang': 'ar', 'gender': 'female'}, "await PROF.go('pick')", 1300),
    ('41-arabe-femme-memoire-rouge', {'lang': 'ar', 'gender': 'female'}, f"await PROF.go('recite'); PROF.seek({RED + 400})", 700),
    ('42-arabe-homme-fin', {'lang': 'ar', 'gender': 'male'}, "await PROF.go('end')", 1600),
    ('43-arabe-suite-mal-entendue', {'lang': 'ar', 'gender': 'female'}, "await PROF.go('cont-unsure')", 3600),
]

def shoot_one(p, url, name, settings, script, after, errors):
    browser = p.chromium.launch()
    try:
        page = browser.new_page(viewport={'width': 1180, 'height': 940}, device_scale_factor=2)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: m.type == 'error' and errors.append(m.text))
        page.goto(url); page.wait_for_timeout(1100)
        if name == '00-planche':
            page.evaluate("PROF.go('recite').then(()=>PROF.seek(30300))"); page.wait_for_timeout(900)
            page.screenshot(path=str(OUT / '00-planche.png'), timeout=120000)
            return
        for k, v in settings.items():
            page.evaluate(f"PROF.set('{k}', '{v}')")
        page.evaluate(f"(async () => {{ {script} }})()")
        page.wait_for_timeout(after)
        page.locator('#phone').screenshot(path=str(OUT / f'{name}.png'), timeout=120000)
    finally:
        browser.close()


def main():
    only = sys.argv[1:]
    OUT.mkdir(exist_ok=True)
    url = (ROOT / 'index.html').as_uri()
    errors = []
    todo = [('00-planche', {}, '', 0)] + SHOTS
    with sync_playwright() as p:
        for name, settings, script, after in todo:
            if only and not any(o in name for o in only):
                continue
            # A fresh browser per image, one retry: the machine is short on memory.
            for attempt in (1, 2):
                try:
                    shoot_one(p, url, name, settings, script, after, errors)
                    print('shot', name)
                    break
                except Exception as error:  # noqa: BLE001
                    print(f'  {name}: essai {attempt} interrompu ({str(error).splitlines()[0]})')
    if errors:
        print('PAGE ERRORS:', *errors, sep='\n  ')
        sys.exit(1)


if __name__ == '__main__':
    main()
