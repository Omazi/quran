"""Bakes the relief of the lake bed (« le lit du lac », docs/DECISIONS.md, D165).

    python3 tools/ground-bed/make_bed.py          # writes the files below
    python3 tools/ground-bed/make_bed.py --check  # says whether the files in the repository are these

When the garden has no water, the home shows the bed of its lake (maquette « sol-nuit », direction
A, validated by the owner on 15 December 2026). Its matter is fine and calm: wind ripples on the bare
earth, mud cracks on the dry earth, which catch the moon on its side. The mockup worked them out in
its shader, three Voronoi searches a pixel: too dear for an old iPhone. This tool works out each
relief once, as a small tile that repeats without a seam, from seeded noise: no picture is taken
from anywhere (nothing to license).

Out:
- src/features/garden/garden3d/bed-relief.generated.ts: each tile's heights, one byte a texel, in
  base64, with its size in metres and how its light is read. The 3D bed (lake-three.ts) reads the
  height there and at its two neighbours, and lights the slope from the moon's side (3 reads a
  pixel).
- assets/images/ground/<kind>-lit.png and <kind>-shade.png: the same light worked out here for the
  camera at rest and the moon on the right (grey levels: how much of the light, how much of the
  shade). The flat ground drawn before the 3D (still-bed.tsx) lays them as patterns, mirrored when
  the moon is on the left, so that the 3D bed takes its place without a visible change.

The formulas of the light are written twice, here and in lake-three.ts (`BED_FRAGMENT`); the jest
test `bed-relief.test.ts` reads the generated heights and works the light out again as the shader
does, and compares it with these pictures.
"""

import argparse
import base64
import pathlib
import sys

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
TS = ROOT / "src/features/garden/garden3d/bed-relief.generated.ts"
MASKS_TS = ROOT / "src/features/garden/garden3d/bed-masks.generated.ts"
PICTURES = ROOT / "assets/images/ground"

# Where the moon's light comes from in the tile's own frame, at rest: across the screen (u, towards
# the moon) and away from the viewer (v). The mockup's `uMoonDir`: right * side + away * 1.1.
LIGHT = np.array([1.0, 1.1]) / np.hypot(1.0, 1.1)

# The most of the light a slope takes: past it, the ridge is as lit as it can be. The pictures keep
# their 256 grey levels for the light up to it (a grey of 255 is this much light), so that the flat
# ground can lay the brightest ridges of the day at full strength (D165, `bedColorAt`).
LIT_RANGE = 0.5

# The two reliefs. `tile`: metres a tile covers; `size`: texels a side; `gain`: how much a slope of
# one unit of height a metre turns to light (the mockup's `gain`); `groove`: how much the low places
# darken (the mockup's `groove`, times its 0.9).
RIPPLES = {
    # A whole number of ripples across the tile, their crests along the horizon and leaning 0.32 rad
    # as the mockup's 0.33: the wave vector (2, 6) over a tile of |(2, 6)| times their length. The
    # mockup's ripples read about 1 m apart on its screens (its 0.7 m bent by its warp); the slope
    # of longer ripples is gentler, the gain larger.
    "tile": float(np.hypot(2.0, 6.0) * 1.0),
    "size": 320,
    "gain": 0.09,
    "groove": 0.045,
    "seed": 11,
}
CRACKS = {
    # Three plates of 2.3 m across the tile, nine fine cells of 0.77 m in each direction.
    "tile": 6.9,
    "size": 512,
    "gain": 0.024,
    "groove": 0.81,
    "seed": 23,
}


def hash_lattice(period, seed):
    """A periodic lattice of values in [0, 1): the same tile for the same seed."""
    rng = np.random.default_rng(seed)
    return rng.random((period, period))


def vnoise(u, v, period, seed, tile):
    """Value noise that repeats every `tile` metres: `period` lattice cells across the tile."""
    lattice = hash_lattice(period, seed)
    x = u / tile * period
    y = v / tile * period
    i = np.floor(x).astype(int)
    j = np.floor(y).astype(int)
    fx = x - i
    fy = y - j
    sx = fx * fx * (3 - 2 * fx)
    sy = fy * fy * (3 - 2 * fy)
    i0, i1 = i % period, (i + 1) % period
    j0, j1 = j % period, (j + 1) % period
    a = lattice[j0, i0] * (1 - sx) + lattice[j0, i1] * sx
    b = lattice[j1, i0] * (1 - sx) + lattice[j1, i1] * sx
    return a * (1 - sy) + b * sy


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def grid(spec):
    n = spec["size"]
    step = spec["tile"] / n
    coords = (np.arange(n) + 0.5) * step
    u, v = np.meshgrid(coords, coords)  # rows are v, columns are u
    return u, v


def ripples_height(spec):
    """Long, calm wind ripples on a dry silt bed (the mockup's `ripples`), made periodic."""
    tile, seed = spec["tile"], spec["seed"]
    u, v = grid(spec)
    # The meander: the mockup bends its ripples by 5.5 cycles of 0.7 m over a noise of 9 m; a tile
    # of 6.3 m holds a noise of its own size at most, and a bend of 2.6 ripples keeps the curve.
    warp = (
        vnoise(u, v, 1, seed, tile) * 1.0
        + vnoise(u + 1.3, v + 0.7, 2, seed + 1, tile) * 0.5
        + vnoise(u, v, 4, seed + 2, tile) * 0.25
    )
    phase = (2 * u + 6 * v) / tile + 2.6 * warp + 0.35 * vnoise(u, v, 9, seed + 3, tile)
    s = phase - np.floor(phase)
    # Asymmetric crests: a gentle windward side, a steep lee.
    h = np.where(s < 0.7, smoothstep(0.0, 0.7, s), 1.0 - smoothstep(0.7, 1.0, s))
    patchy = smoothstep(0.2, 0.8, vnoise(u, v, 2, seed + 4, tile))
    grain = vnoise(u, v, 71, seed + 5, tile) * 0.5 + vnoise(u, v, 22, seed + 6, tile) * 0.5
    height = h * (0.25 + 0.75 * patchy) + grain * 0.10
    return height / 1.1, 1.1


def border(u, v, cells, tile, seed):
    """Distance to the nearest border of a periodic Voronoi of `cells` × `cells` (I. Quilez)."""
    rng = np.random.default_rng(seed)
    jitter = 0.15 + 0.7 * rng.random((cells, cells, 2))
    scale = tile / cells
    x = u / scale
    y = v / scale
    nx = np.floor(x).astype(int)
    ny = np.floor(y).astype(int)
    fx = x - nx
    fy = y - ny
    best = np.full(u.shape, 8.0)
    mrx = np.zeros(u.shape)
    mry = np.zeros(u.shape)
    mgx = np.zeros(u.shape, dtype=int)
    mgy = np.zeros(u.shape, dtype=int)
    for gj in (-1, 0, 1):
        for gi in (-1, 0, 1):
            o = jitter[(ny + gj) % cells, (nx + gi) % cells]
            rx = gi + o[..., 0] - fx
            ry = gj + o[..., 1] - fy
            d = rx * rx + ry * ry
            closer = d < best
            best = np.where(closer, d, best)
            mrx = np.where(closer, rx, mrx)
            mry = np.where(closer, ry, mry)
            mgx = np.where(closer, gi, mgx)
            mgy = np.where(closer, gj, mgy)
    md = np.full(u.shape, 8.0)
    for gj in (-2, -1, 0, 1, 2):
        for gi in (-2, -1, 0, 1, 2):
            gx = mgx + gi
            gy = mgy + gj
            o = jitter[(ny + gy) % cells, (nx + gx) % cells]
            rx = gx + o[..., 0] - fx
            ry = gy + o[..., 1] - fy
            dx = rx - mrx
            dy = ry - mry
            far = dx * dx + dy * dy > 1e-5
            length = np.sqrt(np.maximum(dx * dx + dy * dy, 1e-12))
            dist = (0.5 * (mrx + rx) * dx + 0.5 * (mry + ry) * dy) / length
            md = np.where(far, np.minimum(md, dist), md)
    return md * scale


def cracks_height(spec):
    """Mud cracks: plates parted by grooves, faint fine cracks inside (the mockup's `cracks`)."""
    tile, seed = spec["tile"], spec["seed"]
    u, v = grid(spec)
    # Irregular edges: the plates are bent by a noise of nine cells across the tile.
    qu = u + 0.18 * vnoise(u, v, 9, seed, tile)
    qv = v + 0.18 * vnoise(u + 7.0, v + 7.0, 9, seed + 1, tile)
    e1 = border(qu, qv, 3, tile, seed + 2)
    e2 = border(qu + 11.0, qv + 11.0, 9, tile, seed + 3)
    h = smoothstep(0.0, 0.07, e1)
    h = h * (1.0 + (smoothstep(0.0, 0.025, e2) - 1.0) * 0.22)
    return h, 1.0


def quantised(height):
    return np.clip(np.round(height * 255.0), 0, 255).astype(np.uint8)


def light_of(levels, spec, scale):
    """The light and the shade of a tile of heights for the moon at rest, as the shader does them.

    The slope is read between a texel and its next neighbour across and away (`BED_FRAGMENT`); the
    light is the slope facing the moon (up to `LIT_RANGE`, then made 0 to 1), the shade the slope
    turned from it plus the low places.
    """
    h = levels.astype(np.float64) / 255.0 * scale
    step = spec["tile"] / spec["size"]
    du = (np.roll(h, -1, axis=1) - h) / step
    dv = (np.roll(h, -1, axis=0) - h) / step
    facing = -(du * LIGHT[0] + dv * LIGHT[1])
    lit = np.clip(facing * spec["gain"], 0.0, LIT_RANGE) / LIT_RANGE
    dark = np.clip(-facing * spec["gain"], 0.0, 1.0)
    groove = (1.0 - levels.astype(np.float64) / 255.0) * spec["groove"]
    shade = np.clip(dark + groove, 0.0, 1.0)
    return lit, shade


def bake():
    out = {}
    for kind, spec, make in (("bare", RIPPLES, ripples_height), ("dry", CRACKS, cracks_height)):
        height, scale = make(spec)
        levels = quantised(height)
        lit, shade = light_of(levels, spec, scale)
        out[kind] = {
            "spec": spec,
            "scale": scale,
            "levels": levels,
            "lit": quantised(lit),
            "shade": quantised(shade),
        }
    return out


def relief_ts(baked):
    lines = [
        "// Written by tools/ground-bed/make_bed.py: do not edit by hand.",
        "",
        "/** One tile of the lake bed's relief (D165): heights, one byte a texel, row by row. */",
        "export interface BedReliefTile {",
        "  /** Metres the tile covers, across and away. */",
        "  readonly tile: number;",
        "  /** Texels a side. */",
        "  readonly size: number;",
        "  /** The height a byte of 255 stands for. */",
        "  readonly scale: number;",
        "  /** How much a slope of one unit a metre turns to light or shade. */",
        "  readonly gain: number;",
        "  /** How much the low places darken. */",
        "  readonly groove: number;",
        "  /**",
        "   * The light and the shade most of the bed stays under (95 in 100 of its texels, 0 to 1): what",
        "   * the veil under the words of the foot is worked out on (`chromeOf`).",
        "   */",
        "  readonly mostLit: number;",
        "  readonly mostShade: number;",
        "  /** The heights, `size` × `size` bytes, rows away from the viewer, in base64. */",
        "  readonly heights: string;",
        "}",
        "",
        "/** Where the moon's light comes from in a tile at rest (across, away), the moon on the right. */",
        f"export const BED_LIGHT = [{round(float(LIGHT[0]), 6)}, {round(float(LIGHT[1]), 6)}] as const;",
        "",
        "/** The most light a slope takes; the masks' grey of 255 stands for it. */",
        f"export const BED_LIT_RANGE = {LIT_RANGE};",
        "",
        "export const BED_RELIEF: { readonly bare: BedReliefTile; readonly dry: BedReliefTile } = {",
    ]
    for kind, item in baked.items():
        spec = item["spec"]
        data = base64.b64encode(item["levels"].tobytes()).decode("ascii")
        lines += [
            f"  {kind}: {{",
            f"    tile: {round(spec['tile'], 6)},",
            f"    size: {spec['size']},",
            f"    scale: {item['scale']},",
            f"    gain: {spec['gain']},",
            f"    groove: {spec['groove']},",
            f"    mostLit: {round(float(np.percentile(item['lit'], 95)) / 255, 4)},",
            f"    mostShade: {round(float(np.percentile(item['shade'], 95)) / 255, 4)},",
            "    heights:",
        ]
        # Long lines of base64, cut so that no tool chokes on one line.
        width = 4096
        chunks = [data[k : k + width] for k in range(0, len(data), width)]
        for index, chunk in enumerate(chunks):
            end = "," if index == len(chunks) - 1 else " +"
            lines.append(f"      '{chunk}'{end}")
        lines.append("  },")
    lines += ["};", ""]
    return "\n".join(lines)


def masks_ts():
    lines = [
        "// Written by tools/ground-bed/make_bed.py: do not edit by hand.",
        "",
        "/**",
        " * The light and the shade of the lake bed's tiles, worked out for the camera at rest and the moon",
        " * on the right (D165): grey levels the flat ground lays as luminance masks.",
        " */",
        "export const BED_MASKS = {",
    ]
    for kind in ("bare", "dry"):
        lines.append(f"  {kind}: {{")
        for layer in ("lit", "shade"):
            lines.append(
                f"    {layer}: require('../../../../assets/images/ground/{kind}-{layer}.png') as number,"
            )
        lines.append("  },")
    lines += ["} as const;", ""]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="compare, write nothing")
    args = parser.parse_args()
    baked = bake()
    relief = relief_ts(baked)
    masks = masks_ts()
    if args.check:
        problems = []
        if not TS.exists() or TS.read_text() != relief:
            problems.append(str(TS.relative_to(ROOT)))
        if not MASKS_TS.exists() or MASKS_TS.read_text() != masks:
            problems.append(str(MASKS_TS.relative_to(ROOT)))
        for kind, item in baked.items():
            for layer in ("lit", "shade"):
                path = PICTURES / f"{kind}-{layer}.png"
                if not path.exists() or not np.array_equal(np.asarray(Image.open(path)), item[layer]):
                    problems.append(str(path.relative_to(ROOT)))
        if problems:
            print("not what make_bed.py makes: " + ", ".join(problems))
            sys.exit(1)
        print("the lake bed's relief is what make_bed.py makes")
        return
    PICTURES.mkdir(parents=True, exist_ok=True)
    total = 0
    for kind, item in baked.items():
        for layer in ("lit", "shade"):
            path = PICTURES / f"{kind}-{layer}.png"
            Image.fromarray(item[layer], "L").save(path, optimize=True)
            total += path.stat().st_size
    TS.write_text(relief)
    MASKS_TS.write_text(masks)
    print(f"4 masks, {total / 1024:.0f} KB; heights {TS.stat().st_size / 1024:.0f} KB of base64")


if __name__ == "__main__":
    main()
