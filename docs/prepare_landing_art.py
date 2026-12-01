"""Extract the supplied visual, omitting all baked-in UI and claim text."""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path, help="The original 1672 × 941 design reference")
    args = parser.parse_args()
    original = Image.open(args.reference).convert("RGBA")
    if original.size != (1672, 941):
        parser.error("Expected the original 1672 × 941 reference")
    x0, y0, x1, y1 = 586, 96, 1672, 840
    image = original.crop((x0, y0, x1, y1))
    x, y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
    hsv = np.asarray(image.convert("RGB").convert("HSV"), dtype=float).copy()
    hue, saturation, value = np.moveaxis(hsv, -1, 0)
    # Recolor the saturated electric-blue Wi-Fi links without tinting the sunset.
    strength = np.clip((hue - 128) / 12, 0, 1) * np.clip((178 - hue) / 11, 0, 1)
    strength *= np.clip((saturation - 65) / 36, 0, 1) * np.clip((value - 88) / 40, 0, 1)
    strength *= np.clip((y - 325) / 65, 0, 1)
    hsv[..., 0] = hue * (1 - strength) + 108 * strength
    hsv[..., 1] = saturation * (1 - .16 * strength)
    hsv[..., 2] = value * (1 - .10 * strength)
    image = Image.fromarray(np.round(hsv).astype(np.uint8), mode="HSV").convert("RGBA")
    edge = np.interp(y, [96, 160, 202, 405, 455, 480, 550, 620, 663, 840],
                     [664, 660, 739, 739, 657, 623, 603, 589, 779, 779])
    left = np.clip((x - edge) / 115, 0, 1)
    top = np.clip((y - y0) / 70, 0, 1)
    bottom = np.clip((y1 - y) / 75, 0, 1)
    image.putalpha(Image.fromarray(np.round(255 * left * top * bottom).astype(np.uint8)))
    target = Path(__file__).resolve().parents[1] / "apps/web/public/campus-twilight.webp"
    image.save(target, quality=89, method=6)


if __name__ == "__main__":
    main()
