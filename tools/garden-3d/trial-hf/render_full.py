"""Trial only: the full garden of a GLB at hizb 60, by the app's own scene. usage: render_full.py <glb> <out.png>"""
import base64, io, os, subprocess, sys, tempfile
from PIL import Image
WT = "/home/claude/wt/quran-hf-trial/tools/garden-3d"
sys.path.insert(0, WT)
from bake import CHROMIUM_ARGS, serve  # noqa: E402
HERE = os.path.dirname(os.path.abspath(__file__))
glb, out = os.path.abspath(sys.argv[1]), sys.argv[2]
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as app:
    subprocess.run(["node", os.path.join(WT, "lib", "app-modules.mjs"), app], check=True)
    with serve(WT, {"/app/": app, "/glb/": os.path.dirname(glb), "/trial/": HERE}) as base, sync_playwright() as p:
        b = p.chromium.launch(args=CHROMIUM_ARGS); page = b.new_page(); page.set_default_timeout(600000)
        page.goto(base + "/trial/trial.html", timeout=300000)
        page.wait_for_function("window.ready === true", timeout=300000)
        page.evaluate("([u,w,h]) => window.load(u,w,h)", ["/glb/" + os.path.basename(glb), 2340, 1632])
        d = page.evaluate("(s) => window.shot(s)", {"count": 60, "water": 2, "foliage": 0})
        Image.open(io.BytesIO(base64.b64decode(d.split(",", 1)[1]))).convert("RGBA").resize((1170, 816), Image.LANCZOS).save(out)
        b.close()
print("written", out)
