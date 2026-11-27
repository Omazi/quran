"""Trial only: tools/garden-3d/bake.py's main, with a lighter Chromium (no GPU process: the bake draws
nothing) and long timeouts (the machine is shared and loaded)."""
import base64, json, os, sys
sys.path.insert(0, "/home/claude/wt/quran-hf-trial/tools/garden-3d")
from bake import serve, source_of  # noqa: E402

ARGS = ["--disable-gpu", "--no-zygote", "--renderer-process-limit=1"]


def main(source, pack_path, output, level=1):
    layout = json.load(open(os.path.join(source_of(level), "layout.json"), encoding="utf-8"))
    pack = json.load(open(pack_path, encoding="utf-8"))
    from playwright.sync_api import sync_playwright
    with serve(source) as base, sync_playwright() as p:
        browser = p.chromium.launch(args=ARGS)
        page = browser.new_page()
        page.set_default_timeout(900000)
        logs = []
        page.on("console", lambda m: logs.append(f"[{m.type}] {m.text}"))
        page.on("pageerror", lambda e: logs.append(f"[pageerror] {e}"))
        page.on("response", lambda r: logs.append(f"[http {r.status}] {r.url}") if r.status >= 400 else None)
        page.goto(base + "/repo/tools/garden-3d/bake.html", timeout=300000)
        try:
            page.wait_for_function("window.ready === true", timeout=300000)
            result = page.evaluate("([l, p]) => window.bake(l, p, '/gen/')", [layout, pack])
        except Exception:
            print("\n".join(logs[-40:]))
            raise
        browser.close()
    for line in [l for l in logs if "error" in l.lower() or "http" in l][:20]:
        print("log:", line[:300])
    with open(output, "wb") as f:
        f.write(base64.b64decode(result["glb"]))
    print(json.dumps(result["report"])[:3000])
    print("written:", output)


if __name__ == "__main__":
    main(*sys.argv[1:4], level=int(sys.argv[4]) if len(sys.argv) > 4 else 1)
