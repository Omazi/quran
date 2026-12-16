"""The lake bed's relief (D165): reproducible, seamless, and the files in the repository are it.

    python3 -m pytest -q tools/ground-bed
"""

import importlib.util
import pathlib

import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("make_bed", HERE / "make_bed.py")
make_bed = importlib.util.module_from_spec(spec)
spec.loader.exec_module(make_bed)

BAKED = make_bed.bake()


def test_the_same_seed_makes_the_same_tiles():
    again = make_bed.bake()
    for kind in ("bare", "dry"):
        assert np.array_equal(BAKED[kind]["levels"], again[kind]["levels"])


def test_each_tile_is_at_most_512_texels_a_side():
    for kind in ("bare", "dry"):
        size = BAKED[kind]["spec"]["size"]
        assert BAKED[kind]["levels"].shape == (size, size)
        assert size <= 512


def test_a_tile_repeats_without_a_seam():
    # The step across the tile's edge is no larger than the steps inside it.
    for kind in ("bare", "dry"):
        h = BAKED[kind]["levels"].astype(int)
        inside = max(np.abs(np.diff(h, axis=0)).max(), np.abs(np.diff(h, axis=1)).max())
        across = max(np.abs(h[0] - h[-1]).max(), np.abs(h[:, 0] - h[:, -1]).max())
        assert across <= inside


def test_the_relief_has_matter():
    # Not a flat colour: the ripples and the cracks both light and shade a good share of the tile.
    for kind in ("bare", "dry"):
        lit = BAKED[kind]["lit"]
        shade = BAKED[kind]["shade"]
        assert (lit > 20).mean() > 0.05
        assert (shade > 20).mean() > 0.05


def test_the_cracks_are_thin_lines():
    # Most of the dry earth is plate; the grooves are a small share of it.
    levels = BAKED["dry"]["levels"]
    assert 0.03 < (levels < 128).mean() < 0.25


def test_the_files_in_the_repository_are_what_the_tool_makes():
    root = make_bed.ROOT
    assert make_bed.TS.read_text() == make_bed.relief_ts(BAKED)
    assert make_bed.MASKS_TS.read_text() == make_bed.masks_ts()
    for kind in ("bare", "dry"):
        for layer in ("lit", "shade"):
            path = root / "assets/images/ground" / f"{kind}-{layer}.png"
            assert np.array_equal(np.asarray(Image.open(path)), BAKED[kind][layer])
