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
    edge = np.interp(y, [96, 160, 202, 405, 455, 480, 550, 620, 663, 840],
                     [664, 660, 739, 739, 657, 623, 603, 589, 779, 779])
    left = np.clip((x - edge) / 115, 0, 1)
    top = np.clip((y - y0) / 35, 0, 1)
    bottom = np.clip((y1 - y) / 75, 0, 1)
    image.putalpha(Image.fromarray(np.round(255 * left * top * bottom).astype(np.uint8)))
    target = Path(__file__).resolve().parents[1] / "apps/web/public/campus-twilight.webp"
    image.save(target, quality=89, method=6)


if __name__ == "__main__":
    main()
