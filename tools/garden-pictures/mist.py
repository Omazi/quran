"""
The gardens to come, in the mist ("Mes jardins", v3): for each level garden (2 to 7), its complete
garden cut to what it draws and washed out once, so that the app needs no image filter.

    python3 -I tools/garden-pictures/mist.py [--source dist/garden-art] [--out assets/images/garden/mist]

Reads the pictures of each level built by tools/garden-3d (render.py set --level N):
<source>/level-N/base/h60-f0.webp, the complete garden, and water/h60-f0-w2.webp, its water. Writes
<out>/level-N.webp, 520 pixels wide. The wash is the one the v3 mockup asked of the browser:
saturation, contrast, brightness, then opacity and a slight blur (WASH below). Needs Pillow, like
pixels.py (a tool of the person who regenerates, not a dependency of the app).
"""

import argparse
import os

from PIL import Image, ImageEnhance, ImageFilter

TOOL = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(TOOL))
LEVELS = (2, 3, 4, 5, 6, 7)
WIDTH = 520
QUALITY = 84
# Saturation, contrast, brightness, opacity, blur in pixels of the written picture.
WASH = {"day": (0.12, 0.55, 1.02, 0.5, 0.8), "night": (0.20, 0.60, 0.50, 0.5, 0.8)}
NIGHT_LEVELS = (7,)


def complete_garden(folder):
    """The complete garden with its water, cut to what it draws."""
    garden = Image.open(os.path.join(folder, "base", "h60-f0.webp")).convert("RGBA")
    water = os.path.join(folder, "water", "h60-f0-w2.webp")
    if os.path.exists(water):
        garden.alpha_composite(Image.open(water).convert("RGBA"))
    return garden.crop(garden.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox())


def washed(picture, saturation, contrast, brightness, opacity, blur):
    """The browser's `saturate() contrast() brightness()`, then `opacity` and `blur`."""
    alpha = picture.getchannel("A")
    rgb = ImageEnhance.Color(picture.convert("RGB")).enhance(saturation)
    # The browser's contrast turns around the middle grey, not around the picture's own mean.
    rgb = rgb.point(lambda v: max(0, min(255, round(((v / 255 - 0.5) * contrast + 0.5) * brightness * 255))))
    rgb.putalpha(alpha.point(lambda a: round(a * opacity)))
    # Blurred with its alpha (premultiplied), so that no dark fringe grows around the garden.
    return rgb.convert("RGBa").filter(ImageFilter.GaussianBlur(blur)).convert("RGBA")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", default=os.path.join(REPO, "dist", "garden-art"))
    parser.add_argument("--out", default=os.path.join(REPO, "assets", "images", "garden", "mist"))
    args = parser.parse_args()
    os.makedirs(args.out, exist_ok=True)
    for level in LEVELS:
        garden = complete_garden(os.path.join(args.source, f"level-{level}"))
        height = round(garden.height * WIDTH / garden.width)
        small = garden.convert("RGBa").resize((WIDTH, height), Image.LANCZOS).convert("RGBA")
        picture = washed(small, *WASH["night" if level in NIGHT_LEVELS else "day"])
        path = os.path.join(args.out, f"level-{level}.webp")
        picture.save(path, "WEBP", quality=QUALITY, method=6)
        print(f"written: {path} ({WIDTH}x{height}, {os.path.getsize(path)} bytes)")


if __name__ == "__main__":
    main()
