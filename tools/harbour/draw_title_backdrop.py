#!/usr/bin/env python3
"""Title-screen backdrop: a dusk seascape with a lighthouse and a lone fishing boat (no harbour buildings, so it never fights the logo).
Writes src/assets/harbour/bg-title.png (400x180) and bg-title-clouds.png (a transparent 400x105 tile that repeats seamlessly; the UI
scrolls it across the sky).  Usage: draw_title_backdrop.py [out_dir]   (needs Pillow)"""
import math
import os
import random
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "..", "src", "assets", "harbour")
W, H = 400, 180
HORIZON = 104
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
SKY = [(14, 20, 58), (52, 40, 112), (140, 70, 140), (236, 112, 120), (255, 182, 120)]
SEA = [(70, 56, 128), (40, 40, 110), (22, 28, 84), (12, 18, 62)]
SIL = (16, 20, 48)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def ramp(stops, t):
    t = min(0.9999, max(0.0, t)) * (len(stops) - 1)
    i = int(t)
    return lerp(stops[i], stops[i + 1], t - i)


img = Image.new("RGBA", (W, H))
px = img.load()
for y in range(H):
    for x in range(W):
        if y <= HORIZON:
            t = y / HORIZON
            c = ramp(SKY, t + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.08)
        else:
            t = (y - HORIZON) / (H - HORIZON)
            c = ramp(SEA, t + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.08)
        px[x, y] = c + (255,)
rnd = random.Random(4)
for _ in range(70):  # stars in the dark upper sky
    x, y = rnd.randint(0, W - 1), rnd.randint(0, 46)
    px[x, y] = (255, 250, 230, 255) if rnd.random() < 0.7 else (190, 200, 255, 255)

# the setting sun, half under the horizon, with a dithered glow
SX = 262
for y in range(40, HORIZON + 1):
    for x in range(SX - 70, SX + 70):
        dist = math.hypot(x - SX, y - HORIZON)
        if dist < 70 and BAYER[y % 4][x % 4] / 16 < (1 - dist / 70) * 0.55:
            px[x, y] = lerp(px[x, y][:3], (255, 196, 130), 0.5) + (255,)
d = ImageDraw.Draw(img)
for y in range(HORIZON - 22, HORIZON + 1):
    half = int(math.sqrt(max(0, 22 * 22 - (y - HORIZON) ** 2)))
    d.line([(SX - half, y), (SX + half, y)], fill=(255, 232, 160, 255))
d.line([(SX - 24, HORIZON), (SX + 24, HORIZON)], fill=(255, 214, 140, 255))

# sea: waves and the sun's reflection
for y in range(HORIZON + 1, H):
    n = 2 + (y - HORIZON) // 6
    for _ in range(n):
        x = rnd.randint(0, W - 1)
        ln = rnd.randint(2, 4 + (y - HORIZON) // 10)
        c = (110, 90, 160) if rnd.random() < 0.6 else (28, 30, 86)
        d.line([(x, y), (x + ln, y)], fill=c + (255,))
    spread = 4 + (y - HORIZON) // 2
    for _ in range(3):
        x = SX + rnd.randint(-spread, spread)
        d.line([(x, y), (x + rnd.randint(2, 6), y)], fill=(255, 214, 150, 255))

# a rocky islet with a lighthouse (left), as a dark silhouette
d.polygon([(10, HORIZON + 2), (24, HORIZON - 10), (52, HORIZON - 20), (86, HORIZON - 12), (110, HORIZON + 2)], fill=SIL + (255,))
LX = 58
for y in range(HORIZON - 62, HORIZON - 18):
    half = 3 + (y - (HORIZON - 62)) // 12
    d.line([(LX - half, y), (LX + half, y)], fill=SIL + (255,))
d.rectangle([LX - 6, HORIZON - 68, LX + 6, HORIZON - 63], fill=SIL + (255,))
d.polygon([(LX - 5, HORIZON - 69), (LX + 5, HORIZON - 69), (LX, HORIZON - 77)], fill=SIL + (255,))
d.rectangle([LX - 3, HORIZON - 66, LX + 3, HORIZON - 63], fill=(255, 238, 170, 255))  # the lamp
beam = Image.new("RGBA", (W, H), (0, 0, 0, 0))
bd = ImageDraw.Draw(beam)
bd.polygon([(LX + 3, HORIZON - 65), (LX + 150, HORIZON - 90), (LX + 150, HORIZON - 52)], fill=(255, 232, 160, 46))
img.alpha_composite(beam)
d = ImageDraw.Draw(img)
d.ellipse([10, HORIZON - 3, 110, HORIZON + 7], fill=(14, 18, 44, 255))

# a lone fishing boat, in silhouette, riding the reflection
BX, BY = 322, HORIZON + 10
d.polygon([(BX - 22, BY - 6), (BX + 22, BY - 6), (BX + 14, BY + 4), (BX - 14, BY + 4)], fill=SIL + (255,))
d.rectangle([BX - 1, BY - 36, BX + 1, BY - 6], fill=SIL + (255,))
d.polygon([(BX + 2, BY - 34), (BX + 18, BY - 8), (BX + 2, BY - 8)], fill=SIL + (255,))
d.rectangle([BX - 14, BY - 14, BX - 4, BY - 6], fill=SIL + (255,))
d.line([(BX - 24, BY - 8), (BX - 34, BY + 4)], fill=SIL + (255,))  # a rod over the bow
for k in range(5):  # the boat's reflection
    d.line([(BX - 14 + k * 3, BY + 7 + k * 2), (BX + 14 - k * 3, BY + 7 + k * 2)], fill=(30, 28, 72, 255))
os.makedirs(OUT, exist_ok=True)
img.convert("RGB").save(os.path.join(OUT, "bg-title.png"), optimize=True)
print("saved bg-title.png")


# ---- a seamless, drifting cloud tile (dusk-coloured)
def cloud(im, cx, cy, s):
    pxs = im.load()
    circles = [(0, 0, 8 * s), (10 * s, 2 * s, 6 * s), (-10 * s, 3 * s, 6 * s), (19 * s, 5 * s, 4 * s), (-18 * s, 6 * s, 4 * s)]
    mask = set()
    for ox, oy, r in circles:
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r and cy + oy + dy <= cy + 6 * s:
                    mask.add((cx + ox + dx, cy + oy + dy))
    for (x, y) in mask:
        if 0 <= x < W and 0 <= y < 105:
            if (x, y + 2) not in mask:
                c = (120, 82, 150)
            elif (x, y + 1) not in mask:
                c = (214, 150, 170)
            else:
                c = (250, 196, 190)
            pxs[x, y] = c + (255,)


tile = Image.new("RGBA", (W, 105), (0, 0, 0, 0))
for cx, cy, sc in ((60, 30, 2), (190, 56, 1), (300, 22, 2), (370, 62, 1), (120, 76, 1)):
    for k in (-W, 0, W):
        cloud(tile, cx + k, cy, sc)
tile.save(os.path.join(OUT, "bg-title-clouds.png"), optimize=True)
print("saved bg-title-clouds.png")
