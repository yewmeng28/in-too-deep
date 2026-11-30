#!/usr/bin/env python3
"""Pixel-art backdrops for the menu screens (400x180: the 320 px room plus 40 px of extra room drawn at each end; shown behind translucent cards):
bg-market, bg-gear, bg-boat, bg-research, bg-collection, bg-chart  ->  src/assets/harbour/
Usage: draw_screen_backdrops.py [out_dir]   (needs Pillow; reuses the fish sprites in src/assets/fishing/fish)"""
import math
import os
import random
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "src", "assets", "harbour")
FISH = os.path.join(ROOT, "src", "assets", "fishing", "fish")
W, H = 320, 180          # the core room (the layout everything is positioned in)
OX = 40                  # extra room drawn beyond each side, for wide phone screens
WIDE = W + 2 * OX        # 400: the saved width
XL, XR = -OX, W + OX - 1 # leftmost / rightmost room x: full-width fills run XL..XR; props at the ends use x < 0 and x >= 320

# palette (shared with the harbour art)
OUTLINE = (52, 32, 34)
WOOD_L, WOOD_M, WOOD_D, WOOD_DD = (200, 138, 80), (162, 104, 58), (116, 72, 46), (76, 48, 36)
CREAM, CREAM_S = (246, 228, 188), (214, 188, 150)
RED1, RED2 = (200, 66, 54), (158, 44, 48)
BLUE1, BLUE2 = (56, 100, 188), (38, 68, 144)
WHITE = (252, 252, 248)
GREEN1, GREEN2, GREEN3 = (78, 156, 96), (52, 118, 78), (126, 192, 124)
TEAL, TEAL_D = (62, 130, 138), (40, 92, 106)
PURPLE, PURPLE_D = (116, 78, 174), (80, 54, 132)
GOLD, GOLD_L = (255, 210, 98), (255, 242, 166)
ROPE = (218, 188, 124)
DARK = (46, 30, 36)
ICE = (208, 232, 244)
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


class Scene:
    """All drawing methods take ROOM coordinates: x = 0 is the left edge of the 320 px core room, so the 40 px extensions are x < 0 and x >= 320."""

    def __init__(self, bg=(0, 0, 0)):
        self.im = Image.new("RGBA", (WIDE, H), bg + (255,))
        self.d = ImageDraw.Draw(self.im)
        self.rnd = random.Random(7)

    def R(self, x0, y0, x1, y1, c):
        self.d.rectangle([x0 + OX, y0, x1 + OX, y1], fill=c + (255,))

    def P(self, x, y, c):
        if 0 <= x + OX < WIDE and 0 <= y < H:
            self.im.putpixel((x + OX, y), c + (255,))

    def L(self, x0, y0, x1, y1, c):
        self.d.line([(x0 + OX, y0), (x1 + OX, y1)], fill=c + (255,))

    def E(self, x0, y0, x1, y1, c, outline=None):
        self.d.ellipse([x0 + OX, y0, x1 + OX, y1], fill=c + (255,), outline=(outline + (255,)) if outline else None)

    def PG(self, pts, c):
        self.d.polygon([(x + OX, y) for x, y in pts], fill=c + (255,))

    def gradient(self, y0, y1, top, bot, x0=XL, x1=XR, dither=True):
        for y in range(y0, y1 + 1):
            t = (y - y0) / max(1, y1 - y0)
            for x in range(x0, x1 + 1):
                if 0 <= x + OX < WIDE:
                    c = lerp(top, bot, min(1, t + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.12 if dither else t))
                    self.im.putpixel((x + OX, y), c + (255,))

    def planks(self, x0, y0, x1, y1, base, dark, h=6, seed=0):
        r = random.Random(seed)
        y = y0
        while y <= y1:
            c = lerp(base, dark, r.random() * 0.55)
            self.R(x0, y, x1, min(y1, y + h - 1), c)
            self.L(x0, min(y1, y + h - 1), x1, min(y1, y + h - 1), lerp(c, DARK, 0.35))
            for _ in range(3):
                bx = r.randint(x0, x1)
                self.L(bx, y, bx, min(y1, y + h - 1), lerp(c, DARK, 0.25))
            y += h

    def vplanks(self, x0, y0, x1, y1, base, dark, w=8, seed=0):
        r = random.Random(seed)
        x = x0
        while x <= x1:
            c = lerp(base, dark, r.random() * 0.5)
            self.R(x, y0, min(x1, x + w - 1), y1, c)
            self.L(min(x1, x + w - 1), y0, min(x1, x + w - 1), y1, lerp(c, DARK, 0.35))
            x += w

    def lantern(self, x, y, glow=22):
        self.L(x + 1, 0, x + 1, y, DARK)
        self.R(x - 1, y, x + 3, y + 1, DARK)
        self.R(x - 1, y + 2, x + 3, y + 6, GOLD)
        self.R(x, y + 3, x + 2, y + 5, GOLD_L)
        self.R(x - 1, y + 7, x + 3, y + 7, DARK)
        self.glow(x + 1, y + 4, glow)

    def glow(self, cx, cy, r, col=(255, 214, 120), strength=0.5):
        px = self.im.load()
        for y in range(max(0, cy - r), min(H, cy + r + 1)):
            for x in range(max(XL, cx - r), min(XR + 1, cx + r + 1)):
                dist = math.hypot(x - cx, y - cy)
                if dist < r and BAYER[y % 4][x % 4] / 16 < (1 - dist / r) * strength:
                    px[x + OX, y] = lerp(px[x + OX, y][:3], col, 0.4) + (255,)

    def shadow_band(self, y0, y1, a=0.35):
        px = self.im.load()
        for y in range(y0, y1 + 1):
            for x in range(WIDE):
                if BAYER[y % 4][x % 4] / 16 < a:
                    px[x, y] = lerp(px[x, y][:3], (0, 0, 0), 0.45) + (255,)

    def fish(self, name, cx, cy, w, flip=False):
        """Paste a fish sprite shrunk to width w, kept crisp: area-averaged resize, hard alpha edge, a small palette and a 1 px outline
        (a smoothing resize alone makes the backdrop fish look blurry next to the pixel art)."""
        path = os.path.join(FISH, name + ".png")
        if not os.path.exists(path):
            return
        f = Image.open(path).convert("RGBA")
        f = f.crop(f.getbbox())
        h = max(1, round(f.height * w / f.width))
        f = f.resize((w, h), Image.BOX)
        if flip:
            f = f.transpose(Image.FLIP_LEFT_RIGHT)
        alpha = f.split()[3].point(lambda a: 255 if a >= 110 else 0)
        rgb = f.convert("RGB").quantize(colors=18, method=Image.MEDIANCUT, dither=Image.NONE).convert("RGB")
        px, ap = rgb.load(), alpha.load()
        out = Image.new("RGBA", (w + 2, h + 2), (0, 0, 0, 0))
        op = out.load()
        for y in range(h):
            for x in range(w):
                if ap[x, y]:
                    op[x + 1, y + 1] = px[x, y] + (255,)
        for y in range(h + 2):
            for x in range(w + 2):
                if op[x, y][3] == 0:
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w + 2 and 0 <= ny < h + 2 and op[nx, ny][3] == 255 and op[nx, ny][:3] != OUTLINE:
                            op[x, y] = OUTLINE + (255,)
                            break
        self.im.alpha_composite(out, (cx - (w + 2) // 2 + OX, cy - (h + 2) // 2))

    def save(self, name):
        """Write the 400 px room (with a faint vignette at the very ends so the screen edge does not look cut)."""
        im = self.im.convert("RGB")
        px = im.load()
        for x in range(OX):
            f = 0.22 * (1 - x / OX) ** 1.5
            for y in range(H):
                for xx in (x, WIDE - 1 - x):
                    px[xx, y] = lerp(px[xx, y], (0, 0, 0), f)
        os.makedirs(OUT, exist_ok=True)
        path = os.path.join(OUT, name)
        im.save(path, optimize=True)
        print("saved", path, os.path.getsize(path) // 1024, "KB")


def barrel(s, x, y, w=22, h=30):
    s.R(x, y, x + w - 1, y + h - 1, WOOD_M)
    s.R(x, y, x + 2, y + h - 1, WOOD_L)
    s.R(x + w - 3, y, x + w - 1, y + h - 1, WOOD_D)
    for yy in (y + 5, y + h - 7):
        s.R(x, yy, x + w - 1, yy + 1, WOOD_DD)
    s.R(x + 2, y - 2, x + w - 3, y - 1, WOOD_L)


def crate(s, x, y, w, h):
    s.R(x, y, x + w - 1, y + h - 1, WOOD_M)
    s.R(x, y, x + w - 1, y + 1, WOOD_L)
    s.R(x, y, x + 1, y + h - 1, WOOD_D)
    s.R(x + w - 2, y, x + w - 1, y + h - 1, WOOD_D)
    s.R(x, y + h - 2, x + w - 1, y + h - 1, WOOD_D)
    s.L(x + 2, y + 2, x + w - 3, y + h - 3, WOOD_D)
    s.L(x + w - 3, y + 2, x + 2, y + h - 3, WOOD_D)


# ---------------------------------------------------------------- fish market
def wet_sheen(s, y0, y1, a=0.22):
    """a dithered blue-white sheen: wood that is wet and shiny"""
    px = s.im.load()
    for y in range(y0, y1 + 1):
        for x in range(WIDE):
            if BAYER[y % 4][x % 4] / 16 < a:
                px[x, y] = lerp(px[x, y][:3], (96, 176, 224), 0.38) + (255,)


def drip(s, x, y0, y1):
    s.L(x, y0, x, y1, (150, 210, 240))
    s.P(x, y0, (220, 244, 255))
    s.P(x, y1 + 1, (210, 240, 255))
    s.P(x, y1 + 3, (170, 220, 245))


def puddle(s, cx, cy, rx, ry):
    s.E(cx - rx, cy - ry, cx + rx, cy + ry, (52, 120, 178))
    s.E(cx - rx + 2, cy - ry + 1, cx + rx - 2, cy + ry - 1, (76, 154, 206))
    s.L(cx - rx // 2, cy - ry // 2, cx + rx // 3, cy - ry // 2, (200, 236, 252))
    s.P(cx + rx // 2, cy, (230, 248, 255))


def market():
    s = Scene()
    s.planks(XL, 0, XR, 128, WOOD_M, WOOD_D, 7, 1)
    # striped awning along the top with a scalloped edge
    for x in range(XL, XR + 1):
        c = BLUE1 if (x // 10) % 2 == 0 else WHITE
        s.R(x, 0, x, 20, c)
        edge = 4 + int(3 * abs(math.sin(x / 5.0)))
        s.R(x, 21, x, 21 + edge, c)
    s.R(XL, 0, XR, 2, BLUE2)
    # window onto the harbour
    s.R(212, 38, 296, 96, WOOD_DD)
    s.gradient(41, 70, (100, 168, 242), (204, 232, 252), 215, 293)
    s.gradient(71, 93, (60, 172, 220), (24, 108, 180), 215, 293)
    for cx, cy in ((235, 52), (270, 58)):
        s.E(cx - 8, cy - 3, cx + 8, cy + 3, WHITE)
    s.R(252, 38, 255, 96, WOOD_DD)
    s.R(212, 66, 296, 69, WOOD_DD)
    # hanging fish on a drying rail
    s.R(20, 36, 190, 38, WOOD_DD)
    for i, (name, x) in enumerate((("sardine", 36), ("mackerel", 70), ("perch", 106), ("tilapia", 142), ("cod", 176))):
        s.L(x, 38, x, 46, ROPE)
        s.fish(name, x, 62, 30 + (i % 2) * 4)
    # lanterns
    for x in (64, 160, 256):
        s.lantern(x, 100, 26)
    # counter with ice trays
    s.R(XL, 128, XR, 138, WOOD_L)
    s.L(XL, 138, XR, 138, (230, 172, 108))
    s.planks(XL, 139, XR, H - 1, WOOD_M, WOOD_D, 8, 2)
    for x in range(XL, XR, 40):
        s.L(x, 139, x, H - 1, WOOD_DD)
    s.R(XL, 139, XR, 140, WOOD_DD)
    for x0, names in ((14, ("tilapia", "perch")), (116, ("mackerel", "sardine", "sardine")), (216, ("flounder", "catfish"))):
        w = 38 * len(names) + 4
        s.R(x0, 118, x0 + w, 131, (150, 150, 160))
        s.R(x0 + 2, 116, x0 + w - 2, 126, ICE)
        for k in range(0, w - 4, 3):
            s.P(x0 + 3 + k, 117 + (k * 7) % 5, WHITE)
        for i, n in enumerate(names):
            s.fish(n, x0 + 22 + i * 38, 118, 32, flip=bool(i % 2))
    barrel(s, 4, 96, 22, 30)
    barrel(s, 292, 98, 22, 30)
    # --- the ends of the room (x < 0 and x >= 320): a chalkboard and stacked crates on the left; a porthole, boots and another ice tray on the right
    chalk = (225, 235, 230)
    s.R(-36, 28, -4, 62, WOOD_DD)
    s.R(-34, 30, -6, 60, (36, 58, 52))
    s.E(-30, 38, -14, 48, (36, 58, 52), chalk)
    s.PG([(-14, 43), (-8, 38), (-8, 48)], chalk)
    s.P(-27, 42, chalk)
    for k in range(4):
        s.L(-30 + k * 3, 52, -30 + k * 3, 57, chalk)
    s.L(-31, 56, -19, 52, chalk)
    s.E(-14, 52, -8, 58, (36, 58, 52), (255, 214, 120))
    crate(s, -36, 102, 26, 26)
    crate(s, -30, 76, 20, 26)
    for tx in (-28, -22):
        s.PG([(tx, 76), (tx + 5, 76), (tx + 2, 69)], (150, 170, 190))
    s.R(-38, 118, 4, 131, (150, 150, 160))
    s.R(-36, 116, 2, 126, ICE)
    s.fish("mackerel", -17, 118, 32)
    s.E(326, 26, 356, 56, WOOD_DD)
    s.E(329, 29, 353, 53, (60, 150, 210))
    s.L(331, 44, 350, 44, (200, 236, 252))
    s.E(334, 32, 341, 36, WHITE)
    s.R(326, 70, 358, 73, WOOD_DD)
    for bx in (332, 346):
        s.R(bx, 74, bx + 8, 92, (236, 190, 50))
        s.R(bx, 92, bx + 13, 98, (236, 190, 50))
        s.R(bx, 74, bx + 1, 98, (255, 226, 110))
        s.R(bx, 97, bx + 13, 98, DARK)
    s.R(318, 118, 358, 131, (150, 150, 160))
    s.R(320, 116, 356, 126, ICE)
    s.fish("sardine", 338, 118, 30, flip=True)
    # --- a fish market is damp, not a waterfall: a light sheen, a few drips, two puddles
    wet_sheen(s, 139, H - 1, 0.10)
    for x in (30, 118, 214, 300):  # a few drips off the awning
        drip(s, x, 27 + (x * 3) % 5, 33 + (x * 5) % 6)
    for x in (70, 142):  # a drop from the hanging fish
        s.P(x + 1, 80, (190, 230, 252))
        s.P(x, 88, (210, 240, 255))
    for cx in (58, 262):  # a puddle on the counter top
        puddle(s, cx, 134, 11, 2)
    for cx, cy, rx in ((46, 172, 18), (230, 174, 22)):  # two on the floor
        puddle(s, cx, cy, rx, 3)
    for x in range(XL + 30, XR - 20, 70):  # a little shine along the counter top
        s.L(x, 131, x + 12, 131, (236, 250, 255))
    s.shadow_band(0, 12, 0.3)
    s.save("bg-market.png")


# ---------------------------------------------------------------- shared bits for the redesigned rooms
FONT = {
    "T": ["XXXXX", "..X..", "..X..", "..X..", "..X..", "..X..", "..X.."],
    "A": [".XXX.", "X...X", "X...X", "XXXXX", "X...X", "X...X", "X...X"],
    "C": [".XXXX", "X....", "X....", "X....", "X....", "X....", ".XXXX"],
    "K": ["X...X", "X..X.", "X.X..", "XX...", "X.X..", "X..X.", "X...X"],
    "L": ["X....", "X....", "X....", "X....", "X....", "X....", "XXXXX"],
    "E": ["XXXXX", "X....", "X....", "XXXX.", "X....", "X....", "XXXXX"],
}


def word(s, x, y, text, scale, color, shadow=None):
    cx = x
    for ch in text:
        for gy, row in enumerate(FONT[ch]):
            for gx, c in enumerate(row):
                if c == "X":
                    if shadow:
                        s.R(cx + gx * scale + 1, y + gy * scale + 1, cx + gx * scale + scale, y + gy * scale + scale, shadow)
                    s.R(cx + gx * scale, y + gy * scale, cx + gx * scale + scale - 1, y + gy * scale + scale - 1, color)
        cx += 5 * scale + scale


def interp(pts, x):
    """piecewise-linear y at x through sorted (x, y) points"""
    if x <= pts[0][0]:
        return pts[0][1]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * (x - x0) / max(1, x1 - x0)
    return pts[-1][1]


def glass(s, x0, y0, x1, y1, tint=(200, 230, 250), a=70):
    ov = Image.new("RGBA", (WIDE, H), (0, 0, 0, 0))
    x0, x1 = x0 + OX, x1 + OX
    ImageDraw.Draw(ov).rectangle([x0, y0, x1, y1], fill=tint + (a,))
    ImageDraw.Draw(ov).line([(x0 + 3, y0 + 3), (x0 + 12, y0 + 3)], fill=(255, 255, 255, 140))
    ImageDraw.Draw(ov).line([(x0 + 3, y0 + 3), (x0 + 3, y0 + 12)], fill=(255, 255, 255, 140))
    s.im.alpha_composite(ov)


# ---------------------------------------------------------------- gear shop (tackle shop)
def gear():
    s = Scene()
    s.vplanks(XL, 0, XR, 96, TEAL, TEAL_D, 12, 3)
    s.planks(XL, 96, XR, 132, WOOD_M, WOOD_D, 6, 4)
    s.R(XL, 93, XR, 97, WOOD_L)
    s.R(XL, 97, XR, 98, WOOD_DD)
    s.R(XL, 0, XR, 7, WOOD_DD)
    s.R(XL, 7, XR, 8, WOOD_D)

    # the TACKLE sign, hung from the beam
    for x in (126, 194):
        s.L(x, 8, x, 18, ROPE)
    s.R(114, 18, 206, 46, WOOD_DD)
    s.R(116, 20, 204, 44, WOOD_M)
    s.R(116, 20, 204, 21, WOOD_L)
    word(s, 123, 25, "TACKLE", 2, GOLD_L, DARK)

    # rod rack (left): six rods with cork grips, reels and tips
    s.R(10, 24, 106, 92, WOOD_DD)
    s.R(12, 26, 104, 90, (60, 40, 36))
    rods = [(230, 210, 160), (200, 176, 120), (120, 190, 220), (230, 130, 120), (150, 210, 140), (240, 220, 120)]
    for i, c in enumerate(rods):
        x = 22 + i * 14
        s.L(x, 32, x, 84, c)
        s.L(x + 1, 32, x + 1, 84, lerp(c, DARK, 0.35))
        s.R(x - 1, 70, x + 2, 84, (176, 130, 80))  # cork grip
        s.R(x - 1, 70, x - 1, 84, (210, 170, 110))
        s.E(x - 3, 60, x + 4, 67, (190, 190, 200), OUTLINE)  # reel
        s.P(x, 63, (110, 110, 130))
        s.P(x + 5, 63, (150, 150, 160))
        for gy in (38, 46, 54):
            s.P(x - 1, gy, (150, 150, 160))
        s.P(x + 1, 31, c)
        s.P(x + 2, 30, c)
    s.R(10, 40, 106, 43, WOOD_M)  # top holder rail
    s.R(10, 40, 106, 40, WOOD_L)
    s.R(10, 86, 106, 92, WOOD_M)  # base
    s.R(10, 86, 106, 87, WOOD_L)

    # trophy fish on a plaque (centre)
    s.R(118, 54, 202, 90, WOOD_DD)
    s.R(121, 57, 199, 87, (92, 60, 44))
    s.fish("swordfish", 160, 72, 66)
    s.R(146, 92, 174, 94, GOLD)

    # tackle boxes on a shelf, and jars of lures (right)
    s.R(218, 50, 312, 53, WOOD_L)
    s.R(218, 54, 312, 55, WOOD_DD)
    for i, c in enumerate((RED1, BLUE1, GREEN2, GOLD, TEAL)):
        x = 222 + i * 18
        s.R(x, 32, x + 14, 49, c)
        s.R(x, 32, x + 14, 35, lerp(c, WHITE, 0.35))
        s.R(x, 36, x + 14, 36, lerp(c, DARK, 0.4))
        s.R(x + 5, 31, x + 9, 31, DARK)  # handle
        s.R(x + 6, 41, x + 8, 43, (230, 230, 230))  # clasp
    s.R(218, 88, 312, 91, WOOD_L)
    s.R(218, 92, 312, 93, WOOD_DD)
    for i, c in enumerate(((230, 130, 120), (120, 170, 220), GOLD, (150, 210, 140), (220, 150, 230))):
        x = 224 + i * 18
        s.R(x, 66, x + 12, 87, (180, 215, 235))
        s.R(x + 1, 67, x + 2, 86, (225, 242, 252))
        s.R(x - 1, 62, x + 13, 65, WOOD_M)
        for k in range(3):
            s.E(x + 2 + (k * 3) % 7, 70 + k * 5, x + 6 + (k * 3) % 7, 74 + k * 5, c, OUTLINE)
    # hanging net, top right
    for k in range(0, 40, 5):
        s.L(266 + k, 8, 296 + k // 2, 30, (120, 160, 150))
    for k in range(10, 30, 6):
        s.L(268, 8 + k, 306, 8 + k, (120, 160, 150))

    for x in (108, 212):
        s.lantern(x, 52, 24)

    # counter with a glass display case on top
    s.R(XL, 132, XR, 142, WOOD_L)
    s.L(XL, 142, XR, 142, (230, 172, 108))
    s.planks(XL, 143, XR, H - 1, WOOD_M, WOOD_D, 8, 5)
    s.R(XL, 143, XR, 144, WOOD_DD)
    for x in range(XL, XR, 48):
        s.L(x, 143, x, H - 1, WOOD_DD)
    s.R(36, 106, 284, 132, (40, 44, 56))  # case interior
    s.R(36, 106, 284, 108, (30, 34, 44))
    for i in range(9):
        x = 46 + i * 27
        if i % 3 == 0:  # reel
            s.E(x, 114, x + 14, 128, (190, 190, 200), OUTLINE)
            s.E(x + 4, 118, x + 10, 124, (100, 100, 120))
            s.R(x + 14, 120, x + 18, 121, (190, 190, 200))
        elif i % 3 == 1:  # lures
            for k, c in enumerate((RED1, GOLD, (120, 190, 220))):
                s.PG([(x + k * 8, 116 + k * 4), (x + k * 8 + 8, 118 + k * 4), (x + k * 8, 121 + k * 4)], c)
                s.P(x + k * 8 + 9, 118 + k * 4, (200, 200, 210))
        else:  # a float
            s.E(x + 2, 112, x + 12, 126, WHITE, OUTLINE)
            s.R(x + 2, 112, x + 12, 118, RED1)
            s.L(x + 7, 106, x + 7, 112, DARK)
    glass(s, 36, 106, 284, 132, a=60)
    s.R(34, 104, 286, 106, WOOD_DD)
    s.R(34, 132, 286, 133, WOOD_DD)
    for x in (34, 285):
        s.R(x, 104, x + 1, 133, WOOD_DD)
    # --- the ends of the room: a landing net and line spools on the left; a lifebuoy, a barrel of rods and a till on the right
    s.R(-38, 70, 4, 73, WOOD_L)
    s.R(-38, 74, 4, 75, WOOD_DD)
    for i, c in enumerate(((230, 130, 120), (120, 170, 220), GOLD)):
        x = -34 + i * 13
        s.R(x, 56, x + 9, 69, c)
        s.R(x - 1, 55, x + 10, 56, (190, 190, 200))
        s.R(x - 1, 69, x + 10, 70, (190, 190, 200))
        for k in range(58, 68, 3):
            s.L(x + 1, k, x + 8, k, lerp(c, WHITE, 0.4))
    s.E(-36, 8, -10, 38, TEAL_D, WOOD_L)
    for k in range(-30, -12, 5):
        s.L(k, 10, k, 36, (120, 160, 150))
    for k in range(14, 36, 6):
        s.L(-34, k, -12, k, (120, 160, 150))
    s.L(-23, 38, -23, 66, WOOD_L)
    s.L(-22, 38, -22, 66, WOOD_M)
    s.E(-36, 118, -8, 134, ROPE, OUTLINE)
    s.E(-28, 123, -16, 130, (160, 130, 80))
    s.E(326, 24, 356, 54, RED1, OUTLINE)
    for bx, by in ((338, 24), (338, 46), (326, 36), (348, 36)):
        s.R(bx, by, bx + 7, by + 7, WHITE)
    s.E(334, 32, 348, 46, TEAL, OUTLINE)
    barrel(s, 324, 90, 24, 36)
    for i, (c, dx) in enumerate((((230, 210, 160), -8), ((120, 190, 220), -2), ((230, 130, 120), 6), ((150, 210, 140), 14), ((240, 220, 120), 20))):
        s.L(334 + i * 3, 90, 334 + i * 3 + dx, 58, c)
        s.L(335 + i * 3, 90, 335 + i * 3 + dx, 58, lerp(c, DARK, 0.35))
    s.R(300, 114, 322, 132, (190, 150, 60))
    s.R(300, 114, 322, 116, GOLD_L)
    s.R(303, 106, 319, 113, (60, 70, 80))
    s.R(305, 108, 317, 111, (130, 230, 170))
    for k in range(3):
        for j in range(2):
            s.R(304 + k * 5, 119 + j * 5, 307 + k * 5, 121 + j * 5, (120, 90, 40))
    s.shadow_band(0, 9, 0.3)
    s.save("bg-gear.png")


# ---------------------------------------------------------------- boat workshop
def boat():
    s = Scene()
    s.planks(XL, 0, XR, 142, WOOD_D, WOOD_DD, 7, 5)
    # open barn doors onto the harbour
    s.R(128, 12, 312, 136, WOOD_DD)
    s.gradient(16, 74, (86, 150, 236), (204, 232, 252), 132, 308)
    s.gradient(75, 132, (60, 172, 220), (20, 84, 156), 132, 308)
    s.L(132, 75, 308, 75, (196, 240, 252))
    for cx, cy, w in ((160, 34, 22), (254, 46, 28), (290, 28, 14)):
        s.E(cx - w, cy - 5, cx + w, cy + 5, WHITE)
    s.R(286, 56, 288, 75, WHITE)  # a far lighthouse
    s.R(285, 52, 289, 55, RED1)
    for x in range(140, 308, 9):
        s.L(x, 90 + (x * 7) % 30, x + 4 + (x % 5), 90 + (x * 7) % 30, (196, 240, 252))
    s.R(128, 12, 312, 15, WOOD_M)
    s.R(128, 12, 131, 136, WOOD_M)
    s.R(309, 12, 312, 136, WOOD_M)
    s.L(220, 15, 220, 136, WOOD_DD)  # door seam
    # beams and lanterns
    s.R(XL, 0, XR, 9, WOOD_M)
    s.R(XL, 9, XR, 11, WOOD_DD)
    for x in (30, 118, 318 - 6):
        s.R(x, 0, x + 6, 44, WOOD_M)
        s.L(x, 0, x, 44, WOOD_L)
    # workbench with a pegboard of tools (left)
    s.R(8, 22, 112, 84, WOOD_M)
    s.R(8, 22, 112, 24, WOOD_L)
    for y in range(30, 80, 8):
        for x in range(14, 108, 8):
            s.P(x, y, WOOD_DD)
    s.L(20, 32, 20, 62, (176, 176, 188))
    s.PG([(14, 62), (26, 62), (20, 78)], (200, 200, 210))  # saw
    s.R(38, 32, 40, 56, WOOD_L)
    s.R(33, 32, 45, 38, (140, 140, 150))  # hammer
    s.L(58, 32, 58, 52, (176, 176, 188))
    s.E(52, 52, 64, 64, (176, 176, 188), OUTLINE)  # spanner
    s.R(76, 32, 78, 70, WOOD_L)
    s.R(72, 66, 82, 72, (130, 130, 140))  # mallet-ish
    s.E(90, 36, 102, 48, ROPE, OUTLINE)
    s.R(8, 96, 116, 101, WOOD_L)
    s.R(8, 101, 116, 102, WOOD_DD)
    for x in (12, 108):
        s.R(x, 102, x + 4, 140, WOOD_M)
    s.R(18, 88, 44, 96, (140, 140, 150))  # vise
    s.R(60, 84, 76, 96, RED1)  # paint cans
    s.R(60, 84, 76, 86, (230, 230, 230))
    s.R(82, 88, 96, 96, BLUE1)
    s.R(82, 88, 96, 90, (230, 230, 230))

    # the boat on its cradle: hull drawn column by column so the planks follow the curve
    sheer = [(84, 100), (130, 104), (190, 105), (250, 96), (300, 80)]
    keel = [(84, 116), (96, 128), (130, 138), (240, 136), (270, 124), (292, 104), (300, 82)]
    for x in range(84, 301):
        yt, yb = interp(sheer, x), interp(keel, x)
        h = max(1.0, yb - yt)
        for y in range(int(yt), int(yb) + 1):
            t = (y - yt) / h
            if t < 0.18:
                c = WHITE
            elif t < 0.26:
                c = RED1
            elif t > 0.86:
                c = RED1 if t < 0.97 else RED2
            else:
                c = BLUE1
                if int((t - 0.26) / 0.6 * 4) != int((t - 0.26 - 0.01) / 0.6 * 4) or (y + x // 3) % 11 == 0:
                    c = BLUE2
            s.P(x, y, c)
        s.P(x, int(yt), OUTLINE)
        s.P(x, int(yb), OUTLINE)
    s.L(84, 100, 84, 116, OUTLINE)
    # wheelhouse, mast, furled sail
    s.R(150, 72, 190, 100, WHITE)
    s.R(150, 72, 190, 74, CREAM_S)
    s.R(147, 68, 193, 71, RED1)
    for x in (156, 168, 180):
        s.R(x, 80, x + 6, 88, (110, 170, 220))
        s.P(x, 80, (200, 236, 252))
    s.R(238, 38, 240, 96, WOOD_DD)
    s.R(214, 56, 262, 59, CREAM)
    s.R(214, 59, 262, 60, CREAM_S)
    s.PG([(240, 38), (256, 43), (240, 48)], RED1)
    s.L(240, 40, 296, 84, (150, 120, 90))
    s.L(240, 40, 150, 70, (150, 120, 90))
    # cradle blocks and a ladder
    for x in (112, 176, 236):
        yb = int(interp(keel, x))
        s.R(x - 8, yb + 1, x + 8, 144, WOOD_M)
        s.R(x - 8, yb + 1, x - 7, 144, WOOD_L)
        s.R(x - 8, 143, x + 8, 144, WOOD_DD)
    for x in (62, 76):
        s.R(x, 78, x + 2, 144, WOOD_L)
    for y in range(86, 142, 9):
        s.R(62, y, 78, y + 1, WOOD_M)
    s.lantern(100, 50, 26)
    s.lantern(270, 50, 26)
    # floor with shavings
    s.planks(XL, 144, XR, H - 1, WOOD_M, WOOD_D, 7, 6)
    for _ in range(110):
        s.P(s.rnd.randint(XL, XR), s.rnd.randint(146, H - 1), CREAM_S if s.rnd.random() < 0.7 else CREAM)
    for x, y in ((40, 160), (200, 168), (290, 156)):
        s.E(x, y, x + 8, y + 4, CREAM, CREAM_S)
    # --- the ends of the room: saws, a sawhorse and a toolbox on the left; a rack of timber and a hanging lantern on the right
    for sx in (-30, -14):
        s.R(sx - 1, 22, sx + 1, 24, WOOD_DD)
        s.PG([(sx - 5, 26), (sx + 5, 26), (sx, 60)], (200, 200, 210))
        s.L(sx - 4, 27, sx - 1, 50, (150, 150, 165))
    s.R(-38, 98, 8, 103, WOOD_L)
    s.R(-40, 92, 6, 97, WOOD_M)
    s.L(-34, 103, -28, 142, WOOD_M)
    s.L(-33, 103, -27, 142, WOOD_L)
    s.L(-4, 103, -10, 142, WOOD_M)
    s.L(-5, 103, -11, 142, WOOD_L)
    s.R(-34, 122, -8, 142, RED1)
    s.R(-34, 122, -8, 125, lerp(RED1, WHITE, 0.3))
    s.R(-24, 128, -18, 132, (210, 210, 220))
    s.R(-27, 118, -15, 121, DARK)
    s.R(318, 52, 322, 144, WOOD_M)
    s.R(354, 52, 358, 144, WOOD_M)
    for i, y in enumerate(range(62, 134, 8)):
        c = WOOD_L if i % 2 else WOOD_M
        ln = (0, 3, -2, 4, -3, 2, 0, 3, -1)[i % 9]
        s.R(314 + ln, y, 362 + ln, y + 5, c)
        s.R(314 + ln, y + 5, 362 + ln, y + 5, WOOD_DD)
        s.R(314 + ln, y, 314 + ln + 2, y + 5, lerp(c, WHITE, 0.25))
    s.E(326, 104, 342, 116, ROPE, OUTLINE)
    s.lantern(338, 40, 20)
    s.shadow_band(0, 12, 0.3)
    s.save("bg-boat.png")


# ---------------------------------------------------------------- research journal
def research():
    s = Scene((18, 22, 48))
    s.vplanks(XL, 0, XR, 135, (36, 40, 84), (22, 26, 58), 10, 8)
    # round window with moon and stars
    s.E(120, 14, 200, 94, WOOD_DD)
    s.E(124, 18, 196, 90, (16, 24, 70))
    for _ in range(26):
        x, y = s.rnd.randint(130, 190), s.rnd.randint(26, 84)
        if math.hypot(x - 160, y - 54) < 32:
            s.P(x, y, WHITE if s.rnd.random() < 0.6 else (160, 190, 255))
    s.E(168, 30, 182, 44, (250, 244, 206))
    s.E(172, 29, 184, 41, (16, 24, 70))
    s.gradient(66, 88, (20, 60, 120), (14, 36, 84), 136, 184)
    s.L(160, 18, 160, 90, WOOD_DD)
    s.L(124, 54, 196, 54, WOOD_DD)
    # bookshelves left and right
    for x0, x1 in ((6, 108), (212, 314)):
        s.R(x0, 8, x1, 134, WOOD_DD)
        s.R(x0 + 3, 11, x1 - 3, 131, (46, 30, 36))
        for sy in (11, 46, 80, 114):
            s.R(x0 + 3, sy + 31 if sy < 114 else sy + 16, x1 - 3, sy + 33 if sy < 114 else sy + 18, WOOD_M)
        for row_y in (14, 49, 83):
            x = x0 + 5
            while x < x1 - 9:
                w = s.rnd.randint(4, 8)
                h = s.rnd.randint(20, 29)
                c = s.rnd.choice([RED1, BLUE1, GREEN2, PURPLE, GOLD, TEAL, (200, 120, 70), CREAM_S])
                s.R(x, row_y + 29 - h, x + w - 1, row_y + 29, c)
                s.R(x, row_y + 29 - h, x, row_y + 29, lerp(c, WHITE, 0.3))
                s.R(x + w - 1, row_y + 29 - h, x + w - 1, row_y + 29, lerp(c, DARK, 0.4))
                s.L(x + 1, row_y + 33 - h, x + w - 2, row_y + 33 - h, GOLD)
                x += w + 1
        # lowest shelf: jars with specimens
    s.fish("goldfish", 26, 128, 20)
    s.fish("seahorse", 52, 128, 14)
    s.fish("hermit-crab", 80, 128, 18)
    s.fish("pufferfish", 238, 128, 22)
    s.fish("anglerfish", 270, 128, 24)
    s.fish("koi", 298, 128, 20)
    # pinned chart in the middle top
    s.R(112, 100, 208, 134, CREAM)
    s.R(112, 100, 208, 101, CREAM_S)
    s.R(112, 133, 208, 134, CREAM_S)
    for x in range(120, 202, 18):
        s.L(x, 108, x + 10, 108, (150, 120, 80))
        s.L(x, 114, x + 12, 114, (150, 120, 80))
    s.fish("tilapia", 130, 124, 20)
    s.fish("perch", 160, 124, 20)
    s.fish("catfish", 190, 124, 22)
    for x, y in ((116, 103), (204, 103)):
        s.E(x, y, x + 3, y + 3, RED1)
    # desk with an open journal and a lamp
    s.R(XL, 134, XR, 146, WOOD_M)
    s.R(XL, 134, XR, 136, WOOD_L)
    s.planks(XL, 147, XR, H - 1, WOOD_D, WOOD_DD, 8, 9)
    s.R(110, 124, 160, 140, CREAM)
    s.R(160, 124, 210, 140, CREAM_S)
    s.L(160, 124, 160, 140, WOOD_DD)
    for y in range(128, 138, 3):
        s.L(116, y, 154, y, (150, 120, 80))
        s.L(166, y, 204, y, (150, 120, 80))
    s.R(236, 118, 238, 140, GOLD)
    s.PG([(226, 118), (248, 118), (242, 108), (232, 108)], GREEN2)
    s.glow(237, 112, 46, (255, 230, 150), 0.6)
    s.E(24, 132, 44, 144, (170, 230, 240), OUTLINE)  # magnifier lens
    s.L(40, 142, 52, 148, WOOD_L)
    # --- the ends of the room: a globe and a stack of books on the left; a barometer and a diving helmet on the right
    s.R(-34, 128, -8, 134, RED1)
    s.R(-32, 122, -10, 128, BLUE1)
    s.R(-30, 116, -12, 122, GREEN2)
    s.E(-34, 134, -6, 140, WOOD_DD)
    s.R(-21, 104, -19, 116, GOLD)
    s.E(-34, 72, -6, 104, (50, 110, 170), OUTLINE)
    s.E(-29, 78, -21, 86, GREEN2)
    s.E(-17, 86, -9, 97, GREEN2)
    s.E(-27, 91, -21, 99, GREEN3)
    s.E(-22, 74, -14, 79, (240, 244, 255))
    s.d.arc([-37 + OX, 69, -3 + OX, 107], 215, 325, fill=GOLD + (255,), width=2)
    s.E(326, 30, 352, 56, GOLD, OUTLINE)
    s.E(329, 33, 349, 53, CREAM)
    s.L(339, 43, 345, 37, RED1)
    s.L(331, 43, 347, 43, (150, 120, 80))
    s.E(330, 104, 356, 132, (190, 150, 60), OUTLINE)
    s.E(336, 111, 350, 125, (70, 130, 160), OUTLINE)
    s.P(340, 115, (210, 240, 255))
    for bx, by in ((332, 118), (354, 118), (343, 106)):
        s.E(bx - 1, by - 1, bx + 1, by + 1, GOLD_L)
    s.R(332, 130, 354, 136, (150, 110, 40))
    s.L(356, 122, 360, 110, DARK)
    s.shadow_band(0, 10, 0.35)
    s.save("bg-research.png")


# ---------------------------------------------------------------- collection (the fincyclopedia hall)
def collection():
    s = Scene((14, 28, 40))
    s.vplanks(XL, 0, XR, 150, (26, 58, 74), (16, 36, 50), 14, 11)
    s.R(XL, 0, XR, 6, WOOD_DD)
    s.R(XL, 6, XR, 8, GOLD)
    # wall sconces first, so their glow sits on the wall and the frames and tank are drawn over it
    for x in (75, 245):
        s.glow(x, 56, 18)
        s.R(x - 2, 56, x + 2, 62, GOLD)
        s.R(x - 3, 50, x + 3, 55, GOLD_L)
    # picture rails with framed specimen prints
    def frame(x0, y0, x1, y1, name, w):
        s.R(x0, y0, x1, y1, WOOD_DD)
        s.R(x0 + 2, y0 + 2, x1 - 2, y1 - 2, GOLD)
        s.R(x0 + 4, y0 + 4, x1 - 4, y1 - 4, CREAM)
        s.R(x0 + 4, y1 - 12, x1 - 4, y1 - 4, CREAM_S)
        s.fish(name, (x0 + x1) // 2, (y0 + y1) // 2 - 4, w)

    frame(10, 18, 70, 62, "anglerfish", 44)
    frame(10, 70, 70, 114, "narwhal", 46)
    frame(250, 18, 310, 62, "swordfish", 46)
    frame(250, 70, 310, 114, "hammerhead", 46)

    # the grand central tank
    tx, ty0, tw, ty1 = 88, 20, 144, 106
    s.R(tx - 8, ty0 - 8, tx + tw + 8, ty1 + 10, (190, 150, 60))
    s.R(tx - 6, ty0 - 6, tx + tw + 6, ty1 + 8, (120, 92, 36))
    s.R(tx - 4, ty0 - 4, tx + tw + 4, ty1 + 6, (30, 36, 44))
    s.gradient(ty0, ty1, (112, 210, 236), (16, 76, 140), tx, tx + tw)
    rays = Image.new("RGBA", (WIDE, H), (0, 0, 0, 0))  # light shafts, clipped to the water so they never spill onto the frame
    rd = ImageDraw.Draw(rays)
    for k in range(7):
        x = tx + 10 + k * 22
        rd.polygon([(x + OX, ty0), (x + OX + 7, ty0), (x + OX - 14, ty1 - 14), (x + OX - 20, ty1 - 14)], fill=lerp((112, 210, 236), WHITE, 0.18) + (255,))
    s.im.alpha_composite(rays.crop((tx + OX, ty0, tx + OX + tw + 1, ty1 + 1)), (tx + OX, ty0))
    s.R(tx, ty1 - 12, tx + tw, ty1, (214, 188, 130))
    for k in range(tx, tx + tw, 3):
        s.P(k, ty1 - 12 + (k * 7) % 5, (240, 220, 160))
    for rx, ry, rw in ((tx + 14, ty1 - 18, 20), (tx + 96, ty1 - 20, 26), (tx + 60, ty1 - 14, 14)):
        s.E(rx, ry, rx + rw, ry + rw // 2 + 6, (108, 110, 124), OUTLINE)
    for cx_, col in ((tx + 40, (240, 120, 150)), (tx + 120, (255, 160, 80)), (tx + 76, (200, 120, 230))):
        for a in (-30, 0, 30):
            ex = cx_ + int(14 * math.sin(math.radians(a)))
            s.L(cx_, ty1 - 12, ex, ty1 - 30, col)
            s.E(ex - 2, ty1 - 33, ex + 2, ty1 - 29, col)
    for kx in (tx + 6, tx + tw - 10, tx + 70):
        for dy in range(0, 40, 3):
            s.L(kx + int(3 * math.sin(dy / 5)), ty1 - 12 - dy, kx + int(3 * math.sin((dy + 3) / 5)), ty1 - 12 - dy - 2, GREEN2)
    for n, x, y, w, f in (("koi", 126, 40, 36, False), ("goldfish", 176, 56, 24, True), ("tilapia", 110, 72, 28, True), ("seahorse", 208, 44, 14, False), ("sea-turtle", 160, 84, 34, False), ("jellyfish", 214, 76, 18, False), ("arctic-char", 150, 30, 26, True)):
        s.fish(n, x, y, w, f)
    for _ in range(14):
        bx, by = s.rnd.randint(tx + 4, tx + tw - 4), s.rnd.randint(ty0 + 6, ty1 - 16)
        s.E(bx, by, bx + 2, by + 2, (210, 244, 252))
    glass(s, tx, ty0, tx + tw, ty1, (230, 250, 255), 28)
    # cabinet under the tank
    s.R(tx - 10, ty1 + 10, tx + tw + 10, 150, WOOD_M)
    s.R(tx - 10, ty1 + 10, tx + tw + 10, ty1 + 12, WOOD_L)
    s.R(tx + 40, ty1 + 18, tx + tw - 40, ty1 + 28, GOLD)
    s.R(tx + 42, ty1 + 20, tx + tw - 42, ty1 + 26, WOOD_DD)
    # tiled floor
    for y in range(150, H):
        for x in range(XL, XR + 1):
            s.P(x, y, (58, 70, 82) if ((x // 16) + ((y - 150) // 8)) % 2 == 0 else (42, 52, 64))
    s.L(XL, 150, XR, 150, (20, 26, 34))
    # --- the ends of the hall: a nautilus and a pearl clam, each in its own glass case on a stone plinth
    for cx, name, w in ((-19, "nautilus", 24), (339, "pearl-clam", 26)):
        s.R(cx - 16, 112, cx + 16, 150, (120, 128, 140))
        s.R(cx - 19, 108, cx + 19, 114, (160, 168, 180))
        s.R(cx - 16, 112, cx - 14, 150, (150, 158, 170))
        s.R(cx - 14, 74, cx + 14, 108, (34, 44, 58))
        s.fish(name, cx, 92, w)
        glass(s, cx - 14, 74, cx + 14, 108, (200, 235, 255), 55)
        s.R(cx - 15, 72, cx + 15, 74, GOLD)
        s.R(cx - 8, 118, cx + 8, 124, GOLD)
    s.shadow_band(0, 8, 0.3)
    s.save("bg-collection.png")


# ---------------------------------------------------------------- chart room (destinations)
def island(s_im, cx, cy, rx, ry, seed, fill, edge):
    r = random.Random(seed)
    ph = [r.random() * 6.28 for _ in range(3)]
    pts = []
    for a in range(0, 360, 12):
        t = math.radians(a)
        k = 1 + 0.25 * math.sin(3 * t + ph[0]) + 0.15 * math.sin(5 * t + ph[1]) + 0.1 * math.sin(7 * t + ph[2])
        pts.append((cx + rx * k * math.cos(t), cy + ry * k * math.sin(t)))
    d = ImageDraw.Draw(s_im)
    d.polygon(pts, fill=fill + (255,), outline=edge + (255,))
    d.polygon([(x - 2, y - 2) for x, y in pts[: len(pts) // 2]] + [(cx, cy)], fill=lerp(fill, WHITE, 0.2) + (255,))
    d.polygon(pts, outline=edge + (255,))


def chart():
    s = Scene()
    s.planks(XL, 0, XR, 160, WOOD_D, WOOD_DD, 8, 13)
    s.R(XL, 0, XR, 8, WOOD_M)
    s.R(XL, 8, XR, 10, WOOD_DD)
    # stern window with a sunset sea
    s.R(14, 20, 100, 100, WOOD_DD)
    s.gradient(24, 62, (80, 60, 140), (255, 170, 110), 18, 96)
    s.gradient(63, 96, (255, 140, 90), (40, 40, 110), 18, 96)
    s.E(44, 48, 66, 70, (255, 236, 170))
    s.R(18, 63, 96, 96, (40, 40, 110))
    s.gradient(63, 96, (255, 150, 90), (30, 30, 90), 18, 96)
    for y in range(66, 96, 3):
        s.L(30 + (y * 5) % 22, y, 52 + (y * 5) % 22, y, (255, 214, 150))
    s.R(56, 20, 58, 100, WOOD_DD)
    s.R(14, 58, 100, 61, WOOD_DD)
    s.R(10, 100, 104, 106, WOOD_M)  # sill
    s.R(10, 100, 104, 101, WOOD_L)
    # ship's wheel on the right wall
    wx, wy = 262, 62
    s.E(wx - 30, wy - 30, wx + 30, wy + 30, WOOD_M, WOOD_DD)
    s.E(wx - 22, wy - 22, wx + 22, wy + 22, WOOD_D, WOOD_DD)
    for a in range(0, 360, 45):
        ex, ey = wx + int(38 * math.cos(math.radians(a))), wy + int(38 * math.sin(math.radians(a)))
        s.L(wx, wy, ex, ey, WOOD_L)
        s.E(ex - 2, ey - 2, ex + 2, ey + 2, WOOD_L)
    s.E(wx - 6, wy - 6, wx + 6, wy + 6, GOLD, OUTLINE)
    s.R(wx - 20, 108, wx + 20, 111, (190, 150, 60))  # brass telescope on a bracket
    s.R(wx + 16, 105, wx + 30, 114, (150, 110, 40))
    # hanging lamp over the table, with a warm pool of light
    s.L(160, 0, 160, 46, DARK)
    s.PG([(146, 60), (174, 60), (166, 46), (154, 46)], GREEN2)
    s.R(152, 60, 168, 63, GOLD_L)
    s.glow(160, 100, 70, (255, 224, 140), 0.55)
    # the chart table
    s.R(40, 112, 280, 124, WOOD_L)
    s.PG([(40, 124), (280, 124), (296, 150), (24, 150)], WOOD_M)
    s.L(40, 124, 280, 124, (230, 172, 108))
    # the map, drawn flat then laid onto the tabletop in perspective
    mw, mh = 220, 100
    m = Image.new("RGBA", (mw, mh), CREAM + (255,))
    md = ImageDraw.Draw(m)
    rr = random.Random(3)
    for _ in range(160):
        md.point((rr.randint(0, mw - 1), rr.randint(0, mh - 1)), fill=CREAM_S + (255,))
    md.rectangle([0, 0, mw - 1, mh - 1], outline=(120, 96, 60, 255))
    md.rectangle([4, 4, mw - 5, mh - 5], fill=(176, 208, 220, 255), outline=(120, 96, 60, 255))
    for gx in range(24, mw - 5, 24):
        md.line([(gx, 5), (gx, mh - 6)], fill=(150, 186, 200, 255))
    for gy in range(20, mh - 5, 20):
        md.line([(5, gy), (mw - 6, gy)], fill=(150, 186, 200, 255))
    for i, (cx_, cy_, rx_, ry_, c) in enumerate(((46, 34, 26, 16, (150, 190, 120)), (100, 66, 20, 12, (200, 180, 130)), (150, 30, 30, 16, (140, 180, 200)), (64, 74, 18, 10, (150, 190, 120)), (176, 70, 22, 14, (232, 130, 90)), (116, 22, 12, 7, (150, 190, 120)))):
        island(m, cx_, cy_, rx_, ry_, 10 + i, c, (110, 90, 60))
    route = [(60, 78), (92, 62), (118, 46), (146, 40), (176, 28), (190, 56), (178, 68)]
    for (x0, y0), (x1, y1) in zip(route, route[1:]):
        n = max(abs(x1 - x0), abs(y1 - y0)) // 3
        for k in range(n):
            t = k / max(1, n)
            px_, py_ = int(x0 + (x1 - x0) * t), int(y0 + (y1 - y0) * t)
            md.rectangle([px_, py_, px_ + 1, py_ + 1], fill=RED1 + (255,))
    md.line([(172, 62), (184, 74)], fill=RED1 + (255,), width=2)
    md.line([(184, 62), (172, 74)], fill=RED1 + (255,), width=2)
    md.ellipse([186, 76, 210, 96], fill=CREAM + (255,), outline=(110, 90, 60, 255))
    md.polygon([(198, 77), (201, 86), (198, 95), (195, 86)], fill=RED1 + (255,))
    md.polygon([(187, 86), (198, 83), (209, 86), (198, 89)], fill=BLUE2 + (255,))
    top_l, top_r, bot_l, bot_r = 76, 244, 58, 262
    y_top, y_bot = 112, 148
    for y in range(y_top, y_bot + 1):
        t = (y - y_top) / (y_bot - y_top)
        xl, xr = top_l + (bot_l - top_l) * t, top_r + (bot_r - top_r) * t
        for x in range(int(xl), int(xr) + 1):
            u = (x - xl) / max(1, xr - xl)
            s.P(x, y, m.getpixel((min(mw - 1, int(u * mw)), min(mh - 1, int(t * mh))))[:3])
    s.L(76, 112, 244, 112, (120, 96, 60))
    s.L(58, 148, 262, 148, (120, 96, 60))
    for px_, py_ in ((90, 120), (226, 116)):
        s.E(px_, py_, px_ + 4, py_ + 4, RED1, OUTLINE)
    # brass dividers and a compass resting on the chart
    s.L(100, 140, 112, 128, (190, 150, 60))
    s.L(104, 140, 112, 128, (150, 110, 40))
    s.E(34, 118, 50, 130, (190, 190, 200), OUTLINE)
    # table front and floor
    s.R(24, 150, 296, 160, WOOD_D)
    s.R(24, 150, 296, 151, WOOD_L)
    s.planks(XL, 160, XR, H - 1, WOOD_DD, DARK, 7, 15)
    # --- the ends of the room: pigeonholes of rolled charts on the left; a coat rack with a captain's jacket and cap, and a sea chest, on the right
    s.R(-38, 18, 4, 112, WOOD_DD)
    s.R(-36, 20, 2, 110, (50, 34, 30))
    for c_ in range(3):
        for r_ in range(5):
            cx_, cy_ = -29 + c_ * 12, 29 + r_ * 18
            s.R(cx_ - 5, cy_ - 8, cx_ + 5, cy_ + 8, (64, 44, 38))
            s.E(cx_ - 4, cy_ - 4, cx_ + 4, cy_ + 4, CREAM, (110, 90, 60))
            s.P(cx_, cy_, RED1 if (c_ + r_) % 2 else (110, 90, 60))
    for r_ in range(1, 5):
        s.R(-36, 20 + r_ * 18 - 1, 2, 20 + r_ * 18, WOOD_M)
    for c_ in range(1, 3):
        s.R(-36 + c_ * 12 + 1, 20, -36 + c_ * 12 + 2, 110, WOOD_M)
    s.R(322, 30, 358, 34, WOOD_DD)
    s.PG([(332, 24), (352, 24), (356, 30), (328, 30)], (36, 52, 96))
    s.R(340, 25, 344, 28, GOLD)
    s.PG([(330, 38), (350, 38), (356, 84), (324, 84)], (236, 190, 50))
    s.PG([(330, 38), (340, 46), (350, 38)], (200, 150, 30))
    s.L(340, 46, 340, 84, (200, 150, 30))
    for by in (54, 64, 74):
        s.P(337, by, DARK)
        s.P(343, by, DARK)
    s.R(318, 132, 358, 160, WOOD_D)
    s.PG([(318, 132), (358, 132), (354, 122), (322, 122)], WOOD_M)
    s.R(318, 132, 358, 134, WOOD_DD)
    for bx in (324, 348):
        s.R(bx, 122, bx + 3, 160, (150, 150, 160))
    s.R(335, 128, 341, 138, GOLD)
    s.shadow_band(0, 10, 0.3)
    s.save("bg-chart.png")


if __name__ == "__main__":
    market()
    gear()
    boat()
    research()
    collection()
    chart()
