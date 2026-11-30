#!/usr/bin/env python3
"""Procedural swim animation for every fish sprite (no hand-drawn frames): each 96x60 sprite becomes a 6-frame strip.

  src/assets/fishing/fish/anim/<species>.png            41 species
  src/assets/fishing/fish/aberrant/anim/<key>.png       101 aberrant forms (they move like their base species)

Each strip is FRAMES * 96 wide and 60 + 2*PAD tall (room for the movement). Sprites face right. Moves, by kind:
  swim   a travelling wave runs from head to tail (most fish)         pulse  the body squashes and stretches (jellyfish, octopus, nautilus)
  scuttle  legs jitter, the body hops (crabs)                         flap   wings/flippers beat together (rays, turtle)
  sway   the tail end swings side to side (seahorse, sea dragon)      still  a slow breath (clam)
Only whole pixels are moved (vertical column shifts, nearest-neighbour scaling), so the pixel art stays crisp.
Styles: --style=v4 (default) the calmest body wave: the head and front are almost rigid, the wave builds late and gently toward a sweeping tail;
        --style=v3 a compromise: the head and front stay nearly still and the wave grows smoothly toward the tail, which sweeps the most;
        --style=v2 moves only the TAIL end (rigid body; git tag fish-anim-v2);
        --style=v1 is the first version, an even wave along the whole body (git tag fish-anim-v1).
        In v2 and v3 eels and serpents keep a body wave, as that is how they swim.
Also writes fish/anim/gills.json: where each creature's gills are (as fractions of the frame), so the aquarium can blow bubbles from there.
Usage: animate_fish.py [--style=v4|v3|v2|v1] [--only=<species-id>]   (needs Pillow)"""
import json
import math
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
FISH = os.path.join(HERE, "..", "..", "src", "assets", "fishing", "fish")
CATALOG = os.path.join(HERE, "species_catalog.json")
FRAMES, PAD = 6, 4
SW, SH = 96, 60

STYLE = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--style=")), "v4")
KIND = {
    "jellyfish": "pulse", "octopus": "pulse", "nautilus": "pulse",
    "hermit-crab": "scuttle", "cinder-crab": "scuttle",
    "stingray": "flap", "obsidian-ray": "flap", "sea-turtle": "flap",
    "seahorse": "sway", "leafy-sea-dragon": "sway",
    "pearl-clam": "still",
}
if STYLE != "v1":
    # long, snake-like swimmers undulate along the whole body
    KIND.update({"eel": "wave", "fire-eel": "wave", "magma-serpent": "wave", "lava-salamander": "wave"})


def bbox(im):
    b = im.getbbox()
    return b if b else (0, 0, SW, SH)


def shift_columns(src, dy_of_x):
    """vertical shift of each column by dy_of_x(x) pixels, onto a taller canvas"""
    out = Image.new("RGBA", (SW, SH + 2 * PAD), (0, 0, 0, 0))
    sp, op = src.load(), out.load()
    for x in range(SW):
        dy = dy_of_x(x)
        for y in range(SH):
            p = sp[x, y]
            if p[3]:
                ny = y + PAD + dy
                if 0 <= ny < SH + 2 * PAD:
                    op[x, ny] = p
    return out


def shift_rows(src, dx_of_y, dy=0):
    out = Image.new("RGBA", (SW, SH + 2 * PAD), (0, 0, 0, 0))
    sp, op = src.load(), out.load()
    for y in range(SH):
        dx = dx_of_y(y)
        for x in range(SW):
            p = sp[x, y]
            if p[3]:
                nx = x + dx
                if 0 <= nx < SW:
                    op[nx, y + PAD + dy] = p
    return out


def frame(src, kind, f):
    x0, y0, x1, y1 = bbox(src)
    w, h = max(1, x1 - x0), max(1, y1 - y0)
    ph = 2 * math.pi * f / FRAMES
    if kind == "swim" and STYLE == "v4":
        # calm: the front 55% is nearly rigid; the wave builds late, with little phase lag (so no S-shaped wobble), to a sweeping tail
        amp = max(3.0, min(6.0, h * 0.16))
        def dy(x):
            if x < x0 or x > x1:
                return 0
            t = (x1 - x) / w  # 0 at the head (right), 1 at the tail tip (left)
            return round(amp * (0.03 + 0.97 * t ** 2.8) * math.sin(ph - 1.1 * t))
        return shift_columns(src, dy)
    if kind == "swim" and STYLE == "v3":
        # natural compromise: a travelling wave whose strength grows from almost nothing at the head to full at the tail tip
        amp = max(2.8, min(5.8, h * 0.15))
        def dy(x):
            if x < x0 or x > x1:
                return 0
            t = (x1 - x) / w  # 0 at the head (right), 1 at the tail tip (left)
            return round(amp * (0.10 + 0.90 * t ** 2.0) * math.sin(ph - 1.8 * t))
        return shift_columns(src, dy)
    if kind == "swim" and STYLE == "v2":
        # tail-only: the body is rigid; the rear ~30% (peduncle and caudal fin) sweeps up and down, most at the tip
        amp = max(3.0, min(6.5, h * 0.17))
        def dy(x):
            if x < x0 or x > x1:
                return 0
            t = (x1 - x) / w  # 0 at the head (right), 1 at the tail tip (left)
            u = max(0.0, (t - 0.70) / 0.30)
            return round(amp * (u ** 1.5) * math.sin(ph))
        return shift_columns(src, dy)
    if kind in ("swim", "wave"):  # v1 for fish; the body wave for eels and serpents
        amp = max(2.2, min(4.6, h * 0.12))
        def dy(x):
            if x < x0 or x > x1:
                return 0
            t = (x1 - x) / w  # 0 at the head (right), 1 at the tail (left)
            return round(amp * (t ** 1.3) * math.sin(ph - 2.4 * t))
        return shift_columns(src, dy)
    if kind == "flap":
        amp = max(2.0, min(4.0, h * 0.09))
        cx = (x0 + x1) / 2
        def dy(x):
            if x < x0 or x > x1:
                return 0
            return round(amp * math.sin(ph) * (abs(x - cx) / (w / 2)) ** 1.3)
        return shift_columns(src, dy)
    if kind == "sway":
        def dx(y):
            if y < y0 or y > y1:
                return 0
            t = (y - y0) / h  # 0 at the top, 1 at the tail end
            return round(2.4 * math.sin(ph) * t ** 1.4)
        return shift_rows(src, dx)
    if kind == "scuttle":
        leg_top = y0 + int(h * 0.62)
        hop = 1 if f % 2 else 0
        def dx(y):
            if y < leg_top:
                return 0
            return 1 if ((y // 2) + f) % 2 == 0 else -1
        return shift_rows(src, dx, dy=-hop)
    if kind == "pulse":
        k = 0.5 + 0.5 * math.sin(ph)
        sy, sx = 1 - 0.12 * k, 1 + 0.07 * k
        nw, nh = max(1, round(w * sx)), max(1, round(h * sy))
        body = src.crop((x0, y0, x1, y1)).resize((nw, nh), Image.NEAREST)
        out = Image.new("RGBA", (SW, SH + 2 * PAD), (0, 0, 0, 0))
        out.alpha_composite(body, (x0 + (w - nw) // 2, y0 + PAD))  # anchored at the top: the bell contracts, the tentacles trail
        return out
    # still (a clam): a gentle breath - a very small squash and stretch
    k = 0.5 + 0.5 * math.sin(ph)
    nw, nh = w, max(1, round(h * (1 - 0.05 * k)))
    body = src.crop((x0, y0, x1, y1)).resize((nw, nh), Image.NEAREST)
    out = Image.new("RGBA", (SW, SH + 2 * PAD), (0, 0, 0, 0))
    out.alpha_composite(body, (x0, y0 + PAD + (h - nh)))  # anchored at the bottom: the shell lifts at the top
    return out


def gill_anchor(src):
    """where the gills are, as fractions of the animation frame: a bit behind the head tip, at the middle of the body there"""
    x0, y0, x1, y1 = bbox(src)
    w = max(1, x1 - x0)
    gx = min(SW - 1, max(0, round(x1 - 0.30 * w)))
    ys = [y for y in range(SH) if src.getpixel((gx, y))[3]]
    cy = (min(ys) + max(ys)) / 2 if ys else (y0 + y1) / 2
    return [round(gx / SW, 3), round((cy + PAD) / (SH + 2 * PAD), 3)]


def sheet(src_path, kind, out_path):
    src = Image.open(src_path).convert("RGBA")
    strip = Image.new("RGBA", (SW * FRAMES, SH + 2 * PAD), (0, 0, 0, 0))
    for f in range(FRAMES):
        strip.alpha_composite(frame(src, kind, f), (f * SW, 0))
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    strip.save(out_path, optimize=True)


def main():
    only = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--only=")), None)
    catalog = json.load(open(CATALOG))
    ab_species = {a["key"]: sp["id"] for sp in catalog for a in sp.get("aberrations", [])}
    n = 0
    gills = {}
    for sp in catalog:
        if only and sp["id"] != only:
            continue
        sheet(os.path.join(FISH, sp["id"] + ".png"), KIND.get(sp["id"], "swim"), os.path.join(FISH, "anim", sp["id"] + ".png"))
        gills[sp["id"]] = gill_anchor(Image.open(os.path.join(FISH, sp["id"] + ".png")).convert("RGBA"))
        n += 1
    for key, sid in ab_species.items():
        if only and sid != only:
            continue
        src = os.path.join(FISH, "aberrant", key + ".png")
        if os.path.exists(src):
            sheet(src, KIND.get(sid, "swim"), os.path.join(FISH, "aberrant", "anim", key + ".png"))
            gills["ab:" + key] = gill_anchor(Image.open(src).convert("RGBA"))
            n += 1
    if not only:
        with open(os.path.join(FISH, "anim", "gills.json"), "w") as fh:
            json.dump(gills, fh, separators=(",", ":"), sort_keys=True)
    print("wrote", n, "sheets", "(style %s)" % STYLE)


if __name__ == "__main__":
    main()
