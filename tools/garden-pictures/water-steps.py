"""
The first water of the garden in the still pictures (D111, « L'eau d'abord »): what 1 to 10 pages
of the first hizb draw over the bare earth, so that the picture fallback (no GL), the widgets and
the thumbnails say what the 3D garden says: the first page fills the basin, each page after it
takes the water a tenth further along the four arms, its stone edges laid just ahead, the rest of
its bed traced in dug earth. The eleventh page is the hizb finished: the pictures h01 themselves.

    python3 -I tools/garden-pictures/water-steps.py

Nothing is drawn by hand: each step is cut from the shipped pictures, the channels of h01-f0 (what
they add to h00-f0) and their water (water/h01-f0-w2), by the distance of each pixel's place on the
ground to the fountain (the app's `waterDistance`, first-water.ts) and the camera of the pictures
(decision D40). Only the dug earth is a plain colour (the app's `BUILT_PLAN.color`), lit as the
picture's own bed is.

Writes assets/images/garden/level-1/first-water/pNN.webp (1 to 10), at the frame of the pictures,
and src/features/garden/garden-first-water.generated.ts. Needs Pillow and numpy.
"""

import math
import os

import numpy as np
from PIL import Image, ImageFilter

TOOL = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(TOOL))
LEVEL = os.path.join(REPO, "assets", "images", "garden", "level-1")
OUT = os.path.join(LEVEL, "first-water")
TABLE = os.path.join(REPO, "src", "features", "garden", "garden-first-water.generated.ts")

# The camera of the pictures (src/features/garden/garden3d/config.ts PICTURE; growth-sprites.py).
AZIMUTH = math.radians(45)
ELEVATION = math.radians(38)
TARGET = (0.0, 1.5, 0.0)
UNIT = 20.2 / 900
RENDER = (1200, 900)
CROP = (15, 79)

# The first water (src/features/garden/garden3d/first-water.ts, FIRST_WATER): the pages of the
# first hizb, the water's soft edge, how far ahead of it the stones are laid, in metres.
PAGES = 11
EDGE = 0.3
STONE_LEAD = 0.5
# The level-1 channels (garden.glb, hizb 1; first-water-three.test.ts reads the model): the water
# lies 0.08 m over the ground, in a basin 3 m across and two channels 0.84 m wide to 8.25 m.
WATER_HEIGHT = 0.08
BASIN_HALF = 1.5
CHANNEL_HALF = 0.42
FAR = 8.25
# The dug earth of a bed not built yet (growth-three.ts BUILT_PLAN.color).
DUG_EARTH = (0x7D, 0x5C, 0x3E)
# A change smaller than this (sum over the channels) is the noise of the lossy pictures.
THRESHOLD = 40
QUALITY = 84


def water_distance(x, z):
    """first-water.ts `waterDistance`: along an arm, its length; round corners in the basin."""
    return np.sqrt(np.sqrt(x**4 + z**4))


def reach_of(page):
    """first-water.ts `reachOfGrowth`: the basin with the first page, a tenth of the arms after."""
    basin = float(water_distance(np.float64(BASIN_HALF), np.float64(BASIN_HALF)))
    return basin + (FAR - basin) * (page - 1) / (PAGES - 1)


def ground_of(size):
    """The place on the ground (x, z, metres) of every pixel, at the water's height."""
    d = (math.sin(AZIMUTH) * math.cos(ELEVATION), math.sin(ELEVATION), math.cos(AZIMUTH) * math.cos(ELEVATION))
    x_axis = np.cross((0.0, 1.0, 0.0), d)
    x_axis /= np.linalg.norm(x_axis)
    y_axis = np.cross(d, x_axis)
    u, v = np.meshgrid(np.arange(size[0]) + 0.5, np.arange(size[1]) + 0.5)
    a = (u + CROP[0] - RENDER[0] / 2) * UNIT
    b = -(v + CROP[1] - RENDER[1] / 2) * UNIT
    # A point of the view plane, then along the camera's direction down to the water's height.
    s = (TARGET[1] + b * y_axis[1] - WATER_HEIGHT) / d[1]
    x = TARGET[0] + a * x_axis[0] + b * y_axis[0] - s * d[0]
    z = TARGET[2] + a * x_axis[2] + b * y_axis[2] - s * d[2]
    return x, z


def smooth(edge0, edge1, value):
    t = np.clip((value - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def over(top, under):
    """`top` over `under`, both float RGBA 0..1, not premultiplied."""
    a = top[..., 3:4] + under[..., 3:4] * (1 - top[..., 3:4])
    rgb = (top[..., :3] * top[..., 3:4] + under[..., :3] * under[..., 3:4] * (1 - top[..., 3:4])) / np.maximum(a, 1e-6)
    return np.concatenate([rgb, a], axis=-1)


def load(folder, name):
    return Image.open(os.path.join(LEVEL, folder, name + ".webp")).convert("RGBA")


def channels_of(bare, dry):
    """What the channels add to the bare earth: the dry picture, where it differs (growth-sprites.py)."""
    diff = np.abs(np.asarray(bare, dtype=np.int16) - np.asarray(dry, dtype=np.int16)).sum(axis=2)
    mask = Image.fromarray(np.where(diff > THRESHOLD, 255, 0).astype(np.uint8))
    mask = mask.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    mask = mask.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    mask = mask.filter(ImageFilter.GaussianBlur(0.8))
    layer = np.asarray(dry, dtype=np.float64) / 255
    layer[..., 3] *= np.asarray(mask, dtype=np.float64) / 255
    return layer


def steps():
    bare, dry = load("base", "h00-f0"), load("base", "h01-f0")
    water = np.asarray(load("water", "h01-f0-w2"), dtype=np.float64) / 255
    channels = channels_of(bare, dry)
    x, z = ground_of(dry.size)
    distance = water_distance(x, z)
    in_bed = (
        ((np.abs(x) <= CHANNEL_HALF) & (np.abs(z) <= FAR))
        | ((np.abs(z) <= CHANNEL_HALF) & (np.abs(x) <= FAR))
        | ((np.abs(x) <= BASIN_HALF) & (np.abs(z) <= BASIN_HALF))
    )
    # The dug earth, lit as the picture's own channels are (their light over their mean light).
    light = channels[..., :3].mean(axis=2)
    lit = light / max(float((light * channels[..., 3]).sum() / max(channels[..., 3].sum(), 1e-6)), 1e-6)
    dug = np.zeros_like(channels)
    dug[..., :3] = np.clip(np.asarray(DUG_EARTH) / 255 * (0.75 + 0.25 * lit[..., None]), 0, 1)
    dug[..., 3] = channels[..., 3]
    wet = over(water, channels)
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for page in range(1, PAGES):
        reach = reach_of(page)
        stones = channels.copy()
        stones[..., 3] *= np.where(in_bed, 0.0, 1.0 - smooth(reach + STONE_LEAD - 0.1, reach + STONE_LEAD, distance))
        filled = wet.copy()
        filled[..., 3] *= np.where(in_bed, 1.0 - smooth(reach - EDGE, reach, distance), 0.0)
        picture = over(filled, over(stones, dug))
        image = Image.fromarray(np.round(np.clip(picture, 0, 1) * 255).astype(np.uint8), "RGBA")
        path = os.path.join(OUT, f"p{page:02d}.webp")
        image.save(path, "WEBP", quality=QUALITY, method=6)
        total += os.path.getsize(path)
    print(f"{PAGES - 1} pictures, {total} bytes")


def table():
    lines = [
        "/* generated by tools/garden-pictures/water-steps.py: do not edit by hand. */",
        "/**",
        " * The first water of the level-1 garden in the still pictures (D111): what 1 to 10 pages of the",
        " * first hizb draw over the bare earth (h00-f0), at the size of the garden pictures. The eleventh",
        " * page is the hizb finished: the pictures h01 themselves.",
        " */",
        "export const GARDEN_FIRST_WATER_ASSETS: Readonly<Record<number, number>> = {",
    ]
    for page in range(1, PAGES):
        lines.append(f"  {page}: require('../../../assets/images/garden/level-1/first-water/p{page:02d}.webp'),")
    lines.append("};")
    open(TABLE, "w", encoding="utf-8").write("\n".join(lines) + "\n")


if __name__ == "__main__":
    steps()
    table()
