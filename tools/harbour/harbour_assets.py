#!/usr/bin/env python3
"""In Too Deep – harbour asset pipeline (image processing only; never draws art).

Usage: python3 tools/harbour/harbour_assets.py <command> [options]
  inspect [paths...]        dimensions / format / mode / transparency of files (default: _originals + all assets)
  validate                  check production assets against asset_spec.json (exit 1 on errors)
  resize SRC DST --width N | --height N [--allow-upscale]
  crop SRC DST --box X Y W H
  spritesheet FRAMES_DIR DST [--cols N]   horizontal strip from frame_*.png, writes DST.json
  manifest                  rewrite the verified-assets block of docs/HARBOUR_MANIFEST.md
  preview-production [--allow-partial]    compose docs/previews/harbour-production-preview.png
"""
import argparse, hashlib, json, os, re, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[2]
HARBOUR = Path(os.environ.get("HARBOUR_DIR", ROOT / "public/assets/harbour"))  # override for tests
HERE = Path(__file__).parent
MANIFEST = ROOT / "docs/HARBOUR_MANIFEST.md"
PREVIEW = ROOT / "docs/previews/harbour-production-preview.png"
IMG_EXT = {".png", ".webp", ".jpg", ".jpeg"}
MARK_A, MARK_B = "<!-- VERIFIED-ASSETS:START -->", "<!-- VERIFIED-ASSETS:END -->"


def load_json(name): return json.loads((HERE / name).read_text())
def rel(p):
    try: return str(Path(p).resolve().relative_to(ROOT))
    except ValueError: return str(p)


def has_alpha(im):
    return im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)


def alpha_stats(im):
    """(fraction of pixels with alpha<255, fraction fully transparent, corners_all_transparent)."""
    if not has_alpha(im): return 0.0, 0.0, False
    a = im.convert("RGBA").getchannel("A")
    hist = a.histogram(); n = a.width * a.height
    corners = [a.getpixel(c) for c in [(0, 0), (a.width - 1, 0), (0, a.height - 1), (a.width - 1, a.height - 1)]]
    return 1 - hist[255] / n, hist[0] / n, all(c == 0 for c in corners)


def reference_hashes():
    return {hashlib.sha1(p.read_bytes()).hexdigest(): p.name
            for d in (ROOT / "public/assets/references", HARBOUR / "references") for p in d.glob("*.png")}


def looks_placeholder(path, im, refs):
    """Heuristics only – flags for human review, never auto-rejects art."""
    flags = []
    if re.search(r"placeholder|temp|dummy|test|todo", path.stem, re.I): flags.append("name suggests placeholder")
    if hashlib.sha1(path.read_bytes()).hexdigest() in refs: flags.append(f"identical to reference {refs[hashlib.sha1(path.read_bytes()).hexdigest()]}")
    small = im.convert("RGBA").resize((64, 64))
    if len(small.getcolors(4096) or range(9999)) < 12 and ImageStat.Stat(small.convert("RGB")).stddev[0] < 40:
        flags.append("very few colours (flat/geometric placeholder?)")
    return flags


def image_files(root):
    return sorted(p for p in root.rglob("*") if p.suffix.lower() in IMG_EXT and p.is_file())


# ---------------------------------------------------------------- inspect
def cmd_inspect(a):
    paths = [Path(p) for p in a.paths] if a.paths else [p for p in image_files(HARBOUR) if "references" not in p.parts]
    if not paths: print("No images found (nothing generated yet)."); return 0
    for p in paths:
        try:
            with Image.open(p) as im:
                frac, full, corners = alpha_stats(im)
                print(f"{rel(p)}: {im.format} {im.width}x{im.height} mode={im.mode} "
                      f"alpha={'yes' if has_alpha(im) else 'no'} semi/transparent={frac:.1%} corners_clear={corners} {p.stat().st_size//1024}KB")
        except Exception as e:
            print(f"{p}: UNREADABLE ({e})")
    return 0


# ---------------------------------------------------------------- validate
def validate(spec=None, quiet=False):
    spec = spec or load_json("asset_spec.json")
    errors, warns, ok, missing, refs = [], [], [], [], reference_hashes()
    pat = re.compile(spec["name_pattern"])
    for relpath, s in spec["assets"].items():
        p = HARBOUR / relpath
        if not p.exists():
            missing.append(relpath); continue
        try:
            im = Image.open(p); im.load()
        except Exception as e:
            errors.append(f"{relpath}: unreadable ({e})"); continue
        e0 = len(errors)
        if im.format != "PNG": errors.append(f"{relpath}: format {im.format}, expected PNG")
        if s.get("transparent"):
            frac, full, corners = alpha_stats(im)
            if not has_alpha(im) or frac == 0: errors.append(f"{relpath}: no transparency but expected")
            elif not corners: warns.append(f"{relpath}: corners not transparent – possible leftover background")
        if s.get("min_w") and im.width < s["min_w"]: errors.append(f"{relpath}: width {im.width} < {s['min_w']}")
        if s.get("min_h") and im.height < s["min_h"]: errors.append(f"{relpath}: height {im.height} < {s['min_h']}")
        if s.get("aspect"):
            w, h = map(int, s["aspect"].split(":"))
            if abs(im.width / im.height - w / h) > 0.01: errors.append(f"{relpath}: aspect {im.width}x{im.height} not {s['aspect']}")
        sh = s.get("sheet")
        if sh:
            if im.height != sh["frame_h"]: errors.append(f"{relpath}: sheet height {im.height} != frame_h {sh['frame_h']}")
            if im.width != sh["frames"] * sh["frame_w"]:
                errors.append(f"{relpath}: sheet width {im.width} != {sh['frames']}x{sh['frame_w']} (inconsistent frame size?)")
            else:
                f = [im.convert("RGBA").crop((i * sh["frame_w"], 0, (i + 1) * sh["frame_w"], sh["frame_h"])) for i in range(sh["frames"])]
                if all(not x.getbbox() for x in f[:1]) and not f[0].getchannel("A").getbbox(): warns.append(f"{relpath}: first frame empty")
                d = ImageStat.Stat(ImageChops.difference(f[0], f[-1]).convert("RGB")).mean
                if sum(d) / 3 > 12: warns.append(f"{relpath}: first/last frame differ (mean diff {sum(d)/3:.1f}) – check loop")
        for fl in looks_placeholder(p, im, refs): warns.append(f"{relpath}: {fl}")
        if len(errors) == e0: ok.append(relpath)
    # naming / unexpected files
    for p in image_files(HARBOUR):
        r = p.relative_to(HARBOUR)
        if r.parts[0] in ("references", "_originals"): continue
        if str(r) not in spec["assets"]:
            if p.suffix == ".webp" and p.suffix in spec.get("allowed_extra_formats", {}).get(r.parts[0], []): pass
            else: warns.append(f"{r}: not in asset_spec.json (extra variant or naming inconsistency?)")
        if not pat.match(p.name) and p.suffix == ".png": errors.append(f"{r}: name not kebab-case")
    if not quiet:
        print(f"Verified OK: {len(ok)} | Missing: {len(missing)} | Errors: {len(errors)} | Warnings: {len(warns)}")
        for m in missing: print(f"  MISSING  {m}")
        for e in errors: print(f"  ERROR    {e}")
        for w in warns: print(f"  WARN     {w}")
        if not ok and not errors: print("No production assets present yet – nothing to verify.")
    return ok, missing, errors, warns


def cmd_validate(a):
    _, _, errors, _ = validate()
    return 1 if errors else 0   # missing assets are reported, not failures (pipeline is pre-art)


# ---------------------------------------------------------------- resize / crop / sheet
def cmd_resize(a):
    im = Image.open(a.src)
    if bool(a.width) == bool(a.height): sys.exit("give exactly one of --width / --height")
    s = a.width / im.width if a.width else a.height / im.height
    if s > 1 and not a.allow_upscale: sys.exit(f"refusing to upscale ({im.width}x{im.height}); pass --allow-upscale to override")
    new = (round(im.width * s), round(im.height * s))
    im.convert("RGBA" if has_alpha(im) else "RGB").resize(new, Image.LANCZOS).save(a.dst)
    print(f"{a.src} {im.size} -> {a.dst} {new}"); return 0


def cmd_crop(a):
    x, y, w, h = a.box; im = Image.open(a.src)
    if x < 0 or y < 0 or x + w > im.width or y + h > im.height: sys.exit(f"box outside image {im.size}")
    im.crop((x, y, x + w, y + h)).save(a.dst); print(f"cropped {w}x{h} -> {a.dst}"); return 0


def cmd_spritesheet(a):
    frames = sorted(Path(a.frames_dir).glob("frame_*.png"))
    if len(frames) < 2: sys.exit("need >=2 files named frame_00.png, frame_01.png, ... in the folder")
    ims = [Image.open(f).convert("RGBA") for f in frames]
    if len({i.size for i in ims}) != 1: sys.exit(f"frame sizes differ: { {f.name: i.size for f, i in zip(frames, ims)} }")
    w, h = ims[0].size; cols = a.cols or len(ims); rows = -(-len(ims) // cols)
    sheet = Image.new("RGBA", (w * cols, h * rows), (0, 0, 0, 0))
    for i, im in enumerate(ims): sheet.paste(im, ((i % cols) * w, (i // cols) * h))
    sheet.save(a.dst)
    Path(str(a.dst) + ".json").write_text(json.dumps({"frames": len(ims), "frame_w": w, "frame_h": h, "cols": cols, "rows": rows}, indent=2))
    print(f"{len(ims)} frames of {w}x{h} -> {a.dst}"); return 0


# ---------------------------------------------------------------- manifest
def cmd_manifest(a):
    spec = load_json("asset_spec.json")
    ok, missing, errors, _ = validate(quiet=True)
    rows = ["| Path | Dimensions | Mode | Transparent | Purpose |", "|---|---|---|---|---|"]
    for r in ok:
        im = Image.open(HARBOUR / r)
        purpose = "sprite sheet %dx%d frames" % (spec["assets"][r]["sheet"]["frames"], spec["assets"][r]["sheet"]["frame_w"]) if spec["assets"][r].get("sheet") else r.split("/")[0]
        rows.append(f"| {r} | {im.width}×{im.height} | {im.mode} | {'yes' if has_alpha(im) else 'no'} | {purpose} |")
    if not ok: rows.append("| _(none yet – no verified production assets)_ | | | | |")
    block = f"{MARK_A}\n_Auto-generated by `harbour_assets.py manifest`; lists only files that passed validation._\n\n" + "\n".join(rows) + \
            f"\n\nStill missing: {len(missing)} · validation errors: {len(errors)}\n{MARK_B}"
    t = MANIFEST.read_text()
    t = re.sub(re.escape(MARK_A) + ".*?" + re.escape(MARK_B), lambda m: block, t, flags=re.S) if MARK_A in t else t + "\n## Verified assets\n" + block + "\n"
    MANIFEST.write_text(t); print(f"manifest: {len(ok)} verified, {len(missing)} missing"); return 0


# ---------------------------------------------------------------- production preview
def cmd_preview_production(a):
    lay = load_json("production_layout.json")
    ok, _, errors, _ = validate(quiet=True)
    need = [l["file"] for l in lay["layers"]]
    absent = [f for f in need if not (HARBOUR / f).exists()]
    bad = [f for f in need if f not in ok and f not in absent]
    if absent: print("Missing layers:\n" + "\n".join("  - " + f for f in absent))
    if bad: print("Present but failing validation (skipped):\n" + "\n".join("  - " + f for f in bad))
    usable = [l for l in lay["layers"] if l["file"] in ok]
    if (absent or bad) and not a.allow_partial:
        print("\nNo preview written. Generate the missing assets, or use --allow-partial to compose what exists (gaps stay empty; nothing is substituted).")
        return 1
    if not usable: print("Nothing to compose."); return 1
    canvas = Image.new("RGBA", tuple(lay["canvas"]), (24, 32, 44, 255))
    for l in usable:
        im = Image.open(HARBOUR / l["file"]).convert("RGBA")
        if l.get("width"): im = im.resize((l["width"], round(im.height * l["width"] / im.width)), Image.LANCZOS)
        x, y = l["x"], l["y"]
        if l.get("anchor", "").startswith("bottom"): y -= im.height
        if l.get("anchor") == "bottom-center": x -= im.width // 2
        canvas.alpha_composite(im, (max(x, 0), max(y, 0))) if x >= 0 and y >= 0 else canvas.paste(im, (x, y), im)
    PREVIEW.parent.mkdir(parents=True, exist_ok=True)
    canvas.convert("RGB").save(PREVIEW); print(f"wrote {rel(PREVIEW)} ({len(usable)}/{len(need)} layers)"); return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("inspect"); s.add_argument("paths", nargs="*"); s.set_defaults(f=cmd_inspect)
    sp.add_parser("validate").set_defaults(f=cmd_validate)
    s = sp.add_parser("resize"); s.add_argument("src"); s.add_argument("dst"); s.add_argument("--width", type=int)
    s.add_argument("--height", type=int); s.add_argument("--allow-upscale", action="store_true"); s.set_defaults(f=cmd_resize)
    s = sp.add_parser("crop"); s.add_argument("src"); s.add_argument("dst"); s.add_argument("--box", type=int, nargs=4, required=True, metavar=("X", "Y", "W", "H")); s.set_defaults(f=cmd_crop)
    s = sp.add_parser("spritesheet"); s.add_argument("frames_dir"); s.add_argument("dst"); s.add_argument("--cols", type=int); s.set_defaults(f=cmd_spritesheet)
    sp.add_parser("manifest").set_defaults(f=cmd_manifest)
    s = sp.add_parser("preview-production"); s.add_argument("--allow-partial", action="store_true"); s.set_defaults(f=cmd_preview_production)
    a = ap.parse_args(); sys.exit(a.f(a))


if __name__ == "__main__":
    main()
