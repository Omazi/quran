"""Trial only: full garden at hizb 60 and close-ups of 4 objects, drawn by the app's own scene.
usage: python3 -I render_trial.py <garden.glb> <out-prefix>"""
import base64, io, json, os, subprocess, sys, tempfile
from PIL import Image

WT = "/home/claude/wt/quran-hf-trial/tools/garden-3d"
sys.path.insert(0, WT)
from bake import CHROMIUM_ARGS, serve  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
FULL = (1170, 816)
SS = 2
CLOSE = (720, 720)
STAGE = {"count": 60, "water": 2, "foliage": 0}
TARGETS = {
    "grenadier": ([3.0, 0.95, -3.0], 1.35),
    "palmier": ([-3.0, 1.9, -5.1], 2.3),
    "fontaine": ([0.0, 0.55, 0.0], 1.6),
    "pavillon": ([-6.7, 1.6, -6.7], 2.4),
}


def img(data, size):
    return Image.open(io.BytesIO(base64.b64decode(data.split(",", 1)[1]))).convert("RGBA").resize(size, Image.LANCZOS)


def main():
    glb, prefix = os.path.abspath(sys.argv[1]), sys.argv[2]
    from playwright.sync_api import sync_playwright
    with tempfile.TemporaryDirectory() as app:
        subprocess.run(["node", os.path.join(WT, "lib", "app-modules.mjs"), app], check=True)
        roots = {"/app/": app, "/glb/": os.path.dirname(glb), "/trial/": HERE}
        with serve(WT, roots) as base, sync_playwright() as p:
            browser = p.chromium.launch(args=CHROMIUM_ARGS)
            page = browser.new_page()
            logs = []
            page.on("console", lambda m: logs.append(m.text))
            page.on("pageerror", lambda e: logs.append(str(e)))
            try:
                page.goto(base + "/trial/trial.html")
                page.wait_for_function("window.ready === true", timeout=60000)
                url = "/glb/" + os.path.basename(glb)
                page.evaluate("([u,w,h]) => window.load(u,w,h)", [url, FULL[0] * SS, FULL[1] * SS])
                img(page.evaluate("(s) => window.shot(s)", STAGE), FULL).save(prefix + "-full.png")
                page.evaluate("([u,w,h]) => window.load(u,w,h)", [url, CLOSE[0] * SS, CLOSE[1] * SS])
                for name, (pt, half) in TARGETS.items():
                    d = page.evaluate("([s,p,h]) => window.closeup(s,p,h)", [STAGE, pt, half])
                    img(d, CLOSE).save(f"{prefix}-{name}.png")
            except Exception:
                print("\n".join(logs[-30:]))
                raise
            browser.close()
    print("written:", prefix)


if __name__ == "__main__":
    main()
