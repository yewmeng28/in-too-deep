#!/usr/bin/env python3
"""Pixel-art assets for every fishing location (480x270 internal resolution, horizon at y=124).

Generated procedurally (same pipeline as the harbour + fish sheets).
Output tree (default src/assets/fishing/):
    shared/   dock, rod, bobber, ripple, splash, gull
    scenes/   <location>-{sky,clouds,far,near,water,shimmer,fog,preview}.png
    fish/     <species-id>.png  (copied from the fish sprite sheets, tilapia drawn here)
Usage: draw_fishing_assets.py [out_dir]
"""
import math
import os
import random
import shutil
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "fish"))
ROOT = os.path.join(HERE, "..", "..")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src", "assets", "fishing")
for d in ("shared", "scenes", "fish"):
    os.makedirs(os.path.join(OUT, d), exist_ok=True)

W, H = 480, 270
HORIZON = 124
WH = H - HORIZON
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def bayer(x, y):
    return (BAYER[y % 4][x % 4] + 0.5) / 16.0


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def banded(img, y0, y1, stops, band=0.3, width=W):
    px = img.load()
    for y in range(y0, y1):
        t = (y - y0) / max(1, y1 - y0 - 1) * (len(stops) - 1)
        i = min(int(t), len(stops) - 2)
        f = min(1.0, max(0.0, ((t - i) - (0.5 - band / 2)) / band))
        for x in range(width):
            px[x, y] = stops[i + 1] if bayer(x, y) < f else stops[i]


def outline(img, col=(30, 22, 28, 255)):
    a = img.load()
    out = img.copy()
    o = out.load()
    for y in range(img.height):
        for x in range(img.width):
            if a[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < img.width and 0 <= ny < img.height and a[nx, ny][3] > 0:
                        o[x, y] = col
                        break
    return out


# ============================================================ shared sprites
def build_shared():
    S = os.path.join(OUT, "shared")
    DW, DH = 156, 46  # a short jetty: it must not hide the fish when it is reeled in
    dock = Image.new("RGBA", (DW, DH), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dock)
    WOOD_L, WOOD_M, WOOD_D = (200, 138, 80), (162, 104, 58), (116, 72, 46)
    dd.polygon([(0, 6), (132, 16), (156, 30), (0, 30)], fill=WOOD_L + (255,))
    for i, y in enumerate((10, 16, 22)):
        dd.line([(0, y), (138 + i * 5, y + 6 + i)], fill=WOOD_M + (255,))
    for x in range(12, 132, 20):
        dd.line([(x, 8 + x // 18), (x - 6, 30)], fill=WOOD_M + (255,))
    dd.polygon([(0, 30), (156, 30), (156, 38), (0, 41)], fill=WOOD_M + (255,))
    dd.line([(0, 30), (156, 30)], fill=(230, 172, 108, 255))
    dd.polygon([(0, 38), (156, 38), (156, 46), (0, 46)], fill=WOOD_D + (255,))
    for x in range(8, 156, 22):
        dd.line([(x, 31), (x, 37)], fill=WOOD_D + (255,))
    dd.rectangle([132, 2, 142, 32], fill=WOOD_M + (255,))
    dd.rectangle([132, 2, 134, 32], fill=WOOD_L + (255,))
    dd.rectangle([140, 2, 142, 32], fill=WOOD_D + (255,))
    dd.ellipse([131, 0, 143, 6], fill=WOOD_L + (255,))
    for k in range(3):
        dd.line([(132, 12 + k * 3), (142, 14 + k * 3)], fill=(218, 188, 124, 255))
    outline(dock, (40, 26, 30, 255)).save(os.path.join(S, "dock.png"))

    rb = Image.new("RGBA", (11, 84), (0, 0, 0, 0))
    d = ImageDraw.Draw(rb)
    cx = 5
    d.rectangle([cx - 2, 60, cx + 2, 83], fill=(86, 52, 36, 255))
    d.rectangle([cx - 2, 60, cx - 2, 83], fill=(122, 80, 52, 255))
    for y in range(62, 82, 4):
        d.line([(cx - 2, y), (cx + 2, y)], fill=(52, 30, 24, 255))
    d.rectangle([cx - 3, 52, cx + 3, 59], fill=(200, 200, 208, 255))
    d.rectangle([cx + 2, 54, cx + 5, 58], fill=(150, 154, 166, 255))
    d.line([(cx + 5, 54), (cx + 5, 58)], fill=(240, 240, 250, 255))
    for y in range(0, 52):
        w = 1 if y < 20 else 2
        d.rectangle([cx - w + 1, y, cx + (1 if w == 2 else 0), y], fill=(214, 168, 90, 255) if y % 12 < 10 else (60, 36, 28, 255))
    for gy in (8, 20, 34, 46):
        d.point((cx + 2, gy), fill=(240, 240, 250, 255))
    outline(rb).save(os.path.join(S, "rod-base.png"))
    rt = Image.new("RGBA", (7, 58), (0, 0, 0, 0))
    d = ImageDraw.Draw(rt)
    for y in range(0, 58):
        d.point((3, y), fill=(222, 178, 96, 255) if y % 14 < 12 else (60, 36, 28, 255))
        if y > 30:
            d.point((2, y), fill=(190, 142, 74, 255))
    for gy in (14, 30, 46):
        d.point((4, gy), fill=(240, 240, 250, 255))
    d.point((3, 0), fill=(255, 90, 80, 255))
    outline(rt).save(os.path.join(S, "rod-tip.png"))

    bob = Image.new("RGBA", (11, 16), (0, 0, 0, 0))
    d = ImageDraw.Draw(bob)
    d.ellipse([1, 4, 9, 13], fill=(250, 250, 246, 255))
    d.pieslice([1, 4, 9, 13], 180, 360, fill=(224, 58, 50, 255))
    d.pieslice([2, 5, 6, 8], 180, 360, fill=(250, 130, 110, 255))
    d.line([(5, 0), (5, 4)], fill=(40, 30, 36, 255))
    d.point((5, 0), fill=(255, 220, 90, 255))
    d.line([(1, 8), (9, 8)], fill=(40, 30, 36, 255))
    outline(bob).save(os.path.join(S, "bobber.png"))

    RF = 6
    rip = Image.new("RGBA", (44 * RF, 20), (0, 0, 0, 0))
    rd = rip.load()
    for f in range(RF):
        t = f / (RF - 1)
        rx, ry = 4 + 17 * t, 1.6 + 6 * t
        a = int(235 * (1 - t) ** 1.3)
        for ang in range(0, 360, 2):
            rd[int(22 + math.cos(math.radians(ang)) * rx) + 44 * f, int(10 + math.sin(math.radians(ang)) * ry)] = (236, 252, 255, a)
    rip.save(os.path.join(S, "ripple.png"))

    SF = 6
    spl = Image.new("RGBA", (36 * SF, 36), (0, 0, 0, 0))
    sd = spl.load()
    rr = random.Random(4)
    drops = [(rr.uniform(-1, 1), rr.uniform(0.6, 1.2)) for _ in range(9)]
    for f in range(SF):
        t = f / (SF - 1)
        for (vx, vy) in drops:
            x = 18 + vx * 14 * t
            y = 30 - (vy * 26 * t - 22 * t * t)
            a = int(255 * (1 - t * 0.7))
            for dx, dy in ((0, 0), (1, 0), (0, 1)) if t < 0.6 else ((0, 0),):
                xx, yy = int(x + dx) + 36 * f, int(y + dy)
                if 0 <= yy < 36:
                    sd[xx, yy] = (240, 252, 255, a)
        rx = 3 + 12 * t
        for ang in range(0, 360, 3):
            sd[int(18 + math.cos(math.radians(ang)) * rx) + 36 * f, int(31 + math.sin(math.radians(ang)) * rx * 0.28)] = (236, 252, 255, int(200 * (1 - t)))
    spl.save(os.path.join(S, "splash.png"))

    # particles: 4 frames of 8x8 – snow, petal, ember, bubble
    pt = Image.new("RGBA", (32, 8), (0, 0, 0, 0))
    pp = pt.load()
    for (x, y) in ((3, 1), (3, 2), (3, 3), (3, 4), (3, 5), (1, 3), (2, 3), (4, 3), (5, 3), (2, 2), (4, 4), (4, 2), (2, 4)):
        pp[x, y] = (255, 255, 255, 255)
    for (x, y, c) in ((11, 2, (255, 196, 214)), (12, 2, (255, 214, 226)), (10, 3, (250, 160, 190)), (11, 3, (255, 190, 210)), (12, 3, (255, 214, 226)),
                      (13, 3, (250, 160, 190)), (11, 4, (244, 140, 174)), (12, 4, (250, 160, 190)), (13, 5, (244, 140, 174))):
        pp[x, y] = (*c, 255)
    for (x, y, c) in ((19, 3, (255, 90, 30)), (20, 3, (255, 150, 40)), (19, 4, (255, 200, 80)), (20, 4, (255, 240, 160)), (18, 4, (255, 90, 30)), (21, 4, (255, 90, 30)), (20, 5, (255, 120, 30))):
        pp[x, y] = (*c, 255)
    for (x, y) in ((27, 1), (28, 1), (26, 2), (29, 2), (25, 3), (30, 3), (25, 4), (30, 4), (26, 5), (29, 5), (27, 6), (28, 6)):
        pp[x, y] = (230, 250, 255, 255)
    pp[27, 2] = (255, 255, 255, 255)
    pt.save(os.path.join(S, "particles.png"))

    # seagull flap cycle: 6 frames of 18x12 (wings up -> down)
    GF = 6
    gull = Image.new("RGBA", (18 * GF, 12), (0, 0, 0, 0))
    gp = gull.load()
    for f in range(GF):
        lift = [4, 2, 0, -2, 0, 2][f]
        ox = 18 * f
        for dx in range(0, 8):
            wy = 6 - int(dx * lift / 8) - (1 if dx > 4 else 0)
            for sx in (-1, 1):
                gp[ox + 9 + sx * dx, max(0, min(11, wy))] = (250, 250, 250, 255)
                if dx > 5:
                    gp[ox + 9 + sx * dx, max(0, min(11, wy + 1))] = (150, 160, 176, 255)
        gp[ox + 9, 6] = (250, 250, 250, 255)
        gp[ox + 9, 7] = (190, 196, 206, 255)
    gull_o = outline(gull, (50, 56, 74, 255))
    gull_o.save(os.path.join(S, "gull.png"))


# ============================================================ scene layers
def cloud_layer(spots, shades):
    img = Image.new("RGBA", (W, 70), (0, 0, 0, 0))
    cp = img.load()
    top, mid, under = shades

    def cloud(cx, cy, s):
        mask = set()
        for ox, oy, r in [(0, 0, 9 * s), (11 * s, 2 * s, 7 * s), (-11 * s, 3 * s, 7 * s), (21 * s, 5 * s, 5 * s), (-20 * s, 6 * s, 5 * s)]:
            for dy in range(-r, r + 1):
                for dx in range(-r, r + 1):
                    if dx * dx + dy * dy <= r * r and cy + oy + dy <= cy + 6 * s:
                        mask.add((cx + ox + dx, cy + oy + dy))
        for (x, y) in mask:
            c = under if (x, y + 2) not in mask else mid if (x, y + 1) not in mask else top
            if 0 <= y < 70:
                cp[x % W, y] = (*c, 255)

    for cx, cy, s in spots:
        cloud(cx, cy, s)
    return img


def ridge(seed, base, amp, color, light, haze, haze_col):
    r = random.Random(seed)
    ph = [r.uniform(0, 6.28) for _ in range(3)]
    img = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    p = img.load()
    for x in range(W):
        y = int(base - amp * (0.55 * math.sin(x / 61 + ph[0]) + 0.3 * math.sin(x / 23 + ph[1]) + 0.15 * math.sin(x / 9 + ph[2])) - amp * 0.4)
        for yy in range(y, HORIZON + 4):
            c = lerp(color, light, 0.45 if yy - y < 2 else 0.0)
            c = lerp(c, haze_col, haze * (1 - min(1, (yy - y) / 40)))
            p[x, yy] = (*c, 255)
    return img


def water_base(stops, seed, hi, lo, reflect=None, foam=False):
    water = Image.new("RGB", (W, WH))
    banded(water, 0, WH, stops, 0.34)
    wp = water.load()
    rw = random.Random(seed)
    if reflect:
        col, strength = reflect
        for xx in range(W):
            for k in range(10):
                if (xx + k * 3) % 5 < 3 and bayer(xx, k) < 0.75 - k * 0.07:
                    wp[xx, k + 1] = lerp(wp[xx, k + 1], col, strength - k * 0.04)
    for y in range(8, WH):
        depth = y / WH
        n = int(3 + depth * 10)
        ln = int(3 + depth * 20)
        for _ in range(n):
            xx = rw.randint(0, W - 1)
            c = hi if rw.random() < 0.65 else lo
            for k in range(rw.randint(ln // 2, ln)):
                if xx + k < W:
                    wp[xx + k, y] = lerp(wp[xx + k, y], c, 0.7)
    if foam:  # whitecaps
        for y in range(20, WH):
            depth = y / WH
            for _ in range(int(depth * 7)):
                xx = rw.randint(0, W - 1)
                for k in range(rw.randint(3, 6 + int(depth * 10))):
                    if xx + k < W:
                        wp[xx + k, y] = (240, 252, 255)
                        if y + 1 < WH and k % 2 == 0:
                            wp[xx + k, y + 1] = (170, 226, 240)
    return water


def shimmer_sheet(seed, color, density=5, extra=None):
    FR = 4
    shim = Image.new("RGBA", (W * FR, WH), (0, 0, 0, 0))
    sp = shim.load()
    rs = random.Random(seed)
    sparks = []
    for y in range(6, WH):
        depth = y / WH
        for _ in range(int(1 + depth * density)):
            sparks.append((rs.randint(0, W - 1), y, int(2 + depth * 14 * rs.random()), rs.randint(0, FR - 1)))
    for f in range(FR):
        for (xx, y, ln, ph) in sparks:
            on = (f + ph) % FR
            if on in (0, 1):
                off = 0 if on == 0 else 1
                for k in range(ln):
                    xp = xx + k + off
                    if xp < W:
                        sp[f * W + xp, y] = (*color, 210 if on == 0 else 130)
        if extra:
            extra(sp, f)
    return shim


def pine_forest(seed, dark, mid, light, ground):
    forest = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    fd = ImageDraw.Draw(forest)
    r = random.Random(seed)
    x = -6
    trees = []
    while x < W + 6:
        trees.append((x, r.randint(16, 34)))
        x += r.randint(5, 11)
    for (tx, h) in sorted(trees, key=lambda t: t[1]):
        base = HORIZON - 1
        for tier in range(4):
            ty = base - h + tier * (h // 4)
            half = 3 + tier * 2 + h // 9
            fd.polygon([(tx, ty - 5 - tier), (tx - half, ty + h // 4), (tx + half, ty + h // 4)], fill=dark + (255,))
            fd.polygon([(tx + 1, ty - 4 - tier), (tx + 1 - half // 2, ty + h // 4 - 1), (tx + half, ty + h // 4)], fill=mid + (255,))
            fd.line([(tx + 1, ty - 3 - tier), (tx + half - 1, ty + h // 4 - 1)], fill=light + (255,))
        fd.rectangle([tx - 1, base - 3, tx, base], fill=(54, 38, 30, 255))
    for xx in range(W):
        for yy in range(HORIZON - 1, HORIZON + 3):
            forest.putpixel((xx, yy), ground[0] + (255,) if yy < HORIZON + 1 else ground[1] + (255,))
    for _ in range(110):
        xx = r.randint(0, W - 1)
        hh = r.randint(3, 8)
        for k in range(hh):
            forest.putpixel((xx, HORIZON + 2 - k), (92, 140, 78, 255) if k < hh - 2 else (214, 196, 120, 255))
    return forest


def composite_preview(name, layers, tint_dock=None, overlay_y=0):
    S = os.path.join(OUT, "shared")
    im = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    im.paste(layers["sky"], (0, 0))
    if "clouds" in layers:
        im.alpha_composite(layers["clouds"], (0, 20))
    for k in ("far", "near"):
        if k in layers:
            im.alpha_composite(layers[k], (0, 0))
    im.paste(layers["water"], (0, HORIZON))
    im.alpha_composite(layers["shimmer"].crop((0, 0, W, WH)), (0, HORIZON))
    if "overlay" in layers:
        im.alpha_composite(layers["overlay"], (0, overlay_y))
    dock = Image.open(os.path.join(S, "dock.png")).convert("RGBA")
    if tint_dock:
        d = dock.load()
        for y in range(dock.height):
            for x in range(dock.width):
                r, g, b, a = d[x, y]
                if a:
                    d[x, y] = (int(r * tint_dock[0]), int(g * tint_dock[1]), int(b * tint_dock[2]), a)
    im.alpha_composite(dock, (0, H - dock.height))
    rb = Image.open(os.path.join(S, "rod-base.png")).convert("RGBA").rotate(-42, expand=True, resample=Image.NEAREST)
    im.alpha_composite(rb, (66 - rb.width // 2 + 14, 266 - rb.height + 2))
    return im.convert("RGB")


def save_layers(loc, layers, tint_dock=None, overlay_y=0):
    S = os.path.join(OUT, "scenes")
    for k, v in layers.items():
        v.save(os.path.join(S, f"{loc}-{k}.png"))
    composite_preview(loc, layers, tint_dock, overlay_y).save(os.path.join(S, f"{loc}-preview.png"))


# ------------------------------------------------------------ 1. Stillwater Lake (day, freshwater)
def stillwater():
    sky = Image.new("RGB", (W, HORIZON + 2))
    banded(sky, 0, HORIZON + 2, [(52, 124, 222), (78, 148, 236), (120, 184, 246), (170, 214, 250), (214, 238, 252)])
    clouds = cloud_layer([(70, 30, 2), (210, 18, 1), (300, 34, 2), (420, 22, 1), (150, 50, 1), (380, 52, 1)],
                         ((255, 255, 255), (226, 238, 254), (176, 192, 236)))
    far = ridge(3, HORIZON - 30, 20, (104, 150, 190), (150, 190, 220), 0.35, (200, 226, 246))
    far.alpha_composite(ridge(9, HORIZON - 14, 16, (66, 124, 128), (112, 168, 150), 0.15, (200, 226, 246)))
    near = pine_forest(21, (24, 74, 64), (40, 104, 78), (92, 156, 96), ((30, 56, 48), (88, 120, 84)))
    water = water_base([(140, 214, 236), (86, 184, 224), (52, 150, 208), (36, 120, 188), (28, 96, 166)], 5,
                       (196, 238, 250), (24, 100, 170), reflect=((28, 80, 84), 0.55))
    save_layers("stillwater", dict(sky=sky, clouds=clouds, far=far, near=near, water=water, shimmer=shimmer_sheet(99, (236, 252, 255))))


# ------------------------------------------------------------ 2. Driftwood Bay (day, open sea)
def driftwood():
    sky = Image.new("RGB", (W, HORIZON + 2))
    banded(sky, 0, HORIZON + 2, [(36, 128, 226), (66, 158, 238), (118, 198, 248), (186, 228, 250), (248, 244, 226)])
    clouds = cloud_layer([(60, 26, 2), (190, 14, 2), (330, 30, 1), (430, 18, 2), (260, 52, 1)], ((255, 255, 255), (232, 240, 252), (186, 200, 232)))
    far = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    fd = ImageDraw.Draw(far)
    HAZE, HAZE_L, GRN = (116, 160, 176), (150, 190, 200), (74, 132, 108)
    fd.polygon([(280, HORIZON), (300, 108), (330, 100), (372, 96), (410, 102), (450, 114), (476, HORIZON)], fill=HAZE + (255,))
    fd.polygon([(300, 108), (330, 100), (372, 96), (410, 102), (440, 110), (400, 106), (340, 106)], fill=GRN + (255,))
    fd.polygon([(330, 100), (372, 96), (410, 102), (400, 103), (350, 101)], fill=(110, 168, 120, 255))
    lx = 372  # lighthouse on the island
    for y in range(76, 98):
        half = 2 + (y - 76) // 11
        c = (214, 60, 52) if ((y - 78) // 5) % 2 == 0 else (250, 250, 246)
        fd.line([(lx - half, y), (lx + half, y)], fill=c + (255,))
    fd.rectangle([lx - 3, 71, lx + 3, 75], fill=(255, 236, 160, 255))
    fd.polygon([(lx - 4, 70), (lx + 4, 70), (lx, 64)], fill=(214, 60, 52, 255))
    fd.polygon([(24, HORIZON), (42, 98), (68, 84), (96, 92), (110, HORIZON)], fill=HAZE + (255,))  # sea arch
    fd.polygon([(42, 98), (68, 84), (96, 92), (90, 94), (66, 90)], fill=HAZE_L + (255,))
    fd.ellipse([56, 104, 84, 130], fill=(0, 0, 0, 0))
    fp = far.load()
    for y in range(100, HORIZON + 4):
        for x in range(56, 85):
            if ((x - 70) / 14) ** 2 + ((y - 124) / 20) ** 2 <= 1:
                fp[x, y] = (0, 0, 0, 0)
    fd.polygon([(206, 122), (222, 122), (219, 125), (209, 125)], fill=(70, 60, 74, 255))  # sailboat
    fd.polygon([(213, 104), (213, 120), (204, 120)], fill=(250, 250, 244, 255))
    fd.polygon([(215, 108), (215, 120), (221, 120)], fill=(236, 226, 206, 255))
    near = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    water = water_base([(168, 232, 238), (96, 208, 228), (46, 170, 216), (30, 132, 196), (24, 104, 172)], 15,
                       (210, 246, 252), (20, 104, 176), reflect=((60, 120, 120), 0.35), foam=True)
    save_layers("driftwood", dict(sky=sky, clouds=clouds, far=far, near=near, water=water, shimmer=shimmer_sheet(41, (240, 254, 255), 6)))


# ------------------------------------------------------------ 3. Mistveil Marsh (dawn, mist)
def mistveil():
    sky = Image.new("RGB", (W, HORIZON + 2))
    banded(sky, 0, HORIZON + 2, [(86, 80, 148), (150, 100, 160), (228, 132, 152), (250, 182, 142), (254, 226, 178)], 0.4)
    sp = sky.load()
    sx, sy = 322, HORIZON - 6
    for y in range(HORIZON + 2):  # rising sun + soft glow
        for x in range(W):
            d = math.hypot(x - sx, (y - sy) * 1.15)
            if d < 16:
                sp[x, y] = (255, 244, 196)
            elif d < 52 and bayer(x, y) < (1 - (d - 16) / 36) * 0.55:
                sp[x, y] = lerp(sp[x, y], (255, 226, 170), 0.7)
    clouds = cloud_layer([(90, 22, 2), (250, 12, 1), (400, 28, 2), (170, 46, 1)], ((255, 226, 214), (242, 190, 190), (178, 132, 168)))
    far = ridge(5, HORIZON - 18, 14, (130, 106, 156), (176, 140, 172), 0.55, (246, 196, 176))
    far.alpha_composite(ridge(12, HORIZON - 8, 10, (92, 100, 124), (140, 130, 146), 0.4, (240, 190, 176)))
    near = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    nd = ImageDraw.Draw(near)
    r = random.Random(33)
    TRUNK, LEAF, LEAF2, MOSS = (40, 36, 44), (36, 62, 64), (58, 94, 82), (126, 150, 128)
    for cx in list(range(10, W, r.randint(46, 70))) + [r.randint(60, 420)]:
        h = r.randint(48, 78)
        base = HORIZON
        nd.polygon([(cx - 5, base), (cx - 2, base - h), (cx + 2, base - h), (cx + 5, base)], fill=TRUNK + (255,))
        for k in range(7):  # canopy blobs
            bx = cx + r.randint(-18, 18)
            by = base - h + r.randint(-6, 8)
            rr = r.randint(8, 14)
            nd.ellipse([bx - rr, by - rr // 2, bx + rr, by + rr // 2 + 4], fill=LEAF + (255,))
            nd.ellipse([bx - rr + 2, by - rr // 2, bx + rr - 4, by + rr // 2], fill=LEAF2 + (255,))
        for k in range(16):  # hanging moss
            mx = cx + r.randint(-20, 20)
            my = base - h + r.randint(2, 8)
            ln = r.randint(8, 24)
            for j in range(ln):
                near.putpixel((max(0, min(W - 1, mx + (1 if j % 6 > 2 else 0))), my + j), MOSS + (255,) if j % 4 else LEAF2 + (255,))
    for xx in range(W):
        for yy in range(HORIZON - 1, HORIZON + 3):
            near.putpixel((xx, yy), (40, 52, 54, 255) if yy < HORIZON + 1 else (86, 98, 74, 255))
    for _ in range(150):  # reeds + cattails
        xx = r.randint(0, W - 1)
        hh = r.randint(5, 14)
        for k in range(hh):
            near.putpixel((xx, HORIZON + 2 - k), (80, 110, 78, 255) if k < hh - 2 else (120, 80, 56, 255))
    fog = Image.new("RGBA", (W, 64), (0, 0, 0, 0))
    fp = fog.load()
    for y in range(64):
        for x in range(W):
            band = (1 - abs(y - 34) / 34) ** 1.4
            n = 0.5 + 0.5 * math.sin(2 * math.pi * 3 * x / W + y * 0.12) * math.cos(2 * math.pi * 5 * x / W + 1.3)
            p = band * (0.35 + 0.5 * n)
            if bayer(x, y) < p * 0.7:
                fp[x, y] = (255, 240, 236, 110)
    water = water_base([(206, 138, 134), (132, 120, 122), (84, 114, 112), (58, 98, 98), (42, 80, 84)], 27,
                       (250, 206, 180), (30, 62, 68), reflect=((58, 56, 66), 0.6))
    wp = water.load()
    rl = random.Random(7)
    for _ in range(34):  # lily pads
        lx, ly = rl.randint(10, W - 10), rl.randint(14, WH - 8)
        rx = 2 + int(ly / WH * 6)
        for dy in range(-1, 2):
            for dx in range(-rx, rx + 1):
                if (dx / rx) ** 2 + (dy / 1.4) ** 2 <= 1 and 0 <= lx + dx < W:
                    wp[lx + dx, ly + dy] = (64, 120, 78) if dy < 1 else (40, 84, 58)
        if rl.random() < 0.4:
            wp[lx, ly - 1] = (250, 170, 200)
    save_layers("mistveil", dict(sky=sky, clouds=clouds, far=far, near=near, water=water, overlay=fog,
                                 shimmer=shimmer_sheet(63, (255, 232, 204), 4)), tint_dock=(0.92, 0.84, 0.86), overlay_y=HORIZON - 44)


# ------------------------------------------------------------ 4. The Trench (night, deep sea)
def trench():
    sky = Image.new("RGB", (W, HORIZON + 2))
    banded(sky, 0, HORIZON + 2, [(5, 8, 30), (9, 16, 52), (16, 28, 80), (28, 46, 108), (50, 74, 136)])
    sp = sky.load()
    r = random.Random(8)
    for _ in range(170):  # stars
        x, y = r.randint(0, W - 1), r.randint(0, HORIZON - 20)
        b = r.random()
        sp[x, y] = (255, 255, 255) if b > 0.7 else (176, 196, 236) if b > 0.3 else (110, 130, 190)
        if b > 0.93:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if 0 <= x + dx < W and 0 <= y + dy < HORIZON:
                    sp[x + dx, y + dy] = (150, 170, 226)
    mx, my = 372, 44  # moon
    for y in range(HORIZON + 2):
        for x in range(W):
            d = math.hypot(x - mx, y - my)
            if d < 15:
                c = (250, 248, 228)
                if math.hypot(x - mx + 5, y - my - 3) < 4 or math.hypot(x - mx - 4, y - my + 5) < 3 or math.hypot(x - mx - 6, y - my - 4) < 2.5:
                    c = (216, 214, 196)
                sp[x, y] = c
            elif d < 44 and bayer(x, y) < (1 - (d - 15) / 29) * 0.5:
                sp[x, y] = lerp(sp[x, y], (150, 170, 230), 0.55)
    clouds = cloud_layer([(120, 30, 2), (330, 24, 1), (60, 50, 1)], ((60, 74, 130), (40, 54, 104), (24, 34, 78)))
    far = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    fd = ImageDraw.Draw(far)
    fd.polygon([(14, HORIZON), (30, 108), (52, 98), (80, 104), (112, 114), (132, HORIZON)], fill=(14, 20, 46, 255))
    fd.polygon([(30, 108), (52, 98), (80, 104), (70, 104), (46, 104)], fill=(26, 36, 70, 255))
    for wx, wy in ((52, 112), (60, 114)):
        fd.rectangle([wx, wy, wx + 1, wy + 1], fill=(255, 214, 120, 255))
    fd.polygon([(280, HORIZON), (296, 119), (336, 119), (346, HORIZON)], fill=(12, 16, 38, 255))  # ship
    fd.rectangle([314, 96, 315, 119], fill=(12, 16, 38, 255))
    fd.polygon([(316, 98), (316, 116), (330, 116)], fill=(18, 24, 50, 255))
    fd.rectangle([304, 114, 305, 115], fill=(255, 214, 120, 255))
    near = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    water = water_base([(36, 62, 118), (22, 44, 92), (14, 30, 70), (9, 20, 52), (6, 13, 36)], 91,
                       (110, 140, 210), (4, 10, 30), reflect=((8, 14, 40), 0.5))
    wp = water.load()
    rm = random.Random(4)
    for y in range(2, WH):  # moon path
        w = int(3 + y * 0.16)
        for _ in range(int(2 + y * 0.05)):
            x = 372 + rm.randint(-w, w)
            ln = rm.randint(2, 4 + y // 14)
            for k in range(ln):
                if 0 <= x + k < W:
                    wp[x + k, y] = lerp(wp[x + k, y], (232, 238, 255), 0.75 - abs(x - 372) / (w * 2.2))

    def glow(spx, f):  # faint bioluminescent flicker in the dark water
        rg = random.Random(200 + f)
        for _ in range(10):
            x, y = rg.randint(0, W - 1), rg.randint(30, WH - 4)
            spx[f * W + x, y] = (60, 255, 214, 150)
            if x + 1 < W:
                spx[f * W + x + 1, y] = (60, 255, 214, 80)

    save_layers("trench", dict(sky=sky, clouds=clouds, far=far, near=near, water=water,
                               shimmer=shimmer_sheet(17, (190, 210, 255), 4, extra=glow)), tint_dock=(0.55, 0.6, 0.85))



# ------------------------------------------------------------ 5. Frostbite Fjord (cold, aurora)
def frostbite():
    sky = Image.new("RGB", (W, HORIZON + 2))
    banded(sky, 0, HORIZON + 2, [(8, 14, 44), (14, 34, 80), (32, 72, 122), (96, 128, 168), (184, 200, 222)])
    sp = sky.load()
    r = random.Random(12)
    for _ in range(120):
        x, y = r.randint(0, W - 1), r.randint(0, 80)
        sp[x, y] = (255, 255, 255) if r.random() > 0.6 else (176, 200, 236)
    clouds = cloud_layer([(100, 40, 1), (330, 52, 1)], ((220, 236, 252), (176, 200, 232), (120, 150, 200)))

    def snowy_ridge(seed, base, amp, col, cap_h):
        img = ridge(seed, base, amp, col, lerp(col, (255, 255, 255), 0.4), 0.3, (200, 220, 246))
        p = img.load()
        for x in range(W):
            for y in range(HORIZON + 4):
                if p[x, y][3]:
                    k = 0
                    while y + k < HORIZON + 4 and p[x, y + k][3] and k < cap_h + (x * 7 % 5):
                        p[x, y + k] = (*lerp((238, 246, 255), (176, 200, 232), k / (cap_h + 4)), 255)
                        k += 1
                    break
        return img

    far = snowy_ridge(7, HORIZON - 34, 34, (80, 104, 150), 9)
    far.alpha_composite(snowy_ridge(15, HORIZON - 16, 20, (58, 82, 128), 6))
    near = pine_forest(31, (18, 44, 62), (46, 88, 112), (228, 242, 255), ((214, 228, 244), (176, 200, 226)))
    nd = ImageDraw.Draw(near)
    for (bx, bw, bh) in ((318, 70, 38), (404, 56, 26)):  # icebergs
        pts = [(bx, HORIZON), (bx + 10, HORIZON - bh + 14), (bx + bw * 0.35, HORIZON - bh), (bx + bw * 0.6, HORIZON - bh + 8), (bx + bw * 0.8, HORIZON - bh + 16), (bx + bw, HORIZON)]
        nd.polygon(pts, fill=(226, 242, 255, 255))
        nd.polygon([(bx + bw * 0.35, HORIZON - bh), (bx + bw * 0.6, HORIZON - bh + 8), (bx + bw * 0.45, HORIZON)], fill=(150, 196, 232, 255))
        nd.line([(bx + bw * 0.35, HORIZON - bh), (bx + 10, HORIZON - bh + 14)], fill=(255, 255, 255, 255))
    for x in range(W):
        for y in range(HORIZON - 1, HORIZON + 3):
            if near.getpixel((x, y))[3] == 0 or y >= HORIZON:
                near.putpixel((x, y), (206, 224, 244, 255) if y < HORIZON + 1 else (160, 190, 220, 255))
    aur = Image.new("RGBA", (W, 110), (0, 0, 0, 0))
    ap = aur.load()
    for x in range(W):
        for k, (phase, col) in enumerate(((0.0, (70, 255, 170)), (2.1, (80, 220, 255)), (4.0, (210, 90, 255)))):
            cx = 30 + 38 * math.sin(2 * math.pi * 2 * x / W + phase) + 14 * math.sin(2 * math.pi * 5 * x / W + phase * 2) + k * 8
            inten = 0.5 + 0.5 * math.sin(2 * math.pi * 3 * x / W + phase * 1.7)
            for y in range(110):
                d = (y - cx) / (16 + 10 * inten)
                if -1 < d < 2.2:
                    a = (1 - abs(d - 0.2) / 2.0) * inten * (1.0 - y / 140)
                    if a > 0 and bayer(x, y) < a * 0.9 and ap[x, y][3] == 0:
                        ap[x, y] = (*col, 150)
    water = water_base([(184, 212, 228), (116, 168, 200), (66, 124, 164), (42, 92, 134), (28, 66, 104)], 41, (232, 248, 255), (24, 70, 120), reflect=((60, 96, 130), 0.5))
    wp = water.load()
    rf = random.Random(6)
    for _ in range(26):  # drifting ice floes, bigger and lower nearer the viewer
        fy = rf.randint(10, WH - 14)
        fx = rf.randint(6, W - 40)
        fw = int(10 + fy / WH * 40)
        fh = max(2, int(2 + fy / WH * 5))
        for dy in range(fh):
            for dx in range(fw - dy):
                x = fx + dx + dy // 2
                if 0 <= x < W:
                    wp[x, fy + dy] = (240, 250, 255) if dy == 0 else (186, 216, 238) if dy < fh - 1 else (110, 150, 190)
    save_layers("frostbite", dict(sky=sky, clouds=clouds, far=far, near=near, water=water, overlay=aur, shimmer=shimmer_sheet(72, (236, 250, 255), 5)),
                tint_dock=(0.86, 0.92, 1.0), overlay_y=6)


# ------------------------------------------------------------ 6. Jade Lantern Lagoon (oriental garden)
def jadelotus():
    sky = Image.new("RGB", (W, HORIZON + 2))
    banded(sky, 0, HORIZON + 2, [(66, 56, 128), (156, 88, 150), (240, 138, 122), (252, 188, 122), (254, 228, 172)], 0.4)
    sp = sky.load()
    sx, sy = 150, HORIZON - 12
    for y in range(HORIZON + 2):
        for x in range(W):
            d = math.hypot(x - sx, (y - sy) * 1.1)
            if d < 17:
                sp[x, y] = (255, 246, 200)
            elif d < 56 and bayer(x, y) < (1 - (d - 17) / 39) * 0.5:
                sp[x, y] = lerp(sp[x, y], (255, 220, 160), 0.65)
    clouds = cloud_layer([(70, 22, 2), (280, 14, 2), (410, 34, 1)], ((255, 226, 214), (244, 188, 190), (170, 120, 170)))
    far = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    fd = ImageDraw.Draw(far)
    r = random.Random(14)
    for (cx_, h, w, col) in ((60, 62, 46, (136, 124, 170)), (130, 78, 52, (120, 110, 160)), (230, 90, 56, (130, 120, 166)), (330, 70, 50, (122, 112, 160)), (420, 84, 54, (136, 124, 170)), (470, 56, 40, (150, 136, 176))):
        for y in range(HORIZON - h, HORIZON + 1):  # karst towers: steep, rounded tops
            t = (y - (HORIZON - h)) / h
            half = w / 2 * (0.25 + 0.75 * math.sin(min(1, t * 1.15) * math.pi / 2) ** 0.6)
            for x in range(int(cx_ - half), int(cx_ + half) + 1):
                if 0 <= x < W:
                    c = lerp(col, (236, 190, 190), 0.35 * (1 - t))
                    far.putpixel((x, y), (*lerp(c, (200, 170, 190), 0.25 * t), 255))
        for k in range(10):
            xx = cx_ + r.randint(-8, 8)
            for y in range(HORIZON - h + 6 + k * 3, HORIZON - h + 14 + k * 3):
                if 0 <= xx < W and far.getpixel((xx, y))[3]:
                    far.putpixel((xx, y), (96, 140, 110, 255))
    px_, py_ = 330, HORIZON - 72  # a pagoda on a peak
    for t in range(4):
        w = 14 - t * 2
        fd.rectangle([px_ - w // 2 + 1, py_ - t * 7 - 5, px_ + w // 2 - 1, py_ - t * 7], fill=(150, 56, 56, 255))
        fd.polygon([(px_ - w // 2 - 3, py_ - t * 7 - 5), (px_ + w // 2 + 3, py_ - t * 7 - 5), (px_ + w // 2 - 1, py_ - t * 7 - 8), (px_ - w // 2 + 1, py_ - t * 7 - 8)], fill=(70, 50, 70, 255))
    fd.line([(px_, py_ - 29), (px_, py_ - 35)], fill=(70, 50, 70, 255))
    near = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    nd = ImageDraw.Draw(near)
    TG = (214, 58, 52, 255)  # torii gate standing in the lagoon
    tx = 252
    nd.rectangle([tx - 22, HORIZON - 44, tx - 17, HORIZON + 1], fill=TG)
    nd.rectangle([tx + 17, HORIZON - 44, tx + 22, HORIZON + 1], fill=TG)
    nd.polygon([(tx - 30, HORIZON - 52), (tx + 30, HORIZON - 52), (tx + 24, HORIZON - 44), (tx - 24, HORIZON - 44)], fill=(30, 26, 36, 255))
    nd.rectangle([tx - 25, HORIZON - 54, tx + 25, HORIZON - 50], fill=TG)
    nd.rectangle([tx - 20, HORIZON - 38, tx + 20, HORIZON - 34], fill=TG)
    nd.line([(tx - 22, HORIZON - 44), (tx - 22, HORIZON)], fill=(250, 130, 110, 255))
    for (cx_, sc) in ((26, 1.2), (96, 0.9), (400, 1.1), (462, 1.25)):  # cherry trees
        trunk_h = int(28 * sc)
        nd.polygon([(cx_ - 3, HORIZON), (cx_ - 1, HORIZON - trunk_h), (cx_ + 2, HORIZON - trunk_h), (cx_ + 4, HORIZON)], fill=(64, 42, 46, 255))
        for _ in range(12):
            bx = cx_ + r.randint(-int(22 * sc), int(22 * sc))
            by = HORIZON - trunk_h - r.randint(-6, 12)
            rr = r.randint(int(7 * sc), int(13 * sc))
            nd.ellipse([bx - rr, by - rr // 2, bx + rr, by + rr // 2 + 4], fill=r.choice([(250, 170, 200, 255), (244, 140, 180, 255), (255, 200, 218, 255)]))
    for lx in (150, 340):  # stone lanterns
        nd.rectangle([lx - 1, HORIZON - 10, lx + 1, HORIZON], fill=(150, 150, 160, 255))
        nd.rectangle([lx - 4, HORIZON - 16, lx + 4, HORIZON - 10], fill=(180, 180, 190, 255))
        nd.rectangle([lx - 2, HORIZON - 14, lx + 2, HORIZON - 11], fill=(255, 210, 110, 255))
        nd.polygon([(lx - 6, HORIZON - 16), (lx + 6, HORIZON - 16), (lx, HORIZON - 22)], fill=(130, 130, 144, 255))
    for xx in range(W):
        for yy in range(HORIZON - 1, HORIZON + 3):
            near.putpixel((xx, yy), (70, 66, 80, 255) if yy < HORIZON + 1 else (110, 120, 96, 255))
    water = water_base([(246, 198, 160), (160, 188, 160), (78, 160, 150), (44, 126, 130), (30, 98, 108)], 55, (255, 226, 190), (30, 90, 100), reflect=((120, 60, 64), 0.5))
    wp = water.load()
    rl = random.Random(9)
    for ty in range(2, 22):  # reflection of the torii gate
        for dx in range(-22, 23):
            if (abs(dx) in range(17, 23) or ty in (2, 3, 4, 14, 15)) and bayer(252 + dx, ty) < 0.7 - ty * 0.025:
                wp[252 + dx, ty] = lerp(wp[252 + dx, ty], (196, 60, 60), 0.6)
    for _ in range(40):  # lotus pads and flowers
        lx, ly = rl.randint(10, W - 10), rl.randint(16, WH - 6)
        rx = 2 + int(ly / WH * 7)
        for dy in range(-1, 2):
            for dx in range(-rx, rx + 1):
                if (dx / rx) ** 2 + (dy / 1.4) ** 2 <= 1 and 0 <= lx + dx < W:
                    wp[lx + dx, ly + dy] = (50, 130, 84) if dy < 1 else (30, 94, 66)
        if rl.random() < 0.5:
            for (ax, ay) in ((0, -2), (-1, -1), (1, -1), (0, -1)):
                wp[lx + ax, ly + ay] = (252, 170, 206) if ay == -2 else (255, 214, 232)
    save_layers("jadelotus", dict(sky=sky, clouds=clouds, far=far, near=near, water=water, shimmer=shimmer_sheet(81, (255, 236, 196), 5)), tint_dock=(0.78, 0.5, 0.46))


# ------------------------------------------------------------ 7. Cinder Caldera (volcanic)
def cinder():
    sky = Image.new("RGB", (W, HORIZON + 2))
    banded(sky, 0, HORIZON + 2, [(20, 4, 8), (56, 10, 14), (118, 26, 20), (202, 72, 30), (252, 152, 62)])
    clouds = cloud_layer([(80, 30, 2), (230, 16, 2), (380, 34, 2), (170, 52, 1)], ((86, 56, 60), (58, 36, 42), (30, 18, 24)))
    far = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    fd = ImageDraw.Draw(far)
    cone = [(190, HORIZON), (260, 66), (306, 44), (332, 38), (352, 44), (378, 50), (430, 82), (480, HORIZON)]
    fd.polygon(cone, fill=(40, 22, 28, 255))
    fd.polygon([(306, 44), (332, 38), (352, 44), (346, 52), (322, 50)], fill=(70, 34, 30, 255))
    fd.polygon([(318, 40), (336, 36), (346, 44), (330, 46)], fill=(255, 150, 40, 255))  # the glowing crater
    fd.line([(322, 40), (342, 42)], fill=(255, 230, 120, 255))
    r = random.Random(3)
    for (sx, ex_, ey) in ((326, 300, HORIZON - 2), (338, 360, HORIZON - 4), (346, 410, HORIZON - 1), (330, 262, HORIZON - 3)):  # lava streams
        x, y = sx, 46
        for i in range(70):
            t = i / 70
            x = sx + (ex_ - sx) * t + math.sin(i * 0.5) * 3
            y = 46 + (ey - 46) * t if False else 46 + (HORIZON - 46) * t ** 0.85
            far.putpixel((int(x), int(y)), (255, 170, 50, 255)) if 0 <= int(x) < W else None
            if i % 2 == 0 and 0 <= int(x) + 1 < W:
                far.putpixel((int(x) + 1, int(y)), (255, 110, 30, 255))
    fd.polygon([(20, HORIZON), (60, 92), (96, 78), (140, 100), (170, HORIZON)], fill=(32, 18, 24, 255))  # a second, smaller cone
    near = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    nd = ImageDraw.Draw(near)
    for _ in range(36):  # black basalt columns along the shore
        bx = r.randint(0, W)
        bh = r.randint(8, 34)
        bw = r.randint(4, 9)
        nd.polygon([(bx, HORIZON), (bx, HORIZON - bh), (bx + bw // 2, HORIZON - bh - 3), (bx + bw, HORIZON - bh + 2), (bx + bw, HORIZON)], fill=(22, 14, 20, 255))
        nd.line([(bx + bw, HORIZON - bh + 2), (bx + bw, HORIZON)], fill=(60, 30, 30, 255))
        nd.line([(bx, HORIZON - bh), (bx + bw // 2, HORIZON - bh - 3)], fill=(84, 44, 40, 255))
    for xx in range(W):
        for yy in range(HORIZON - 1, HORIZON + 3):
            near.putpixel((xx, yy), (24, 14, 20, 255) if yy < HORIZON + 1 else (150, 50, 20, 255))
    for _ in range(70):  # glowing cracks
        cx_ = r.randint(0, W - 1)
        for k in range(r.randint(2, 7)):
            if near.getpixel((cx_, HORIZON - 1 - k))[3]:
                near.putpixel((cx_, HORIZON - 1 - k), (255, 130, 30, 255))
    smoke = Image.new("RGBA", (W, 90), (0, 0, 0, 0))
    sm = smoke.load()
    for y in range(90):
        for x in range(W):
            n = 0.5 + 0.5 * math.sin(2 * math.pi * 3 * x / W + y * 0.11) * math.cos(2 * math.pi * 6 * x / W + 0.8)
            p = (1 - abs(y - 40) / 50) ** 1.3 * (0.3 + 0.55 * n)
            if p > 0 and bayer(x, y) < p * 0.7:
                sm[x, y] = (30, 20, 24, 150)
    water = water_base([(140, 48, 24), (84, 22, 20), (50, 14, 20), (32, 10, 18), (20, 6, 14)], 61, (255, 150, 60), (10, 4, 10), reflect=((255, 110, 30), 0.6))
    wp = water.load()
    rg = random.Random(2)
    for y in range(2, WH):  # the volcano's reflection: a ragged orange column
        w = int(6 + y * 0.18)
        for _ in range(int(3 + y * 0.06)):
            x = 340 + rg.randint(-w, w)
            ln = rg.randint(2, 4 + y // 14)
            for k in range(ln):
                if 0 <= x + k < W:
                    wp[x + k, y] = lerp(wp[x + k, y], (255, 140, 50), 0.7 - abs(x - 340) / (w * 2.4))
    def embers(spx, f):
        rr = random.Random(300 + f)
        for _ in range(9):
            x, y = rr.randint(0, W - 1), rr.randint(20, WH - 4)
            spx[f * W + x, y] = (255, 170, 60, 200)
    save_layers("cinder", dict(sky=sky, clouds=clouds, far=far, near=near, water=water, overlay=smoke, shimmer=shimmer_sheet(34, (255, 168, 70), 4, extra=embers)),
                tint_dock=(0.64, 0.5, 0.46), overlay_y=0)


# ------------------------------------------------------------ 8. Sunken Atlantis (end game)
def atlantis():
    sky = Image.new("RGB", (W, HORIZON + 2))
    banded(sky, 0, HORIZON + 2, [(8, 26, 66), (12, 58, 106), (28, 112, 146), (88, 184, 188), (196, 242, 222)], 0.36)
    sp = sky.load()
    mx, my = 120, 40
    for y in range(HORIZON + 2):
        for x in range(W):
            d = math.hypot(x - mx, y - my)
            if d < 16:
                sp[x, y] = (236, 252, 248) if math.hypot(x - mx + 4, y - my - 3) > 3 else (196, 232, 228)
            elif d < 46 and bayer(x, y) < (1 - (d - 16) / 30) * 0.45:
                sp[x, y] = lerp(sp[x, y], (170, 240, 240), 0.55)
    r = random.Random(5)
    for _ in range(60):
        x, y = r.randint(0, W - 1), r.randint(0, 60)
        sp[x, y] = (200, 240, 255)
    clouds = cloud_layer([(260, 24, 1), (390, 40, 1), (60, 54, 1)], ((230, 250, 248), (186, 232, 232), (120, 190, 200)))
    far = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    fd = ImageDraw.Draw(far)
    MAR, MARL, GOLD = (170, 214, 214), (214, 244, 236), (255, 214, 110)
    for (bx, bw, bh) in ((20, 22, 20), (60, 18, 34), (100, 26, 24), (190, 20, 30), (250, 18, 40), (350, 24, 36), (400, 18, 24), (440, 26, 30)):  # the city skyline
        fd.rectangle([bx, HORIZON - bh, bx + bw, HORIZON], fill=lerp(MAR, (120, 170, 190), 0.4) + (255,))
        fd.polygon([(bx - 2, HORIZON - bh), (bx + bw + 2, HORIZON - bh), (bx + bw // 2, HORIZON - bh - 8)], fill=MARL + (255,))
        for wy in range(HORIZON - bh + 6, HORIZON - 4, 8):
            fd.rectangle([bx + 4, wy, bx + 6, wy + 3], fill=GOLD + (255,))
            if bw > 18:
                fd.rectangle([bx + bw - 6, wy, bx + bw - 4, wy + 3], fill=GOLD + (255,))
    cx_ = 300  # the great temple with a golden dome
    fd.rectangle([cx_ - 42, HORIZON - 30, cx_ + 42, HORIZON], fill=MAR + (255,))
    for k in range(-3, 4):
        fd.rectangle([cx_ + k * 12 - 2, HORIZON - 30, cx_ + k * 12 + 2, HORIZON], fill=MARL + (255,))
    fd.polygon([(cx_ - 48, HORIZON - 30), (cx_ + 48, HORIZON - 30), (cx_, HORIZON - 52)], fill=MARL + (255,))
    fd.ellipse([cx_ - 16, HORIZON - 64, cx_ + 16, HORIZON - 34], fill=GOLD + (255,))
    fd.ellipse([cx_ - 10, HORIZON - 60, cx_ + 4, HORIZON - 46], fill=(255, 240, 170, 255))
    fd.line([(cx_, HORIZON - 64), (cx_, HORIZON - 76)], fill=GOLD + (255,))
    fd.polygon([(cx_ - 3, HORIZON - 76), (cx_ + 3, HORIZON - 76), (cx_, HORIZON - 82)], fill=GOLD + (255,))
    for ax in range(130, 190, 20):  # aqueduct arches
        fd.rectangle([ax, HORIZON - 14, ax + 20, HORIZON - 10], fill=MAR + (255,))
        fd.ellipse([ax + 3, HORIZON - 12, ax + 17, HORIZON + 6], fill=(0, 0, 0, 0))
    fp = far.load()
    for ax in range(130, 190, 20):
        for y in range(HORIZON - 10, HORIZON + 4):
            for x in range(ax + 3, ax + 18):
                if ((x - ax - 10) / 7) ** 2 + ((y - HORIZON + 2) / 10) ** 2 <= 1:
                    fp[x, y] = (0, 0, 0, 0)
    near = Image.new("RGBA", (W, HORIZON + 4), (0, 0, 0, 0))
    nd = ImageDraw.Draw(near)
    for (bx, bh) in ((380, 56), (410, 34), (446, 66)):  # broken columns rising from the water
        nd.rectangle([bx, HORIZON - bh, bx + 10, HORIZON + 2], fill=(214, 238, 232, 255))
        nd.rectangle([bx + 7, HORIZON - bh, bx + 10, HORIZON + 2], fill=(150, 190, 196, 255))
        nd.polygon([(bx - 2, HORIZON - bh), (bx + 12, HORIZON - bh), (bx + 9, HORIZON - bh - 3), (bx + 1, HORIZON - bh - 2)], fill=(236, 252, 246, 255))
        for k in range(0, bh, 8):
            nd.line([(bx + 2, HORIZON - k), (bx + 2, HORIZON - k - 4)], fill=(176, 214, 214, 255))
    nd.rectangle([40, HORIZON - 36, 48, HORIZON + 2], fill=(214, 238, 232, 255))  # a statue, trident raised
    nd.ellipse([38, HORIZON - 48, 50, HORIZON - 36], fill=(224, 244, 238, 255))
    nd.line([(52, HORIZON - 56), (52, HORIZON - 30)], fill=GOLD + (255,))
    for tx in (49, 52, 55):
        nd.line([(tx, HORIZON - 60), (tx, HORIZON - 54)], fill=GOLD + (255,))
    for xx in range(W):
        for yy in range(HORIZON, HORIZON + 3):
            near.putpixel((xx, yy), (90, 190, 190, 255) if yy == HORIZON else (60, 150, 170, 255))
    for _ in range(40):  # seaweed
        sx = r.randint(0, W - 1)
        for k in range(r.randint(3, 9)):
            near.putpixel((sx + (k % 3 == 0), HORIZON + 2 - k), (40, 160, 110, 255))
    rays = Image.new("RGBA", (W, 120), (0, 0, 0, 0))
    rp = rays.load()
    for x in range(W):
        for k in range(5):
            cxr = (W * (0.1 + 0.2 * k)) + 30 * math.sin(k * 1.7)
            for y in range(120):
                d = abs(x - (cxr + y * (0.5 + 0.1 * k))) / (6 + y * 0.12)
                if d < 1:
                    a = (1 - d) * (1 - y / 130) * 0.5
                    if bayer(x, y) < a:
                        rp[x, y] = (230, 255, 250, 90)
    water = water_base([(190, 252, 234), (104, 228, 216), (40, 184, 200), (24, 134, 176), (16, 90, 146)], 77, (240, 255, 250), (10, 90, 140), reflect=((60, 160, 160), 0.4))
    wp = water.load()
    rw = random.Random(3)
    for bx in range(10, W - 20, 36):  # the drowned city glowing beneath the water
        bw = rw.randint(14, 26)
        bh = rw.randint(24, 60)
        top = WH - 10 - bh
        for y in range(max(30, top), WH - 4):
            for x in range(bx, bx + bw):
                if bayer(x, y) < 0.35:
                    wp[x, y] = lerp(wp[x, y], (14, 70, 110), 0.55)
        for wy in range(max(32, top + 4), WH - 8, 9):
            for wx in range(bx + 3, bx + bw - 3, 7):
                wp[wx, wy] = (255, 226, 130)
                wp[wx + 1, wy] = (255, 226, 130)
    def sparkle(spx, f):
        rg = random.Random(500 + f)
        for _ in range(8):
            x, y = rg.randint(0, W - 1), rg.randint(40, WH - 4)
            spx[f * W + x, y] = (255, 240, 170, 180)
    save_layers("atlantis", dict(sky=sky, clouds=clouds, far=far, near=near, water=water, overlay=rays, shimmer=shimmer_sheet(29, (236, 255, 250), 5, extra=sparkle)),
                tint_dock=(0.82, 0.92, 1.0), overlay_y=30)

# ============================================================ fish sprites
FISH = {  # species id -> file stem in docs/previews/fish-sprites
    "sardine": "sardine", "perch": "perch", "mackerel": "mackerel", "flounder": "flounder", "pufferfish": "pufferfish",
    "eel": "eel", "catfish": "catfish", "koi": "koi", "seahorse": "seahorse", "stingray": "stingray",
    "anglerfish": "anglerfish", "swordfish": "swordfish", "great-white": "great white", "hammerhead": "hammerhead",
    "octopus": "octopus", "jellyfish": "jellyfish", "sea-turtle": "sea turtle", "hermit-crab": "hermit crab",
}


# the original aberrant forms from the fish sheets = variant #1 of each species: species id -> (sprite stem, variant id)
ABERRANT_ORIGINALS = {
    "sardine": ("sardine", "hollow"), "perch": ("perch", "manyeyed"), "mackerel": ("mackerel", "twintail"),
    "flounder": ("flounder", "argus"), "pufferfish": ("pufferfish", "maw"), "eel": ("eel", "twoheaded"),
    "catfish": ("catfish", "wraith"), "koi": ("koi", "fleshbloom"), "seahorse": ("seahorse", "thorn"),
    "stingray": ("stingray", "reaper"), "anglerfish": ("anglerfish", "lantern"), "swordfish": ("swordfish", "impaler"), 
    "great-white": ("great white", "maw"), "hammerhead": ("hammerhead", "crown"), "octopus": ("octopus", "eyestalk"),
    "jellyfish": ("jellyfish", "skulljelly"), "sea-turtle": ("sea turtle", "barnacle"), "hermit-crab": ("hermit crab", "hollow"),
}


def build_aberrant():
    import aberrant_variants as av
    out = os.path.join(OUT, "fish", "aberrant")
    os.makedirs(out, exist_ok=True)
    src = os.path.join(ROOT, "docs", "previews", "fish-sprites")
    for sid, (stem, vid) in ABERRANT_ORIGINALS.items():
        shutil.copyfile(os.path.join(src, f"{stem}-aberrant.png"), os.path.join(out, f"{sid}-{vid}.png"))
    av.build_all(out)
    import aberrant_variants2 as av2
    av2.build_all(out)


def build_fish():
    src = os.path.join(ROOT, "docs", "previews", "fish-sprites")
    for sid, stem in FISH.items():
        shutil.copyfile(os.path.join(src, f"{stem}-normal.png"), os.path.join(OUT, "fish", f"{sid}.png"))
    import tilapia as tl
    tl.tilapia().save(os.path.join(OUT, "fish", "tilapia.png"))
    import species4
    species4.build_all(os.path.join(OUT, "fish"))


if __name__ == "__main__":
    build_shared()
    stillwater()
    driftwood()
    mistveil()
    trench()
    frostbite()
    jadelotus()
    cinder()
    atlantis()
    build_fish()
    build_aberrant()
    print("assets written to", os.path.abspath(OUT))
