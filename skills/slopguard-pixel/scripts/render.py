"""Screenshot an HTML file at a fixed canvas, then probe zoom reflow and overflow.

Run it like this:
  python scripts/render.py page.html out.png --width 1521 --height 864 --dsf 1.25 [--ref ref.png] [--full] [--scroll-y 500] [--no-zoom-check] [--strict]

A local file may carry a query string (for example index.html?state=2).
With --strict, any zoom check warning makes the exit code 1.
"""
import argparse
import pathlib
import sys

from PIL import Image
from playwright.sync_api import sync_playwright

FREEZE = "*,*::before,*::after{transition:none!important;animation:none!important;caret-color:transparent!important;content-visibility:visible!important}"
OVERFLOW_PROBE = """() => {
  const root = document.documentElement;
  const body = document.body;
  const clipped = (el) => {
    const cs = getComputedStyle(el);
    return cs.overflow === "hidden" || cs.overflowX === "hidden" || cs.overflowY === "hidden";
  };
  let culprit = "";
  if (root.scrollWidth > window.innerWidth + 1) {
    let farthest = 0;
    const nodes = Array.from(document.querySelectorAll("*"));
    for (const node of nodes) {
      const box = node.getBoundingClientRect();
      if (node === root || node === body) continue;
      if (box.right > window.innerWidth + 1 && box.right > farthest) {
        farthest = box.right;
        const cls = typeof node.className === "string" ? node.className.trim().split(/\\s+/)[0] : "";
        culprit = node.tagName.toLowerCase()
          + (node.id ? "#" + node.id : "")
          + (cls ? "." + cls : "")
          + " (right=" + Math.round(box.right) + ")";
      }
    }
  }
  return {
    sw: root.scrollWidth,
    iw: window.innerWidth,
    dw: root.getBoundingClientRect().width,
    hidden: clipped(root) || clipped(body),
    offender: culprit,
  };
}"""


def build_parser():
    parser = argparse.ArgumentParser()
    parser.add_argument("html")
    parser.add_argument("out")
    parser.add_argument("--width", type=float, required=True)
    parser.add_argument("--height", type=float, required=True)
    parser.add_argument("--dsf", type=float, default=1.0)
    parser.add_argument("--ref", help="reference PNG; match its pixel size exactly")
    parser.add_argument("--full", action="store_true", help="capture the full scroll height")
    parser.add_argument("--scroll-y", type=float, default=0.0, help="scroll to CSS px Y before screenshot (for scrolled recording keyframes)")
    parser.add_argument("--no-zoom-check", action="store_true")
    parser.add_argument("--strict", action="store_true", help="exit 1 if zoom check produces any warnings")
    return parser


def page_problems(reading, label):
    notes = []
    if reading["sw"] > reading["iw"] + 1:
        extra = f" [offender: {reading['offender']}]" if reading.get("offender") else ""
        notes.append(f"horizontal overflow (content {reading['sw']}px wide in a {reading['iw']}px window){extra}. The page must fit the window.")
    if reading["dw"] < reading["iw"] - 2:
        notes.append(f"<html> is {reading['dw']:.0f}px wide in a {reading['iw']}px window. Remove any fixed width on html/body.")
    if reading["hidden"]:
        notes.append("overflow hidden on html or body. Remove it; the page must scroll.")
    return [f"WARNING ({label}): {note}" for note in notes]


def file_url(raw):
    stem, sep, query = raw.partition("?")
    url = pathlib.Path(stem).resolve().as_uri()
    return url + (f"?{query}" if sep else "")


def fit_to_reference(shot, ref_path, out_path):
    target_w, target_h = Image.open(ref_path).size
    if shot.size != (target_w, target_h):
        if abs(shot.size[0] - target_w) > 2 or abs(shot.size[1] - target_h) > 2:
            print(f"WARNING: rendered {shot.size} vs reference {(target_w, target_h)}; the canvas is wrong, recheck Step 1.")
        canvas = Image.new("RGB", (target_w, target_h), (255, 255, 255))
        canvas.paste(shot.crop((0, 0, min(target_w, shot.size[0]), min(target_h, shot.size[1]))), (0, 0))
        shot = canvas
        shot.save(out_path)
    return shot


def main():
    opts = build_parser().parse_args()

    url = file_url(opts.html)
    out_path = pathlib.Path(opts.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    problems = []
    with sync_playwright() as engine:
        browser = engine.chromium.launch()
        context = browser.new_context(
            viewport={"width": round(opts.width), "height": round(opts.height)},
            device_scale_factor=opts.dsf,
        )
        page = context.new_page()
        page.goto(url, wait_until="load")
        page.add_style_tag(content=FREEZE)
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(80)
        if opts.scroll_y:
            page.evaluate("(y) => window.scrollTo(0, y)", opts.scroll_y)
            page.wait_for_timeout(120)
        problems += page_problems(page.evaluate(OVERFLOW_PROBE), "canvas")
        page.screenshot(path=str(out_path), full_page=opts.full)
        if not opts.no_zoom_check:
            page.evaluate("window.scrollTo(0, 0)")
            for zoom in (110, 90):
                page.set_viewport_size({"width": round(opts.width * 100 / zoom), "height": round(opts.height * 100 / zoom)})
                page.wait_for_timeout(50)
                problems += page_problems(page.evaluate(OVERFLOW_PROBE), f"zoom {zoom}%")
        browser.close()

    for line in problems:
        print(line)

    shot = Image.open(out_path).convert("RGB")
    if opts.ref:
        shot = fit_to_reference(shot, opts.ref, out_path)
    suffix = "; zoom check: clean" if not problems and not opts.no_zoom_check else ""
    print(f"rendered {opts.out}: {shot.size[0]}x{shot.size[1]} device px{suffix}")
    if opts.strict and problems:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
