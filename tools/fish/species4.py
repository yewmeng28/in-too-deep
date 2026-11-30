"""22 new species for the mid/late-game regions (cold, oriental, volcanic, Atlantis). 96x60 sprites facing right.
Some are drawn from scratch; others remix the existing normal sprites (aberrant_variants.load + operators).
NEW = {species id: function() -> RGBA image}"""
import math
import os
import random
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fishlib import *  # noqa: E402,F401,F403
import fishlib  # noqa: E402
import aberrant_variants as av  # noqa: E402
from species2 import stamp_path  # noqa: E402


# ============================================================ COLD
def arctic_char():
    s = S()
    x0, x1, cy, H = 16, 78, 30, 9
    cols = ((38, 66, 58), (92, 128, 108), (204, 216, 210), (238, 116, 66))
    sp = body(s, x0, x1, cy, H, cols, pmin=2.2, a=1.45, b=0.66, nose=0.26)
    fin, hot = (206, 212, 220), (240, 124, 70)
    tail(s, x0, cy, 11, 9, 3, fin)
    fin_top(s, sp, 40, 54, 5, lerp(cols[1], fin, 0.4))
    fin_top(s, sp, 28, 32, 2, lerp(cols[1], fin, 0.3))
    fin_bot(s, sp, 36, 48, 4, hot)
    pect(s, 60, cy + 4, 6, hot)
    s.poly([(50, cy + 8), (46, cy + 12), (54, cy + 11)], hot)
    scales(s, sp, 24, 68, 0.12)
    r = random.Random(4)
    for _ in range(34):
        x = r.randint(26, 64)
        t, b = sp[x]
        s.px(x, r.randint(t + 3, (t + b) // 2 + 2), (244, 176, 150))
    shade_edges(s, sp)
    lateral(s, sp, 28, 62, lambda x: cy - 1, (176, 196, 190))
    gill_plate(s, sp, 64, (60, 90, 80))
    eye(s, 70, cy - 3, 3, iris=(240, 220, 120))
    s.line(76, cy + 2, 79, cy + 2, MOUTH)
    return finish(s)


def cod():
    s = S()
    x0, x1, cy, H = 14, 78, 30, 11
    cols = ((64, 66, 40), (118, 110, 70), (184, 172, 120), (236, 230, 208))
    sp = body(s, x0, x1, cy, H, cols, pmin=2.6, a=1.3, b=0.7, nose=0.4)
    fin = lerp(cols[1], (160, 150, 100), 0.4)
    tail(s, x0, cy, 10, 9, 1, fin)
    for xa, xb in ((30, 40), (42, 52), (54, 62)):
        fin_top(s, sp, xa, xb, 5, fin)
    for xa, xb in ((28, 38), (40, 50)):
        fin_bot(s, sp, xa, xb, 4, fin)
    pect(s, 62, cy + 5, 6, fin)
    r = random.Random(3)
    blobs = [(r.randint(24, 70), r.randint(18, 40)) for _ in range(26)]
    for (x, y) in blobs:
        if x in sp and sp[x][0] + 2 < y < sp[x][1] - 3:
            s.disc(x, y, r.choice([1, 1.5, 2]), (74, 68, 40))
    for _ in range(40):
        x = r.randint(22, 70)
        s.px(x, r.randint(sp[x][0] + 2, sp[x][1] - 4), (206, 194, 140))
    shade_edges(s, sp)
    for x in range(26, 70):  # pale lateral line, arching
        s.px(x, cy - 3 + int(round(2.2 * math.sin((x - 26) / 44 * math.pi))) * -1 + 2, (226, 218, 176))
    gill_plate(s, sp, 66, (70, 66, 42))
    eye(s, 71, cy - 3, 3, iris=(236, 226, 150))
    s.line(77, cy + 3, 70, cy + 6, MOUTH)
    s.line(74, cy + 8, 74, cy + 12, (170, 160, 110))  # the chin barbel
    s.disc(74, cy + 13, 1, (200, 190, 140))
    return finish(s)


def icefish():
    s = S()
    x0, x1, cy, H = 14, 80, 30, 8
    cols = ((150, 190, 210), (190, 220, 234), (222, 242, 250), (244, 252, 255))
    sp = body(s, x0, x1, cy, H, cols, pmin=1.6, a=1.5, b=0.65, nose=0.34, dither=0.1)
    fin = (160, 208, 232)
    tail(s, x0, cy, 11, 9, 4, fin)
    fin_top(s, sp, 30, 46, 4, fin)
    fin_top(s, sp, 50, 62, 3, fin)
    fin_bot(s, sp, 34, 56, 3, fin)
    pect(s, 62, cy + 3, 6, fin)
    ribs(s, sp, 24, 60, cy, (250, 254, 255))  # you can see right through it
    for k in range(6):
        s.px(26 + k * 7, cy - 4 + (k % 2), (210, 232, 244))
    shade_edges(s, sp, 0.35, 0.2)
    for y in range(cy - 4, cy + 5):  # blood-red gills: icefish have no haemoglobin elsewhere
        s.px(65, y, (210, 50, 70))
        s.px(66, y, (170, 36, 56)) if y % 2 else None
    s.px(60, cy + 3, (230, 80, 90))  # a visible heart
    s.px(61, cy + 3, (230, 80, 90))
    eye(s, 72, cy - 3, 3, iris=(34, 70, 110))
    s.line(76, cy + 2, 81, cy + 3, (110, 160, 190))
    return finish(s)


def wolffish():
    s = S()
    x0, x1, cy, H = 10, 82, 30, 9
    cols = ((48, 58, 74), (92, 108, 130), (158, 170, 184), (216, 222, 228))
    sp = body(s, x0, x1, cy, H, cols, pmin=2.4, a=1.0, b=0.6, nose=0.78)
    fin = (74, 88, 108)
    tail(s, x0, cy, 8, 6, 0, fin)
    fin_top(s, sp, 22, 66, 4, fin, spiky=True, lean=0.4, web=0.8)
    fin_bot(s, sp, 26, 52, 3, fin)
    pect(s, 62, cy + 4, 6, fin)
    top, bot = sp, sp
    for x in range(26, 68, 8):  # dark vertical bands
        for y in range(sp[x][0] + 1, sp[x][1]):
            s.tint(x, y, OL, 0.38)
            s.tint(x + 1, y, OL, 0.22)
    shade_edges(s, sp)
    gill_plate(s, sp, 66, (50, 60, 76))
    open_mouth(s, 83, cy + 1, 3, (196, 204, 214), fang=True)
    for x in range(76, 82, 2):  # great canine teeth
        s.line(x, cy + 1, x, cy + 4, WHITE)
    eye(s, 73, cy - 3, 2, iris=(220, 190, 70))
    s.line(70, cy - 6, 76, cy - 4, OL)  # a permanent scowl
    return finish(s)


def narwhal():
    s = S()
    x0, x1, cy, H = 12, 66, 31, 13
    cols = ((70, 78, 92), (130, 138, 152), (206, 210, 218), (244, 246, 250))
    sp = body(s, x0, x1, cy, H, cols, pmin=2.4, a=1.35, b=0.62, nose=0.72)
    r = random.Random(6)
    for _ in range(40):  # mottled skin
        x = r.randint(16, 62)
        t, b = sp[x]
        s.disc(x, r.randint(t + 2, (t + b) // 2 + 3), r.choice([1, 1, 1.5, 2]), (58, 66, 82))
    s.poly([(x0 + 3, cy - 1), (x0 - 10, cy - 13), (x0 - 4, cy), (x0 - 10, cy + 13), (x0 + 3, cy + 1)], (84, 92, 108))  # flukes
    s.line(x0 + 1, cy, x0 - 8, cy - 9, (122, 130, 148))
    s.line(x0 + 1, cy, x0 - 8, cy + 9, (122, 130, 148))
    s.poly([(46, cy + 5), (36, cy + 15), (44, cy + 9)], (96, 104, 120))  # flipper
    shade_edges(s, sp)
    eye(s, 56, cy - 3, 2, iris=(30, 34, 46))
    s.px(46, cy - 11, OL)  # blowhole
    s.line(60, cy + 3, 66, cy + 2, (60, 66, 82))
    for i in range(0, 30):  # the spiral tusk
        x = 66 + i
        y = cy - 1 - i * 0.12
        c = (250, 248, 232) if (i // 2) % 2 == 0 else (206, 200, 178)
        s.px(x, y, c)
        s.px(x, y + 1, lerp(c, OL, 0.3))
    return finish(s)


def greenland_shark():
    s = av.load("great-white")
    av.gradmap(s, (24, 28, 36), (76, 82, 90), (150, 152, 150))
    r = random.Random(2)
    for _ in range(60):
        x, y = r.choice(av.opaque_pts(s))
        s.px(x, y, (36, 40, 46))
    s.disc(76, 28, 2, (236, 240, 244))  # the parasitic copepod hanging from its eye
    s.line(76, 29, 76, 36, (230, 236, 240))
    s.px(75, 37, (230, 236, 240))
    s.px(77, 37, (230, 236, 240))
    return finish(s)


# ============================================================ ORIENTAL
def goldfish():
    s = S()
    x0, x1, cy, H = 26, 72, 30, 11
    cols = ((190, 60, 16), (238, 124, 36), (252, 190, 90), (255, 238, 204))
    veil = (250, 160, 60)
    for k, c in enumerate(((236, 110, 40), (250, 160, 70), (255, 214, 150))):  # a big flowing veil tail
        L = 22 - k * 3
        s.poly([(x0 + 3, cy - 1), (x0 - L, cy - 15 + k * 2), (x0 - L + 6, cy - 4), (x0 - L - 1, cy + 3), (x0 - L + 5, cy + 12), (x0 - L + 1, cy + 16 - k * 2), (x0 + 3, cy + 1)], c)
    for ang in range(-14, 15, 3):
        s.line(x0 + 1, cy, x0 - 18, cy + ang, lerp(veil, OL, 0.3))
    sp = body(s, x0, x1, cy, H, cols, pmin=2.8, a=1.2, b=0.7, nose=0.5)
    fin_top(s, sp, 38, 58, 13, veil, lean=0.3)
    fin_bot(s, sp, 38, 50, 8, veil)
    s.poly([(56, cy + 9), (46, cy + 20), (58, cy + 14)], veil)
    scales(s, sp, 30, 66, 0.12, size=3, hl=0.2)
    shade_edges(s, sp)
    eye(s, 66, cy - 3, 3, iris=(255, 226, 120))
    s.line(70, cy + 3, 73, cy + 2, (190, 80, 40))
    return finish(s)


def carp():
    s = S()
    x0, x1, cy, H = 12, 80, 30, 9
    cols = ((60, 54, 22), (160, 136, 52), (222, 198, 106), (250, 240, 190))
    sp = body(s, x0, x1, cy, H, cols, pmin=2.4, a=1.4, b=0.68, nose=0.34)
    fin = (130, 108, 46)
    tail(s, x0, cy, 11, 10, 3, fin)
    fin_top(s, sp, 30, 56, 6, fin, lean=0.3)
    fin_bot(s, sp, 28, 38, 4, fin)
    pect(s, 62, cy + 4, 7, fin)
    s.poly([(50, cy + 8), (46, cy + 13), (56, cy + 12)], fin)
    scales(s, sp, 22, 70, 0.34, size=4, hl=0.24)  # big, metallic scales
    shade_edges(s, sp)
    gill_plate(s, sp, 66, (70, 60, 26))
    eye(s, 72, cy - 3, 3, iris=(240, 210, 110))
    for k, a in enumerate((0.25, 0.9)):  # twin barbels
        tentacle(s, 80, cy + 3, 8, a, (150, 126, 56), (230, 206, 130), seed=k, amp=0.8, glow=False)
    return finish(s)


def arowana():
    s = S()
    x0, x1, cy, H = 10, 82, 30, 8
    cols = ((50, 58, 66), (150, 164, 172), (214, 222, 226), (250, 226, 222))
    sp = body(s, x0, x1, cy, H, cols, pmin=2.2, a=1.15, b=0.6, nose=0.5, topf=0.9)
    red = (232, 84, 64)
    tail(s, x0, cy, 9, 8, 0, red)
    fin_top(s, sp, 44, 70, 5, red, lean=0.3)
    fin_bot(s, sp, 34, 70, 6, red, lean=0.3)
    pect(s, 64, cy + 3, 7, lerp(red, WHITE, 0.3))
    scales(s, sp, 14, 76, 0.3, size=4, hl=0.3)
    for x in range(16, 76, 4):  # reddish edges to the scales
        s.tint(x, sp[x][0] + 3, red, 0.3)
    shade_edges(s, sp)
    gill_plate(s, sp, 68, (84, 96, 104))
    s.poly([(80, cy + 1), (86, cy - 4), (83, cy + 3)], (214, 222, 226))  # upturned lower jaw
    s.line(82, cy + 1, 86, cy - 3, MOUTH)
    eye(s, 73, cy - 3, 3, iris=(244, 200, 90))
    for k, a in enumerate((0.7, 1.15)):  # long barbels
        tentacle(s, 82, cy + 3, 9, a, (220, 200, 190), (250, 236, 230), seed=k, amp=0.8, glow=False)
    return finish(s)


def dragon_carp():
    s = av.load("koi")
    av.gradmap(s, (90, 20, 10), (230, 150, 30), (255, 244, 170))
    top, bot = av.edges(s)
    for x in range(26, 72, 3):  # a mane of flame down the spine
        if x in top:
            s.poly([(x, top[x] + 1), (x + 3, top[x] + 1), (x + 1, top[x] - 5 - (x % 3))], (230, 70, 40))
            s.px(x + 1, top[x] - 5 - (x % 3), (255, 220, 90))
    for k, a in enumerate((-0.15, 0.55)):  # long drifting whiskers
        tentacle(s, 76, 33, 22, a, (255, 210, 90), (255, 240, 170), seed=k, amp=2.0, glow=False)
    s.line(68, 22, 64, 12, (210, 190, 120))  # antlers
    s.line(64, 12, 60, 9, (210, 190, 120))
    s.line(64, 12, 66, 8, (210, 190, 120))
    s.line(72, 23, 74, 13, (210, 190, 120))
    s.line(74, 13, 78, 11, (210, 190, 120))
    s.line(74, 13, 74, 8, (210, 190, 120))
    s.glow(70, 28, (255, 214, 90), 9)
    eye(s, 70, 29, 3, iris=(255, 70, 40))
    return finish(s)


# ============================================================ VOLCANIC
def cinder_crab():
    s = av.load("hermit-crab")
    av.gradmap(s, (4, 2, 6), (44, 20, 24), (230, 110, 36))
    av.cracks(s, (255, 200, 70), 12, 4, glow_color=(255, 140, 40))
    s.glow(30, 34, (255, 120, 40), 12)
    return finish(s)


def fire_eel():
    s = av.load("eel")
    av.gradmap(s, (24, 6, 4), (210, 62, 8), (255, 226, 110))
    top, _ = av.edges(s)
    for x in range(14, 86, 2):
        if x in top:
            s.px(x, top[x] - 1, (255, 150, 40))
            s.px(x, top[x] - 2 - (x % 3), (255, 210, 80))
    av.body_dots(s, 6, (255, 220, 90), offset=2)
    s.glow(80, 24, (255, 180, 60), 7)
    return finish(s)


def lava_salamander():
    s = S()
    dark, mid, hot = (28, 22, 30), (66, 40, 44), (255, 150, 40)
    for x in range(8, 66):  # tail, tapering
        t = (x - 8) / 58
        hh = 1.2 + 4.2 * t ** 0.8
        s.disc(x, 34 + math.sin(x * 0.35) * 1.4, hh, mid)
        s.disc(x, 33 + math.sin(x * 0.35) * 1.4, hh - 1.2, dark)
    for x in range(10, 30):  # tail fin
        s.px(x, 29 + int(math.sin(x * 0.35) * 1.4) - (30 - x) // 12, (200, 70, 30))
    sp = ellipse_spans(46, 33, 20, 8)
    paint(s, sp, (dark, mid, (96, 56, 50)), dither=0.2)
    for (lx, ly) in ((30, 40), (40, 41), (54, 41), (62, 40)):  # four stubby legs
        s.line(lx, ly, lx - 2, ly + 7, mid)
        s.line(lx + 1, ly, lx - 1, ly + 7, dark)
        s.line(lx - 4, ly + 8, lx + 1, ly + 8, mid)
    hsp = ellipse_spans(70, 31, 12, 8)
    paint(s, hsp, (dark, mid, (110, 66, 56)), dither=0.2)
    for k in range(3):  # feathery external gills
        gy = 24 + k * 2
        s.line(62, gy + 2, 54, gy - 5 + k * 3, (236, 70, 50))
        s.line(63, gy + 3, 56, gy - 3 + k * 3, (255, 130, 80))
        s.px(54, gy - 5 + k * 3, (255, 210, 120))
    r = random.Random(5)
    for _ in range(26):
        x = r.randint(12, 76)
        y = r.randint(28, 38)
        if s.solid(x, y):
            s.disc(x, y, 1, hot)
    s.glow(46, 34, (255, 130, 40), 10)
    eye(s, 75, 28, 2, iris=(255, 214, 90))
    s.line(78, 34, 83, 33, (255, 120, 60))
    return finish(s)


def obsidian_ray():
    s = av.load("stingray")
    av.gradmap(s, (4, 4, 12), (30, 30, 66), (190, 170, 230))
    top, bot = av.edges(s)
    for x in range(24, 78):
        s.tint(x, top[x] + 1, (255, 70, 50), 0.7)
        s.tint(x, bot[x] - 1, (255, 70, 50), 0.7)
    av.cracks(s, (255, 90, 50), 7, 3, glow_color=(255, 80, 50))
    return finish(s)


def pyre_puffer():
    s = av.load("pufferfish")
    av.gradmap(s, (46, 8, 4), (222, 70, 16), (255, 222, 120))
    av.spikes(s, "top", 30, 60, 3, 6, (255, 150, 40), tip=(255, 226, 120), jitter=1)
    av.spikes(s, "bottom", 32, 58, 4, 4, (255, 130, 30), tip=(255, 210, 100))
    av.cracks(s, (255, 220, 90), 5, 8, glow_color=(255, 160, 50))
    s.glow(45, 31, (255, 120, 40), 13)
    return finish(s)


def magma_serpent():
    s = S()
    N = 300
    pts = []
    for i in range(N):
        u = i / (N - 1)
        pts.append((8 + u * 78, 33 + 12 * math.sin(u * math.pi * 2.6 + 0.4), u))
    cols = ((10, 6, 10), (44, 20, 22), (96, 40, 30), (190, 80, 36))

    def rad(u):
        r = 1.8 + 3.4 * min(1.0, u * 2.0)
        return r + (1.8 if u > 0.94 else 0)

    for x, y, u in pts:
        r = rad(u)
        s.disc(x, y + 1, r, cols[3])
        s.disc(x, y, r - 0.6, cols[2])
        s.disc(x, y - 0.8, r - 1.4, cols[1])
        s.disc(x, y - 1.6, r - 2.2, cols[0])
    for i, (x, y, u) in enumerate(pts):
        r = rad(u)
        if i % 5 == 0 and 0.04 < u < 0.92:
            s.line(x, y - r, x - 1, y - r - 4 - (i % 3), (240, 100, 30))  # a crest of flame spines
            s.px(x - 1, y - r - 4 - (i % 3), (255, 224, 110))
        if i % 11 == 0:
            s.px(x, y + r - 1, (255, 190, 70))  # glowing belly plates
            s.glow(x, y + r - 1, (255, 150, 50), 3)
    hx, hy, _ = pts[-1]
    s.line(hx - 2, hy - 6, hx - 6, hy - 12, (210, 190, 150))  # horns
    s.line(hx + 1, hy - 6, hx + 2, hy - 13, (210, 190, 150))
    eye(s, int(hx) - 1, int(hy) - 2, 2, iris=(255, 200, 60))
    s.glow(hx - 1, hy - 2, (255, 150, 40), 7)
    open_mouth(s, int(hx) + 4, int(hy) + 1, 3, (200, 90, 40), fang=True)
    s.glow(int(hx) + 3, int(hy) + 3, (255, 130, 30), 6)
    return finish(s)


# ============================================================ ATLANTIS
def nautilus():
    s = S()
    cx, cy, R = 40, 30, 21
    for y in range(cy - R, cy + R + 1):
        for x in range(cx - R, cx + R + 1):
            dx, dy = x - cx, y - cy
            r = math.hypot(dx, dy)
            if r <= R and not (dx > 8 and abs(dy) < 8 + (dx - 8) * 0.4):
                th = math.atan2(dy, dx)
                stripe = int((th / math.pi) * 3 + r * 0.22 + 20) % 2
                base = (250, 236, 206) if stripe else (210, 108, 56)
                light = lerp(base, WHITE, 0.25) if (dy < -r * 0.3) else lerp(base, OL, 0.25) if dy > r * 0.45 else base
                s.px(x, y, light)
    for a in range(0, 360, 4):  # the spiral chambers
        rr = 3 + a / 360 * 16
        s.tint(cx + math.cos(math.radians(a * 1.5)) * rr, cy + math.sin(math.radians(a * 1.5)) * rr, OL, 0.4)
    s.ell(cx + 18, cy + 1, 5, 9, (210, 120, 90))  # the hood where the animal comes out
    for k in range(9):  # tentacles
        ang = -0.5 + k * 0.13
        tentacle(s, cx + 20, cy - 6 + k * 1.6, 17 + (k % 3) * 4, ang, (250, 196, 170), (255, 226, 214), seed=k, amp=1.3, glow=False)
    eye(s, cx + 21, cy - 2, 3, iris=(30, 24, 36), pupil=(10, 6, 14))
    return finish(s)


def leafy_sea_dragon():
    s = av.load("seahorse")
    av.gradmap(s, (66, 56, 8), (186, 168, 40), (242, 238, 150))
    r = random.Random(9)
    top, bot = av.edges(s)
    pts = [(x, y) for (x, y) in av.opaque_pts(s) if not all(s.solid(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
    for _ in range(24):  # leaf-like appendages sprouting from the silhouette
        x, y = r.choice(pts)
        ang = r.uniform(0, 2 * math.pi)
        L = r.randint(4, 7)
        ex, ey = x + math.cos(ang) * L, y + math.sin(ang) * L
        mx, my = (x + ex) / 2, (y + ey) / 2
        c = r.choice([(70, 150, 70), (120, 180, 80), (200, 190, 60)])
        s.poly([(x, y), (mx - math.sin(ang) * 2, my + math.cos(ang) * 2), (ex, ey), (mx + math.sin(ang) * 2, my - math.cos(ang) * 2)], c)
        s.line(x, y, ex, ey, lerp(c, OL, 0.35))
    return finish(s)


def _bez(p0, c, p1, n=16):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]) for t in (i / n for i in range(n + 1))]


def royal_angelfish():
    """a true angelfish: tall disc body, sweeping curved fins, scalloped tail fan, royal bars and a crown crest"""
    s = S()
    cx, cy, rx, ry = 50, 31, 14, 19
    gold, gold_l, gold_d = (244, 200, 72), (255, 240, 160), (176, 120, 24)
    blue, blue_l = (22, 44, 140), (70, 124, 232)

    def fin(base_a, base_b, tip, c_lead, c_trail, n_rays):
        lead = _bez(base_a, c_lead, tip)
        trail = _bez(tip, c_trail, base_b)
        s.poly(lead + trail[1:], (246, 178, 60))
        for i in range(n_rays + 1):  # rays fanning from the base to the trailing edge
            t = i / n_rays
            b = (base_a[0] + (base_b[0] - base_a[0]) * t, base_a[1] + (base_b[1] - base_a[1]) * t)
            e = trail[min(len(trail) - 1, int(t * (len(trail) - 1)))]
            s.line(b[0], b[1], e[0], e[1], lerp((246, 178, 60), OL, 0.28))
        for (x, y) in lead:
            s.px(x, y, blue_l)
            s.px(x, y + (1 if base_a[1] < 30 else -1), blue)
        for (x, y) in trail[::2]:
            s.px(x, y, gold_l)

    fin((54, 15), (38, 20), (11, 2), (36, -5), (22, 14), 10)  # long dorsal sweep
    fin((54, 47), (38, 42), (11, 59), (36, 67), (22, 48), 10)  # and anal sweep
    # scalloped tail fan
    pts = [(38, 27)]
    for a in range(-62, 63, 12):
        r = 17 + (3 if (a // 12) % 2 == 0 else 0)
        pts.append((38 - r * math.cos(math.radians(a)), 31 + r * math.sin(math.radians(a)) * 1.15))
    pts.append((38, 35))
    s.poly(pts, gold)
    for a in range(-60, 61, 15):
        s.line(38, 31, 38 - 18 * math.cos(math.radians(a)), 31 + 18 * math.sin(math.radians(a)) * 1.15, blue if (a // 15) % 2 else gold_d)
    for (x, y) in pts[1:-1]:
        s.px(x, y, gold_l)
    # body: curved royal-blue and gold bars, golden face
    sp = ellipse_spans(cx, cy, rx, ry)
    for x, (top, bot) in sp.items():
        for y in range(top, bot + 1):
            dy = (y - cy) / ry
            bar = int((x - cx + 22 * dy * dy) // 4)
            if x >= cx + 5:
                c = gold if dy < 0.5 else gold_l
            else:
                c = gold if bar % 3 == 0 else blue if dy < 0.2 else blue_l
            if dy > 0.5 and x < cx + 5:
                c = lerp(c, gold_l, 0.35)
            if bayer(x, y) < 0.18:
                c = lerp(c, OL, 0.12)
            s.px(x, y, c)
    for y in range(sp[cx + 7][0] + 2, sp[cx + 7][1] - 1):  # dark band through the eye
        s.px(cx + 6, y, blue)
        s.px(cx + 7, y, (14, 28, 100))
    shade_edges(s, sp, 0.3, 0.3)
    for k, hx in enumerate((cx + 3, cx + 7, cx + 11)):  # a little crown crest on the forehead
        t = sp[hx][0]
        s.poly([(hx - 1, t + 1), (hx + 2, t + 1), (hx + 0.5, t - 5 - (k == 1) * 2)], gold_l)
        s.px(hx, t - 4 - (k == 1) * 2, (255, 90, 80))
    eye(s, cx + 9, cy - 4, 3, iris=(255, 234, 120))
    s.line(cx + rx - 1, cy + 3, cx + rx + 1, cy + 4, MOUTH)
    tentacle(s, cx + 4, cy + ry - 2, 11, 1.95, gold_l, gold_l, seed=1, amp=0.8, glow=False)  # trailing pelvic filament
    return finish(s)


def pearl_clam():
    """a giant fluted clam, open: iridescent nacre, a frilled mantle and a great glowing pearl"""
    s = S()

    def fill(cx, cy, rx, ry, fn, flute=0, amp=0.0, ymin=0, ymax=CH - 1):
        for y in range(max(ymin, int(cy - ry * 1.15)), min(ymax, int(cy + ry * 1.15)) + 1):
            for x in range(int(cx - rx * 1.15), int(cx + rx * 1.15) + 1):
                dx, dy = (x - cx) / rx, (y - cy) / ry
                ang = math.atan2(dy, dx)
                rim = 1 + (amp * math.cos(flute * ang) if flute else 0)
                r = math.hypot(dx, dy)
                if r <= rim:
                    c = fn(dx, dy, ang, r / rim)
                    if c:
                        s.px(x, y, c)

    def nacre(dx, dy, ang, r):
        c = lerp((252, 240, 250), (196, 212, 246), min(1, r * 0.9))
        irid = math.sin(r * 11 + ang * 2.0) * 0.5 + 0.5
        c = lerp(c, (250, 190, 226) if irid > 0.5 else (170, 240, 236), 0.22 * abs(math.sin(r * 7 + dy * 3)))
        if dy < -0.62:
            c = lerp(c, (140, 110, 160), 0.25 + 0.4 * (-dy - 0.62))  # the hinge end is darker
        if r > 0.86:  # the thick, ribbed rim of the shell
            rib = math.cos(11 * ang)
            c = lerp((226, 188, 212), (150, 108, 140), 0.5 + 0.5 * rib)
        return c

    fill(46, 21, 31, 19, nacre, flute=11, amp=0.055, ymax=38)  # the raised upper shell, seen from inside

    def exterior(dx, dy, ang, r):
        rib = math.cos(13 * ang)
        c = lerp((222, 192, 176), (140, 100, 126), 0.45 + 0.35 * dy + 0.3 * rib)
        if r > 0.93:
            c = lerp(c, (236, 214, 220), 0.5)
        return c

    fill(46, 40, 33, 18, exterior, flute=13, amp=0.065, ymin=40)  # the lower shell: a fluted bowl
    for x in range(14, 79):  # lip of the lower shell
        s.px(x, 40, (236, 214, 224))
    fill(46, 39, 30, 8, lambda dx, dy, a, r: lerp((236, 222, 246), (190, 176, 226), r), ymax=40)  # nacre inside the bowl
    for x in range(17, 76):  # frilled mantle along the lip, with iridescent speckles
        y = 38 + int(round(1.6 * math.sin(x * 0.95)))
        s.px(x, y - 1, (160, 230, 232) if x % 3 else (250, 190, 230))
        s.px(x, y, (86, 70, 170))
        s.px(x, y + 1, (126, 104, 206))
    s.ell(46, 36, 19, 5, (200, 132, 180))  # the soft body cushion the pearl rests on
    s.ell(45, 35, 15, 3, (230, 168, 206))
    # the pearl
    s.disc(46, 29, 9, (214, 198, 234))
    s.disc(46, 29, 8, (238, 226, 248))
    s.disc(45, 27, 6, (252, 244, 252))
    s.disc(43, 24, 2.4, WHITE)
    for a in range(200, 340, 6):  # a rosy rim light
        s.px(46 + 8 * math.cos(math.radians(a - 180)), 29 + 8 * math.sin(math.radians(a - 180)) * -1, (246, 196, 232))
    s.glow(46, 29, (255, 214, 238), 14)
    for (bx, by) in ((18, 46), (73, 48), (62, 55), (30, 53)):  # barnacles
        s.poly([(bx - 1, by), (bx + 1, by), (bx, by - 2)], (240, 240, 228))
    tentacle(s, 14, 50, 10, 2.3, (50, 160, 100), (90, 200, 130), seed=2, amp=1.1, glow=False)
    return finish(s)


def _tail(s, pts, radii, cols, fluke, fluke_c):
    """a scaled, S-curved tail with a flared fluke"""
    seg = stamp_path(s, pts, radii, lambda x, y, r, i, n: s.disc(x, y, r, cols[1]))
    for (x, y, r) in seg:
        s.disc(x - 0.9, y - 0.9, max(0.5, r - 1.6), cols[2])
        s.disc(x + 1.0, y + 1.1, max(0.5, r - 2.6), cols[0]) if r > 3 else None
    for i in range(0, len(seg), 3):  # overlapping scales
        x, y, r = seg[i]
        if r > 2.5:
            for dx in (-2, 0, 2):
                s.tint(x + dx, y + 1 + abs(dx) * 0.4, OL, 0.32)
                s.tint(x + dx, y - 1 + abs(dx) * 0.4, WHITE, 0.2)
    s.poly(fluke, fluke_c)
    ex, ey = fluke[0]
    for (fx, fy) in fluke[2:5]:
        s.line(ex, ey, fx, fy, lerp(fluke_c, OL, 0.3))
        s.line(ex, ey - 1, fx, fy - 1, lerp(fluke_c, WHITE, 0.25))


def _skin_row(s, y, xl, xr, skin):
    for x in range(int(xl), int(xr) + 1):
        t = (x - xl) / max(1, xr - xl)
        c = skin[2] if t < 0.28 else skin[1] if t < 0.72 else skin[0]
        if bayer(x, y) < 0.14:
            c = lerp(c, skin[0], 0.4)
        s.px(x, y, c)


def merfolk(female):
    """upright portraits: face, hair, arms, a scaled S-curve tail. Merman: crown + trident. Mermaid: flowing hair, shell top, glowing pearl."""
    s = S()
    skin = ((196, 140, 100), (232, 180, 138), (250, 212, 176))
    if female:
        tail_c = ((74, 26, 120), (176, 70, 196), (255, 176, 236))
        fluke_c = (214, 110, 226)
        hair = ((120, 30, 24), (210, 80, 40), (255, 150, 80))
    else:
        tail_c = ((8, 60, 78), (24, 160, 160), (200, 240, 210))
        fluke_c = (40, 190, 180)
        hair = ((14, 76, 110), (34, 140, 180), (110, 210, 230))
    # --- tail first (behind the torso)
    pts = [(38, 36), (41, 42), (37, 49), (29, 54), (22, 54)]
    _tail(s, pts, [8.2, 8, 6.2, 4.4, 2.8], tail_c, [(24, 54), (14, 46), (9, 49), (12, 55), (6, 59), (15, 60), (24, 57)], fluke_c)
    # --- hair behind the head (mermaid: long and flowing)
    if female:
        s.poly([(29, 9), (34, 2), (44, 2), (49, 9), (53, 22), (55, 34), (49, 38), (46, 26), (30, 26), (27, 38), (21, 34), (24, 22)], hair[1])
        for k in range(7):
            sx = 24 + k * 5
            s.line(sx, 14 + k % 2, sx - 2 + (k % 3), 36 - (k % 2) * 2, hair[2] if k % 2 else hair[0])
    # --- torso
    for y in range(20, 38):
        t = (y - 20) / 17
        half = 14 - 6.5 * t ** 0.9
        _skin_row(s, y, 38 - half, 38 + half, skin)
    if not female:
        s.line(33, 24, 38, 27, skin[0])  # pectorals
        s.line(43, 24, 38, 27, skin[0])
        s.line(38, 28, 38, 35, skin[0])  # abs
        for yy in (29, 32):
            s.line(34, yy, 42, yy, skin[0])
        for x in range(27, 50, 2):  # a belt of woven gold
            s.px(x, 36, (232, 190, 70))
    else:
        for (bx, by) in ((33, 25), (43, 25)):  # a seashell top
            s.poly([(bx - 5, by + 2), (bx + 5, by + 2), (bx, by - 4)], (255, 170, 196))
            for k in (-3, -1, 1, 3):
                s.line(bx, by + 2, bx + k, by - 2, (226, 120, 156))
            s.px(bx, by - 4, WHITE)
        for k in range(9):  # pearl necklace
            s.px(31 + k * 1.6, 19 + 2.5 * math.sin(k / 8 * math.pi), (250, 240, 246))
    # --- arms
    stamp_path(s, [(26, 23), (20, 30), (24, 37)], [3.4, 2.8, 2.4], lambda x, y, r, i, n: (s.disc(x, y, r, skin[1]), s.disc(x - 0.6, y - 0.6, max(0.5, r - 1.2), skin[2])))  # resting arm
    if female:
        stamp_path(s, [(51, 23), (57, 17), (54, 9)], [3.4, 2.8, 2.4], lambda x, y, r, i, n: (s.disc(x, y, r, skin[1]), s.disc(x - 0.6, y - 0.6, max(0.5, r - 1.2), skin[2])))
        s.disc(53, 6, 3.4, (244, 236, 252))  # a glowing pearl held up
        s.disc(52, 5, 1.4, WHITE)
        s.glow(53, 6, (255, 214, 240), 9)
    else:
        stamp_path(s, [(51, 23), (59, 29), (63, 19)], [3.6, 3.0, 2.6], lambda x, y, r, i, n: (s.disc(x, y, r, skin[1]), s.disc(x - 0.6, y - 0.6, max(0.5, r - 1.2), skin[2])))
        for y in range(5, 59):  # the trident
            s.px(64, y, (222, 176, 66))
            s.px(65, y, (150, 108, 36))
        for (x0, x1) in ((64, 64), (58, 70)):
            pass
        s.poly([(63, 6), (66, 6), (64.5, -1)], (250, 226, 120))
        s.line(58, 11, 58, 4, (226, 180, 70))
        s.line(59, 11, 59, 4, (150, 108, 36))
        s.line(70, 11, 70, 4, (226, 180, 70))
        s.line(71, 11, 71, 4, (150, 108, 36))
        s.poly([(57, 4), (60, 4), (58.5, -1)], (250, 226, 120))
        s.poly([(69, 4), (72, 4), (70.5, -1)], (250, 226, 120))
        s.line(58, 11, 71, 11, (226, 180, 70))
        s.line(58, 12, 71, 12, (150, 108, 36))
        s.disc(64, 12, 1.6, (255, 90, 90))
    # --- neck and head
    for y in range(17, 21):
        _skin_row(s, y, 35, 41, skin)
    s.disc(38, 11, 6.6, skin[1])
    s.disc(37, 10, 5.2, skin[2])
    for yy in range(7, 17):  # shade the right side of the face
        for xx in range(41, 45):
            if math.hypot(xx - 38, yy - 11) <= 6.6:
                s.px(xx, yy, skin[0] if (xx + yy) % 3 else skin[1])
    s.px(35, 10, DARKP)
    s.px(35, 9, DARKP) if female else None
    s.px(41, 10, DARKP)
    s.px(41, 9, DARKP) if female else None
    s.px(34, 10, WHITE)
    s.px(42, 10, WHITE)
    s.line(33, 8, 36, 8 - (1 if female else 0), hair[0])  # brows / lashes
    s.line(40, 8 - (1 if female else 0), 43, 8, hair[0])
    s.px(38, 13, skin[0])
    s.line(36, 15, 40, 15, (200, 84, 90))
    for (ex, ey) in ((31, 11), (45, 11)):  # fin-ears
        s.poly([(ex, ey - 1), (ex + (-4 if ex < 38 else 4), ey - 4), (ex + (-3 if ex < 38 else 3), ey + 2)], tail_c[1])
    # --- hair on top / beard / crown
    if female:
        s.poly([(31, 9), (35, 3), (43, 3), (46, 9), (44, 7), (38, 6), (33, 8)], hair[1])
        s.line(34, 5, 30, 14, hair[2])
        s.line(42, 5, 46, 14, hair[2])
        s.poly([(36, 3), (38, 0), (40, 3)], (255, 214, 90))  # a tiny starfish tiara
        s.px(38, 1, (255, 120, 140))
    else:
        s.poly([(31, 9), (33, 3), (38, 2), (43, 3), (45, 9), (43, 6), (38, 5), (33, 6)], hair[1])
        for k in range(4):
            s.line(32 - k, 5 + k, 26 - k * 2, 8 + k * 2, hair[2])  # swept-back hair
        s.poly([(33, 13), (43, 13), (41, 22), (38, 24), (35, 22)], (214, 232, 240))  # salt-white beard
        s.line(36, 16, 36, 21, (170, 196, 208))
        s.line(40, 16, 40, 21, (170, 196, 208))
        s.poly([(32, 5), (34, -1), (36, 4), (38, -2), (40, 4), (42, -1), (44, 5)], (250, 210, 80))  # golden crown
        s.px(38, 0, (255, 90, 90))
        s.line(32, 5, 44, 5, (200, 150, 40))
    s.glow(38, 28, (160, 240, 255) if not female else (255, 190, 240), 8)
    return finish(s)


NEW = {
    "arctic-char": arctic_char, "cod": cod, "icefish": icefish, "wolffish": wolffish, "narwhal": narwhal, "greenland-shark": greenland_shark,
    "goldfish": goldfish, "carp": carp, "arowana": arowana, "dragon-carp": dragon_carp,
    "cinder-crab": cinder_crab, "fire-eel": fire_eel, "lava-salamander": lava_salamander, "obsidian-ray": obsidian_ray, "pyre-puffer": pyre_puffer, "magma-serpent": magma_serpent,
    "royal-angelfish": royal_angelfish, "nautilus": nautilus, "pearl-clam": pearl_clam, "leafy-sea-dragon": leafy_sea_dragon,
    "merman": lambda: merfolk(False), "mermaid": lambda: merfolk(True),
}


def build_all(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    for sid, fn in NEW.items():
        fn().save(os.path.join(out_dir, f"{sid}.png"))
    return list(NEW)


if __name__ == "__main__":
    print(len(build_all(sys.argv[1] if len(sys.argv) > 1 else "species4-out")), "species written")
