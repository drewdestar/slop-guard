"""Score how close a rendered screenshot is to its reference, in percent.

Run it like this:
  python scripts/diff.py ref.png out.png [--masks masks.json] [--grid 6x4] [--tol 12] [--target 1.0] [--scale 1.0] [--png diff.png] [--fail-exit]

The masks file holds device pixel rectangles to ignore, for example:
  [{"name": "logo", "x": 20, "y": 12, "w": 120, "h": 32}, ...]

A pixel counts as wrong when the summed absolute channel gap is larger
than --tol. Masked pixels never count. The verdict comes from the masked
mismatch at full scale; --scale 0.5 only shows a zoomed out diagnostic view.
"""
import argparse
import json
import pathlib
import sys

import numpy as np
from PIL import Image


def build_parser():
    parser = argparse.ArgumentParser()
    parser.add_argument("ref")
    parser.add_argument("out")
    parser.add_argument("--masks")
    parser.add_argument("--grid", default="6x4", help="ROWSxCOLS")
    parser.add_argument("--tol", type=int, default=12)
    parser.add_argument("--target", type=float, default=1.0, help="pass when masked mismatch <= this %%")
    parser.add_argument("--scale", type=float, default=1.0, help="downsample factor; full scale (1.0) decides the gate")
    parser.add_argument("--png")
    parser.add_argument("--fail-exit", action="store_true", help="exit 1 when diff exceeds --target")
    return parser


def read_rgb(path):
    return Image.open(path).convert("RGB")


def read_mask_rects(path):
    if not path:
        return []
    return json.loads(pathlib.Path(path).read_text(encoding="utf-8-sig"))


def visible_mask(width, height, rects):
    keep = np.ones((height, width), dtype=bool)
    for rect in rects:
        left = max(0, int(rect["x"]))
        top = max(0, int(rect["y"]))
        right = min(width, int(rect["x"] + rect["w"]))
        bottom = min(height, int(rect["y"] + rect["h"]))
        keep[top:bottom, left:right] = False
    return keep


def shrink_pair(first, second, keep, factor):
    new_w = max(1, round(first.width * factor))
    new_h = max(1, round(first.height * factor))
    mask_img = Image.fromarray(((~keep) * 255).astype(np.uint8))
    small_keep = np.asarray(mask_img.resize((new_w, new_h), Image.BOX)) == 0
    return (
        first.resize((new_w, new_h), Image.BOX),
        second.resize((new_w, new_h), Image.BOX),
        small_keep,
    )


def mismatch_map(first, second, tol):
    first_arr = np.asarray(first, dtype=np.int16)
    second_arr = np.asarray(second, dtype=np.int16)
    return np.abs(first_arr - second_arr).sum(axis=2) > tol, first_arr


def worst_cells(bad, keep, width, height, grid):
    rows, cols = (int(part) for part in grid.lower().split("x"))
    ranked = []
    for row in range(rows):
        top = row * height // rows
        bottom = (row + 1) * height // rows
        for col in range(cols):
            left = col * width // cols
            right = (col + 1) * width // cols
            cell_keep = keep[top:bottom, left:right]
            count = cell_keep.sum()
            if count:
                cell_bad = bad[top:bottom, left:right] & cell_keep
                ranked.append((cell_bad.sum() / count * 100, left, top, right - left, bottom - top))
    ranked.sort(reverse=True)
    return ranked[:5]


def paint_diff(first_arr, bad, keep, path):
    faded = (first_arr * 0.35 + 255 * 0.65).astype(np.uint8)
    faded[bad & keep] = (255, 0, 0)
    pathlib.Path(path).parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(faded).save(path)


def main():
    opts = build_parser().parse_args()

    ref_img = read_rgb(opts.ref)
    out_img = read_rgb(opts.out)
    if ref_img.size != out_img.size:
        sys.exit(f"SIZE MISMATCH: reference {ref_img.size[0]}x{ref_img.size[1]} vs render {out_img.size[0]}x{out_img.size[1]}. Fix the canvas (Step 1) first.")

    width, height = ref_img.size
    rects = read_mask_rects(opts.masks)
    keep = visible_mask(width, height, rects)

    if opts.scale != 1.0:
        ref_img, out_img, keep = shrink_pair(ref_img, out_img, keep, opts.scale)
        width, height = ref_img.size

    bad, ref_arr = mismatch_map(ref_img, out_img, opts.tol)

    raw_pct = bad.mean() * 100
    kept = max(keep.sum(), 1)
    masked_pct = (bad & keep).sum() / kept * 100
    excluded_pct = 100 - keep.mean() * 100
    passed = masked_pct <= opts.target
    print(f"canvas {width}x{height} at scale {opts.scale} | raw {raw_pct:.2f}% | masked {masked_pct:.2f}% | masks {len(rects)} ({excluded_pct:.1f}% excluded)")
    print("PASS" if passed else f"FAIL (target {opts.target}% at scale {opts.scale})")

    print("worst cells (mismatch %, box x,y,w,h at scale):")
    for pct, x, y, w, h in worst_cells(bad, keep, width, height, opts.grid):
        print(f"  {pct:5.2f}%  x={x} y={y} w={w} h={h}")

    if opts.png:
        paint_diff(ref_arr, bad, keep, opts.png)
        print(f"diff image: {opts.png}")

    if opts.fail_exit and not passed:
        sys.exit(1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
