#!/usr/bin/env python3
"""Aquarium art -> src/assets/harbour/:
  bg-aquarium.png          the room behind the aquarium screen (an aquarium shop: food tins, bowls, nets), 400x180
  tank-1.png .. tank-4.png the full-screen water view the fish swim in (400x180); each upgrade adds decor: kelp+rocks, coral, arch+chest, ruins+glow
Usage: draw_aquarium_art.py [out_dir]   (needs Pillow; reuses the room helpers of draw_screen_backdrops.py)"""
import math
import os
import random
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import draw_screen_backdrops as B  # noqa: E402  (Scene, palette and room helpers; also reads the optional out_dir argument)

OUT = B.OUT
TW, TH = 400, 180
SAND = 150  # the top of the sand
BAYER = B.BAYER
lerp = B.lerp


def ramp(stops, t):
    t = min(0.9999, max(0.0, t)) * (len(stops) - 1)
    i = int(t)
    return lerp(stops[i], stops[i + 1], t - i)


# ---------------------------------------------------------------- the tank water views
def kelp(d, x, base, h, c1, c2, ph=0.0):
    for k in range(h):
        off = int(2.5 * math.sin(k / 6.0 + ph))
        d.rectangle([x + off, base - k, x + off + 2, base - k], fill=(c1 if k % 5 else c2) + (255,))
    d.ellipse([x - 1, base - h - 3, x + 5, base - h + 3], fill=c1 + (255,))


def rock(d, cx, cy, rx, ry):
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=(98, 104, 120, 255), outline=(52, 32, 34, 255))
    d.ellipse([cx - rx + 2, cy - ry + 1, cx + rx // 2, cy], fill=(138, 146, 164, 255))


def coral(d, cx, base, col, tips=4):
    for a in range(tips):
        ang = math.radians(-70 + a * (140 / max(1, tips - 1)))
        ex, ey = cx + int(16 * math.sin(ang)), base - int(18 * math.cos(ang))
        d.line([(cx, base), (ex, ey)], fill=col + (255,), width=2)
        d.ellipse([ex - 3, ey - 3, ex + 3, ey + 3], fill=lerp(col, (255, 255, 255), 0.35) + (255,))


def chest(d, x, y):
    d.rectangle([x, y, x + 22, y + 14], fill=(124, 78, 44, 255), outline=(52, 32, 34, 255))
    d.rectangle([x, y, x + 22, y + 5], fill=(162, 104, 58, 255), outline=(52, 32, 34, 255))
    d.rectangle([x + 9, y + 4, x + 13, y + 9], fill=(255, 210, 98, 255))
    for k in range(3):
        d.point((x + 4 + k * 6, y - 1), fill=(255, 226, 120, 255))


def anemone(d, cx, base, col):
    for a in range(-3, 4):
        d.line([(cx, base), (cx + a * 3, base - 10 - abs(a))], fill=col + (255,), width=1)
        d.point((cx + a * 3, base - 11 - abs(a)), fill=lerp(col, (255, 255, 255), 0.6) + (255,))


def tank(level):
    img = Image.new("RGBA", (TW, TH))
    px = img.load()
    stops = [(132, 224, 242), (60, 168, 214), (28, 108, 178), (14, 62, 128), (10, 44, 100)]
    for y in range(TH):
        for x in range(TW):
            px[x, y] = ramp(stops, y / TH + (BAYER[y % 4][x % 4] / 16 - 0.5) * 0.08) + (255,)
    rays = Image.new("RGBA", (TW, TH), (0, 0, 0, 0))
    rd = ImageDraw.Draw(rays)
    for k in range(10):
        x = 10 + k * 42
        rd.polygon([(x, 0), (x + 12, 0), (x - 20, SAND), (x - 38, SAND)], fill=(255, 255, 255, 24))
    img.alpha_composite(rays)
    d = ImageDraw.Draw(img)
    rnd = random.Random(level)
    d.rectangle([0, SAND, TW, TH], fill=(214, 186, 130, 255))
    for y in range(SAND, TH):  # the sand darkens toward the bottom
        d.line([(0, y), (TW, y)], fill=lerp((218, 190, 134), (150, 118, 80), (y - SAND) / (TH - SAND)) + (255,))
    for _ in range(260):
        d.point((rnd.randint(0, TW - 1), rnd.randint(SAND, TH - 1)), fill=(244, 226, 176, 255) if rnd.random() < 0.6 else (160, 128, 88, 255))
    d.line([(0, SAND), (TW, SAND)], fill=(176, 146, 96, 255))
    sand_strip = img.crop((0, SAND, TW, TH))  # kept so decor drawn over the sand can be tidied back to it
    green, green2 = (52, 150, 92), (34, 112, 72)
    for x, h, ph in ((16, 64, 0.0), (52, 46, 1.4), (360, 58, 0.6), (384, 40, 2.2)):
        kelp(d, x, SAND, h, green, green2, ph)
    rock(d, 120, SAND + 4, 22, 11)
    rock(d, 310, SAND + 6, 16, 8)
    if level >= 2:
        for x, h, ph in ((84, 52, 3.0), (200, 38, 0.7), (338, 50, 1.9)):
            kelp(d, x, SAND, h, green, green2, ph)
        coral(d, 160, SAND + 2, (240, 120, 150))
        coral(d, 250, SAND + 2, (255, 160, 80), 3)
        coral(d, 30, SAND + 2, (190, 130, 230), 3)
        rock(d, 374, SAND + 8, 14, 7)
    if level >= 3:
        d.ellipse([176, SAND - 40, 232, SAND + 22], fill=(98, 104, 120, 255), outline=(52, 32, 34, 255))  # a rock arch
        d.ellipse([186, SAND - 28, 222, SAND + 26], fill=(24, 94, 158, 255))  # the opening shows water
        img.paste(sand_strip.crop((170, 0, 240, TH - SAND)), (170, SAND))  # the sand runs on under the arch
        chest(d, 262, SAND - 12)
        for sx in (100, 236, 288):
            d.ellipse([sx, SAND + 8, sx + 8, SAND + 14], fill=(250, 226, 214, 255), outline=(176, 130, 110, 255))
        d.polygon([(70, SAND + 10), (76, SAND + 2), (82, SAND + 10), (78, SAND + 14), (74, SAND + 14)], fill=(240, 150, 110, 255), outline=(52, 32, 34, 255))  # a starfish-ish
    if level >= 4:
        for cx_, h in ((22, 44), (40, 66)):  # broken marble columns
            d.rectangle([cx_ + 300, SAND - h, cx_ + 310, SAND], fill=(232, 228, 214, 255), outline=(150, 144, 130, 255))
            d.rectangle([cx_ + 298, SAND - h - 3, cx_ + 312, SAND - h], fill=(244, 240, 228, 255))
        d.ellipse([196, SAND - 56, 232, SAND - 20], outline=(190, 150, 60, 255), width=3)  # a ship's wheel half-buried
        for a in range(0, 180, 45):
            d.line([(214 + int(22 * math.cos(math.radians(a))), SAND - 38 + int(22 * math.sin(math.radians(a)))), (214 - int(22 * math.cos(math.radians(a))), SAND - 38 - int(22 * math.sin(math.radians(a))))], fill=(190, 150, 60, 255))
        anemone(d, 96, SAND + 2, (110, 230, 250))
        anemone(d, 330, SAND + 2, (250, 150, 230))
        anemone(d, 150, SAND + 6, (250, 230, 130))
        glow = Image.new("RGBA", (TW, TH), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        for gx, gy, col in ((96, SAND - 10, (110, 230, 250, 60)), (330, SAND - 10, (250, 150, 230, 60)), (150, SAND - 6, (250, 230, 130, 50))):
            gd.ellipse([gx - 24, gy - 24, gx + 24, gy + 24], fill=col)
        img.alpha_composite(glow)
        d = ImageDraw.Draw(img)
    for _ in range(18 + level * 5):  # bubbles
        bx, by = rnd.randint(4, TW - 6), rnd.randint(6, SAND - 8)
        d.ellipse([bx, by, bx + 2, by + 2], outline=(226, 248, 255, 200))
    img.convert("RGB").save(os.path.join(OUT, f"tank-{level}.png"), optimize=True)
    print("saved tank-%d.png" % level)


# ---------------------------------------------------------------- the room behind the aquarium screen
def room():
    s = B.Scene()
    XL, XR = B.XL, B.XR
    s.vplanks(XL, 0, XR, 100, (34, 78, 96), (22, 52, 68), 12, 21)
    s.planks(XL, 100, XR, 132, B.WOOD_M, B.WOOD_D, 6, 22)
    s.R(XL, 97, XR, 100, B.WOOD_L)
    s.R(XL, 0, XR, 7, B.WOOD_DD)
    s.R(XL, 7, XR, 8, B.WOOD_D)
    # a hanging shop sign with a goldfish
    for x in (132, 188):
        s.L(x, 8, x, 18, B.ROPE)
    s.R(122, 18, 198, 50, B.WOOD_DD)
    s.R(124, 20, 196, 48, (28, 70, 100))
    s.R(124, 20, 196, 21, B.WOOD_L)
    s.fish("goldfish", 160, 34, 34)
    for x in (126, 194):
        s.E(x - 2, 44, x + 2, 48, B.GOLD)
    # shelves of fish food (left)
    for sy in (50, 90):
        s.R(8, sy, 112, sy + 3, B.WOOD_L)
        s.R(8, sy + 4, 112, sy + 5, B.WOOD_DD)
    for i, c in enumerate((B.RED1, B.BLUE1, B.GREEN2, B.GOLD, B.PURPLE, B.TEAL)):
        x = 12 + i * 16
        s.R(x, 28, x + 12, 49, c)
        s.R(x, 28, x + 12, 30, B.lerp(c, B.WHITE, 0.4))
        s.R(x, 49, x + 12, 49, B.lerp(c, B.DARK, 0.4))
        s.R(x + 3, 36, x + 9, 42, B.CREAM)
        s.E(x + 4, 38, x + 8, 40, B.lerp(c, B.DARK, 0.2))
    for i in range(5):
        x = 14 + i * 19
        s.R(x, 66, x + 13, 89, (186, 220, 238))
        s.R(x + 1, 67, x + 2, 88, (232, 246, 252))
        s.R(x - 1, 62, x + 14, 65, B.RED1 if i % 2 else B.BLUE1)
        s.R(x + 2, 74, x + 11, 88, B.lerp((230, 190, 90), B.WHITE, 0.15 * (i % 3)))
    # fish bowls on the counter (right)
    for i, name in enumerate(("goldfish", "tilapia", "seahorse")):
        cx = 214 + i * 40
        s.R(cx - 14, 124, cx + 14, 132, B.WOOD_DD)
        s.E(cx - 16, 96, cx + 16, 128, (150, 210, 236), B.OUTLINE)
        s.E(cx - 14, 104, cx + 14, 126, (60, 150, 214))
        s.fish(name, cx, 116, 22, flip=bool(i % 2))
        s.E(cx - 10, 99, cx - 4, 104, (230, 248, 255))
        s.R(cx - 8, 94, cx + 8, 97, (150, 210, 236))
    # counter and its front
    s.R(XL, 132, XR, 142, B.WOOD_L)
    s.L(XL, 142, XR, 142, (230, 172, 108))
    s.planks(XL, 143, XR, B.H - 1, B.WOOD_M, B.WOOD_D, 8, 23)
    s.R(XL, 143, XR, 144, B.WOOD_DD)
    for x in range(XL, XR, 52):
        s.L(x, 143, x, B.H - 1, B.WOOD_DD)
    s.lantern(120, 54, 24)
    s.lantern(300, 54, 24)
    # the ends: sacks of fish food and a net on the left; a ladder, a bucket and a long-handled net on the right
    for sx, sy in ((-34, 96), (-14, 104)):
        s.PG([(sx, sy + 28), (sx + 2, sy + 4), (sx + 8, sy), (sx + 16, sy + 4), (sx + 20, sy + 28)], (196, 164, 108))
        s.L(sx + 3, sy + 8, sx + 17, sy + 8, (140, 110, 70))
        s.fish("sardine", sx + 10, sy + 18, 12)
    s.L(-30, 14, -8, 60, B.WOOD_L)
    s.E(-38, 54, -6, 82, (150, 190, 200), B.WOOD_L)
    for k in range(-34, -8, 6):
        s.L(k, 56, k, 80, (170, 205, 215))
    for x in (326, 342):
        s.R(x, 40, x + 2, 132, B.WOOD_L)
    for y in range(52, 128, 12):
        s.R(326, y, 344, y + 1, B.WOOD_M)
    s.PG([(348, 112), (360, 112), (357, 132), (351, 132)], (150, 150, 160))
    s.L(348, 112, 360, 112, (190, 190, 200))
    s.L(300 + 50, 20, 300 + 36, 100, B.WOOD_M)
    s.E(344, 8, 358, 28, (150, 190, 200), B.WOOD_L)
    s.shadow_band(0, 10, 0.3)
    s.save("bg-aquarium.png")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for lv in (1, 2, 3, 4):
        tank(lv)
    room()
