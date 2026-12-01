"""Turn a screenshot into numbers: flat color regions, text lines, design tokens.

Run it like this:
  python scripts/measure.py ref.png [--crop x,y,w,h --save-crop page.png [--crop-only]] [--json out.json]
  python scripts/measure.py ref.png --compare out.png [--masks masks.json]

With one image it prints BLOCKS (flat color regions with box and color) and
TEXT (OCR lines with box, text, and colors). With --compare it lines the
reference regions and text up against the render and prints the offsets.
dx/dy/dw/dh mean render minus reference. A text "ratio" is reference width
divided by render width. Masks leave logo, photo, and scrollbar boxes out
of the block and text comparison.

OCR comes from pytesseract plus Tesseract when present, or from the built
in Windows OCR (Windows.Media.Ocr) through Python WinRT bindings on Windows.
"""
import argparse
import asyncio
import difflib
import json
import pathlib
import re
import statistics
import sys

import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage

EDGE_LIMIT = 9
INK_GAP = 90


def machine_scale(fallback=1.25):
    if sys.platform == "win32":
        try:
            import winreg
            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Control Panel\Desktop\WindowMetrics") as key:
                dpi, _ = winreg.QueryValueEx(key, "AppliedDPI")
                return round(float(dpi) / 96.0, 3)
        except Exception:
            pass
    return fallback


def open_image(path, crop=None):
    shot = Image.open(path).convert("RGB")
    if crop:
        x, y, w, h = crop
        shot = shot.crop((x, y, x + w, y + h))
    return shot


def to_hex(triplet):
    clamped = tuple(max(0, min(255, int(round(v)))) for v in triplet)
    return "#%02x%02x%02x" % clamped


def read_mask_list(path):
    if not path:
        return []
    return json.loads(pathlib.Path(path).read_text(encoding="utf-8-sig"))


def box_is_masked(box, masks, pad=2):
    if not masks:
        return False
    mid_x = box["x"] + box["w"] / 2.0
    mid_y = box["y"] + box["h"] / 2.0
    for rect in masks:
        inside_x = (rect["x"] - pad) <= mid_x <= (rect["x"] + rect["w"] + pad)
        inside_y = (rect["y"] - pad) <= mid_y <= (rect["y"] + rect["h"] + pad)
        if inside_x and inside_y:
            return True
    return False


def end_tint(region, mask, horizontal):
    extent = region.shape[1] if horizontal else region.shape[0]
    span = max(1, int(extent * 0.04))
    if horizontal:
        head = region[:, :span][mask[:, :span]]
        tail = region[:, -span:][mask[:, -span:]]
    else:
        head = region[:span][mask[:span]]
        tail = region[-span:][mask[-span:]]
    if len(head) == 0 or len(tail) == 0:
        return ""
    first = head.mean(axis=0)
    last = tail.mean(axis=0)
    if np.abs(first - last).max() < 10:
        return ""
    direction = "left-right" if horizontal else "top-bottom"
    return f"{to_hex(first)} -> {to_hex(last)} ({direction})"


def scan_regions(shot, min_area, cap):
    pixels = np.asarray(shot, dtype=np.int16)
    height, width = pixels.shape[:2]
    jump_x = np.abs(pixels[:, 1:] - pixels[:, :-1]).sum(axis=2) > EDGE_LIMIT
    jump_y = np.abs(pixels[1:, :] - pixels[:-1, :]).sum(axis=2) > EDGE_LIMIT
    edge = np.zeros((height, width), dtype=bool)
    edge[:, 1:] |= jump_x
    edge[:, :-1] |= jump_x
    edge[1:, :] |= jump_y
    edge[:-1, :] |= jump_y
    tagged, _ = ndimage.label(~edge)
    areas = np.bincount(tagged.ravel())
    found = []
    for label, slices in enumerate(ndimage.find_objects(tagged), start=1):
        if slices is None or areas[label] < min_area:
            continue
        rows, cols = slices
        piece = tagged[slices] == label
        patch = pixels[slices]
        average = patch[piece].mean(axis=0)
        piece_h, piece_w = piece.shape
        wide = piece_w >= piece_h
        left = max(0, cols.start - 1)
        top = max(0, rows.start - 1)
        right = min(width, cols.stop + 1)
        bottom = min(height, rows.stop + 1)
        found.append(dict(
            x=left, y=top, w=right - left, h=bottom - top, area=int(areas[label]),
            fill=areas[label] / max((right - left) * (bottom - top), 1),
            mean=average, color=to_hex(average), grad=end_tint(patch, piece, wide),
        ))
    found.sort(key=lambda region: -region["area"])
    skipped = max(0, len(found) - cap)
    kept = sorted(found[:cap], key=lambda region: (region["y"], region["x"]))
    return kept, skipped


def ink_bounds(shot, box):
    x, y, w, h = box
    pad = 2
    left = max(0, x - pad)
    top = max(0, y - pad)
    right = min(shot.width, x + w + pad)
    bottom = min(shot.height, y + h + pad)
    patch = np.asarray(shot.crop((left, top, right, bottom)), dtype=np.int16)
    if patch.size == 0:
        return None
    buckets = (patch // 8).reshape(-1, 3)
    values, counts = np.unique(buckets, axis=0, return_counts=True)
    background = values[counts.argmax()] * 8 + 4
    distance = np.abs(patch - background).sum(axis=2)
    ink_y, ink_x = np.where(distance > INK_GAP)
    if len(ink_x) == 0:
        return None
    dark = distance >= 0.7 * distance.max()
    foreground = patch[dark].mean(axis=0)
    return dict(
        x=left + int(ink_x.min()), y=top + int(ink_y.min()),
        w=int(ink_x.max() - ink_x.min() + 1), h=int(ink_y.max() - ink_y.min() + 1),
        fg=to_hex(foreground), bg=to_hex(background),
    )


def assemble_lines(words):
    words.sort(key=lambda word: word[2] + word[4] / 2)
    rows = []
    for word in words:
        center = word[2] + word[4] / 2
        placed = False
        for row in rows:
            if abs(center - row["cy"]) < 0.5 * min(word[4], row["h"]):
                row["words"].append(word)
                centers = [item[2] + item[4] / 2 for item in row["words"]]
                row["cy"] = sum(centers) / len(centers)
                row["h"] = statistics.median(item[4] for item in row["words"])
                placed = True
                break
        if not placed:
            rows.append({"cy": center, "h": word[4], "words": [word]})
    grouped = []
    for row in rows:
        current = []
        for word in sorted(row["words"], key=lambda item: item[1]):
            if current:
                previous = current[-1]
                gap = word[1] - (previous[1] + previous[3])
                if gap > 0.9 * max(row["h"], 1):
                    grouped.append(current)
                    current = []
            current.append(word)
        if current:
            grouped.append(current)
    lines = []
    for group in grouped:
        while len(group) > 1 and len(group[0][0]) <= 2 and len(group[1][0]) >= 3 and not group[0][0].isalpha():
            group = group[1:]
        text = " ".join(word[0] for word in group)
        if len(re.findall(r"[A-Za-z0-9]", text)) < 3:
            continue
        x0 = min(word[1] for word in group)
        y0 = min(word[2] for word in group)
        x1 = max(word[1] + word[3] for word in group)
        y1 = max(word[2] + word[4] for word in group)
        box = (int(round(x0)), int(round(y0)), max(1, int(round(x1 - x0))), max(1, int(round(y1 - y0))))
        lines.append((text, box))
    return lines


def read_words_tesseract(shot, scale=2):
    import pytesseract
    from pytesseract import Output
    enlarged = shot.resize((shot.width * scale, shot.height * scale), Image.LANCZOS)
    table = pytesseract.image_to_data(enlarged, config="--psm 11", output_type=Output.DICT)
    words = []
    for index, text in enumerate(table["text"]):
        text = text.strip()
        confidence = float(table["conf"][index])
        brief = len(re.findall(r"[A-Za-z0-9]", text)) <= 2
        if text and confidence >= (75 if brief else 30):
            words.append([
                text,
                table["left"][index] / scale,
                table["top"][index] / scale,
                table["width"][index] / scale,
                table["height"][index] / scale,
            ])
    return assemble_lines(words)


async def read_words_winrt_async(shot, scale=2):
    from winrt.windows.media.ocr import OcrEngine
    from winrt.windows.graphics.imaging import SoftwareBitmap, BitmapPixelFormat
    from winrt.windows.storage.streams import DataWriter

    engine = OcrEngine.try_create_from_user_profile_languages()
    if engine is None:
        return None
    big_w, big_h = shot.width * scale, shot.height * scale
    ceiling = getattr(OcrEngine, "max_image_dimension", 0) or 0
    if ceiling and max(big_w, big_h) > ceiling:
        shrink = max(1.0, (ceiling - 2) / max(shot.width, shot.height))
        big_w = max(1, int(round(shot.width * shrink)))
        big_h = max(1, int(round(shot.height * shrink)))
    enlarged = shot.resize((big_w, big_h), Image.LANCZOS).convert("RGBA")
    writer = DataWriter()
    writer.write_bytes(enlarged.tobytes())
    buffer = writer.detach_buffer()
    bitmap = SoftwareBitmap.create_copy_from_buffer(buffer, BitmapPixelFormat.RGBA8, enlarged.width, enlarged.height)
    result = await engine.recognize_async(bitmap)
    scale_x, scale_y = big_w / shot.width, big_h / shot.height
    words = []
    for line in result.lines:
        for item in line.words:
            text = (item.text or "").strip()
            if not text:
                continue
            rect = item.bounding_rect
            words.append([text, rect.x / scale_x, rect.y / scale_y, rect.width / scale_x, rect.height / scale_y])
    return assemble_lines(words)


def read_words_winrt(shot, scale=2):
    if sys.platform != "win32":
        return None
    try:
        return asyncio.run(read_words_winrt_async(shot, scale=scale))
    except Exception:
        return None


def collect_text(shot):
    engine_name = None
    reader = None
    try:
        import pytesseract
        pytesseract.get_tesseract_version()
        engine_name = "tesseract"
        reader = read_words_tesseract
    except Exception:
        probe = read_words_winrt(shot)
        if probe is not None:
            engine_name = "winrt"
            reader = None
        else:
            return None, "none"

    lines = []
    covered = []

    def accept(candidates, origin):
        if not candidates:
            return
        for text, box in candidates:
            middle_x = box[0] + box[2] / 2
            middle_y = box[1] + box[3] / 2
            if origin == "inv" and any(
                seen[0] <= middle_x <= seen[0] + seen[2] and seen[1] <= middle_y <= seen[1] + seen[3]
                for seen in covered
            ):
                continue
            ink = ink_bounds(shot, box)
            if ink and 5 <= ink["h"] <= 120:
                ink["text"] = text
                lines.append(ink)
                covered.append((ink["x"], ink["y"], ink["w"], ink["h"]))

    if engine_name == "tesseract":
        accept(reader(shot), "normal")
        accept(reader(ImageOps.invert(shot)), "inv")
    else:
        accept(probe, "normal")
        accept(read_words_winrt(ImageOps.invert(shot)), "inv")

    lines.sort(key=lambda line: (line["y"], line["x"]))
    return lines, engine_name


def squash(text):
    return re.sub(r"[^a-z0-9]", "", text.lower())


def overlap_ratio(first, second):
    left = max(first["x"], second["x"])
    top = max(first["y"], second["y"])
    right = min(first["x"] + first["w"], second["x"] + second["w"])
    bottom = min(first["y"] + first["h"], second["y"] + second["h"])
    shared = max(0, right - left) * max(0, bottom - top)
    union = first["w"] * first["h"] + second["w"] * second["h"] - shared
    return shared / max(union, 1)


def report_regions(regions, skipped):
    print(f"BLOCKS ({len(regions)} flat-color regions, x y w h | fill | color):")
    for region in regions:
        suffix = f"  gradient {region['grad']}" if region["grad"] else ""
        print(f"  {region['x']:5d} {region['y']:5d} {region['w']:5d} {region['h']:5d} | {region['fill']:.2f} | {region['color']}{suffix}")
    if skipped:
        print(f"  ({skipped} smaller blocks not shown; raise --max-blocks to see them)")


def report_text(lines, engine_name):
    if lines is None:
        print("TEXT: skipped (no OCR backend available). Read the text from the image instead.")
        return
    tag = " [Windows OCR]" if engine_name == "winrt" else ""
    print(f"TEXT ({len(lines)} lines{tag}, x y w h | text | ink on background):")
    for line in lines:
        print(f"  {line['x']:5d} {line['y']:5d} {line['w']:5d} {line['h']:4d} | {line['text']} | {line['fg']} on {line['bg']}")


def patch_matches(ref_arr, out_arr, ref_box, out_box):
    if ref_arr is None or out_arr is None or ref_arr.shape != out_arr.shape:
        return False
    height, width = ref_arr.shape[:2]
    left = max(0, min(ref_box["x"], out_box["x"]) - 2)
    top = max(0, min(ref_box["y"], out_box["y"]) - 2)
    right = min(width, max(ref_box["x"] + ref_box["w"], out_box["x"] + out_box["w"]) + 2)
    bottom = min(height, max(ref_box["y"] + ref_box["h"], out_box["y"] + out_box["h"]) + 2)
    if right <= left or bottom <= top:
        return False
    gap = np.abs(ref_arr[top:bottom, left:right] - out_arr[top:bottom, left:right]).max(axis=2)
    return float((gap <= 12).mean()) >= 0.99


def compare_shots(ref_regions, out_regions, ref_lines, out_lines, engine_name, masks, top, ref_arr=None, out_arr=None, offline=False):
    if masks:
        ref_regions = [region for region in ref_regions if not box_is_masked(region, masks)]
        out_regions = [region for region in out_regions if not box_is_masked(region, masks)]
        if ref_lines is not None:
            ref_lines = [line for line in ref_lines if not box_is_masked(line, masks)]
        if out_lines is not None:
            out_lines = [line for line in out_lines if not box_is_masked(line, masks)]

    text_outliers = 0
    structural_text = 0
    median_ratio = 1.0
    if ref_lines is not None and out_lines is not None:
        pairs, taken, missing = [], set(), []
        for ref_line in ref_lines:
            key = squash(ref_line["text"])
            if len(key) < 2:
                continue
            options = [
                (index, other) for index, other in enumerate(out_lines)
                if index not in taken
                and abs(other["x"] - ref_line["x"]) <= 250
                and abs(other["y"] - ref_line["y"]) <= 80
                and (squash(other["text"]) == key or difflib.SequenceMatcher(None, squash(other["text"]), key).ratio() >= 0.85)
            ]
            if not options:
                missing.append(ref_line)
                continue
            index, other = min(options, key=lambda pick: abs(pick[1]["x"] - ref_line["x"]) + abs(pick[1]["y"] - ref_line["y"]))
            taken.add(index)
            pairs.append((ref_line, other))
        spare = [index for index in range(len(out_lines)) if index not in taken and len(squash(out_lines[index]["text"])) >= 2]
        still_missing = []
        claimed = set()
        for ref_line in missing:
            wanted = squash(ref_line["text"])
            found_index = None
            for extra_index in spare:
                if extra_index in claimed:
                    continue
                other = out_lines[extra_index]
                same_spot = abs(ref_line["x"] - other["x"]) <= 2 and abs(ref_line["y"] - other["y"]) <= 2
                same_head = wanted[:3] == squash(other["text"])[:3]
                if same_spot and same_head and patch_matches(ref_arr, out_arr, ref_line, other):
                    found_index = extra_index
                    break
            if found_index is not None:
                claimed.add(found_index)
                pairs.append((ref_line, out_lines[found_index]))
            else:
                still_missing.append(ref_line)
        missing = still_missing
        extra = [out_lines[index] for index in spare if index not in claimed]
        exact = [a["w"] / b["w"] for a, b in pairs if a["w"] >= 40 and b["w"] > 0 and squash(a["text"]) == squash(b["text"])]
        ratios = exact or [a["w"] / b["w"] for a, b in pairs if a["w"] >= 40 and b["w"] > 0]
        tag = " [Windows OCR]" if engine_name == "winrt" else ""
        print(f"TEXT{tag}: {len(pairs)} lines matched, {len(missing)} missing in render, {len(extra)} extra in render")
        if ratios:
            median_ratio = statistics.median(ratios)
            if median_ratio > 1.03:
                hint = "render text is too small"
            elif median_ratio < 0.97:
                hint = "render text is too large"
            else:
                hint = "text size is about right"
            print(f"  median width ratio (reference / render) = {median_ratio:.3f}: {hint}. Multiply font-sizes by {median_ratio:.2f}.")
        for ref_line, out_line in pairs:
            ratio = ref_line["w"] / max(out_line["w"], 1)
            shift_x = abs(out_line["x"] - ref_line["x"])
            shift_y = abs(out_line["y"] - ref_line["y"])
            box_artifact = (
                shift_x <= 1 and shift_y <= 1 and abs(out_line["h"] - ref_line["h"]) <= 1
                and patch_matches(ref_arr, out_arr, ref_line, out_line)
            )
            if (ref_line["w"] >= 40 and not box_artifact and (ratio < 0.98 or ratio > 1.02)) or shift_x > 1 or shift_y > 1:
                text_outliers += 1
            if (ref_line["w"] >= 40 and (ratio < 0.92 or ratio > 1.08)) or shift_x > 4 or shift_y > 4:
                structural_text += 1
        text_outliers += len(missing) + len(extra)
        genuine_missing = []
        for ref_line in missing:
            wanted = squash(ref_line["text"])
            if len(wanted) < 4:
                continue
            inside = any(abs(other["y"] - ref_line["y"]) <= 8 and wanted in squash(other["text"]) for other in out_lines)
            if not inside:
                genuine_missing.append(ref_line)
        structural_text += len(genuine_missing)
        if len(ratios) >= 3 and (median_ratio < 0.96 or median_ratio > 1.04):
            structural_text += 1
        pairs.sort(key=lambda pair: -max(
            abs(pair[1]["x"] - pair[0]["x"]),
            abs(pair[1]["y"] - pair[0]["y"]),
            abs(pair[1]["w"] - pair[0]["w"]),
        ))
        print(f"  worst {min(top, len(pairs))} (text | dx dy dw dh | ratio):")
        for ref_line, out_line in pairs[:top]:
            print(f"    {ref_line['text'][:30]:30s} | {out_line['x'] - ref_line['x']:+5d} {out_line['y'] - ref_line['y']:+5d} {out_line['w'] - ref_line['w']:+5d} {out_line['h'] - ref_line['h']:+4d} | {ref_line['w'] / max(out_line['w'], 1):.2f}")
        for ref_line in missing[:top]:
            print(f"    MISSING in render: {ref_line['text'][:40]} at x={ref_line['x']} y={ref_line['y']}")
        for out_line in extra[:top]:
            print(f"    EXTRA in render:   {out_line['text'][:40]} at x={out_line['x']} y={out_line['y']}")
    else:
        print("TEXT: not compared (no OCR backend available).")

    matched, unmatched = [], []
    for ref_region in ref_regions:
        best = max(out_regions, key=lambda other: overlap_ratio(ref_region, other), default=None)
        if best is None or overlap_ratio(ref_region, best) < 0.3:
            unmatched.append(ref_region)
            continue
        shift = int(np.abs(ref_region["mean"] - best["mean"]).sum())
        matched.append((ref_region, best, shift))
    block_outliers = len(unmatched)
    structural_block = len(unmatched)
    for ref_region, out_region, _ in matched:
        drift = max(
            abs(out_region["x"] - ref_region["x"]),
            abs(out_region["y"] - ref_region["y"]),
            abs(out_region["w"] - ref_region["w"]),
            abs(out_region["h"] - ref_region["h"]),
        )
        if drift > 1:
            block_outliers += 1
        if drift > 3:
            structural_block += 1
    print(f"BLOCKS: {len(matched)} matched, {len(unmatched)} reference blocks with no match in render")
    matched.sort(key=lambda item: -(
        max(
            abs(item[1]["x"] - item[0]["x"]),
            abs(item[1]["y"] - item[0]["y"]),
            abs(item[1]["w"] - item[0]["w"]),
            abs(item[1]["h"] - item[0]["h"]),
        ) + item[2] / 8
    ))
    print(f"  worst {min(top, len(matched))} (reference box | dx dy dw dh | color change):")
    for ref_region, out_region, shift in matched[:top]:
        print(f"    {ref_region['x']:5d} {ref_region['y']:5d} {ref_region['w']:5d} {ref_region['h']:5d} | {out_region['x'] - ref_region['x']:+4d} {out_region['y'] - ref_region['y']:+4d} {out_region['w'] - ref_region['w']:+4d} {out_region['h'] - ref_region['h']:+4d} | {shift:3d}  ref {ref_region['color']} render {out_region['color']}")
    for ref_region in unmatched[:top]:
        print(f"    NO MATCH: {ref_region['x']} {ref_region['y']} {ref_region['w']} {ref_region['h']} {ref_region['color']}")
    print(f"COMPARE_SUMMARY: block_outliers={block_outliers} text_outliers={text_outliers} structural_block={structural_block} structural_text={structural_text} median_ratio={median_ratio:.3f} ocr_backend={engine_name}")
    if offline:
        return structural_block, structural_text
    return block_outliers, text_outliers


def build_parser():
    parser = argparse.ArgumentParser()
    parser.add_argument("ref")
    parser.add_argument("--compare", metavar="OUT.png")
    parser.add_argument("--masks", help="masks.json to exclude placeholder/photo boxes from compare")
    parser.add_argument("--crop", help="x,y,w,h in the reference image")
    parser.add_argument("--save-crop", metavar="PATH")
    parser.add_argument("--crop-only", action="store_true")
    parser.add_argument("--min-area", type=int, default=1200)
    parser.add_argument("--max-blocks", type=int, default=60)
    parser.add_argument("--top", type=int, default=25)
    parser.add_argument("--json", metavar="OUT.json", help="save measured blocks and text to JSON")
    parser.add_argument("--strict", action="store_true", help="exit 1 if block or text outliers remain")
    parser.add_argument("--offline", action="store_true", help="calibrate layout/text parity for fallback system fonts")
    return parser


def run():
    opts = build_parser().parse_args()

    crop = tuple(int(value) for value in opts.crop.split(",")) if opts.crop else None
    ref = open_image(opts.ref, crop)
    if opts.save_crop:
        pathlib.Path(opts.save_crop).parent.mkdir(parents=True, exist_ok=True)
        ref.save(opts.save_crop)
        print(f"saved crop {opts.save_crop}: {ref.width}x{ref.height}")
    if opts.crop_only:
        return 0
    print(f"image {ref.width}x{ref.height}")

    if opts.compare:
        other = open_image(opts.compare)
        if other.size != ref.size:
            print(f"NOTE: render is {other.width}x{other.height}, reference is {ref.width}x{ref.height}. Fix the canvas first.")
        masks = read_mask_list(opts.masks)
        ref_regions, _ = scan_regions(ref, opts.min_area, 10 ** 6)
        out_regions, _ = scan_regions(other, opts.min_area, 10 ** 6)
        ref_lines, first_engine = collect_text(ref)
        out_lines, second_engine = collect_text(other)
        engine_name = first_engine if first_engine == second_engine else (first_engine if ref_lines is not None else "none")
        block_bad, text_bad = compare_shots(
            ref_regions, out_regions, ref_lines, out_lines, engine_name, masks, opts.top,
            np.asarray(ref, dtype=np.int16), np.asarray(other, dtype=np.int16), offline=opts.offline,
        )
        if opts.strict and (block_bad > 0 or (ref_lines is not None and text_bad > 0)):
            return 1
        return 0

    regions, skipped = scan_regions(ref, opts.min_area, opts.max_blocks)
    report_regions(regions, skipped)
    lines, engine_name = collect_text(ref)
    report_text(lines, engine_name)
    if opts.json:
        payload = {
            "image": {"w": ref.width, "h": ref.height, "dsf_machine": machine_scale()},
            "blocks": [
                {key: (value.tolist() if isinstance(value, np.ndarray) else value) for key, value in region.items() if key != "mean"}
                for region in regions
            ],
            "text": lines or [],
            "ocr_backend": engine_name,
        }
        pathlib.Path(opts.json).write_text(json.dumps(payload, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(run())
