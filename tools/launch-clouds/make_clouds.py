"""Bakes the clouds of the entrance « On descend dans le jardin » (docs/DECISIONS.md, D149).

    python3 tools/launch-clouds/make_clouds.py [--check]

The validated mockup (gen/entree-v3/jardin/proto/scene.js, `buildField` and `drawCloud`) draws its
clouds from two fields worked out once: the light on their domes (`shade`) and the order in which
they open (`O`, thin places first, thick domes last). At an instant the cloud is where the order
is above a threshold `p` that sweeps from -0.14 to 1.04, with a soft edge 0.12 wide and a thin
golden rim by day. A phone draws neither field without a shader; this tool draws the same cloud at
`STEPS` thresholds instead, once, as pictures. The app lays two neighbouring pictures over each
other (the one further open fully, the one before it fading out), which gives every threshold in
between within a few percent of alpha (measured by `--check`), and zooms them as the mockup does.

Everything is computed here from a seeded noise: no picture is taken from anywhere. Output:
assets/images/launch/clouds/<theme>-<nn>.webp and src/features/launch/cloud-frames.generated.ts.
"""

import argparse
import pathlib

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "assets/images/launch/clouds"
TS = ROOT / "src/features/launch/cloud-frames.generated.ts"

# The mockup's screen, in points: the clouds are drawn at one pixel per point, as the mockup does
# (they are soft, and the zoom of the descent makes them softer still).
W, H = 402, 874
# The thresholds baked: from fully closed (-0.12: every place is past its edge) to fully open.
P_FROM, P_TO, STEPS = -0.12, 0.98, 16
EDGE = 0.12
# The rim of light on the edge that opens, by day (`c.rim` 0.85 times the mockup's 0.42).
RIM = 0.85 * 0.42
QUALITY = 82

COLOURS = {
    "day": {"flat": "#E8ECEC", "shadow": "#9FB2C6", "mid": "#DCE3EA", "lit": "#FFFDF7",
            "warm": "#FBE3B8", "rim": "#FFF3D6", "sun": (0.62, -0.42, 0.66), "rim_on": 1.0},
    "night": {"flat": "#10152B", "shadow": "#0A0E22", "mid": "#151C37", "lit": "#3C4672",
              "warm": "#7C88B8", "rim": "#F3DCA2", "sun": (0.36, -0.26, 0.9), "rim_on": 0.0},
}

U32 = np.uint32


def imul(a, b):
    return (a.astype(np.uint64) * np.uint64(b) & np.uint64(0xFFFFFFFF)).astype(U32)


def hash2(i, j, seed):
    h = imul(i.astype(np.int64).astype(U32), 374761393) + imul(j.astype(np.int64).astype(U32), 668265263)
    h = (h + U32((seed * 1442695041) & 0xFFFFFFFF)).astype(U32)
    h = imul(h ^ (h >> U32(13)), 1274126177)
    h = h ^ (h >> U32(16))
    return h.astype(np.float64) / 4294967295.0


def vnoise(x, y, seed):
    i, j = np.floor(x), np.floor(y)
    fx, fy = x - i, y - j
    u, v = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    i, j = i.astype(np.int64), j.astype(np.int64)
    a, b = hash2(i, j, seed), hash2(i + 1, j, seed)
    c, d = hash2(i, j + 1, seed), hash2(i + 1, j + 1, seed)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v


def fbm(x, y, seed, octaves=5):
    s, a, f, n = 0.0, 0.5, 1.0, 0.0
    for o in range(octaves):
        s = s + a * vnoise(x * f, y * f, seed + o * 17)
        n += a
        a *= 0.5
        f *= 2.03
    return s / n


def box_blur(field, axis):
    out = np.zeros_like(field)
    count = np.zeros_like(field)
    size = field.shape[axis]
    for d in range(-2, 3):
        src = np.roll(field, -d, axis=axis)
        idx = np.arange(size) + d
        valid = (idx >= 0) & (idx < size)
        shape = [1, 1]
        shape[axis] = size
        mask = valid.reshape(shape)
        out += np.where(mask, src, 0)
        count += np.where(mask, 1, 0)
    return out / count


def fields():
    y, x = np.mgrid[0:H, 0:W].astype(np.float64)
    wx = fbm(x * 0.004, y * 0.004, 3, 3) - 0.5
    wy = fbm(x * 0.004 + 9, y * 0.004 + 4, 5, 3) - 0.5
    b, amp, f, tot = 0.0, 0.6, 0.0062, 0.0
    for o in range(4):
        n = vnoise((x + wx * 70) * f, (y * 1.12 + wy * 70) * f, 40 + o * 13)
        b = b + amp * np.abs(2 * n - 1)
        tot += amp
        amp *= 0.42
        f *= 2.05
    hh = b / tot
    for _ in range(3):
        hh = box_blur(box_blur(hh, 1), 0)
    hh = (hh - hh.min()) / (hh.max() - hh.min())
    r = np.hypot((x - 201) / 260, (y - 430) / 470)
    order = 0.50 * r + 0.42 * hh + 0.22 * fbm(x * 0.010, y * 0.010, 29, 4)
    order = (order - order.min()) / (order.max() - order.min())
    return x, y, hh, order


def hex_rgb(value):
    n = int(value[1:], 16)
    return np.array([(n >> 16) & 255, (n >> 8) & 255, n & 255], dtype=np.float64)


def shade(theme, x, y, hh):
    c = COLOURS[theme]
    sh, md, li, wa = (hex_rgb(c[k]) for k in ("shadow", "mid", "lit", "warm"))
    sx, sy, sz = c["sun"]
    pad_x = np.pad(hh, ((0, 0), (2, 2)), mode="edge")
    pad_y = np.pad(hh, ((2, 2), (0, 0)), mode="edge")
    hx = (pad_x[:, 4:] - pad_x[:, :-4]) * 4.2
    hy = (pad_y[4:, :] - pad_y[:-4, :]) * 4.2
    nl = np.sqrt(hx * hx + hy * hy + 1)
    lam = np.clip((-hx * sx - hy * sy + sz) / nl, 0, 1)[..., None]
    low = sh + (md - sh) * (lam / 0.6)
    high = md + (li - md) * ((lam - 0.6) / 0.4)
    col = np.where(lam < 0.6, low, high)
    col = col + ((sh + md) / 2 - col) * ((1 - hh) * 0.35)[..., None]
    sd = np.hypot(x - 333, (y - 160) * 0.9)
    warm = (np.clip(1 - sd / 360, 0, 1) * 0.5)[..., None] * (0.4 + 0.6 * lam)
    return col + (wa - col) * warm


def frame(theme, colour, order, p):
    c = COLOURS[theme]
    a = np.clip((order - p) / EDGE, 0, 1)
    rim = RIM * c["rim_on"] * np.clip(1 - np.abs(a - 0.22) / 0.2, 0, 1) ** 2
    rgb = colour + (hex_rgb(c["rim"]) - colour) * rim[..., None]
    alpha = np.where(a > 0, a ** 0.75, 0) * 255
    return np.dstack([np.clip(rgb, 0, 255), alpha]).round().astype(np.uint8)


def thresholds():
    return [P_FROM + (P_TO - P_FROM) * k / (STEPS - 1) for k in range(STEPS)]


def check(order):
    """The worst alpha error of the two-picture blend against the true threshold, between steps."""
    ps = thresholds()
    worst = 0.0
    for k in range(STEPS - 1):
        for f in (0.25, 0.5, 0.75):
            p = ps[k] + (ps[k + 1] - ps[k]) * f
            true = np.clip((order - p) / EDGE, 0, 1) ** 0.75
            under = np.clip((order - ps[k + 1]) / EDGE, 0, 1) ** 0.75
            over = np.clip((order - ps[k]) / EDGE, 0, 1) ** 0.75 * (1 - f)
            blend = over + under * (1 - over)
            worst = max(worst, float(np.percentile(np.abs(blend - true), 99)))
    return worst


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="only measure the blend's error")
    args = parser.parse_args()
    x, y, hh, order = fields()
    print(f"blend error, 99th percentile of alpha: {check(order):.3f}")
    if args.check:
        return
    OUT.mkdir(parents=True, exist_ok=True)
    total = 0
    names = {}
    for theme in COLOURS:
        colour = shade(theme, x, y, hh)
        names[theme] = []
        for k, p in enumerate(thresholds()):
            path = OUT / f"{theme}-{k:02d}.webp"
            Image.fromarray(frame(theme, colour, order, p), "RGBA").save(
                path, "WEBP", quality=QUALITY, alpha_quality=90, method=6
            )
            total += path.stat().st_size
            names[theme].append(path.name)
    lines = [
        "// Written by tools/launch-clouds/make_clouds.py: do not edit by hand.",
        "",
        "/** The clouds of the entrance, baked at these thresholds of their opening (D149). */",
        f"export const CLOUD_THRESHOLDS: readonly number[] = [{', '.join(f'{p:.4f}' for p in thresholds())}];",
        "",
        "/** The width of the edge of a cloud that opens, in the units of the thresholds. */",
        f"export const CLOUD_EDGE = {EDGE};",
        "",
        "/** The size the clouds were drawn at, in points (the mockup's screen). */",
        f"export const CLOUD_SIZE = {{ width: {W}, height: {H} }} as const;",
        "",
        "/** One picture per threshold, by the theme of the sky. */",
        "export const CLOUD_FRAMES = {",
    ]
    for theme, files in names.items():
        lines.append(f"  {theme}: [")
        for name in files:
            lines.append(f"    require('../../../assets/images/launch/clouds/{name}') as number,")
        lines.append("  ],")
    lines += ["} as const;", ""]
    TS.write_text("\n".join(lines))
    print(f"{2 * STEPS} pictures, {total / 1024:.0f} KB")


if __name__ == "__main__":
    main()
