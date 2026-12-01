#!/usr/bin/env python3
"""Art for the 'sailing home' screen -> src/assets/harbour/:
  voyage-boat.png   a small fishing boat facing right (120x76), outlined
  voyage-waves-1.png, -2.png, -3.png   seamless 400x56 wave strips (far, middle, near) that the screen scrolls for parallax
  voyage-shore.png  a hazy distant shore with a lighthouse (160x84) that grows as the boat approaches
Usage: draw_voyage_art.py [out_dir]   (needs Pillow)"""
import math
import os
import random
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "..", "src", "assets", "harbour")
OUTLINE = (52, 32, 34, 255)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def outline(im):
    px = im.load()
    out = im.copy()
    op = out.load()
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][3] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < im.width and 0 <= ny < im.height and px[nx, ny][3] > 0:
                        op[x, y] = OUTLINE
                        break
    return out


# ---------------------------------------------------------------- the boat
def boat():
    W, H = 120, 76
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    WHITE, CREAM = (252, 252, 248, 255), (214, 188, 150, 255)
    RED1, RED2 = (200, 66, 54, 255), (158, 44, 48, 255)
    BLUE1, BLUE2 = (56, 100, 188, 255), (38, 68, 144, 255)
    # hull: blue body, white sheer stripe, red boot-top, raised bow at the right
    d.polygon([(6, 46), (112, 36), (104, 62), (24, 66), (10, 56)], fill=BLUE1)
    d.polygon([(6, 46), (112, 36), (110, 44), (7, 53)], fill=WHITE)
    d.polygon([(24, 62), (104, 58), (102, 64), (26, 67)], fill=RED1)
    d.line([(6, 46), (112, 36)], fill=RED2)
    d.polygon([(108, 33), (118, 36), (112, 46)], fill=WHITE)  # bow tip
    d.line([(12, 58), (102, 54)], fill=BLUE2)
    for x in range(20, 100, 14):  # hull planking
        d.line([(x, 56), (x + 2, 64)], fill=BLUE2)
    # cabin, roof, windows
    d.rectangle([50, 16, 86, 37], fill=WHITE)
    d.rectangle([50, 16, 86, 18], fill=CREAM)
    d.rectangle([46, 11, 90, 15], fill=RED1)
    d.rectangle([46, 15, 90, 15], fill=RED2)
    for wx in (55, 65, 75):
        d.rectangle([wx, 22, wx + 6, 29], fill=(110, 170, 220, 255))
        d.point((wx, 22), fill=(200, 236, 252, 255))
    d.rectangle([56, 3, 80, 10], fill=WHITE)  # a little bridge on the roof
    d.rectangle([58, 5, 78, 8], fill=(110, 170, 220, 255))
    # mast, rigging and a flag
    d.rectangle([22, 2, 23, 40], fill=(76, 48, 36, 255))
    d.line([(14, 18), (31, 18)], fill=(76, 48, 36, 255))
    d.polygon([(23, 2), (36, 6), (23, 10)], fill=RED1)
    d.line([(23, 4), (6, 44)], fill=(150, 120, 90, 255))
    d.line([(23, 4), (50, 16)], fill=(150, 120, 90, 255))
    # life ring and a crate on deck
    d.ellipse([90, 38, 100, 48], fill=RED1)
    d.ellipse([92, 40, 98, 46], fill=WHITE)
    d.rectangle([30, 30, 42, 40], fill=(162, 104, 58, 255))
    d.rectangle([30, 30, 42, 31], fill=(200, 138, 80, 255))
    outline(im).save(os.path.join(OUT, "voyage-boat.png"))
    print("saved voyage-boat.png")


# ---------------------------------------------------------------- waves (seamless horizontally)
def waves(n, base, amp, cycles, crest, body, deep, seed):
    W, H = 400, 56
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    px = im.load()
    rnd = random.Random(seed)
    ys = []
    for x in range(W):
        y = base + amp * math.sin(2 * math.pi * cycles * x / W) + amp * 0.4 * math.sin(2 * math.pi * (cycles * 2 + 1) * x / W + 1.3)
        ys.append(round(y))
    for x in range(W):
        for y in range(ys[x], H):
            t = (y - ys[x]) / max(1, H - ys[x])
            c = lerp(body, deep, min(1, t * 1.4))
            if (x + y) % 4 == 0 and t < 0.35:
                c = lerp(c, crest, 0.25)
            px[x, y] = c + (255,)
        px[x, ys[x]] = crest + (255,)
        if ys[x] + 1 < H:
            px[x, ys[x] + 1] = lerp(crest, body, 0.45) + (255,)
        if rnd.random() < 0.05 and ys[x] > 1:  # foam flecks just above the crest
            px[x, ys[x] - 1] = (240, 252, 255, 255)
    im.save(os.path.join(OUT, f"voyage-waves-{n}.png"))
    print("saved voyage-waves-%d.png" % n)


# ---------------------------------------------------------------- a hazy shore
def shore():
    W, H = 160, 84
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    HAZE, HAZE_D, ROCK = (136, 164, 196, 255), (108, 140, 176, 255), (170, 150, 150, 255)
    d.polygon([(0, 84), (6, 58), (24, 40), (52, 30), (84, 28), (112, 38), (140, 56), (160, 84)], fill=HAZE)
    d.polygon([(0, 84), (6, 66), (30, 56), (60, 60), (90, 54), (130, 66), (160, 84)], fill=HAZE_D)
    for x in range(14, 150, 3):  # tree line
        d.point((x, 40 + abs(x - 80) // 5 + (x * 7) % 3), fill=(90, 130, 130, 255))
    # lighthouse
    lx = 96
    for y in range(8, 40):
        half = 3 + (y - 8) // 11
        c = (214, 90, 80, 255) if ((y - 8) // 5) % 2 == 0 else (246, 246, 242, 255)
        d.line([(lx - half, y), (lx + half, y)], fill=c)
    d.rectangle([lx - 5, 6, lx + 5, 8], fill=(60, 50, 60, 255))
    d.rectangle([lx - 3, 0, lx + 3, 5], fill=(255, 238, 170, 255))
    d.polygon([(lx - 4, 0), (lx + 4, 0), (lx, -4 + 4)], fill=(214, 90, 80, 255))
    # a few houses and a pier at the foot
    for hx, hy in ((30, 52), (40, 50), (52, 53)):
        d.rectangle([hx, hy, hx + 8, hy + 6], fill=(246, 228, 188, 255))
        d.polygon([(hx - 1, hy), (hx + 4, hy - 4), (hx + 9, hy)], fill=(200, 80, 66, 255))
    d.rectangle([108, 70, 150, 73], fill=(130, 96, 70, 255))
    for px_ in range(110, 150, 8):
        d.rectangle([px_, 73, px_ + 1, 79], fill=(100, 70, 56, 255))
    im.save(os.path.join(OUT, "voyage-shore.png"))
    print("saved voyage-shore.png")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    boat()
    waves(1, 14, 3, 3, (206, 240, 252), (110, 190, 228), (70, 160, 212), 1)
    waves(2, 12, 4, 4, (190, 232, 250), (50, 140, 206), (28, 100, 176), 2)
    waves(3, 10, 5, 5, (170, 220, 246), (30, 108, 184), (16, 70, 140), 3)
    shore()
