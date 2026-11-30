"""Aberrant sub-species for the 22 newer species (cold / oriental / volcanic / Atlantis): two each, 44 in all.
A mix of 'concept' aberrations (the fish becomes / wears / carries something else) and 'classic' ones (a mutated look).
Built on top of the base sprites (tools/fish/species4.py) with the operators in aberrant_variants.py.
Usage (normally via tools/fishing/draw_fishing_assets.py): aberrant_variants2.py [out_dir]"""
import math
import os
import random
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fishlib import *  # noqa: E402,F401,F403
import fishlib  # noqa: E402
import aberrant_variants as av  # noqa: E402
from aberrant_variants import (  # noqa: E402
    _swap_canvas, barnacles, blobs, big_eye, cracks, edges, extra_eyes, glow_pts, gradmap, nose, opaque_pts, specks, spikes, stars, vein_lines,
)
from species2 import stamp_path  # noqa: E402


# ---------------------------------------------------------------- helpers
def overlay(s, fn):
    """draw translucent things (glass, ice) on their own layer, then blend them over the sprite"""
    ov = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    fn(ov, fishlib.ImageDraw.Draw(ov))
    s.im.alpha_composite(ov)


def tint_all(s, color, t):
    for (x, y) in opaque_pts(s):
        s.tint(x, y, color, t)


def fresh(s, base_scale=None, pos=(0, 0)):
    """clear the canvas, returning the old sprite image (optionally scaled)"""
    old = s.im.copy()
    bb = old.getbbox()
    fish = old.crop(bb)
    if base_scale:
        fish = fish.resize((max(1, int(fish.width * base_scale)), max(1, int(fish.height * base_scale))), Image.NEAREST)
    _swap_canvas(s, Image.new("RGBA", (CW, CH), (0, 0, 0, 0)))
    return fish, bb


def voronoi(s, n, seed):
    r = random.Random(seed)
    pts = opaque_pts(s)
    seeds = [r.choice(pts) for _ in range(n)]
    cell = {}
    for (x, y) in pts:
        cell[(x, y)] = min(range(n), key=lambda i: (seeds[i][0] - x) ** 2 + (seeds[i][1] - y) ** 2)
    edge = {p for p, c in cell.items() if any(cell.get((p[0] + dx, p[1] + dy), c) != c for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1)))}
    return cell, edge, seeds


def gear(s, cx, cy, r, teeth, c1, c2, hole=True):
    for a in range(0, 360, 4):
        for rr in range(int(r * 0.5), int(r) + 1):
            tooth = 1.0 + (0.28 if int(a / (360 / teeth / 2)) % 2 == 0 else 0)
            if rr <= r * tooth * 0.95:
                s.px(cx + math.cos(math.radians(a)) * rr, cy + math.sin(math.radians(a)) * rr, c1 if rr > r * 0.6 else c2)
    s.disc(cx, cy, max(1, r * 0.28), (30, 20, 10) if hole else c2)


def plume(s, x, y, ang, length, c_shaft, c1, c2, barbs=9):
    for i in range(length):
        px_, py_ = x + math.cos(ang) * i + math.sin(i * 0.25) * 1.6, y + math.sin(ang) * i - math.sin(i * 0.25) * 1.0
        s.px(px_, py_, c_shaft)
        if i % 2 == 0 and i > 2:
            w = int(4 * math.sin(i / length * math.pi)) + 1
            for k in range(1, w + 1):
                c = c1 if i < length * 0.6 else c2
                s.px(px_ + math.sin(ang) * k, py_ - math.cos(ang) * k, c)
                s.px(px_ - math.sin(ang) * k, py_ + math.cos(ang) * k, c)
    ex, ey = x + math.cos(ang) * length, y + math.sin(ang) * length
    s.disc(ex, ey, 1.5, (255, 240, 150))


def hexagon(s, cx, cy, r, fill, edge):
    pts = [(cx + r * math.cos(math.radians(60 * k + 30)), cy + r * math.sin(math.radians(60 * k + 30))) for k in range(6)]
    s.poly(pts, fill)
    for k in range(6):
        s.line(pts[k][0], pts[k][1], pts[(k + 1) % 6][0], pts[(k + 1) % 6][1], edge)


EEL_HEAD = (84, 24)
SERP = lambda u: (8 + u * 78, 33 + 12 * math.sin(u * math.pi * 2.6 + 0.4))  # noqa: E731


# ================================================================ COLD
def char_frozen(s, g):
    """frozen mid-swim inside a block of ice"""
    tint_all(s, (170, 214, 250), 0.35)

    def ice(ov, d):
        d.rounded_rectangle([2, 5, 92, 56], radius=9, fill=(196, 230, 252, 92), outline=(238, 250, 255, 255))
        d.rounded_rectangle([5, 8, 89, 53], radius=7, outline=(255, 255, 255, 110))
        d.line([(9, 12), (34, 10)], fill=(255, 255, 255, 210))
        d.line([(70, 48), (84, 46)], fill=(255, 255, 255, 190))
        d.line([(60, 6), (56, 16), (63, 23), (58, 31)], fill=(255, 255, 255, 235))
        d.line([(30, 55), (34, 47), (28, 41)], fill=(255, 255, 255, 235))
        for x in range(8, 86, 7):
            d.polygon([(x, 5), (x + 2, 5), (x + 1, 1 + (x % 3))], fill=(240, 252, 255, 255))
        for (x, y) in ((16, 44), (22, 49), (80, 14), (76, 20)):
            d.ellipse([x - 1, y - 1, x + 1, y + 1], outline=(255, 255, 255, 220))

    overlay(s, ice)


def char_aurora(s, g):
    """body of living aurora, trailing ribbons of light"""
    gradmap(s, (6, 34, 44), (40, 200, 150), (220, 255, 235))
    cols = ((90, 255, 180), (90, 220, 255), (220, 110, 255), (120, 255, 160))
    for k in range(4):
        for x in range(0, 19):
            y = 30 + (k - 1.5) * 5.5 + 3.6 * math.sin(x * 0.42 + k * 1.3)
            s.px(x, y, cols[k])
            s.px(x, y + 1, cols[k])
            s.px(x, y - 1, lerp(cols[k], WHITE, 0.4))
            if x % 3 == 0:
                s.glow(x, y, cols[k], 3)
    stars(s, 18, 4)
    s.glow(46, 30, (100, 255, 190), 14)
    big_eye(s, (70, 27), 3, (230, 255, 240), glow_c=(120, 255, 200))


def cod_bellyful(s, g):
    """a see-through belly full of what it swallowed: a fish, a boot, a tin can"""
    for (x, y) in opaque_pts(s):
        if ((x - 46) / 19) ** 2 + ((y - 37) / 6.5) ** 2 <= 1:
            s.tint(x, y, (226, 240, 236), 0.62)
    s.poly([(30, 36), (40, 31), (50, 36), (40, 41)], (130, 156, 184))  # the smaller fish
    s.poly([(29, 36), (24, 31), (24, 41)], (110, 136, 164))
    s.d.ellipse([44, 34, 47, 37], fill=(250, 250, 250, 255))
    s.px(45, 35, DARKP)
    s.poly([(54, 30), (60, 30), (60, 37), (66, 38), (66, 43), (54, 43)], (136, 84, 48))  # a boot
    s.line(54, 30, 60, 30, (190, 140, 90))
    s.d.rectangle([69, 34, 75, 42], fill=(196, 202, 214, 255))  # a tin can
    s.line(69, 37, 75, 37, (110, 120, 140))
    s.line(69, 40, 75, 40, (110, 120, 140))
    for k in range(5):  # fishbones
        s.px(26 + k * 2, 44, (240, 236, 218))
        s.px(26 + k * 2, 43, (240, 236, 218)) if k % 2 else None
    s.disc(66, 27, 4, (236, 226, 150))  # a worried eye
    s.disc(67, 27, 2, DARKP)


def cod_salt(s, g):
    """salted, dried and stiff, hung up on a line"""
    gradmap(s, (120, 102, 66), (206, 186, 140), (252, 246, 224))
    r = random.Random(2)
    for (x, y) in r.sample(opaque_pts(s), 90):
        s.px(x, y, (255, 255, 250))  # salt crystals
    top, bot = edges(s)
    for x in range(26, 70, 5):  # drying cracks
        for y in range(top[x] + 3, bot[x] - 2, 3):
            s.px(x, y, (150, 128, 84))
    s.d.ellipse([5, 28, 9, 32], fill=(0, 0, 0, 0))  # the rope hole in the tail
    for y in range(0, 31):
        s.px(7 + int(1.4 * math.sin(y * 0.5)), y, (214, 184, 120))
        s.px(8 + int(1.4 * math.sin(y * 0.5)), y, (150, 116, 70))
    s.line(2, 0, 14, 0, (110, 80, 50))  # the line it hangs from
    s.d.rectangle([5, 1, 10, 6], fill=(176, 120, 70, 255))  # a wooden peg
    s.line(7, 2, 7, 5, (110, 72, 40))


def ice_shatter(s, g):
    """a fish of glass, broken into drifting shards"""
    base = s.im.copy()
    cell, edge, seeds = voronoi(s, 12, 3)
    r = random.Random(5)
    offs = [(r.randint(-2, 2), r.randint(-2, 2)) for _ in seeds]
    out = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    for (x, y), ci in cell.items():
        c = base.getpixel((x, y))
        if (x, y) in edge:
            c = (240, 252, 255, 255)
        tx, ty = x + offs[ci][0] * 2, y + offs[ci][1]
        if 0 <= tx < CW and 0 <= ty < CH:
            out.putpixel((tx, ty), c)
    _swap_canvas(s, out)
    s.glow(46, 30, (200, 240, 255), 14)


def ice_snowglobe(s, g):
    """a tiny icefish in a snow globe"""
    fish, bb = fresh(s, 0.62)
    s.im.alpha_composite(fish, (22, 18))
    s.d.polygon([(22, 47), (70, 47), (78, 58), (14, 58)], fill=(122, 80, 46, 255))  # wooden base
    s.line(22, 47, 70, 47, (190, 140, 80))
    s.line(16, 56, 76, 56, (226, 176, 70))
    s.d.ellipse([38, 44, 54, 49], fill=(250, 252, 255, 255))  # snow drift

    def glass(ov, d):
        d.ellipse([20, 2, 72, 52], fill=(206, 238, 255, 54), outline=(232, 250, 255, 255))
        for t in range(14):
            ov.putpixel((28 + t, 9 + int(5 * math.sin(t / 4.2))), (255, 255, 255, 255))
        r = random.Random(7)
        for _ in range(26):
            x, y = r.randint(26, 66), r.randint(8, 46)
            if ((x - 46) / 26) ** 2 + ((y - 27) / 25) ** 2 < 1:
                ov.putpixel((x, y), (255, 255, 255, 255))

    overlay(s, glass)


def wolf_wolfhead(s, g):
    """the head is a wolf's"""
    for y in range(CH):
        for x in range(62, CW):
            s.im.putpixel((x, y), (0, 0, 0, 0))
    fur, fur_d, fur_l = (126, 130, 144), (80, 84, 98), (196, 200, 212)
    s.poly([(60, 22), (68, 20), (73, 20), (82, 24), (90, 28), (90, 33), (82, 35), (74, 38), (64, 38), (60, 34)], fur)
    s.poly([(67, 20), (69, 9), (74, 19)], fur_d)
    s.poly([(73, 20), (77, 11), (80, 23)], fur_d)
    s.poly([(68, 19), (70, 12), (72, 19)], (220, 150, 160))
    for k in range(7):
        s.line(62 + k * 3, 24 + k % 2, 62 + k * 3 + 2, 33, fur_d if k % 2 else fur_l)
    s.poly([(80, 28), (91, 29), (91, 33), (82, 33)], fur_l)  # the muzzle
    s.disc(91, 29, 2, DARKP)
    s.line(78, 34, 90, 34, MOUTH)
    for x in range(80, 90, 3):
        s.line(x, 34, x, 37, WHITE)
    s.poly([(72, 24), (77, 24), (75, 27)], (250, 214, 70))  # amber slit eye
    s.line(75, 24, 75, 27, DARKP)
    s.line(70, 22, 78, 23, OL)


def wolf_frostjaw(s, g):
    gradmap(s, (16, 40, 70), (70, 140, 200), (226, 246, 255))
    nx, ny = g["nose"]
    open_mouth(s, nx, ny + 1, 6, (190, 226, 250), fang=True)
    for x in range(nx - 14, nx, 3):  # icicle teeth top and bottom
        s.poly([(x, ny + 1), (x + 2, ny + 1), (x + 1, ny + 6)], (232, 250, 255))
        s.poly([(x, ny + 13), (x + 2, ny + 13), (x + 1, ny + 8)], (232, 250, 255))
    crystals(s, 20, 60, 5, 3, (150, 220, 255))
    big_eye(s, (73, 27), 2, (170, 240, 255), glow_c=(140, 230, 255))


def crystals(s, xa, xb, n, seed, color, edge=(220, 250, 255)):
    av.crystals(s, xa, xb, n, seed, color, edge)


def narwhal_candycane(s, g):
    """the tusk is a candy cane, with a bow"""
    for y in range(CH):
        for x in range(66, CW):
            s.im.putpixel((x, y), (0, 0, 0, 0))
    path = [(66, 30), (74, 29), (82, 27), (88, 24), (91, 19), (88, 15), (83, 17)]
    pts = []
    for (a, b) in zip(path, path[1:]):
        for k in range(10):
            t = k / 10
            pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    for i, (x, y) in enumerate(pts):
        c = (232, 40, 56) if (i // 4) % 2 == 0 else (252, 250, 250)
        s.disc(x, y, 2.2, c)
        s.px(x - 1, y - 2, WHITE) if i % 3 == 0 else None
    s.poly([(64, 26), (70, 22), (70, 26)], (220, 40, 60))  # a bow at the base
    s.poly([(64, 26), (70, 30), (70, 26)], (190, 30, 50))
    s.disc(66, 26, 1.6, (255, 220, 90))


def narwhal_tuskhydra(s, g):
    """a fan of five tusks"""
    for y in range(CH):
        for x in range(66, CW):
            s.im.putpixel((x, y), (0, 0, 0, 0))
    tips = [(95, 10), (95, 20), (95, 30), (95, 40), (95, 50)]
    for k, (tx, ty) in enumerate(tips):
        L = max(abs(tx - 66), abs(ty - 31))
        for i in range(int(L * 1.3)):
            t = i / (L * 1.3)
            x, y = 66 + (tx - 66) * t, 31 + (ty - 31) * t
            c = (250, 248, 232) if (i // 2) % 2 == 0 else (206, 200, 178)
            s.px(x, y, c)
            s.px(x, y + 1, lerp(c, OL, 0.3))
    extra_eyes(s, [(52, 27), (47, 24)], 1, (255, 230, 120), (255, 230, 120))


def gshark_berg(s, g):
    """an iceberg for a dorsal fin - with a penguin on top"""
    top, bot = edges(s)
    s.poly([(30, top[34] + 4), (38, 15), (44, 10), (50, 16), (56, 13), (62, top[60] + 4)], (234, 246, 255))
    s.poly([(44, 10), (50, 16), (46, top[46] + 3)], (150, 200, 232))
    s.poly([(38, 15), (44, 10), (42, 22)], (206, 230, 250))
    s.line(38, 15, 44, 10, WHITE)
    s.line(44, 10, 50, 16, WHITE)
    px_, py_ = 44, 9  # the penguin
    s.d.ellipse([px_ - 2, py_ - 7, px_ + 2, py_], fill=(30, 34, 46, 255))
    s.d.ellipse([px_ - 1, py_ - 5, px_ + 1, py_ - 1], fill=(250, 250, 250, 255))
    s.px(px_ + 2, py_ - 6, (250, 170, 60))
    s.px(px_ - 1, py_ - 6, WHITE)


def gshark_leviathan(s, g):
    gradmap(s, (14, 18, 24), (54, 60, 70), (130, 134, 134))
    r = random.Random(6)
    for _ in range(40):  # whale lice and copepods
        x, y = r.choice(opaque_pts(s))
        s.line(x, y, x + r.randint(-2, 2), y + r.randint(2, 5), (236, 240, 244))
        s.px(x, y, WHITE)
    barnacles(s, 14, 3)
    vein_lines(s, (120, 124, 130), 8, 2, (8, 15))
    for (x, y) in ((74, 28), (66, 31)):
        s.disc(x, y, 3, (10, 14, 24))
        s.disc(x, y, 1.2, (110, 200, 255))
        s.glow(x, y, (110, 200, 255), 7)
    nx, ny = g["nose"]
    open_mouth(s, nx + 1, ny + 3, 6, (110, 116, 120), fang=True)


# ================================================================ ORIENTAL
def gold_coin(s, g):
    """scales are gold coins"""
    gradmap(s, (120, 70, 10), (240, 190, 60), (255, 246, 176))
    for row, y in enumerate(range(22, 40, 4)):
        for x in range(30 + (row % 2) * 3, 70, 6):
            if s.solid(x, y):
                s.disc(x, y, 2.6, (250, 206, 70))
                s.disc(x, y, 1.6, (176, 120, 20))
                s.px(x - 1, y - 1, (255, 246, 176))
    s.glow(46, 30, (255, 220, 100), 12)
    stars(s, 8, 2)


def bubble_eye(s, g):
    def sacs(ov, d):
        for (x, y) in ((64, 38), (70, 36)):
            d.ellipse([x - 6, y - 6, x + 6, y + 6], fill=(190, 226, 250, 90), outline=(226, 246, 255, 255))
            ov.putpixel((x - 3, y - 3), (255, 255, 255, 255))
            ov.putpixel((x - 4, y - 2), (255, 255, 255, 255))
    overlay(s, sacs)
    big_eye(s, (67, 27), 3, (255, 236, 130))


def carp_koinobori(s, g):
    """a koinobori windsock streamer, billowing from its pole"""
    fish, bb = fresh(s)
    r = random.Random(3)
    blue, blue_d, red = (40, 84, 186), (22, 46, 124), (226, 70, 56)
    for x in range(14, 80):  # the cloth tube, widening towards the mouth
        t = (x - 14) / 66
        hh = 4 + 8 * t ** 0.8
        cy = 30 + 3 * math.sin(x * 0.18)
        for y in range(int(cy - hh), int(cy + hh) + 1):
            v = (y - (cy - hh)) / max(1, 2 * hh)
            c = blue_d if v < 0.22 else blue if v < 0.7 else red
            row = int((y - cy) // 3)
            if ((x + row * 3) // 4 + row) % 2 == 0 and 0.22 < v < 0.7:
                c = lerp(c, (240, 246, 255), 0.5)
            s.px(x, y, c)
    s.poly([(14, 27), (4, 20), (8, 30), (3, 40), (14, 33)], red)  # the swallowtail
    s.line(14, 30, 5, 21, blue_d)
    s.line(14, 31, 4, 39, blue_d)
    s.d.ellipse([72, 16, 88, 46], outline=(80, 70, 70, 255))  # the mouth hoop
    s.d.ellipse([75, 20, 86, 42], fill=(34, 24, 40, 255))
    s.disc(66, 24, 4, WHITE)  # painted eye
    s.disc(67, 24, 2.4, DARKP)
    for y in range(0, CH):
        s.px(90, y, (150, 110, 70))
        s.px(91, y, (100, 72, 44))
    s.disc(90, 4, 3, (240, 196, 70))
    for k in range(4):  # a few streamers on the pole
        s.line(90, 8 + k * 2, 94, 12 + k * 2, (226, 70, 56) if k % 2 else (250, 240, 240))


def carp_woodblock(s, g):
    """printed in indigo with Hokusai waves and a red seal"""
    top, bot = edges(s)
    for (x, y) in opaque_pts(s):
        r_, g_, b_, _ = s.get(x, y)
        lum = (0.299 * r_ + 0.587 * g_ + 0.114 * b_) / 255.0
        wave = math.sin(x * 0.32 + 1.6 * math.sin(y * 0.4))
        c = (236, 226, 196) if lum > 0.62 else (46, 86, 156) if wave > -0.2 else (20, 36, 92)
        if lum < 0.22:
            c = (10, 18, 50)
        s.px(x, y, c)
    for cx in (28, 44, 60):  # curling wave crests
        for a in range(200, 340, 8):
            s.px(cx + math.cos(math.radians(a)) * 6, 28 + math.sin(math.radians(a)) * 5, (240, 244, 255))
    s.d.rectangle([72, 36, 77, 41], fill=(210, 40, 40, 255))  # the red artist's seal
    s.px(74, 38, (250, 230, 220))
    s.px(75, 39, (250, 230, 220))


def arowana_jade(s, g):
    """carved jade with gold inlay, on a little plinth"""
    gradmap(s, (12, 56, 42), (66, 164, 116), (214, 250, 226))
    top, bot = edges(s)
    for y in range(24, 38, 3):  # gold inlay along the scale rows
        for x in range(18, 76):
            if s.solid(x, y) and x % 2:
                s.px(x, y, (232, 190, 70))
    vein_lines(s, (236, 252, 240), 6, 5, (6, 12))
    s.d.rectangle([14, 49, 80, 52], fill=(118, 78, 44, 255))  # a carved wooden plinth
    s.d.rectangle([10, 53, 84, 57], fill=(150, 100, 56, 255))
    s.line(14, 49, 80, 49, (206, 150, 90))
    for x in range(14, 80, 8):
        s.line(x, 50, x, 52, (84, 52, 28))
    big_eye(s, (73, 27), 3, (255, 214, 90))


def arowana_phoenix(s, g):
    gradmap(s, (60, 10, 10), (226, 70, 40), (255, 226, 130))
    cols = ((255, 190, 60), (232, 70, 40))
    for k, ang in enumerate((math.pi, math.pi * 1.06, math.pi * 0.94, math.pi * 1.13, math.pi * 0.87)):
        plume(s, 12, 30, ang, 26 - (k % 2) * 3, (255, 214, 120), cols[0], cols[1])
    top, _ = edges(s)
    for k, x in enumerate((34, 44, 54)):  # a crest of fire-feathers
        plume(s, x, top[x], -math.pi / 2 - 0.4, 12, (255, 214, 120), cols[0], cols[1])
    s.glow(46, 30, (255, 160, 60), 14)
    big_eye(s, (73, 27), 3, (255, 240, 130), glow_c=(255, 170, 60))


def dragon_thunder(s, g):
    gradmap(s, (8, 16, 60), (50, 100, 230), (236, 248, 255))
    r = random.Random(4)
    for (cx, cy, rr) in ((24, 5, 8), (40, 4, 10), (56, 5, 9), (70, 6, 7), (48, 8, 9)):  # a storm cloud
        s.disc(cx, cy, rr, (56, 62, 86))
        s.disc(cx - 1, cy - 1, rr - 2, (94, 102, 132))
    for bx in (30, 52, 66):  # lightning bolts
        x, y = bx, 11
        for _ in range(6):
            s.px(x, y, (255, 250, 150))
            x += r.choice([-2, -1, 1, 2])
            y += r.choice([2, 3])
        s.glow(x, y, (255, 250, 150), 6)
    s.glow(46, 30, (110, 170, 255), 14)
    big_eye(s, (70, 29), 3, (255, 250, 150), glow_c=(255, 250, 150))


def dragon_parade(s, g):
    """a New Year dragon-dance costume carried on poles"""
    top, bot = edges(s)
    for (x, y) in opaque_pts(s):
        seg = ((x - 20) // 9) % 2
        s.px(x, y, (206, 36, 40) if seg == 0 else (240, 190, 50))
        if (x - 20) % 9 == 0:
            s.px(x, y, (60, 20, 20))
    for x in range(22, 74, 9):  # fabric flounces along the spine
        s.poly([(x, top.get(x, 22)), (x + 6, top.get(x + 6, 22)), (x + 3, top.get(x + 3, 22) - 5)], (255, 232, 130))
    for x in (28, 46, 64):  # the dancers' poles and hands
        for y in range(bot.get(x, 42), 59):
            s.px(x, y, (110, 74, 44))
            s.px(x + 1, y, (70, 46, 28))
        s.disc(x, 56, 2, (232, 180, 138))
    for k in range(6):  # white beard / mane
        s.line(76 - k, 38 + k, 72 - k * 2, 46 + k, (250, 250, 250))
    s.disc(70, 28, 5, WHITE)  # googly eyes
    s.disc(71, 28, 2.5, DARKP)
    s.disc(60, 24, 3.4, WHITE)
    s.disc(61, 24, 1.6, DARKP)


# ================================================================ VOLCANIC
def crab_forge(s, g):
    """it lives in an anvil, hammering sparks"""
    for y in range(CH):
        for x in range(0, 49):
            s.im.putpixel((x, y), (0, 0, 0, 0))
    iron, iron_l, iron_d = (84, 90, 106), (160, 168, 186), (40, 44, 56)
    s.poly([(2, 16), (46, 16), (42, 25), (14, 25), (6, 21)], iron)
    s.poly([(2, 16), (-2, 20), (8, 22)], iron)
    s.line(4, 16, 44, 16, iron_l)
    s.poly([(14, 25), (34, 25), (30, 41), (18, 41)], iron_d)
    s.poly([(8, 41), (40, 41), (46, 52), (2, 52)], iron)
    s.line(8, 41, 40, 41, iron_l)
    for x in range(8, 40, 3):  # glowing hot spot on the face
        s.px(x, 16, (255, 190, 60))
        s.px(x, 17, (255, 120, 30))
    s.glow(26, 15, (255, 150, 40), 10)
    r = random.Random(8)
    for _ in range(14):
        s.px(r.randint(6, 44), r.randint(2, 15), (255, 220, 100))
    av.cracks(s, (255, 150, 40), 6, 2, glow_color=None)


def crab_ashen(s, g):
    """petrified in ash"""
    gradmap(s, (26, 26, 30), (104, 100, 104), (206, 202, 206))
    cracks(s, (170, 70, 40), 12, 3, glow_color=(255, 100, 40))
    r = random.Random(3)
    pts = opaque_pts(s)
    for _ in range(40):  # drifting ash flakes
        x, y = r.choice(pts)
        s.px(x + r.randint(-3, 3), y - r.randint(2, 8), (150, 148, 150))
    s.glow(30, 34, (255, 110, 40), 8)


def eel_fuse(s, g):
    """a stick of dynamite, fuse lit"""
    gradmap(s, (54, 4, 8), (206, 30, 30), (255, 176, 156))
    for (x, y) in opaque_pts(s):
        if (x // 4) % 3 == 0 and x > 14:
            s.px(x, y, (232, 214, 170) if (y + x) % 4 else (176, 150, 104))  # paper wrapping bands
    hx, hy = EEL_HEAD
    for t in range(0, 14):
        x, y = hx + 2 + t * 0.7, hy - 4 - t * 0.9 + math.sin(t * 0.9) * 1.5
        s.px(x, y, (210, 190, 140))
        s.px(x, y + 1, (130, 110, 80))
    s.glow(hx + 12, hy - 17, (255, 240, 120), 8)
    s.disc(hx + 12, hy - 17, 1.6, (255, 255, 200))
    for k in range(5):
        s.px(hx + 12 + k * 1.5 * math.cos(k * 2.2), hy - 17 - k * 1.5 * math.sin(k * 2.2), (255, 200, 60))


def eel_candle(s, g):
    """a melting candle with a flame on its head"""
    gradmap(s, (120, 100, 66), (236, 220, 174), (255, 252, 232))
    top, bot = edges(s)
    r = random.Random(4)
    for x in range(16, 82, 5):  # drips of wax
        if x in bot:
            ln = r.randint(2, 6)
            for k in range(ln):
                s.px(x, bot[x] + 1 + k, (250, 244, 216))
            s.disc(x, bot[x] + ln + 1, 1, (250, 244, 216))
    hx, hy = EEL_HEAD
    s.line(hx, hy - 4, hx, hy - 7, (40, 30, 30))  # wick
    s.poly([(hx - 3, hy - 7), (hx + 3, hy - 7), (hx, hy - 17)], (255, 170, 40))
    s.poly([(hx - 2, hy - 7), (hx + 2, hy - 7), (hx, hy - 14)], (255, 232, 110))
    s.poly([(hx - 1, hy - 7), (hx + 1, hy - 7), (hx, hy - 11)], (255, 255, 230))
    s.glow(hx, hy - 11, (255, 200, 90), 10)
    s.ell(14, 36, 8, 3, (250, 244, 216))  # a pool of wax at the tail


def sal_lavalamp(s, g):
    """sealed in a glass capsule full of rising wax blobs"""
    r = random.Random(6)

    def capsule(ov, d):
        d.rounded_rectangle([3, 14, 92, 52], radius=14, fill=(255, 150, 60, 52), outline=(255, 226, 190, 255))
        for k in range(10):
            x, y = r.randint(10, 84), r.randint(18, 48)
            rr = r.randint(2, 4)
            d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(255, 120, 40, 150), outline=(255, 200, 100, 220))
        d.line([(12, 18), (40, 17)], fill=(255, 255, 255, 220))

    overlay(s, capsule)
    s.d.rectangle([0, 22, 5, 44], fill=(190, 150, 60, 255))  # brass caps
    s.d.rectangle([90, 22, 95, 44], fill=(190, 150, 60, 255))
    s.line(1, 22, 1, 44, (250, 220, 120))
    s.glow(46, 33, (255, 140, 40), 14)


def sal_charcoal(s, g):
    gradmap(s, (4, 4, 6), (38, 34, 38), (112, 102, 102))
    r = random.Random(2)
    top, bot = edges(s)
    for _ in range(26):  # crumbling, chipped edges
        x = r.randint(10, 82)
        if x in top:
            s.px(x, top[x], (0, 0, 0, 0))
            s.im.putpixel((x, top[x]), (0, 0, 0, 0))
    cracks(s, (255, 120, 30), 10, 5, glow_color=(255, 130, 40))
    specks(s, 40, 3, (176, 168, 166))
    for k in range(8):  # smoke and ash
        s.px(30 + k * 6, 20 - (k % 3) * 2, (120, 116, 120))


def puffer_firework(s, g):
    """a bursting firework"""
    gradmap(s, (20, 10, 50), (120, 40, 190), (250, 200, 255))
    cols = ((255, 90, 70), (255, 214, 90), (110, 190, 255), (160, 255, 150))
    cx, cy = 45, 31
    for k in range(18):
        a = k / 18 * 2 * math.pi
        L = 27 + (k % 3) * 3
        for i in range(19, L):
            s.px(cx + math.cos(a) * i, cy + math.sin(a) * i * 0.95, cols[k % 4])
        s.glow(cx + math.cos(a) * L, cy + math.sin(a) * L * 0.95, cols[k % 4], 3)
    for y in range(46, 59):  # the fuse
        s.px(46 + int(1.6 * math.sin(y * 0.6)), y, (200, 176, 120))
    s.glow(46, 58, (255, 220, 100), 6)


def puffer_marshmallow(s, g):
    """toasted on a stick"""
    gradmap(s, (170, 140, 104), (248, 232, 200), (255, 255, 246))
    for (x, y) in opaque_pts(s):
        d = math.hypot((x - 45) / 19, (y - 31) / 15)
        if d > 0.72 and bayer(x, y) < (d - 0.6):
            s.px(x, y, (160, 96, 40) if d > 0.88 else (206, 150, 84))
    for (x, y) in ((36, 44), (50, 46), (58, 40)):
        s.px(x, y, (110, 60, 24))
    for k in range(18):  # the skewer
        s.px(8 + k * 4.6, 56 - k * 2.5, (150, 100, 56))
        s.px(8 + k * 4.6, 57 - k * 2.5, (96, 62, 32))
    for x in (30, 40):  # melted drip
        s.line(x, 45, x, 49, (250, 240, 216))
        s.disc(x, 50, 1.2, (250, 240, 216))


def ray_arrowhead(s, g):
    """a knapped obsidian arrowhead, bound to a shaft and fletched"""
    gradmap(s, (6, 6, 20), (62, 56, 124), (226, 206, 255))
    r = random.Random(6)
    top, bot = edges(s)
    for x in range(24, 78):  # a glassy sheen along the edges
        s.tint(x, top[x] + 1, (210, 190, 255), 0.7)
        s.tint(x, bot[x] - 1, (210, 190, 255), 0.7)
    for x in range(24, 78, 2):  # flaked, serrated edges
        for y in (top[x], bot[x]):
            if r.random() < 0.5:
                s.im.putpixel((x, y), (0, 0, 0, 0))
    for k in range(10):  # conchoidal flake scars
        x, y = r.randint(30, 70), r.randint(14, 46)
        if s.solid(x, y):
            for a in range(0, 160, 20):
                s.px(x + math.cos(math.radians(a)) * 3, y + math.sin(math.radians(a)) * 3, (120, 110, 170))
    for x in range(0, 24):  # the wooden shaft
        s.px(x, 29 + int(0.6 * math.sin(x)), (150, 104, 60))
        s.px(x, 30 + int(0.6 * math.sin(x)), (96, 66, 36))
    for x in range(18, 26):  # sinew binding
        s.line(x, 27, x, 33, (214, 190, 140) if x % 2 else (150, 124, 84))
    for k, (dy, c) in enumerate(((-5, (240, 240, 236)), (0, (200, 70, 60)), (5, (240, 240, 236)))):  # fletching
        s.poly([(1, 30), (10, 30 + dy), (12, 30 + dy * 0.5)], c)


def ray_shadow(s, g):
    gradmap(s, (2, 2, 8), (12, 8, 26), (60, 40, 92))
    r = random.Random(3)
    top, bot = edges(s)
    for x in range(22, 78):  # the edges dissolve into drifting darkness
        for y in (top[x], bot[x]):
            if r.random() < 0.45:
                s.im.putpixel((x, y), (0, 0, 0, 0))
                s.px(x + r.randint(-3, 3), y + r.randint(-4, 4), (24, 16, 44))
    for (x, y) in ((66, 22), (66, 38)):
        s.ell(x, y, 3.5, 2.4, (240, 240, 255))
        s.glow(x, y, (230, 230, 255), 7)
    for k in range(3):
        av.tentacle(s, 24, 30 + (k - 1) * 4, 14, math.pi + (k - 1) * 0.2, (30, 20, 54), (30, 20, 54), seed=k, amp=1.6, glow=False) if hasattr(av, "tentacle") else tentacle(s, 24, 30 + (k - 1) * 4, 14, math.pi + (k - 1) * 0.2, (30, 20, 54), (60, 40, 92), seed=k, amp=1.6, glow=False)


def serp_chain(s, g):
    """a serpent made of heavy chain links, glowing at the joins"""
    _swap_canvas(s, Image.new("RGBA", (CW, CH), (0, 0, 0, 0)))
    N = 17
    pts = [SERP(i / (N - 1)) for i in range(N)]
    for i in range(N):
        x, y = pts[i]
        nx_, ny_ = pts[min(N - 1, i + 1)]
        px0, py0 = pts[max(0, i - 1)]
        ang = math.atan2(ny_ - py0, nx_ - px0)
        rx, ry = (8.0, 4.6) if i % 2 == 0 else (6.5, 3.2)
        if i == N - 1:
            rx, ry = 10, 7
        for a in range(0, 360, 5):
            ex, ey = math.cos(math.radians(a)) * rx, math.sin(math.radians(a)) * ry
            xx = x + ex * math.cos(ang) - ey * math.sin(ang)
            yy = y + ex * math.sin(ang) + ey * math.cos(ang)
            s.px(xx, yy, (132, 140, 158) if a < 180 else (66, 72, 88))
            s.px(xx + 1, yy, (176, 184, 200) if a < 120 else (66, 72, 88))
        s.glow(x, y, (255, 140, 40), 4)
    hx, hy = pts[-1]
    s.disc(hx, hy, 3, (30, 34, 44))
    s.disc(hx + 1, hy - 1, 1.5, (255, 200, 60))
    s.glow(hx + 1, hy - 1, (255, 150, 40), 6)
    s.line(hx - 4, hy - 7, hx - 7, hy - 14, (200, 196, 190))
    s.line(hx + 2, hy - 7, hx + 3, hy - 14, (200, 196, 190))


def serp_basalt(s, g):
    """a body of hexagonal basalt columns, magma between the stones"""
    _swap_canvas(s, Image.new("RGBA", (CW, CH), (0, 0, 0, 0)))
    N = 60
    for i in range(N):
        x, y = SERP(i / (N - 1))
        r = 3.2 + 3.6 * min(1.0, i / N * 2) + (1.6 if i > N - 4 else 0)
        s.disc(x, y, r + 1, (255, 120, 30))  # magma under the stones
    for i in range(0, N, 2):
        x, y = SERP(i / (N - 1))
        r = 3.0 + 3.4 * min(1.0, i / N * 2) + (1.6 if i > N - 4 else 0)
        hexagon(s, x, y, r, (44, 44, 54) if i % 4 else (62, 62, 74), (255, 150, 40))
    hx, hy = SERP(1.0)
    for k, ox in enumerate((-5, 0, 5)):  # a crown of tall columns
        s.d.rectangle([hx + ox - 1, hy - 14 - (k % 2) * 3, hx + ox + 1, hy - 6], fill=(54, 54, 66, 255))
        s.px(hx + ox, hy - 14 - (k % 2) * 3, (255, 150, 40))
    s.disc(hx, hy, 2, (255, 210, 70))
    s.glow(hx, hy, (255, 150, 40), 8)


# ================================================================ ATLANTIS
def angel_stainedglass(s, g):
    """leaded stained glass"""
    cell, edge, seeds = voronoi(s, 26, 9)
    pal = [(214, 52, 60), (40, 96, 220), (246, 196, 60), (56, 176, 110), (150, 70, 200), (250, 130, 50)]
    for (x, y), ci in cell.items():
        c = pal[ci % len(pal)]
        s.px(x, y, (30, 24, 34) if (x, y) in edge else lerp(c, WHITE, 0.2 if (x + y) % 5 == 0 else 0))
    s.glow(48, 31, (255, 230, 180), 10)
    s.disc(58, 27, 3.4, (255, 250, 220))
    s.disc(59, 27, 1.6, DARKP)


def angel_goldmask(s, g):
    """a golden funeral mask for a face"""
    gradmap(s, (110, 70, 8), (232, 176, 50), (255, 244, 176))
    for (x, y) in opaque_pts(s):
        if x >= 56:
            s.px(x, y, lerp((232, 176, 50), (255, 244, 176), (y % 6) / 8))
    s.d.ellipse([57, 22, 63, 28], fill=(24, 16, 10, 255))  # eye holes
    s.d.ellipse([65, 22, 71, 28], fill=(24, 16, 10, 255))
    s.px(60, 25, (255, 230, 120))
    s.px(68, 25, (255, 230, 120))
    s.poly([(64, 26), (66, 26), (65, 33)], (176, 120, 20))  # nose ridge
    s.line(60, 36, 70, 36, (176, 120, 20))
    s.disc(64, 17, 2.4, (60, 120, 255))  # a sapphire on the brow
    s.px(63, 16, WHITE)
    for k in range(5):
        s.line(54 + k * 4, 14, 54 + k * 4, 10 - (k % 2) * 2, (255, 230, 120))


def nautilus_clockwork(s, g):
    """a brass clockwork shell"""
    gradmap(s, (50, 30, 8), (200, 150, 50), (255, 238, 176))
    for (cx, cy, r, t) in ((32, 28, 13, 12), (52, 38, 8, 8), (24, 46, 6, 7)):
        gear(s, cx, cy, r, t, (214, 168, 66), (150, 108, 36))
        s.px(cx, cy, (255, 238, 176))
    s.d.arc([22, 18, 40, 36], 200, 340, fill=(255, 238, 176, 255))
    s.line(40, 28, 46, 22, (120, 86, 30))
    for (x, y) in ((30, 52), (44, 50), (50, 20)):
        s.disc(x, y, 1.6, (255, 238, 176))
    s.glow(36, 30, (255, 220, 120), 10)


def nautilus_galaxy(s, g):
    """the shell is a spiral galaxy"""
    cx, cy, R = 40, 30, 21
    for (x, y) in opaque_pts(s):
        if math.hypot(x - cx, y - cy) <= R and not (x - cx > 8 and abs(y - cy) < 8 + (x - cx - 8) * 0.4):
            s.px(x, y, (6, 8, 36))
    r = random.Random(3)
    for arm in range(2):
        for i in range(150):
            t = i / 150
            a = arm * math.pi + t * 5.2
            rr = 2 + t * 19
            x, y = cx + math.cos(a) * rr + r.uniform(-1.4, 1.4), cy + math.sin(a) * rr + r.uniform(-1.4, 1.4)
            if s.solid(x, y):
                s.px(x, y, (255, 255, 255) if r.random() < 0.3 else (140, 170, 255) if r.random() < 0.6 else (255, 150, 230))
    s.disc(cx, cy, 3, (255, 240, 200))
    s.glow(cx, cy, (255, 220, 160), 12)
    for (x, y) in opaque_pts(s):
        if x > 56:
            s.tint(x, y, (255, 120, 220), 0.4)  # nebula-coloured tentacles


def clam_treasure(s, g):
    """not a clam: a treasure chest, brimming"""
    s.im = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    s.d = fishlib.ImageDraw.Draw(s.im)
    wood, wood_d, iron = (150, 100, 56), (96, 62, 32), (74, 80, 96)
    s.poly([(18, 36), (74, 36), (78, 56), (14, 56)], wood)  # chest body
    for x in range(20, 76, 7):
        s.line(x, 38, x - 1, 55, wood_d)
    s.d.rectangle([14, 36, 78, 40], fill=iron + (255,))
    s.d.rectangle([14, 52, 78, 56], fill=iron + (255,))
    s.d.rectangle([42, 36, 50, 50], fill=(214, 170, 60, 255))  # lock plate
    s.disc(46, 44, 2, (40, 30, 20))
    s.poly([(18, 36), (74, 36), (70, 8), (24, 4)], wood_d)  # the lid, thrown back
    s.poly([(24, 4), (70, 8), (68, 14), (26, 10)], wood)
    for x in range(30, 66, 8):
        s.line(x, 8, x - 1, 34, (120, 80, 44))
    s.d.rectangle([22, 6, 72, 9], fill=iron + (255,))
    s.ell(46, 34, 28, 6, (255, 200, 60))  # heaped gold
    r = random.Random(2)
    for _ in range(26):
        x, y = r.randint(22, 70), r.randint(29, 36)
        s.disc(x, y, 2, (250, 210, 70))
        s.px(x - 1, y - 1, (255, 250, 190))
    for (x, y, c) in ((30, 30, (220, 50, 70)), (44, 26, (60, 130, 255)), (58, 30, (70, 200, 120)), (50, 31, (255, 250, 255))):
        s.poly([(x - 3, y), (x, y - 4), (x + 3, y), (x, y + 3)], c)
    s.glow(46, 26, (255, 220, 100), 16)


def clam_mimic(s, g):
    """a mimic: teeth, a tongue, an eyeball for a pearl"""
    for (x, y) in opaque_pts(s):
        r_, g_, b_, _ = s.get(x, y)
        s.px(x, y, lerp((r_, g_, b_), (150, 40, 60), 0.5))  # the inside is a dark, wet red
    for x in range(18, 76, 4):  # teeth along both lips
        s.poly([(x, 38), (x + 3, 38), (x + 1.5, 44)], WHITE)
        s.poly([(x + 1, 22), (x + 4, 22), (x + 2.5, 16 + (x % 3))], WHITE)
    s.poly([(30, 38), (60, 38), (66, 54), (22, 54)], (214, 86, 110))  # a long tongue
    s.line(46, 38, 46, 52, (160, 50, 74))
    s.disc(46, 29, 9, WHITE)  # the pearl is an eye
    s.disc(46, 29, 5.5, (60, 200, 150))
    s.disc(46, 29, 3, DARKP)
    s.px(44, 27, WHITE)
    for k in range(8):
        a = k / 8 * 6.28
        s.line(46 + math.cos(a) * 9, 29 + math.sin(a) * 9, 46 + math.cos(a) * 7, 29 + math.sin(a) * 7, (214, 50, 60))
    s.glow(46, 29, (255, 90, 120), 10)


def sea_maple(s, g):
    """its leaves are red maple leaves"""
    gradmap(s, (80, 24, 10), (190, 80, 30), (250, 200, 110))
    r = random.Random(4)
    pts = [(x, y) for (x, y) in opaque_pts(s) if not all(s.solid(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for _ in range(14):
        x, y = r.choice(pts)
        ang = r.uniform(0, 6.28)
        L = r.randint(5, 8)
        cx, cy = x + math.cos(ang) * L, y + math.sin(ang) * L
        c = r.choice([(206, 40, 36), (240, 110, 30), (250, 190, 50)])
        star = []
        for k in range(10):
            rad = L * (0.8 if k % 2 == 0 else 0.4)
            star.append((cx + math.cos(k * math.pi / 5 + ang) * rad, cy + math.sin(k * math.pi / 5 + ang) * rad))
        s.poly(star, c)
        s.line(x, y, cx, cy, lerp(c, OL, 0.4))
    for k in range(5):  # loose leaves drifting down
        x, y = r.randint(10, 80), r.randint(4, 56)
        s.poly([(x - 2, y), (x, y - 2), (x + 2, y), (x, y + 2)], r.choice([(206, 40, 36), (240, 110, 30)]))


def sea_ghostkelp(s, g):
    gradmap(s, (90, 140, 150), (190, 230, 228), (255, 255, 255))
    top, bot = edges(s)
    r = random.Random(5)
    for _ in range(18):  # skeletal, glowing fronds
        x, y = r.choice(opaque_pts(s))
        ang = r.uniform(0, 6.28)
        for i in range(r.randint(5, 9)):
            s.px(x + math.cos(ang) * i, y + math.sin(ang) * i, (170, 255, 240))
        s.glow(x + math.cos(ang) * 6, y + math.sin(ang) * 6, (120, 255, 230), 3)
    ribs = [(x, y) for (x, y) in opaque_pts(s) if y % 4 == 0 and x % 2 == 0]
    for (x, y) in ribs[::3]:
        s.px(x, y, (255, 255, 255))
    s.disc(56, 11, 2.6, (10, 30, 40))
    s.glow(56, 11, (120, 255, 230), 8)
    s.glow(46, 30, (140, 255, 240), 12)


def merman_statue(s, g):
    """a mossy marble statue: broken, with blank eyes"""
    gradmap(s, (106, 112, 128), (200, 206, 218), (255, 255, 255))
    cracks(s, (110, 116, 130), 8, 3, glow_color=None)
    blobs(s, 9, 4, (86, 130, 86), 1, 3)
    for x in range(52, 70):  # the trident arm has broken off, leaving a jagged stump
        for y in range(14, 34):
            if s.solid(x, y) and x > 56 + (y % 4) * 2 - 4:
                s.im.putpixel((x, y), (0, 0, 0, 0))
    for (x, y) in ((35, 10), (41, 10)):  # blank, pupil-less eyes
        s.disc(x, y, 1.6, (236, 240, 248))
    barnacles(s, 6, 5)
    for y in range(16, 59):  # what remains of the shaft
        s.px(64, y, (140, 130, 100))


def merman_drowned(s, g):
    """the Drowned King: bone, barnacles and teal fire"""
    gradmap(s, (28, 40, 38), (96, 128, 118), (206, 226, 214))
    for y in (24, 27, 30, 33):  # ribs showing through the chest
        s.line(31, y, 45, y, (232, 232, 214))
    s.line(38, 22, 38, 35, (232, 232, 214))
    for x in range(26, 44, 2):  # the tail has rotted to bare fishbone
        s.px(x, 50 + (x % 4 == 0) * 1, (236, 236, 220))
    for k in range(5):
        s.line(24 + k * 3, 51, 22 + k * 3, 57, (226, 226, 208))
    s.line(20, 54, 40, 52, (236, 236, 220))
    for (x, y) in ((35, 10), (41, 10)):
        s.disc(x, y, 1.8, (4, 16, 20))
        s.px(x, y, (120, 255, 240))
        s.glow(x, y, (90, 255, 230), 6)
    barnacles(s, 8, 2)
    for y in range(5, 59):
        s.px(64, y, (96, 130, 90))
    for x in (28, 33, 45):  # drifting weed for hair
        tentacle(s, x, 7, 12, 2.3 if x < 38 else 0.9, (40, 100, 70), (80, 160, 110), seed=x, amp=1.4, glow=False)


def mermaid_siren(s, g):
    """a siren: a lamprey's maw, black eyes, hair that writhes"""
    gradmap(s, (30, 40, 70), (130, 150, 190), (226, 236, 250))
    s.disc(38, 14, 4.6, (60, 14, 30))  # the circular, toothed mouth
    for k in range(12):
        a = k / 12 * 6.28
        s.px(38 + math.cos(a) * 4, 14 + math.sin(a) * 4, WHITE)
        s.px(38 + math.cos(a) * 2.6, 14 + math.sin(a) * 2.6, (250, 220, 220))
    for (x, y) in ((35, 10), (41, 10)):
        s.disc(x, y, 1.8, (4, 4, 10))
        s.px(x, y, (200, 255, 255))
    for k, x in enumerate((26, 31, 45, 50)):  # hair as writhing eels
        tentacle(s, x, 8 + (k % 2) * 4, 18, 2.4 + k * 0.25 if x < 38 else 0.7 - (k - 2) * 0.25, (20, 40, 60), (110, 200, 230), seed=k, amp=2.0)
    s.glow(38, 28, (120, 200, 255), 8)


def mermaid_figurehead(s, g):
    """a carved wooden ship's figurehead"""
    gradmap(s, (50, 30, 14), (176, 120, 64), (244, 214, 160))
    r = random.Random(4)
    for _ in range(36):  # wood grain
        x, y = r.choice(opaque_pts(s))
        s.line(x, y, x + 1, y + r.randint(2, 5), (110, 70, 36))
    for (x, y) in ((33, 25), (43, 25)):  # gilded shells
        s.disc(x, y, 3, (240, 196, 70))
    s.d.rectangle([54, 2, 58, 58], fill=(110, 74, 44, 255))  # the ship's prow timber behind her
    s.line(54, 2, 54, 58, (176, 124, 70))
    for y in range(10, 54, 10):  # rope lashings
        s.line(53, y, 59, y + 2, (214, 190, 140))
    barnacles(s, 5, 3)
    for (x, y) in ((35, 10), (41, 10)):
        s.disc(x, y, 1.8, WHITE)
        s.px(x, y, (60, 120, 200))
    for x in (30, 46):  # peeling paint
        s.line(x, 30, x + 2, 36, (236, 230, 220))


# ---------------------------------------------------------------- registry
VARIANTS2 = {
    "arctic-char": [("frozen", "Frozen Char", char_frozen), ("aurora", "Aurora Char", char_aurora)],
    "cod": [("bellyful", "Bellyful Cod", cod_bellyful), ("salt", "Salt Cod", cod_salt)],
    "icefish": [("shatter", "Shattered Icefish", ice_shatter), ("snowglobe", "Snowglobe Icefish", ice_snowglobe)],
    "wolffish": [("wolfhead", "Wolf-Head Wolffish", wolf_wolfhead), ("frostjaw", "Frostjaw Wolffish", wolf_frostjaw)],
    "narwhal": [("candycane", "Candy-Cane Narwhal", narwhal_candycane), ("tuskhydra", "Tusk-Hydra Narwhal", narwhal_tuskhydra)],
    "greenland-shark": [("berg", "Berg Shark", gshark_berg), ("leviathan", "Barnacle Leviathan", gshark_leviathan)],
    "goldfish": [("coin", "Coin Goldfish", gold_coin), ("bubbleeye", "Bubble-Eye Goldfish", bubble_eye)],
    "carp": [("koinobori", "Koinobori Carp", carp_koinobori), ("woodblock", "Woodblock Carp", carp_woodblock)],
    "arowana": [("jade", "Jade Arowana", arowana_jade), ("phoenix", "Phoenix Arowana", arowana_phoenix)],
    "dragon-carp": [("thunder", "Thunder Dragon Carp", dragon_thunder), ("parade", "Parade Dragon", dragon_parade)],
    "cinder-crab": [("forge", "Forge Crab", crab_forge), ("ashen", "Ashen Crab", crab_ashen)],
    "fire-eel": [("fuse", "Fuse Eel", eel_fuse), ("candle", "Candle Eel", eel_candle)],
    "lava-salamander": [("lavalamp", "Lava-Lamp Salamander", sal_lavalamp), ("charcoal", "Charcoal Salamander", sal_charcoal)],
    "pyre-puffer": [("firework", "Firework Puffer", puffer_firework), ("marshmallow", "Marshmallow Puffer", puffer_marshmallow)],
    "obsidian-ray": [("arrowhead", "Arrowhead Ray", ray_arrowhead), ("shadow", "Shadow Ray", ray_shadow)],
    "magma-serpent": [("chain", "Chain Serpent", serp_chain), ("basalt", "Basalt Serpent", serp_basalt)],
    "royal-angelfish": [("stainedglass", "Stained-Glass Angelfish", angel_stainedglass), ("goldmask", "Gilded-Mask Angelfish", angel_goldmask)],
    "nautilus": [("clockwork", "Clockwork Nautilus", nautilus_clockwork), ("galaxy", "Galaxy Nautilus", nautilus_galaxy)],
    "pearl-clam": [("treasure", "Treasure Clam", clam_treasure), ("mimic", "Mimic Clam", clam_mimic)],
    "leafy-sea-dragon": [("maple", "Maple Dragon", sea_maple), ("ghostkelp", "Ghost-Kelp Dragon", sea_ghostkelp)],
    "merman": [("statue", "Statue Merman", merman_statue), ("drowned", "Drowned King", merman_drowned)],
    "mermaid": [("siren", "Siren Mermaid", mermaid_siren), ("figurehead", "Figurehead Mermaid", mermaid_figurehead)],
}

EYE2 = {"arctic-char": (70, 27), "cod": (71, 27), "icefish": (72, 27), "wolffish": (73, 27), "narwhal": (56, 28), "greenland-shark": (74, 27),
        "goldfish": (66, 27), "carp": (72, 27), "arowana": (73, 27), "dragon-carp": (70, 29), "cinder-crab": (58, 28), "fire-eel": (82, 23),
        "lava-salamander": (75, 28), "obsidian-ray": (66, 22), "pyre-puffer": (55, 26), "magma-serpent": (85, 40), "royal-angelfish": (59, 27),
        "nautilus": (61, 28), "pearl-clam": (46, 29), "leafy-sea-dragon": (56, 11), "merman": (38, 10), "mermaid": (38, 10)}


def build(species, fn):
    s = av.load(species)
    top, bot = edges(s)
    g = {"eye": EYE2[species], "nose": nose(s), "xa": min(top), "xb": max(top)}
    fn(s, g)
    return finish(s)


def build_all(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    names = {}
    for species, vs in VARIANTS2.items():
        for vid, name, fn in vs:
            build(species, fn).save(os.path.join(out_dir, f"{species}-{vid}.png"))
            names[f"{species}-{vid}"] = name
    return names


if __name__ == "__main__":
    print(len(build_all(sys.argv[1] if len(sys.argv) > 1 else "aberrant2-out")), "variants written")
