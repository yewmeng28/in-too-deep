#!/usr/bin/env python3
"""Revised isometric harbour preview built ONLY from Golden Horizon pack art (CC BY 4.0, Fabian Berndsen).

Image processing only: sprites are trimmed, scaled and placed; the water region of the pack background is
displaced for the animation; glow is derived from the sprites' own bright pixels. Nothing is drawn.

  python3 tools/harbour/compose_revised_preview.py            # static PNG
  python3 tools/harbour/compose_revised_preview.py --animate  # + looping GIF
"""
import argparse, math
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
GH = ROOT / "public/assets/harbour/_originals/golden-horizon"
SPR = GH / "sprites/2D"
BG = GH / "env/2D/Prepared/Backgrounds/reed-delta.png"
OUT_PNG = ROOT / "docs/previews/harbour-revised-preview.png"
OUT_GIF = ROOT / "docs/previews/harbour-revised-preview.gif"
OUT_WEBP = ROOT / "docs/previews/harbour-revised-preview.webp"
OUT_HTML = ROOT / "docs/previews/harbour-revised-preview.html"
HTML = """<!doctype html><meta charset=utf-8><title>In Too Deep – harbour preview</title>
<body style="margin:0;background:#18202c;color:#eee;font:14px system-ui;text-align:center">
<p>In Too Deep – revised harbour preview (animated, looping). Open in a browser.</p>
<img src="harbour-revised-preview.webp" style="max-width:100%;height:auto"></body>"""
CROP_Y0, W, H = 320, 3072, 1728          # 16:9 crop of the 3072x2048 background

# name, file, anchor x, anchor y (bottom-centre, in background px), target width px, role
LAYOUT = [
    ("lighthouse",  "Prepared/Sprites/lighthouse.png",     480, 1170, 330, "landmark"),
    ("fish-market", "Prepared/Sprites/fish-stall.png",     960, 1130, 600, "Fish Market"),
    ("gear-shop",   "Prepared/Sprites/shop-ada.png",      1570, 1110, 700, "Gear Shop"),
    ("boat-workshop","Prepared/Sprites/boathouse.png",    2210, 1150, 560, "Boat Workshop"),
    ("research",    "Prepared/Sprites/harbour-office.png",2740, 1290, 560, "Research Journal"),
    ("crane",       "Prepared/Sprites/harbour-crane.png",  210, 1200, 330, "prop"),
    ("crates",      "Prepared/Sprites/crate-stack.png",   1230, 1330, 330, "prop"),
    ("barrels",     "Prepared/Sprites/barrel-cache.png",  2430, 1240, 260, "prop"),
    ("drying-rack", "Prepared/Sprites/drying-rack.png",    700, 1450, 320, "prop"),
    ("fish-trap",   "Prepared/Sprites/fish-trap.png",     1060, 1520, 240, "prop"),
    ("notice",      "Prepared/Sprites/notice-board.png",  2500, 1520, 300, "prop"),
    ("signpost",    "Prepared/Sprites/signpost.png",      2900, 1640, 240, "prop"),
    ("lantern-a",   "Prepared/Sprites/street-lantern.png", 760, 1250, 105, "prop"),
    ("lantern-b",   "Prepared/Sprites/street-lantern.png",1900, 1220, 105, "prop"),
    ("cat",         "Prepared/Sprites/cat.png",            830, 1310, 120, "ambient"),
    ("heron",       "Prepared/Sprites/heron.png",          996, 1660, 130, "ambient"),
    ("trawler",     "Polished/Sprites/trawler.png",        520, 2030, 560, "boat"),
]


def trim(im):
    bb = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(bb)


def load(rel, width):
    im = trim(Image.open(SPR / rel).convert("RGBA"))
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)


WL_START, WL_END, WL_CUT = 0.70, 0.90, 0.92   # hull fades into the water between these fractions of its height


def submerge(sprite):
    """Fade the flat-cut hull bottom into the water so the boat sits IN the water (alpha only, no new art)."""
    h = sprite.height; cut = int(h * WL_CUT); sp = sprite.crop((0, 0, sprite.width, cut))
    a = np.asarray(sp.getchannel("A")).astype(np.float32)
    y = np.arange(cut, dtype=np.float32)[:, None]
    fade = np.clip((h * WL_END - y) / (h * (WL_END - WL_START)), 0, 1)
    sp.putalpha(Image.fromarray((a * fade).astype(np.uint8)))
    return sp


def reflection(sprite):
    """Vertically mirrored, faded, blurred copy of the boat above its waterline."""
    top = sprite.crop((0, 0, sprite.width, int(sprite.height * 0.80))).transpose(Image.FLIP_TOP_BOTTOM)
    a = np.asarray(top.getchannel("A")).astype(np.float32)
    fade = np.linspace(0.38, 0.0, top.height, dtype=np.float32)[:, None]
    top.putalpha(Image.fromarray((a * fade).astype(np.uint8)))
    return top.filter(ImageFilter.GaussianBlur(4))


def rot_about(sprite, deg, pivot):
    """Rotate about a pivot; result is padded so the pivot sits at (orig_w, orig_h) of the returned image."""
    w, h = sprite.size; pad = Image.new("RGBA", (2 * w + 2, 2 * h + 2), (0, 0, 0, 0))
    ox, oy = w - round(pivot[0]), h - round(pivot[1]); pad.alpha_composite(sprite, (ox, oy))
    return pad.rotate(deg, resample=Image.BICUBIC, center=(w, h))


def shadow(sprite, strength=0.35):
    a = sprite.getchannel("A").filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * strength))
    s = Image.new("RGBA", sprite.size, (20, 12, 0, 0)); s.putalpha(a)
    return s


def water_mask(bg):
    """Feathered mask of the teal water already painted in the background."""
    a = np.asarray(bg.convert("RGB")).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = ((b > r + 18) & (g > r + 8)).astype(np.uint8) * 255
    return Image.fromarray(m).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(3))


def warp_water(bg_arr, mask, t, amp=3.0):
    """Looping horizontal ripple displacement + soft brightness shimmer, applied inside the water mask only."""
    h, w, _ = bg_arr.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    ph = 2 * math.pi * t
    dx = amp * np.sin(ph + yy / 22.0 + xx / 260.0) + 0.5 * amp * np.sin(2 * ph - yy / 11.0 + xx / 140.0)
    dy = 0.5 * amp * np.sin(ph + xx / 70.0)
    sx = np.clip(xx + dx, 0, w - 1).astype(np.int32); sy = np.clip(yy + dy, 0, h - 1).astype(np.int32)
    warped = bg_arr[sy, sx].astype(np.float32)
    shimmer = 1.0 + 0.06 * np.sin(ph * 2 + yy / 9.0 + xx / 45.0)[..., None]
    m = (np.asarray(mask, dtype=np.float32) / 255.0)[..., None]
    out = bg_arr.astype(np.float32) * (1 - m) + warped * shimmer * m
    return np.clip(out, 0, 255).astype(np.uint8)


def glow_from(layer, strength):
    """Add a soft glow built from the layer's own warm bright pixels (lanterns, lit windows)."""
    a = np.asarray(layer).astype(np.int16)
    hot = (a[..., 0] > 225) & (a[..., 1] > 150) & (a[..., 2] < 150) & (a[..., 3] > 200)
    m = Image.fromarray((hot * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))
    g = np.asarray(m, dtype=np.float32)[..., None] / 255.0 * np.array([255, 190, 90], dtype=np.float32) * strength
    return g


def build(t=0.0, animate=False, assets=None, bgs=None):
    bg_img, mask = bgs
    base = Image.fromarray(warp_water(np.asarray(bg_img), mask, t)) if animate else bg_img.copy()
    scene = base.convert("RGBA")
    items = []
    for name, rel, ax, ay, w, role in LAYOUT:
        spr = assets[(rel, w)]
        x, y = ax - spr.width // 2, ay - spr.height
        if name == "trawler":
            refl = reflection(spr)
            bob = 0
            if animate:
                bob = round(6 * math.sin(2 * math.pi * t))
                ang = 1.4 * math.sin(2 * math.pi * t + 1.0)
                px, py = spr.width / 2, spr.height * 0.88          # rock about the waterline
                sw, sh = spr.size
                rot = rot_about(spr, ang, (px, py))
                x = (ax - sw // 2) + round(px) - sw
                y = (ay - sh) + round(py) + bob - sh
                spr = rot
            reflect_pos = (ax - refl.width // 2, ay - round(refl.height * 0.04) + bob)
            items.append((ay - 1, "trawler-reflection", refl, *reflect_pos))
        items.append((ay, name, spr, x, y))
    items.sort(key=lambda i: i[0])
    sprites_layer = Image.new("RGBA", scene.size, (0, 0, 0, 0))
    for _, name, spr, x, y in items:
        if not name.startswith("trawler"): sprites_layer.alpha_composite(shadow(spr), (x + 14, y + 12))
        sprites_layer.alpha_composite(spr, (x, y))
    scene.alpha_composite(sprites_layer)
    arr = np.asarray(scene).astype(np.float32)
    pulse = 0.55 + 0.25 * math.sin(2 * math.pi * t) if animate else 0.45
    arr[..., :3] += glow_from(sprites_layer, pulse)
    scene = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    if animate:  # gulls glide across, looping
        g = assets[("gull", 0)]
        px = int(-200 + (W + 400) * t)
        scene.alpha_composite(g, (px, int(520 + 60 * math.sin(2 * math.pi * t * 2) - CROP_Y0 + CROP_Y0)))
    return scene.crop((0, CROP_Y0, W, CROP_Y0 + H)).convert("RGB")


def prep():
    assets = {(rel, w): load(rel, w) for _, rel, _, _, w, _ in LAYOUT}
    for k in list(assets):
        if "trawler" in k[0]: assets[k] = submerge(assets[k])
    gull = trim(Image.open(SPR / "Prepared/Sprites/gulls.png").convert("RGBA"))
    gull = gull.crop((gull.width // 2, 0, gull.width, gull.height))  # the single flying gull (right half)
    gull = trim(gull); assets[("gull", 0)] = gull.resize((140, round(gull.height * 140 / gull.width)), Image.LANCZOS)
    bg = Image.open(BG).convert("RGB")
    return assets, (bg, water_mask(bg))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--animate", action="store_true")
    ap.add_argument("--frames", type=int, default=30); a = ap.parse_args()
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    assets, bgs = prep()
    build(0, False, assets, bgs).save(OUT_PNG, optimize=True); print("wrote", OUT_PNG.relative_to(ROOT))
    if a.animate:
        frames = []
        for i in range(a.frames):
            f = build(i / a.frames, True, assets, bgs).resize((960, 540), Image.LANCZOS)
            frames.append(f.quantize(colors=160, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE))
            print("frame", i + 1, "/", a.frames, end="\r")
        frames[0].save(OUT_GIF, save_all=True, append_images=frames[1:], duration=100, loop=0, optimize=False)
        print("\nwrote", OUT_GIF.relative_to(ROOT), f"{OUT_GIF.stat().st_size // 1024} KB")
        full = [build(i / a.frames, True, assets, bgs).resize((1280, 720), Image.LANCZOS) for i in range(a.frames)]
        full[0].save(OUT_WEBP, save_all=True, append_images=full[1:], duration=100, loop=0, quality=88, method=4)
        OUT_HTML.write_text(HTML); print("wrote", OUT_WEBP.relative_to(ROOT), f"{OUT_WEBP.stat().st_size // 1024} KB;", OUT_HTML.relative_to(ROOT))


if __name__ == "__main__":
    main()
