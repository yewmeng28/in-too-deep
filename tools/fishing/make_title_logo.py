#!/usr/bin/env python3
"""Pixel-art 'IN TOO DEEP' title logo -> src/assets/harbour/title-logo.png (drawn at 1x; the UI scales it by whole numbers).
Usage: make_title_logo.py [out_png]"""
import math
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "..", "src", "assets", "harbour", "title-logo.png")

GLYPHS = {
    "I": ["XXXXX", "..X..", "..X..", "..X..", "..X..", "..X..", "XXXXX"],
    "N": ["X...X", "XX..X", "XX..X", "X.X.X", "X..XX", "X..XX", "X...X"],
    "T": ["XXXXX", "..X..", "..X..", "..X..", "..X..", "..X..", "..X.."],
    "O": [".XXX.", "X...X", "X...X", "X...X", "X...X", "X...X", ".XXX."],
    "D": ["XXXX.", "X...X", "X...X", "X...X", "X...X", "X...X", "XXXX."],
    "E": ["XXXXX", "X....", "X....", "XXXX.", "X....", "X....", "XXXXX"],
    "P": ["XXXX.", "X...X", "X...X", "XXXX.", "X....", "X....", "X...."],
}
W, H = 150, 96
OUTLINE, EXTRUDE = (52, 32, 34), (122, 75, 0)
TOP, MID, BOT = (255, 244, 170), (255, 208, 90), (236, 122, 18)
WATER_D, WATER_M, WATER_L = (20, 84, 156), (32, 140, 204), (196, 240, 252)


def text_mask(word, scale, gap, x0, y0, mask):
    x = x0
    for ch in word:
        if ch == " ":
            x += scale * 3
            continue
        for gy, row in enumerate(GLYPHS[ch]):
            for gx, c in enumerate(row):
                if c == "X":
                    for dy in range(scale):
                        for dx in range(scale):
                            mask.add((x + gx * scale + dx, y0 + gy * scale + dy))
        x += 5 * scale + gap


def width(word, scale, gap):
    return sum(scale * 3 if c == " " else 5 * scale + gap for c in word) - gap


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
px = img.load()

# --- text pixels ---
small, big = set(), set()
w1 = width("IN TOO", 3, 3)
text_mask("IN TOO", 3, 3, (W - w1) // 2, 6, small)
w2 = width("DEEP", 5, 5)
BIG_Y = 32
text_mask("DEEP", 5, 5, (W - w2) // 2, BIG_Y, big)
glyph = small | big

# extrusion (solid dark-gold block below and to the right), then outline around everything
ext = set()
for (x, y) in glyph:
    for k in range(1, 4):
        ext.add((x + k, y + k))
ext -= glyph
for (x, y) in ext:
    px[x, y] = EXTRUDE + (255,)
for (x, y) in glyph:
    rows = (BIG_Y, BIG_Y + 35) if (x, y) in big else (6, 27)
    t = (y - rows[0]) / max(1, rows[1] - rows[0])
    c = lerp(TOP, MID, t * 2) if t < 0.5 else lerp(MID, BOT, (t - 0.5) * 2)
    px[x, y] = c + (255,)
# highlight: the top-left edge pixels of each stroke
for (x, y) in glyph:
    if (x, y - 1) not in glyph or (x - 1, y) not in glyph:
        px[x, y] = lerp(px[x, y][:3], (255, 255, 235), 0.55) + (255,)
body = glyph | ext
for (x, y) in list(body):
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        n = (x + dx, y + dy)
        if n not in body and 0 <= n[0] < W and 0 <= n[1] < H:
            px[n] = OUTLINE + (255,)

# --- water: "in too DEEP" sinks into a wave over the bottom of the big word ---
WATER_TOP = BIG_Y + 30
for x in range(8, W - 8):
    crest = WATER_TOP + round(1.5 * math.sin(x / 5.0) + 1.0 * math.sin(x / 2.3 + 1))
    for y in range(crest, BIG_Y + 44):
        if not (0 <= y < H):
            continue
        under = px[x, y][3] > 0
        if y == crest:
            px[x, y] = WATER_L + (255,)
        elif under or y < BIG_Y + 40:
            base = px[x, y][:3] if under else WATER_M
            col = lerp(base, WATER_M if (x + y) % 4 else WATER_D, 0.72 if under else 1.0)
            px[x, y] = col + (255,)
# the water's lower edge: a dithered fade
for x in range(8, W - 8):
    for y in range(BIG_Y + 40, BIG_Y + 44):
        if px[x, y][3] > 0 and (x + y) % 2:
            px[x, y] = (0, 0, 0, 0)

# bubbles rising from the word
for bx, by, r in ((22, 58, 3), (34, 50, 2), (121, 56, 3), (131, 47, 2), (112, 41, 1)):
    for yy in range(by - r, by + r + 1):
        for xx in range(bx - r, bx + r + 1):
            d = math.hypot(xx - bx, yy - by)
            if r - 1 <= d <= r + 0.4 and px[xx, yy][3] == 0:
                px[xx, yy] = WATER_L + (255,)
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
bbox = img.getbbox()
img.crop(bbox).save(OUT)
print("saved", os.path.abspath(OUT), img.crop(bbox).size)
