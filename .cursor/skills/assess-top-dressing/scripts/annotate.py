#!/usr/bin/env python3
"""Validate visual observations, crop source evidence, and draw dressing reports.

Requires Pillow. This script does no garment recognition or medical assessment.
It preserves inputs, refuses existing outputs, and never calls a network service.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont, ImageOps

INK, MUTED, PAPER = "#203A38", "#5C6D69", "#F5F6F1"
COLORS = {"favorable": "#147969", "caution": "#A25B18", "conditional": "#846322", "unknown": "#626C79"}
STATUSES = {"favorable": "较友好", "caution": "需留意", "conditional": "条件判断", "unknown": "待确认"}
DIMENSIONS = {"opening", "fastening", "space", "comfort"}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def string(value, where):
    require(isinstance(value, str) and bool(value.strip()), f"{where}: expected nonempty text")


def strings(value, where):
    require(isinstance(value, list), f"{where}: expected list")
    for item in value:
        string(item, where)


def fields(obj, names, where):
    require(isinstance(obj, dict), f"{where}: expected object")
    require(all(n in obj for n in names.split()), f"{where}: requires {names}")


def bbox(value, where):
    if value is None:
        return
    require(isinstance(value, list) and len(value) == 4, f"{where}: expected [x0,y0,x1,y1] or null")
    require(all(type(v) in (int, float) and math.isfinite(v) for v in value), f"{where}: coordinates must be finite numbers")
    x0, y0, x1, y1 = value
    require(0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1, f"{where}: normalized coordinates must satisfy 0<=x0<x1<=1, 0<=y0<y1<=1")


def assessment(obj, conclusion, where):
    fields(obj, f"status {conclusion} reason", where)
    require(obj["status"] in STATUSES, f"{where}: invalid status")
    string(obj[conclusion], where + "." + conclusion)
    string(obj["reason"], where + ".reason")


def validate(path):
    with Path(path).open(encoding="utf-8") as handle:
        report = json.load(handle)
    fields(report, "schema_version title profile sources overall parts unresolved comfort", "report")
    require(report["schema_version"] == "1.0", "unsupported schema_version")
    string(report["title"], "title")
    fields(report["profile"], "origin summary", "profile")
    require(report["profile"]["origin"] in {"user", "demo", "unspecified"}, "invalid profile.origin")
    string(report["profile"]["summary"], "profile.summary")
    assessment(report["overall"], "verdict", "overall")
    strings(report["unresolved"], "unresolved")
    fields(report["comfort"], "conclusion known unknowns", "comfort")
    string(report["comfort"]["conclusion"], "comfort.conclusion")
    for key in ("known", "unknowns"):
        strings(report["comfort"][key], "comfort." + key)
    require(isinstance(report["sources"], list) and report["sources"], "sources must be a nonempty list")
    source_ids, ids = set(), set()
    for source in report["sources"]:
        fields(source, "id path view synthetic", "source")
        for key in ("id", "path", "view"):
            string(source[key], "source." + key)
        require(source["id"] not in source_ids, "duplicate source ID: " + source["id"])
        source_ids.add(source["id"])
        require(type(source["synthetic"]) is bool, "source.synthetic must be boolean")
        require(Path(source["path"]).is_absolute(), "source.path must be absolute")
        with Image.open(source["path"]) as im:
            require(im.getexif().get(274, 1) in (None, 1), "source has unapplied EXIF orientation; run prepare first: " + source["path"])
            im.load()
            for key, expected in (("width", im.width), ("height", im.height)):
                if key in source:
                    require(type(source[key]) is int and source[key] == expected, "source." + key + " does not match image")
        if "sha256" in source:
            require(source["sha256"] == hashlib.sha256(Path(source["path"]).read_bytes()).hexdigest(), "source.sha256 does not match image")
    require(isinstance(report["parts"], list), "parts must be a list")
    for part in report["parts"]:
        fields(part, "id name dimension source_id visibility localization bbox observations inferences required_actions assessment unknowns follow_up", "part")
        for key in ("id", "name", "follow_up"):
            string(part[key], "part." + key)
        require(part["id"] not in ids, "duplicate part ID: " + part["id"])
        ids.add(part["id"])
        require(part["source_id"] in source_ids, "unknown source_id: " + str(part["source_id"]))
        require(part["dimension"] in DIMENSIONS, "invalid dimension")
        require(part["visibility"] in {"clear", "partial", "unclear", "not_visible"}, "invalid visibility")
        require(part["localization"] in {"observed", "approximate", "unavailable"}, "invalid localization")
        bbox(part["bbox"], part["id"] + ".bbox")
        bbox(part.get("crop_bbox"), part["id"] + ".crop_bbox")
        if part["visibility"] == "not_visible" or part["localization"] == "unavailable":
            require(part["bbox"] is None and part.get("crop_bbox") is None, part["id"] + ": invisible/unavailable parts must have null boxes")
        if part["bbox"] is None:
            require(part.get("crop_bbox") is None, part["id"] + ": unlocated part cannot have crop_bbox")
        for key in ("observations", "inferences", "required_actions", "unknowns"):
            strings(part[key], part["id"] + "." + key)
        assessment(part["assessment"], "conclusion", part["id"] + ".assessment")
        if "display" in part:
            fields(part["display"], "observation judgment unknown", part["id"] + ".display")
            for key in ("observation", "judgment", "unknown"):
                string(part["display"][key], part["id"] + ".display." + key)
    if report["parts"]:
        require({"opening", "fastening", "space"} <= {p["dimension"] for p in report["parts"]}, "parts must cover opening, fastening and space; use unknown/unlocated entries when needed")
    return report


def save_new(image, path):
    path = Path(path)
    require(path.suffix.lower() == ".png", "output must end in .png")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as handle:
        image.save(handle, format="PNG")
    print(str(path.resolve()))


def prepare(args):
    require(Path(args.image).resolve() != Path(args.output).resolve(), "prepare cannot overwrite input")
    with Image.open(args.image) as im:
        upright = ImageOps.exif_transpose(im)
        save_new(upright, args.output)
        print(json.dumps({"width": upright.width, "height": upright.height,
                          "sha256": hashlib.sha256(Path(args.output).read_bytes()).hexdigest()}))


def fonts(args):
    explicit = args.font or os.environ.get("TOP_DRESSING_FONT")
    candidates = [explicit] if explicit else []
    if not explicit:
        try:
            result = subprocess.run(["fc-list", ":lang=zh", "--format=%{file}\\n"], capture_output=True, text=True, timeout=5, check=False)
            candidates.extend(result.stdout.splitlines())
        except (OSError, subprocess.TimeoutExpired):
            pass
        candidates.extend(str(p) for root in ["/usr/share/fonts", "/usr/local/share/fonts", str(Path.home() / ".fonts"), "/System/Library/Fonts", "C:/Windows/Fonts"]
                          if Path(root).exists() for pattern in ("**/*CJK*.otf", "**/*CJK*.ttc", "**/*PingFang*.ttc", "**/*YaHei*.ttc", "**/msyh.ttc", "**/simsun.ttc") for p in Path(root).glob(pattern))
    def usable(path):
        if not path:
            return False
        try:
            ft = ImageFont.truetype(str(path), 28)
            missing = bytes(ft.getmask("\U0010ffff"))
            return all(bytes(ft.getmask(c)) not in (b"", missing) for c in "衣袖穿领")
        except (OSError, ValueError):
            return False
    regular = next((p for p in candidates if usable(p)), None)
    if regular is None and args.command == "crops" and not explicit:
        def ascii_font(size=27, strong=False):
            return ImageFont.load_default(size=size)
        ascii_font.ascii_only = True
        print("No Chinese font: crop sheet uses ASCII labels; use --font for Chinese.", file=sys.stderr)
        return ascii_font
    require(regular is not None, "No usable Chinese font. Supply --font /path/to/NotoSansCJK-Regular.otf or TOP_DRESSING_FONT.")
    bold = args.bold_font or os.environ.get("TOP_DRESSING_BOLD_FONT") or regular
    require(usable(bold), "Bold font lacks Chinese glyphs; supply --bold-font or omit it.")
    cache = {}
    def get(size=27, strong=False):
        key = (size, strong)
        if key not in cache:
            cache[key] = ImageFont.truetype(str(bold if strong else regular), size)
        return cache[key]
    return get


def wrap(text, font, width):
    lines = []
    for para in str(text).split("\n"):
        line = ""
        for char in para:
            if line and font.getlength(line + char) > width:
                lines.append(line)
                line = ""
            line += char
        lines.append(line)
    return lines


def paragraph(draw, x, y, text, font, width, color=INK, gap=8):
    lines = wrap(text, font, width)
    step = sum(font.getmetrics()) + gap
    for line in lines:
        if draw is not None:
            draw.text((x, y), line, font=font, fill=color)
        y += step
    return y


def source_image(source):
    with Image.open(source["path"]) as im:
        if "A" in im.getbands() or im.mode == "P":
            rgba = im.convert("RGBA")
            out = Image.new("RGBA", rgba.size, "white")
            out.alpha_composite(rgba)
            return out.convert("RGB")
        return im.convert("RGB")


def crop_bounds(im, part):
    box = part.get("crop_bbox") or part["bbox"]
    if box is None:
        return None
    if not part.get("crop_bbox"):
        x0, y0, x1, y1 = box
        dx, dy = (x1-x0)*0.08, (y1-y0)*0.08
        box = [max(0, x0-dx), max(0, y0-dy), min(1, x1+dx), min(1, y1+dy)]
    x0, y0, x1, y1 = box
    return (math.floor(x0*im.width), math.floor(y0*im.height), math.ceil(x1*im.width), math.ceil(y1*im.height))


def crop(im, part):
    bounds = crop_bounds(im, part)
    return im.crop(bounds) if bounds is not None else None


def stamp_patch(canvas, patch, x, y, width, height):
    if patch is not None:
        patch = patch.copy()
        patch.thumbnail((width, height), Image.Resampling.LANCZOS)  # Never upscale evidence.
        canvas.paste(patch, (x+(width-patch.width)//2, y+(height-patch.height)//2))
        return patch.size
    return None


def card(canvas, part, number, im, x, y, width, get):
    draw = ImageDraw.Draw(canvas) if canvas is not None else None
    col = COLORS[part["assessment"]["status"]]
    end = paragraph(None, 0, 0, f"{number:02d}  {part['name']} · {STATUSES[part['assessment']['status']]}", get(30, True), width-40)
    tx, ty, tw = x+246, y+end+24, width-266
    entries = [("可见", part["observations"] or ["没有足够可见证据"]), ("推测", part["inferences"]),
               ("动作", part["required_actions"]), ("判断", [part["assessment"]["conclusion"] + "；" + part["assessment"]["reason"]]),
               ("待确认", part["unknowns"]), ("下一步", [part["follow_up"]])]
    if "display" in part:
        compact = part["display"]
        entries = [("可见", [compact["observation"]]), ("判断", [compact["judgment"]]),
                   ("待确认", [compact["unknown"]])]
    body = "\n".join(label+"："+"；".join(values) for label, values in entries if values)
    height = max(end+310, paragraph(None, tx, ty, body, get(25), tw)-y+22)
    if draw is not None:
        draw.rounded_rectangle((x, y, x+width, y+height), 18, fill="white", outline="#D9E1DC", width=2)
        paragraph(draw, x+20, y+14, f"{number:02d}  {part['name']} · {STATUSES[part['assessment']['status']]}", get(30, True), width-40, col)
        patch = crop(im, part)
        stamp_patch(canvas, patch, x+20, ty, 206, 160)
        location = "未定位" if part["bbox"] is None else "约略定位" if part["localization"] == "approximate" else "可见部位"
        paragraph(draw, x+20, ty+167, location + "\n原图裁切 · 不放大" if patch else location, get(21), 206, MUTED)
        paragraph(draw, tx, ty, body, get(25), tw)
    return height


def summary(draw, report, source, get, width):
    y = paragraph(draw, 44, 25, report["title"], get(46, True), width-88)
    profile = {"user": "使用者", "demo": "演示假设", "unspecified": "条件分析"}[report["profile"]["origin"]]
    for text in [profile+"："+report["profile"]["summary"],
                 "视角："+source["view"]+" ｜ "+("AI 生成样本 · 仅用于流程演示" if source["synthetic"] else "用户提供的衣服照片")]:
        y = paragraph(draw, 44, y+5, text, get(26), width-88, MUTED)
    overall = report["overall"]
    return paragraph(draw, 44, y+14, "初步判断："+overall["verdict"]+"\n依据："+overall["reason"], get(29, True), width-88, COLORS[overall["status"]])+24


def footer(draw, report, get, y, width):
    c = report["comfort"]
    lines = ["舒适度："+c["conclusion"]]
    if c["known"]:
        lines.append("补充证据："+"；".join(c["known"]))
    if c["unknowns"]:
        lines.append("舒适度待确认："+"；".join(c["unknowns"]))
    if report["unresolved"]:
        lines.append("尚未解决："+"；".join(report["unresolved"]))
    lines.append("颜色表示条件判断，不是分数；图片不能确认实际操作力、合身程度或医学安全性。")
    return paragraph(draw, 44, y+18, "\n".join(lines), get(25), width-88, MUTED)+36


def output_name(source, index, page, kind):
    slug = re.sub(r"[^A-Za-z0-9_-]+", "_", source["id"]).strip("_") or "source"
    return f"{index:02d}_{slug}_{kind}_{page:02d}.png"


def render(report, args, get):
    width, left, right, right_width = 2240, 1040, 1104, 1092
    for si, source in enumerate(report["sources"], 1):
        im = source_image(source)
        parts = [(i+1, p) for i, p in enumerate(report["parts"]) if p["source_id"] == source["id"]]
        pages = max(1, math.ceil(len(parts)/6))
        base_count, remainder = divmod(len(parts), pages)
        for page in range(pages):
            start = page*base_count+min(page, remainder)
            selected = parts[start:start+base_count+(page < remainder)]
            top = summary(None, report, source, get, width)+45
            heights = [card(None, p, n, im, right, top, right_width, get) for n, p in selected]
            body_height = max(760, sum(heights)+20*max(0, len(heights)-1))
            height = footer(None, report, get, top+body_height+20, width)
            canvas = Image.new("RGB", (width, math.ceil(height)), PAPER)
            draw = ImageDraw.Draw(canvas)
            summary(draw, report, source, get, width)
            paragraph(draw, 44, top-40, f"部件定位 · 第 {page+1}/{pages} 页 · 编号对应右侧", get(24), left, MUTED)
            scale = min(left/im.width, body_height/im.height)
            size = (max(1, round(im.width*scale)), max(1, round(im.height*scale)))
            shown = im.resize(size, Image.Resampling.LANCZOS)
            ix, iy = 44+(left-size[0])//2, top+(body_height-size[1])//2
            canvas.paste(shown, (ix, round(iy)))
            markers = []
            for n, part in selected:
                if part["bbox"] is None:
                    continue
                b = [round(v*(size[0] if j%2 == 0 else size[1])+(ix if j%2 == 0 else iy)) for j, v in enumerate(part["bbox"])]
                col = COLORS[part["assessment"]["status"]]
                draw.rectangle(b, outline=col, width=4)
                corners = [(b[0], b[1]), (b[2], b[1]), (b[0], b[3]), (b[2], b[3])]
                candidates = [(max(ix+22, min(ix+size[0]-22, x)), max(iy+22, min(iy+size[1]-22, y))) for x, y in corners]
                cx, cy = max(candidates, key=lambda pt: min([math.dist(pt, m[:2]) for m in markers] or [1000]))
                markers.append((cx, cy, n, col))
            for cx, cy, n, col in markers:
                draw.ellipse((cx-21, cy-21, cx+21, cy+21), fill=col, outline="white", width=2)
                draw.text((cx, cy), str(n), font=get(23, True), fill="white", anchor="mm")
            y = top
            for (number, part), h in zip(selected, heights):
                card(canvas, part, number, im, right, y, right_width, get)
                y += h+20
            footer(draw, report, get, top+body_height+20, width)
            save_new(canvas, Path(args.output_dir)/output_name(source, si, page+1, "assessment"))


def crops(report, args, get):
    ascii_only = getattr(get, "ascii_only", False)
    for si, source in enumerate(report["sources"], 1):
        im = source_image(source)
        parts = [p for p in report["parts"] if p["source_id"] == source["id"]]
        for offset in range(0, max(1, len(parts)), 6):
            selected = parts[offset:offset+6]
            labels = [(p["id"] if p["id"].isascii() else f"Part {report['parts'].index(p)+1}") if ascii_only else p["id"]+" · "+p["name"] for p in selected]
            titles = [wrap(label, get(27, True), 420) for label in labels]
            label_height = max([len(t) for t in titles] or [1])*(sum(get(27, True).getmetrics())+8)
            cell_h = 360+label_height
            canvas = Image.new("RGB", (1440, int(130+cell_h*max(1, math.ceil(len(selected)/3)))), PAPER)
            draw = ImageDraw.Draw(canvas)
            heading = f"Source {si} - original evidence crops\nOriginal pixels or downscaled; never enlarged." if ascii_only else source["view"]+" · 原图局部复核\n只裁切或缩小；放大不能增加原始证据。"
            paragraph(draw, 30, 20, heading, get(28), 1380)
            for i, part in enumerate(selected):
                x, y = 20+(i%3)*480, 130+(i//3)*cell_h
                paragraph(draw, x+10, y, labels[i], get(27, True), 420)
                patch = crop(im, part)
                displayed = stamp_patch(canvas, patch, x+10, y+label_height, 420, 270)
                bounds = crop_bounds(im, part)
                print(json.dumps({"source_id": source["id"], "part_id": part["id"],
                                  "actual_crop_bbox_px": bounds,
                                  "actual_crop_bbox_normalized": [v/(im.width if j%2 == 0 else im.height) for j, v in enumerate(bounds)] if bounds else None,
                                  "displayed_patch_size_px": displayed}, ensure_ascii=False))
                note = f"原始裁切 {patch.width}×{patch.height} px" if patch else "未定位 · 无可用裁切"
                if ascii_only:
                    note = f"Original crop {patch.width}x{patch.height} px" if patch else "Unlocated - no crop"
                paragraph(draw, x+10, y+label_height+279, note, get(23), 420, MUTED)
            save_new(canvas, Path(args.output_dir)/output_name(source, si, offset//6+1, "crops"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    p = sub.add_parser("prepare", help="Create upright PNG working copy; print dimensions and SHA256")
    p.add_argument("--image", required=True)
    p.add_argument("--output", required=True)
    for command in ("validate", "crops", "render"):
        p = sub.add_parser(command)
        p.add_argument("--report", required=True)
        if command != "validate":
            p.add_argument("--output-dir", required=True)
            p.add_argument("--font")
            p.add_argument("--bold-font")
    args = parser.parse_args()
    if args.command == "prepare":
        prepare(args)
        return
    report = validate(args.report)
    if args.command == "validate":
        print(f"Valid: {len(report['sources'])} source(s), {len(report['parts'])} part(s)")
    else:
        (render if args.command == "render" else crops)(report, args, fonts(args))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, KeyError, TypeError) as exc:
        print("ERROR: " + str(exc), file=sys.stderr)
        sys.exit(2)
