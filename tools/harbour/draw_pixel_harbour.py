#!/usr/bin/env python3
"""Original pixel-art harbour, drawn procedurally at 320x180 (upscaled 6x).
Usage: draw_pixel_harbour.py [out_prefix]
"""
import math
import os
import random
import sys
from PIL import Image, ImageDraw

W0, H = 320, 180          # the original (hotspot) coordinate space
OX = 40                   # extra scene drawn beyond each side so the ends clear an iPhone's notch / rounded corners
W = W0 + 2 * OX           # 400 px wide frame; all drawing below uses the ORIGINAL x coordinates (x=0 is frame column OX)
HORIZON = 104
FRAME = int(os.environ.get("FRAME", 0))
NFRAMES = 16


def swing(amp, phase=0.0, cycles=1):
    return round(amp * math.sin(2 * math.pi * cycles * FRAME / NFRAMES + phase))


BOB = swing(1)  # boat bob, px
OUT_PREFIX = sys.argv[1] if len(sys.argv) > 1 else "docs/previews/harbour-original"

# ---------- palette ----------
OUT = (52, 32, 34, 255)
WOOD_L, WOOD_M, WOOD_D, WOOD_DD = (200, 138, 80), (162, 104, 58), (116, 72, 46), (76, 48, 36)
CREAM, CREAM_S = (246, 228, 188), (214, 188, 150)
RED1, RED2, RED3 = (200, 66, 54), (158, 44, 48), (228, 98, 70)
BLUE1, BLUE2 = (56, 100, 188), (38, 68, 144)
WHITE = (252, 252, 248)
GREEN1, GREEN2, GREEN3 = (78, 156, 96), (52, 118, 78), (126, 192, 124)
PURPLE, PURPLE_D = (116, 78, 174), (80, 54, 132)
GOLD, GOLD_L = (255, 210, 98), (255, 242, 166)
ROPE = (218, 188, 124)
TEAL, TEAL_D = (62, 130, 138), (40, 92, 106)
DARK = (46, 30, 36)

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def bayer(x, y):
    return (BAYER[y % 4][x % 4] + 0.5) / 16.0


def rgba(c):
    return c if len(c) == 4 else (*c, 255)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


class Shift:
    """pixel-access proxy: x is in original coordinates, writes outside the frame are ignored"""
    def __init__(self, raw): self.raw = raw
    def __getitem__(self, k): return self.raw[k[0] + OX, k[1]]
    def __setitem__(self, k, v):
        if 0 <= k[0] + OX < W and 0 <= k[1] < H: self.raw[k[0] + OX, k[1]] = v


class OffDraw:
    """ImageDraw wrapper that translates x by OX (original coordinates in, frame coordinates out)"""
    def __init__(self, im): self.im = ImageDraw.Draw(im)
    def _pts(self, pts): return [(x + OX, y) for x, y in pts]
    def rectangle(self, b, **kw): self.im.rectangle([b[0] + OX, b[1], b[2] + OX, b[3]], **kw)
    def ellipse(self, b, **kw): self.im.ellipse([b[0] + OX, b[1], b[2] + OX, b[3]], **kw)
    def line(self, pts, **kw): self.im.line(self._pts(pts), **kw)
    def polygon(self, pts, **kw): self.im.polygon(self._pts(pts), **kw)
    def point(self, xy, **kw): self.im.point((xy[0] + OX, xy[1]), **kw)


# ---------- layer 1: sky, headland, sea (no outlines) ----------
base = Image.new("RGB", (W, H))
bp = Shift(base.load())

SKY = [(40, 100, 212), (66, 134, 230), (100, 168, 242), (150, 202, 250), (204, 232, 252)]
for y in range(HORIZON + 1):
    t = y / HORIZON * (len(SKY) - 1)
    i = min(int(t), len(SKY) - 2)
    f = t - i
    f = min(1.0, max(0.0, (f - 0.4) / 0.2))
    for x in range(-OX, W0 + OX):
        bp[x, y] = SKY[i + 1] if bayer(x, y) < f else SKY[i]
sky_copy = base.copy()  # raw frame coordinates


def cloud(cx, cy, s, px=None):
    px = px or bp
    mask = set()
    circles = [(0, 0, 8 * s), (10 * s, 2 * s, 6 * s), (-10 * s, 3 * s, 6 * s),
               (19 * s, 5 * s, 4 * s), (-18 * s, 6 * s, 4 * s)]
    for ox, oy, r in circles:
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r and cy + oy + dy <= cy + 6 * s:
                    mask.add((cx + ox + dx, cy + oy + dy))
    for (x, y) in mask:
        if not (-OX <= x < W0 + OX and 0 <= y < H):
            continue
        if (x, y + 2) not in mask:
            c = (176, 190, 232)
        elif (x, y + 1) not in mask:
            c = (222, 234, 252)
        else:
            c = WHITE
        px[x, y] = c


# Cloud layers. In the default (preview) render the clouds just sway in place. With NOCLOUDS=1 (the game's sprite sheet) they are left out:
# the game scrolls them as separate tile layers (harbour-clouds-*.png) so they can drift all the way across the sky.
CLOUDS_FAR = [(46, 12, 1), (196, 44, 1), (312, 52, 1), (-6, 60, 1), (338, 40, 1)]
CLOUDS_NEAR = [(110, 26, 2), (268, 24, 2), (-22, 32, 2), (352, 18, 2)]
NOCLOUDS = bool(os.environ.get("NOCLOUDS"))
if not NOCLOUDS:
    for i, (cx, cy, sc) in enumerate(CLOUDS_NEAR + CLOUDS_FAR):
        cloud(cx + swing(3, i * 1.3), cy, sc)


def cloud_tile(specs):
    """a transparent W-wide tile that repeats seamlessly horizontally"""
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    pr = Shift(im.load())
    for cx, cy, sc in specs:
        for k in (-W, 0, W):
            cloud(cx + k, cy, sc, pr)
    return im


bd = OffDraw(base)

# distant rock arch (hazy)
HAZE = (110, 150, 184)
HAZE_L = (140, 180, 206)
bd.polygon([(262, HORIZON), (270, 88), (284, 78), (304, 74), (320, 76), (336, 80), (352, 87), (360, 94), (360, HORIZON)], fill=HAZE)
bd.polygon([(284, 78), (304, 74), (320, 76), (320, 80), (300, 80)], fill=HAZE_L)
for y in range(88, HORIZON + 1):
    for x in range(292, 316):
        if ((x - 304) / 12) ** 2 + ((y - HORIZON) / 16) ** 2 <= 1:
            bp[x, y] = sky_copy.getpixel((x + OX, y))
for x in range(268, 360, 3):
    bd.point((x, 74 + abs(x - 296) // 6), fill=GREEN2)

# headland
ROCK, ROCK_L, ROCK_D = (186, 142, 108), (216, 172, 130), (128, 92, 80)
top = [(138, HORIZON), (146, 84), (166, 70), (196, 62), (228, 62), (254, 70), (272, 88), (286, HORIZON)]
bd.polygon(top, fill=ROCK)
rnd = random.Random(3)
for x in range(138, 287):
    col_top = None
    for y in range(56, HORIZON + 1):
        if bp[x, y] == ROCK:
            col_top = y
            break
    if col_top is None:
        continue
    for k in range(3):
        bd.point((x, col_top + k), fill=GREEN2 if k == 2 else (GREEN1 if k == 1 else GREEN3))
    # vertical rock streaks
    if rnd.random() < 0.35:
        ln = rnd.randint(6, 22)
        for k in range(ln):
            yy = col_top + 5 + k
            if yy < HORIZON and bp[x, yy] == ROCK:
                bd.point((x, yy), fill=ROCK_D)
    if x > 220 and rnd.random() < 0.5:
        for k in range(rnd.randint(4, 14)):
            yy = col_top + 4 + k
            if yy < HORIZON and bp[x, yy] == ROCK:
                bd.point((x, yy), fill=ROCK_L)

for y in range(66, HORIZON):
    f = (y - 66) / (HORIZON - 66)
    for x in range(138, 287):
        if bp[x, y] in (ROCK, ROCK_L) and bayer(x, y) < f * 0.7:
            bp[x, y] = (160, 116, 94)
# trees on headland
for tx, ty, r in [(158, 68, 6), (170, 62, 7), (244, 62, 6), (256, 68, 5), (184, 60, 5)]:
    bd.ellipse([tx - r, ty - r, tx + r, ty + r], fill=(46, 112, 78))
    bd.ellipse([tx - r + 1, ty - r, tx + r - 3, ty + r - 3], fill=(70, 146, 92))
    bd.rectangle([tx - 1, ty + r - 1, tx, ty + r + 2], fill=WOOD_DD)

# houses on headland
for hx, hy in [(224, 52), (236, 56)]:
    bd.rectangle([hx, hy + 4, hx + 9, hy + 10], fill=WHITE)
    bd.rectangle([hx, hy + 8, hx + 9, hy + 10], fill=CREAM_S)
    for k in range(5):
        bd.line([(hx - 1 + k, hy + 4 - k), (hx + 10 - k, hy + 4 - k)], fill=RED1 if k % 2 == 0 else RED3)
    bd.point((hx + 3, hy + 7), fill=BLUE2)
    bd.point((hx + 6, hy + 7), fill=BLUE2)

# lighthouse
lx = 205
for y in range(40, 63):
    half = 3 + (y - 40) // 10
    band = ((y - 42) // 5) % 2 == 0
    c = RED1 if band else WHITE
    bd.line([(lx - half, y), (lx + half, y)], fill=c)
    bd.point((lx - half, y), fill=lerp(c, DARK, 0.25))
    bd.point((lx + half, y), fill=lerp(c, (255, 255, 255), 0.0) if band else CREAM_S)
bd.rectangle([lx - 5, 38, lx + 5, 39], fill=DARK)  # gallery
bd.rectangle([lx - 3, 32, lx + 3, 37], fill=GOLD_L)
bd.rectangle([lx - 1, 33, lx + 1, 36], fill=(255, 255, 230))
for k in range(5):
    bd.line([(lx - 4 + k, 31 - k), (lx + 4 - k, 31 - k)], fill=RED1 if k < 4 else RED3)
bd.point((lx, 26), fill=DARK)
bd.point((lx, 25), fill=DARK)

# sea
SEA = [(124, 208, 232), (60, 172, 220), (32, 140, 204), (24, 108, 180), (20, 84, 156)]
for y in range(HORIZON, H):
    t = (y - HORIZON) / (H - HORIZON) * (len(SEA) - 1)
    i = min(int(t), len(SEA) - 2)
    f = min(1.0, max(0.0, ((t - i) - 0.3) / 0.4))
    for x in range(-OX, W0 + OX):
        bp[x, y] = SEA[i + 1] if bayer(x, y) < f else SEA[i]
rw = random.Random(11)
dashes = []
for y in range(HORIZON + 2, H):
    n = (2 + (y - HORIZON) // 9) * W // W0
    ln = 2 + (y - HORIZON) // 14
    for _ in range(n):
        x = rw.randint(-OX, W0 + OX - 1)
        light = rw.random() < 0.7
        c = (196, 240, 252) if light else (20, 96, 168)
        length = rw.randint(ln, ln + 4)
        dashes.append((x, y, length, c, light, (x * 3 + y * 5) % NFRAMES))
for x, y, length, c, light, ph in dashes:
    t = (FRAME + ph) % NFRAMES
    if light and t == 0:
        continue  # sparkle blinks off for a frame
    off = [0, 1, 2, 1][(t // 2) % 4] * (1 if light else -1)
    for k in range(length):
        xx = x + k + off
        if -OX <= xx < W0 + OX:
            bp[xx, y] = c
# foam at cliff base
for x in range(138, 288):
    if rw.random() < 0.6:
        bp[x, HORIZON] = (236, 250, 255)
        if rw.random() < 0.3:
            bp[x, HORIZON + 1] = (190, 236, 250)


def shadow(x0, y0, x1, y1, c=(12, 74, 140), p=0.55):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if -OX <= x < W0 + OX and bayer(x + 1 + [0, 1, 0, -1][(FRAME // 2 + y // 2) % 4], y) < p:
                bp[x, y] = c


# reflections / shadows on water
shadow(-OX, 147, 232, 158)
shadow(-OX, 147, 232, 152, p=0.85)
shadow(240, 133 + BOB, 316, 142 + BOB)
shadow(336, 147, 360, 158)  # reflection of the new right-hand quay props

# ---------- layer 2: objects (outlined) ----------
obj = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = OffDraw(obj)


def R(x0, y0, x1, y1, c):
    d.rectangle([x0, y0, x1, y1], fill=rgba(c))


def P(x, y, c):
    d.point((x, y), fill=rgba(c))


def L(x0, y0, x1, y1, c):
    d.line([(x0, y0), (x1, y1)], fill=rgba(c))


def PG(pts, c):
    d.polygon(pts, fill=rgba(c))


def gable(apex_x, apex_y, base_y, half_w, c1, c2, dark):
    """triangular roof with shingle rows"""
    h = base_y - apex_y
    for y in range(apex_y, base_y + 1):
        hw = int((y - apex_y) * half_w / h)
        c = c1 if ((y - apex_y) // 3) % 2 == 0 else c2
        L(apex_x - hw, y, apex_x + hw, y, c)
        for x in range(apex_x - hw, apex_x + hw + 1):
            if (y - apex_y) % 3 == 2 and (x + ((y - apex_y) // 3) * 2) % 4 == 0:
                P(x, y, dark)
        P(apex_x - hw, y, dark)
        P(apex_x + hw, y, dark)
    R(apex_x - half_w - 2, base_y, apex_x + half_w + 2, base_y + 1, dark)


def lantern(x, y):
    R(x, y, x + 2, y + 1, DARK)
    R(x, y + 2, x + 2, y + 5, GOLD)
    P(x + 1, y + 3, GOLD_L)
    P(x + 1, y + 6, DARK)


# --- dock deck (back) ---
DECK_END = 228
R(-OX, 128, DECK_END, 140, WOOD_L)
for ry, band in [(131, 0), (134, 1), (137, 2), (140, 3)]:
    L(-OX, ry, DECK_END, ry, WOOD_M)
    for x in range(band * 5 % 14 - 42, DECK_END, 14):
        L(x, ry - 3 if ry > 131 else 128, x, ry - 1, WOOD_M)
R(-OX, 141, DECK_END, 141, WOOD_L)
R(-OX, 142, DECK_END, 146, WOOD_M)
R(-OX, 146, DECK_END, 146, WOOD_D)
for x in range(6 - 44, DECK_END, 22):
    L(x, 142, x, 145, WOOD_D)
# pilings
for x in range(10 - 44, DECK_END, 22):
    R(x, 147, x + 4, 162, WOOD_DD)
    L(x, 147, x, 162, WOOD_D)
    R(x - 1, 158, x + 5, 158, (190, 236, 250))
    # cross brace
    if (x // 22) % 2 == 0:
        L(x + 5, 148, x + 20, 160, WOOD_D)

# --- barrels/props near buildings ---
def barrel(x, y, w=10, h=13):
    R(x, y, x + w - 1, y + h - 1, WOOD_M)
    R(x, y, x + 1, y + h - 1, WOOD_L)
    R(x + w - 2, y, x + w - 1, y + h - 1, WOOD_D)
    R(x, y + 3, x + w - 1, y + 3, WOOD_DD)
    R(x, y + h - 4, x + w - 1, y + h - 4, WOOD_DD)
    R(x + 1, y - 1, x + w - 2, y - 1, WOOD_L)


# --- FISH MARKET (x 2..74) ---
gable(38, 46, 76, 38, RED1, RED2, RED2)
# chimney
R(14, 54, 20, 66, (150, 112, 96))
for _y in (58, 62):
    L(14, _y, 20, _y, (118, 84, 72))
R(13, 52, 21, 53, RED2)
# round gable window
d.ellipse([33, 58, 43, 68], fill=rgba(WOOD_DD))
d.ellipse([34, 59, 42, 67], fill=rgba((70, 120, 170)))
L(38, 59, 38, 67, WOOD_DD)
L(34, 63, 42, 63, WOOD_DD)
# wall
for _k, _y in enumerate(range(78, 131, 4)):  # horizontal planks; the bottom ones are darker, as if damp
    _c = lerp(WOOD_L, WOOD_M, (_k % 3) * 0.3)
    if _y > 118:
        _c = lerp(_c, (70, 110, 150), 0.25)
    R(4, _y, 72, min(130, _y + 3), _c)
    L(4, min(130, _y + 3), 72, min(130, _y + 3), lerp(_c, DARK, 0.3))
for bx in (4, 37, 70):
    R(bx, 78, bx + 2, 130, WOOD_D)
    L(bx, 78, bx, 130, WOOD_M)
R(4, 78, 72, 80, WOOD_D)
R(4, 96, 72, 96, WOOD_D)
# sign board
R(15, 81, 61, 95, WOOD_DD)
R(16, 82, 60, 94, BLUE1)
R(16, 82, 60, 83, BLUE2)
R(16, 93, 60, 94, BLUE2)
d.ellipse([29, 85, 43, 91], fill=rgba(CREAM))
PG([(42, 88), (49, 84), (49, 92)], CREAM)
P(33, 87, DARK)
L(36, 88, 38, 90, CREAM_S)
for k in range(3):
    P(52 + k, 87, WHITE)
# interior + counter
R(8, 108, 68, 129, (62, 40, 38))
R(10, 110, 22, 118, (88, 56, 44))
R(50, 110, 66, 118, (88, 56, 44))
R(8, 119, 68, 129, WOOD_M)
R(8, 119, 68, 120, WOOD_L)
R(12, 114, 64, 119, (208, 232, 244))  # ice
for fx, fc in [(16, (120, 160, 210)), (28, (230, 130, 120)), (42, (120, 160, 210)), (54, (230, 150, 110))]:
    R(fx, 115, fx + 6, 117, fc)
    P(fx + 7, 116, fc)
    P(fx + 1, 115, DARK)
# awning
for y in range(98, 109):
    x0 = 5 - (y - 98) // 4
    x1 = 71 + (y - 98) // 4
    for x in range(x0, x1 + 1):
        stripe = ((x - x0) // 6) % 2 == 0
        P(x, y, BLUE1 if stripe else WHITE)
    if y == 98:
        L(x0, y, x1, y, BLUE2)
for x in range(4, 74):
    stripe = ((x - 3) // 6) % 2 == 0
    P(x, 109, BLUE2 if stripe else CREAM_S)
    if x % 6 in (1, 2, 3, 4):
        P(x, 110, BLUE2 if stripe else CREAM_S)
R(6, 109, 6, 128, WOOD_D)
R(70, 109, 70, 128, WOOD_D)
# crates + barrel at right of market
barrel(60, 118)
lantern(9, 111)
lantern(66, 111)

# --- GEAR SHOP (x 78..116) ---
R(78, 90, 114, 130, TEAL)
for y in range(90, 130, 4):
    L(78, y, 114, y, TEAL_D)
R(78, 90, 80, 130, WOOD_D)
R(112, 90, 114, 130, WOOD_D)
gable(96, 76, 90, 21, TEAL, TEAL_D, TEAL_D)
R(86, 92, 106, 102, WOOD_DD)
R(87, 93, 105, 101, WOOD_M)
L(92, 99, 100, 94, CREAM)
L(92, 94, 100, 99, CREAM)  # crossed rods
R(82, 104, 112, 126, (70, 44, 40))
# shelves
L(84, 112, 110, 112, WOOD_M)
L(84, 119, 110, 119, WOOD_M)
for sx, sc in [(86, (220, 120, 90)), (92, (110, 170, 210)), (98, GOLD), (104, (140, 200, 130))]:
    R(sx, 108, sx + 3, 111, sc)
    R(sx, 115, sx + 3, 118, lerp(sc, DARK, 0.2))
# rods leaning
L(82, 128, 90, 106, (230, 210, 160))
L(85, 128, 93, 106, (200, 176, 120))
# green awning
for y in range(106, 114):
    x0 = 77 - (y - 106) // 3
    x1 = 115 + (y - 106) // 3
    for x in range(x0, x1 + 1):
        stripe = ((x - x0) // 5) % 2 == 0
        P(x, y, GREEN1 if stripe else GREEN3)
for x in range(75, 118):
    stripe = ((x - 75) // 5) % 2 == 0
    P(x, 114, GREEN2 if stripe else GREEN1)
lantern(83, 115)
lantern(107, 115)
barrel(101, 117, 9, 13)

# --- BOAT WORKSHOP (x 118..168) ---
R(118, 86, 166, 130, WOOD_D)
for y in range(86, 130, 4):
    L(118, y, 166, y, WOOD_DD)
gable(142, 66, 86, 27, (150, 98, 70), (122, 78, 58), WOOD_DD)
# wheel emblem
d.ellipse([137, 70, 147, 80], outline=rgba(GOLD), fill=rgba(WOOD_DD))
L(142, 70, 142, 80, GOLD)
L(137, 75, 147, 75, GOLD)
L(139, 72, 145, 78, GOLD)
L(139, 78, 145, 72, GOLD)
# open bay
R(124, 94, 160, 130, (44, 28, 32))
R(126, 96, 158, 130, (60, 38, 40))
# boat hull inside
PG([(128, 114), (156, 114), (152, 126), (134, 126)], (178, 120, 70))
R(128, 114, 156, 115, WOOD_L)
L(131, 120, 153, 120, WOOD_M)
L(133, 123, 151, 123, WOOD_M)
# back wall planks + tools
for y in range(98, 114, 4):
    L(126, y, 158, y, (74, 48, 44))
L(130, 100, 130, 112, (170, 170, 180))
L(134, 100, 134, 110, (170, 170, 180))
R(129, 112, 135, 113, WOOD_M)
# beams
R(122, 90, 162, 93, WOOD_M)
R(122, 90, 122, 130, WOOD_M)
R(162, 90, 162, 130, WOOD_M)
# lifebuoy
d.ellipse([146, 98, 156, 108], fill=rgba(WHITE))
d.ellipse([148, 100, 154, 106], fill=rgba((60, 38, 40)))
for a, b in [(147, 102), (153, 99), (151, 106)]:
    P(a, b, RED1)
    P(a + 1, b, RED1)
lantern(121, 98)
lantern(163, 98)
for _ox, _c in ((119, WOOD_L), (122, (230, 210, 160))):  # oars leaning on the wall
    L(_ox, 129, _ox + 4, 98, _c)
    PG([(_ox + 2, 101), (_ox + 7, 101), (_ox + 5, 90)], _c)
# crane
R(168, 66, 170, 130, WOOD_D)
L(168, 66, 168, 130, WOOD_M)
L(169, 68, 192, 66, WOOD_D)
L(169, 69, 192, 67, WOOD_D)
L(169, 80, 182, 68, WOOD_M)
SW = swing(2, 0.5)  # crane load sway
L(192, 66, 192 + SW // 2, 84, (110, 90, 80))
L(192 + SW // 2, 84, 192 + SW, 104, (110, 90, 80))
d.ellipse([189 + SW // 2, 82, 195 + SW // 2, 88], fill=rgba(WOOD_DD))
R(190 + SW, 104, 194 + SW, 108, (90, 80, 80))

# --- RESEARCH HOUSE (x 174..202) ---
R(174, 100, 200, 130, (40, 44, 92))
for _y in range(104, 130, 4):
    L(174, _y, 200, _y, (28, 32, 70))
R(174, 100, 200, 102, WOOD_D)
for k in range(8):
    L(172 + k, 99 - k, 202 - k, 99 - k, PURPLE if k % 2 == 0 else PURPLE_D)
R(172, 100, 202, 101, PURPLE_D)
# purple sign with book
R(177, 103, 197, 111, PURPLE_D)
R(178, 104, 196, 110, PURPLE)
R(184, 105, 190, 109, CREAM)
L(187, 105, 187, 109, WOOD_M)
# door and window
R(179, 114, 185, 130, WOOD_DD)
R(180, 115, 184, 130, (120, 84, 150))
d.ellipse([188, 113, 198, 123], fill=rgba(GOLD))
d.ellipse([190, 115, 196, 121], fill=rgba((16, 24, 70)))
P(194, 116, (250, 244, 206))
P(195, 116, (250, 244, 206))
P(191, 119, WHITE)
P(195, 120, (160, 190, 255))
# banner
R(198, 104, 202, 120, PURPLE)
PG([(198, 120), (202, 120), (200, 123)], PURPLE)
P(200, 110, GOLD)
lantern(175, 106)

_main_obj, _main_d = obj, d
obj = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = OffDraw(obj)
# --- boat (moored, right) ---
bx = 240
# reflection stays on base layer; hull
PG([(bx, 116), (bx + 74, 114), (bx + 66, 132), (bx + 14, 132)], BLUE1)
PG([(bx, 116), (bx + 74, 114), (bx + 72, 119), (bx + 1, 121)], WHITE)
PG([(bx + 2, 121), (bx + 72, 119), (bx + 70, 124), (bx + 5, 126)], WHITE)
PG([(bx + 12, 128), (bx + 67, 128), (bx + 66, 132), (bx + 14, 132)], RED1)
L(bx, 116, bx + 74, 114, RED2)
L(bx, 117, bx + 74, 115, RED1)
L(bx + 8, 127, bx + 68, 126, BLUE2)
# bow tip
PG([(bx - 3, 112), (bx + 2, 115), (bx, 118)], WHITE)
# cabin
R(bx + 28, 98, bx + 54, 114, WHITE)
R(bx + 28, 98, bx + 54, 100, CREAM_S)
R(bx + 26, 94, bx + 56, 97, RED1)
R(bx + 26, 97, bx + 56, 97, RED2)
R(bx + 28, 94, bx + 56, 94, RED3)
for wx in (bx + 32, bx + 40, bx + 48):
    R(wx, 103, wx + 4, 108, (110, 170, 220))
    P(wx, 103, (200, 236, 252))
R(bx + 34, 85, bx + 46, 93, WHITE)
R(bx + 36, 87, bx + 44, 90, (110, 170, 220))
R(bx + 34, 85, bx + 46, 85, CREAM_S)
# mast
R(bx + 42, 58, bx + 43, 85, WOOD_DD)
L(bx + 36, 66, bx + 49, 66, WOOD_DD)
L(bx + 40, 72, bx + 45, 72, WOOD_DD)
PG([(bx + 44, 58), (bx + 52, 61), (bx + 44, 64)], RED1)
L(bx + 42, 66, bx + 27, 94, (120, 100, 90))
L(bx + 43, 66, bx + 57, 94, (120, 100, 90))
# lifebuoy on cabin side
d.ellipse([bx + 56, 106, bx + 66, 116], fill=rgba(RED1))
d.ellipse([bx + 58, 108, bx + 64, 114], fill=rgba(WHITE))
d.ellipse([bx + 60, 110, bx + 62, 112], fill=rgba(BLUE1))
# deck crates
R(bx + 4, 108, bx + 12, 115, WOOD_M)
R(bx + 4, 108, bx + 12, 109, WOOD_L)
R(bx + 14, 111, bx + 22, 116, WOOD_D)
# buoy
d.ellipse([bx + 76, 128, bx + 82, 134], fill=rgba(RED1))
P(bx + 78, 129, WHITE)

# mooring line: drawn on its own layer UNDER the quay, so it runs behind the pier and only the bow end (which bobs with the boat) moves
rope_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
_rd = OffDraw(rope_layer)
_rd.line([(bx + 2, 120 + BOB), (DECK_END - 10, 138)], fill=rgba(ROPE))
_rd.line([(bx + 2, 121 + BOB), (DECK_END - 10, 139)], fill=rgba((176, 146, 92)))

boat_layer = obj
obj, d = _main_obj, _main_d
_shift = Image.new("RGBA", (W, H), (0, 0, 0, 0))
_shift.paste(boat_layer, (0, BOB))
obj.alpha_composite(_shift)
# --- foreground deck ---
R(-OX, 164, W0 + OX, 165, WOOD_L)
R(-OX, 166, W0 + OX, 179, WOOD_L)
L(-OX, 164, W0 + OX, 164, WOOD_D)
for ry, band in [(169, 0), (173, 1), (177, 2)]:
    L(-OX, ry, W0 + OX, ry, WOOD_M)
    for x in range((band * 9) % 22 - 44, W0 + OX, 22):
        L(x, ry - 3, x, ry - 1, WOOD_M)
for x in range(-OX, W0 + OX, 3):
    if (x * 7) % 11 == 0:
        P(x, 167, WOOD_M)
        P(x + 1, 175, WOOD_D)


def post(x, y, w, h):
    R(x, y + 3, x + w - 1, y + h, WOOD_M)
    R(x, y + 3, x + 2, y + h, WOOD_L)
    R(x + w - 3, y + 3, x + w - 1, y + h, WOOD_D)
    d.ellipse([x, y, x + w - 1, y + 7], fill=rgba(WOOD_L))
    d.ellipse([x + 2, y + 1, x + w - 3, y + 5], fill=rgba((222, 164, 100)))
    for k in range(3):
        L(x + 1, y + 12 + k, x + w - 2, y + 12 + k, ROPE if k % 2 == 0 else (176, 146, 92))
    for k in range(0, w - 2, 3):
        P(x + 1 + k, y + 12, (176, 146, 92))
        P(x + 2 + k, y + 14, (236, 212, 156))


post(10, 136, 15, 36)
post(184, 142, 14, 28)
post(264, 146, 13, 26)
# crates (left)
for cx, cy, cw, ch in [(34, 150, 24, 22), (62, 158, 14, 14)]:
    R(cx, cy, cx + cw - 1, cy + ch - 1, WOOD_M)
    R(cx, cy, cx + cw - 1, cy + 1, WOOD_L)
    R(cx, cy, cx + 1, cy + ch - 1, WOOD_D)
    R(cx + cw - 2, cy, cx + cw - 1, cy + ch - 1, WOOD_D)
    R(cx, cy + ch - 2, cx + cw - 1, cy + ch - 1, WOOD_D)
    L(cx + 2, cy + 2, cx + cw - 3, cy + ch - 3, WOOD_D)
    L(cx + cw - 3, cy + 2, cx + 2, cy + ch - 3, WOOD_D)
# arrow sign post (right)
R(303, 150, 306, 179, WOOD_D)
L(303, 150, 303, 179, WOOD_M)
for sy, sw in [(152, 28), (164, 26)]:
    R(300 - sw + 18, sy, 316, sy + 8, WOOD_M)
    R(300 - sw + 18, sy, 316, sy + 1, WOOD_L)
    PG([(316, sy - 1), (319, sy + 4), (316, sy + 9)], WOOD_M)
    for k in range(0, sw - 12, 4):
        R(300 - sw + 22 + k, sy + 4, 300 - sw + 24 + k, sy + 4, CREAM)
# bush with flowers (bottom-left corner)
rb = random.Random(5)
for _ in range(14):
    x, y = rb.randint(0, 26), rb.randint(160, 178)
    r = rb.randint(4, 7)
    d.ellipse([x - r, y - r, x + r, y + r], fill=rgba(GREEN2 if rb.random() < 0.5 else GREEN1))
for _ in range(10):
    x, y = rb.randint(1, 26), rb.randint(154, 176)
    d.ellipse([x - 3, y - 3, x + 1, y + 1], fill=rgba(GREEN3))
for _ in range(16):
    x, y = rb.randint(1, 26), rb.randint(154, 178)
    P(x, y, rb.choice([(246, 150, 170), (255, 178, 80), (255, 236, 150)]))
# --- extension props (the 40 px beyond each side of the original frame) ---
def lamp_post(x, y_top, y_base):
    R(x, y_top + 6, x + 2, y_base, WOOD_DD)
    L(x, y_top + 6, x, y_base, WOOD_D)
    R(x - 2, y_base - 3, x + 4, y_base, WOOD_D)
    R(x - 3, y_top, x + 5, y_top + 5, DARK)
    R(x - 2, y_top + 1, x + 4, y_top + 4, GOLD)
    R(x, y_top + 2, x + 2, y_top + 3, GOLD_L)
    R(x - 4, y_top - 1, x + 6, y_top - 1, DARK)


def crate(cx, cy, cw, ch):
    R(cx, cy, cx + cw - 1, cy + ch - 1, WOOD_M)
    R(cx, cy, cx + cw - 1, cy + 1, WOOD_L)
    R(cx, cy, cx + 1, cy + ch - 1, WOOD_D)
    R(cx + cw - 2, cy, cx + cw - 1, cy + ch - 1, WOOD_D)
    R(cx, cy + ch - 2, cx + cw - 1, cy + ch - 1, WOOD_D)
    L(cx + 2, cy + 2, cx + cw - 3, cy + ch - 3, WOOD_D)
    L(cx + cw - 3, cy + 2, cx + 2, cy + ch - 3, WOOD_D)


def rope_coil(x, y):
    d.ellipse([x, y, x + 13, y + 7], fill=rgba(ROPE))
    d.ellipse([x + 3, y + 2, x + 10, y + 5], fill=rgba((176, 146, 92)))
    d.ellipse([x + 5, y + 3, x + 8, y + 4], fill=rgba(WOOD_DD))


# left: lamp post on the back deck, fish crates + a net stack on the quay, a second bush, rope coil
lamp_post(-20, 96, 131)
post(-34, 142, 13, 28)
crate(-16, 156, 14, 16)
crate(-30, 168, 12, 10)
rope_coil(-12, 148)
# netting draped over the crates
for k in range(5):
    L(-16 + k * 3, 156, -14 + k * 3, 163, (120, 160, 150))
    L(-14 + k * 3, 156, -16 + k * 3, 163, (120, 160, 150))
# right: lamp post, barrel stack, crates on the quay, bollard
lamp_post(340, 118, 163)
barrel(324, 154, 11, 15)
barrel(335, 158, 10, 13)
barrel(328, 140, 10, 14)
crate(346, 162, 12, 10)
rope_coil(322, 168)
# gulls perched
PECK = FRAME in (5, 6, 11, 12)


def gull_perched(x, y, peck):
    R(x, y + 2, x + 6, y + 6, WHITE)
    tail = -1 if peck else 0
    R(x - 1, y + 3 + tail, x + 2, y + 5 + tail, (170, 180, 196))
    if peck:  # head dips toward the quay
        R(x + 5, y + 2, x + 8, y + 5, WHITE)
        P(x + 7, y + 3, DARK)
        P(x + 9, y + 5, GOLD)
    else:
        R(x + 5, y, x + 8, y + 3, WHITE)
        P(x + 7, y + 1, DARK)
        P(x + 9, y + 2, GOLD)
    L(x + 3, y + 7, x + 3, y + 9, (230, 150, 70))
    L(x + 5, y + 7, x + 5, y + 9, (230, 150, 70))


gull_perched(15, 126, PECK)

# outline pass
alpha = obj.split()[3].load()
ol = Image.new("RGBA", (W, H), (0, 0, 0, 0))
olp = ol.load()
for y in range(H):
    for x in range(W):
        if alpha[x, y] == 0:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < W and 0 <= ny < H and alpha[nx, ny] > 0:
                    olp[x, y] = OUT
                    break

frame = base.convert("RGBA")
frame.alpha_composite(rope_layer)
frame.alpha_composite(ol)
frame.alpha_composite(obj)

# flying gulls on top (drawn without outline)
fp = frame.load()
WING = {0: [(-1, 0), (-2, -1), (-3, -2)], 1: [(-1, 0), (-2, 0), (-3, 0)],
        2: [(-1, 1), (-2, 1), (-3, 2)], 3: [(-1, 0), (-2, 0), (-3, 0)]}
for i, (gx, gy) in enumerate([(150, 40), (168, 30), (296, 50), (120, 54), (-14, 34), (340, 30)]):
    ph = i * 3
    ax = OX + gx + round(2 * math.sin(2 * math.pi * (FRAME + ph) / NFRAMES))
    ay = gy + round(math.sin(4 * math.pi * (FRAME + ph) / NFRAMES))
    st = ((FRAME + i) % 4)
    for wx, wy in WING[st]:
        for sx in (wx, -wx):
            fp[ax + sx, ay + wy] = (255, 255, 255, 255)
    fp[ax, ay] = (255, 255, 255, 255)
    fp[ax, ay + 1] = (180, 190, 210, 255)

# lantern glow
glow = [(9, 114), (66, 114), (84, 118), (108, 118), (122, 101), (164, 101), (176, 109), (-19, 99), (341, 121)]
for gx, gy in glow:
    R_ = 8
    for y in range(gy - R_, gy + R_ + 1):
        for x in range(OX + gx - R_, OX + gx + R_ + 1):
            if 0 <= x < W and 0 <= y < H:
                dist = ((x - OX - gx) ** 2 + (y - gy) ** 2) ** 0.5
                if dist < R_ and bayer(x, y) < (1 - dist / R_) * 0.4:
                    r, g, b, a = fp[x, y]
                    nc = lerp((r, g, b), (255, 214, 120), 0.35)
                    fp[x, y] = (*nc, 255)

final = frame.convert("RGB")
if NOCLOUDS:
    # key the plain sky out so the sky + scrolling clouds layers show through; everything else stays opaque
    final = final.convert("RGBA")
    fpx, spx = final.load(), sky_copy.load()
    for y in range(HORIZON + 1):
        for x in range(W):
            if fpx[x, y][:3] == spx[x, y][:3]:
                fpx[x, y] = (0, 0, 0, 0)
    LAYERS = os.environ.get("LAYERS_DIR")
    if LAYERS:
        sky_copy.crop((0, 0, W, HORIZON + 1)).save(os.path.join(LAYERS, "harbour-sky.png"))
        cloud_tile(CLOUDS_FAR).crop((0, 0, W, HORIZON + 1)).save(os.path.join(LAYERS, "harbour-clouds-far.png"))
        cloud_tile(CLOUDS_NEAR).crop((0, 0, W, HORIZON + 1)).save(os.path.join(LAYERS, "harbour-clouds-near.png"))
if "FRAME" in os.environ:
    final.save(f"{OUT_PREFIX}-frame{FRAME}.png")
else:
    final.save(f"{OUT_PREFIX}.png")
    final.resize((W * 6, H * 6), Image.NEAREST).save(f"{OUT_PREFIX}-x6.png")
print("saved", OUT_PREFIX)
