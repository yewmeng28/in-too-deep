"""Sheet 2: catfish, koi, seahorse, stingray, anglerfish, swordfish (normal + aberrant)."""
import math
import random

from fishlib import *


def catfish(ab):
    s = S()
    x0, x1, cy, H = 20, 76, 32, 11
    if ab:
        cols = ((120, 122, 160), (168, 170, 206), (204, 204, 230), (244, 236, 250))
        fin, mott = (176, 154, 214), (96, 84, 150)
    else:
        cols = ((50, 48, 42), (86, 78, 60), (136, 120, 86), (224, 210, 166))
        fin, mott = (98, 88, 68), (36, 32, 28)
    sp = body(s, x0, x1, cy, H, cols, pmin=2.6, a=1.15, nose=0.5, topf=0.92)
    tail(s, x0, cy, 11, 9, 1, fin)
    fin_top(s, sp, 42, 52, 8, fin, lean=0.2)
    fin_top(s, sp, 28, 36, 3, fin)
    fin_bot(s, sp, 26, 46, 5, fin)
    pect(s, 60, cy + 5, 10, fin)
    s.poly([(46, cy + 10), (41, cy + 14), (50, cy + 14)], fin)
    r = random.Random(12)
    for _ in range(9):
        patch(s, sp, r.randint(26, 66), r.randint(cy - 8, cy + 3), r.randint(3, 6), r.randint(2, 4), mott, seed=r.randint(0, 99))
    speckle(s, sp, 3, 90, lerp(mott, WHITE, 0.2), 24, 70)
    shade_edges(s, sp)
    lateral(s, sp, 26, 66, lambda x: cy - 1, lerp(cols[2], WHITE, 0.4))
    if not ab:
        eye(s, 68, cy - 5, 2, iris=(220, 180, 70))
        s.line(66, cy + 4, 76, cy + 4, MOUTH)
        for k, (a, L) in enumerate(((-0.1, 16), (0.35, 15), (1.1, 11), (1.5, 9))):
            ox, oy = (76, cy + 2) if k < 2 else (73, cy + 6)
            tentacle(s, ox, oy, L, a, lerp(cols[1], OL, 0.2), lerp(cols[2], WHITE, 0.2), seed=k, amp=1.2, glow=False)
    else:
        veins(s, sp, 7, (110, 84, 170), 9, 24, 66)
        eye(s, 68, cy - 5, 3, iris=(244, 244, 252), pupil=(206, 206, 232))
        eye(s, 62, cy - 8, 2, iris=(244, 244, 252), pupil=(206, 206, 232))
        eye(s, 56, cy - 9, 1, iris=(200, 255, 255))
        open_mouth(s, 77, cy, 6, cols[3], fang=True)
        rr = random.Random(2)
        for k in range(12):
            ang = rr.uniform(-0.6, 1.9)
            ox, oy = (76, cy + 3) if k < 5 else rr.choice(((70, cy + 6), (58, cy + 9), (48, cy + 10)))
            tip = [(120, 255, 240), (255, 140, 230), (255, 240, 130)][k % 3]
            tentacle(s, ox, oy, rr.randint(16, 24), ang, (190, 178, 224), tip, seed=k, amp=1.8)
        for k in range(3):
            x = 44 + k * 3
            tentacle(s, x, sp[x][0] - 8, 8, -1.5 + k * 0.3, fin, (120, 255, 240), seed=k, amp=1.0)
    return finish(s)


def koi(ab):
    s = S()
    x0, x1, cy, H = 18, 76, 32, 11
    if ab:
        cols = ((196, 98, 122), (230, 138, 150), (246, 176, 176), (252, 214, 204))
        fin = (240, 120, 170)
    else:
        cols = ((224, 220, 212), (240, 236, 226), (250, 246, 238), (255, 252, 246))
        fin = (252, 214, 170)
    sp = body(s, x0, x1, cy, H, cols, pmin=2.8, a=1.3, nose=0.4)
    if ab:
        for ang in (-62, -31, 0, 31, 62):
            a = math.radians(ang)
            s.ell(x0 - 6 - 8 * math.cos(a), cy + 9 * math.sin(a), 8, 3.2, (232, 70, 150) if ang % 2 == 0 else (250, 150, 200))
            s.ell(x0 - 6 - 7 * math.cos(a), cy + 8 * math.sin(a), 4, 1.5, (255, 214, 232))
    else:
        tail(s, x0, cy, 17, 13, 5, fin)
        pect(s, 60, cy + 5, 11, fin)
        fin_bot(s, sp, 28, 42, 5, fin)
        s.poly([(48, cy + 10), (43, cy + 15), (52, cy + 14)], fin)
    fin_top(s, sp, 38, 58, 8, fin, lean=0.3) if not ab else None
    if ab:
        for k in range(8):
            x = 34 + k * 4
            y = sp[x][0]
            c1 = (230, 70, 150) if k % 2 == 0 else (250, 150, 200)
            s.ell(x, y - 3 - (k % 3), 3.2, 5, c1)
            s.ell(x, y - 3 - (k % 3), 1.5, 3, (255, 224, 238))
        pect(s, 60, cy + 5, 11, (240, 120, 170))
    orange = (176, 40, 70) if ab else (236, 112, 40)
    orange2 = (210, 80, 100) if ab else (250, 156, 74)
    black = (92, 20, 50) if ab else (30, 30, 42)
    patch(s, sp, 34, cy - 4, 11, 8, orange, seed=1)
    patch(s, sp, 38, cy - 5, 6, 4, orange2, seed=2, rough=0.4)
    patch(s, sp, 60, cy - 5, 7, 6, orange, seed=3)
    patch(s, sp, 50, cy + 3, 5, 3, black, seed=4, rough=0.4)
    patch(s, sp, 28, cy + 3, 4, 3, black, seed=5)
    patch(s, sp, 66, cy + 1, 3, 3, black, seed=6)
    scales(s, sp, 24, 66, 0.1, hl=0.14)
    shade_edges(s, sp)
    gill_plate(s, sp, 63, lerp(cols[1], OL, 0.4))
    if not ab:
        eye(s, 70, cy - 3, 3, iris=(60, 50, 40), pupil=DARKP)
        s.px(69, cy - 4, WHITE)
        s.line(74, cy + 3, 76, cy + 3, (230, 110, 120))
        tentacle(s, 76, cy + 3, 7, 0.5, fin, fin, seed=1, amp=0.8, glow=False)
        tentacle(s, 75, cy + 4, 6, 1.0, fin, fin, seed=2, amp=0.8, glow=False)
    else:
        s.line(66, cy - 3, 74, cy - 3, OL)  # sealed eyelids
        for lx in range(67, 74, 2):
            s.px(lx, cy - 2, OL)
        s.line(67, cy - 6, 72, cy - 5, (140, 30, 70))
        maw(s, 48, cy + 3, 6, 11)
        maw(s, 34, cy - 4, 4, 9)
        maw(s, 58, cy + 5, 2, 6)
        for gx, gy in ((42, cy - 6), (26, cy), (64, cy - 8), (52, cy - 8)):
            s.disc(gx, gy, 1.5, (255, 190, 90))
            s.glow(gx, gy, (255, 180, 80), 4)
        open_mouth(s, 77, cy + 1, 3, cols[3], fang=True)
        for k, a in enumerate((0.2, 0.8, 1.3)):
            tentacle(s, 76, cy + 3, 18, a, (250, 150, 200), (255, 230, 120), seed=k, amp=1.8)
    return finish(s)


def stamp_path(s, pts, radii, fn):
    """interpolate a spine through pts, calling fn(x, y, r, i, n)"""
    seg = []
    for (a, b, ra, rb) in zip(pts, pts[1:], radii, radii[1:]):
        steps = int(max(abs(b[0] - a[0]), abs(b[1] - a[1])) * 2) + 1
        for k in range(steps):
            t = k / steps
            seg.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ra + (rb - ra) * t))
    n = len(seg)
    for i, (x, y, r) in enumerate(seg):
        fn(x, y, r, i, n)
    return seg


def seahorse(ab):
    s = S()
    pts = [(57, 13), (53, 19), (49, 26), (50, 34), (47, 41), (44, 47), (38, 51), (30, 50), (26, 45), (30, 41), (35, 43)]
    rad = [4.6, 4.0, 6.0, 7.6, 5.6, 4.0, 3.2, 2.6, 2.1, 1.7, 1.4]
    if ab:
        cols = ((32, 36, 88), (50, 62, 138), (88, 108, 184), (170, 186, 230))
        fin, spike = (150, 90, 200), BONE
    else:
        cols = ((196, 128, 44), (232, 174, 64), (246, 208, 110), (252, 232, 170))
        fin, spike = (240, 196, 110), (255, 240, 200)
    seg = []

    def draw(x, y, r, i, n):
        s.disc(x, y, r, cols[1])
    seg = stamp_path(s, pts, rad, draw)
    for (x, y, r) in seg:
        s.disc(x - 0.8, y - 0.8, r - 1.3, cols[2])
        s.disc(x + 1.0, y + 0.8, max(0.5, r - 1.8), cols[0]) if False else None
    for i, (x, y, r) in enumerate(seg):
        s.disc(x - 1.2, y - 1.2, max(0.5, r - 2.6), cols[3])
    # segment rings
    for i in range(0, len(seg) - 1, 7):
        x, y, r = seg[i]
        nx, ny, _ = seg[min(i + 1, len(seg) - 1)]
        dx, dy = ny - y, nx - x
        L = math.hypot(dx, dy) or 1
        for k in range(-int(r), int(r) + 1):
            s.tint(x + dx / L * k, y - dy / L * k, OL, 0.28)
    # belly plates (light)
    for (x, y, r) in seg[: len(seg) // 2]:
        s.tint(x + r * 0.4, y + r * 0.4, WHITE, 0.15)
    # snout
    snout = stamp_path(s, [(58, 13), (66, 15), (72, 17)], [2.6, 1.8, 1.4],
                       lambda x, y, r, i, n: (s.disc(x, y, r, cols[1]), s.disc(x - 0.3, y - 0.6, r - 1, cols[2])))
    # crown
    for k, (cx_, h) in enumerate(((52, 4), (55, 6), (58, 4))):
        s.line(cx_, 9, cx_ - 1, 9 - h, spike if ab else cols[0])
        s.px(cx_ - 1, 9 - h - 1, (255, 210, 90) if not ab else (160, 255, 220))
    # dorsal fin (fan on back side)
    for k in range(7):
        y = 29 + k * 2
        s.line(46, y, 38 - (k % 2), y - 2 + k // 2, fin)
        s.px(38 - (k % 2), y - 2 + k // 2, lerp(fin, WHITE, 0.4))
    # pectoral
    s.ell(51, 20, 3, 2, fin)
    r = random.Random(4)
    for _ in range(26):
        x, y, rr = seg[r.randint(0, len(seg) - 1)]
        s.tint(x + r.uniform(-rr, rr) * 0.6, y + r.uniform(-rr, rr) * 0.6, OL, 0.3)
    if not ab:
        eye(s, 56, 11, 2, iris=(250, 224, 120))
        s.px(71, 17, MOUTH)
        s.px(72, 17, MOUTH)
    else:
        for i in range(0, len(seg), 9):
            x, y, rr = seg[i]
            s.line(x - rr, y, x - rr - 4, y - 2, spike)  # armour spines
            s.line(x + rr, y, x + rr + 3, y + 2, spike)
            s.glow(x, y, (120, 255, 230), 3)
        eye(s, 56, 11, 3, iris=(255, 90, 90))
        eye(s, 53, 17, 1, iris=(255, 230, 90))
        eye(s, 50, 22, 1, iris=(255, 230, 90))
        s.glow(56, 11, (255, 90, 90), 7)
        # split second tail curl
        stamp_path(s, [(44, 47), (50, 52), (58, 52), (62, 47), (58, 43)], [4.0, 3.2, 2.6, 2.0, 1.4],
                   lambda x, y, r, i, n: (s.disc(x, y, r, cols[1]), s.disc(x - 0.6, y - 0.8, r - 1.3, cols[2])))
        s.line(58, 43, 60, 40, spike)
        s.glow(60, 40, (255, 120, 200), 4)
        # open jaws
        s.line(66, 17, 72, 19, MOUTH)
        for tx in (67, 69, 71):
            s.px(tx, 16, WHITE)
            s.px(tx, 18, WHITE)
    return finish(s)


def stingray(ab):
    s = S()
    cy = 30
    sp = {}
    for x in range(22, 79):
        t = (x - 22) / 56
        hh = 27 * math.sin(math.pi * t ** 0.95) ** 0.85
        if t > 0.85:
            hh = max(hh, 3)
        sp[x] = (int(round(cy - hh)), int(round(cy + hh)))
    if ab:
        cols = ((38, 30, 54), (70, 58, 90), (108, 94, 126), (150, 136, 162))
    else:
        cols = ((142, 102, 70), (172, 130, 92), (196, 156, 112), (214, 178, 134))
    paint(s, sp, cols, dither=0.2)
    # tail
    for i in range(24):
        x = 22 - i
        w = max(0.6, 2.2 - i * 0.07)
        for y in range(int(cy - w), int(cy + w) + 1):
            s.px(x, y, cols[1] if y < cy else cols[2])
    r = random.Random(6)
    # radial wing rays
    for ang in range(-80, 81, 14):
        a = math.radians(ang)
        for k in range(8, 44):
            x, y = 46 - math.cos(a) * -k * 0.55 + 4, cy + math.sin(a) * k * 0.62
            if int(x) in sp and sp[int(x)][0] + 2 < y < sp[int(x)][1] - 2 and k % 2:
                s.tint(x, y, OL, 0.13)
    for x, (top, bot) in sp.items():  # rim fin
        s.tint(x, top, WHITE, 0.3)
        s.tint(x, top + 1, WHITE, 0.15)
        s.tint(x, bot, OL, 0.3)
    for y in range(3, 58):
        for x in range(22, 79):
            if x in sp and sp[x][0] <= y <= sp[x][1]:
                nb = (x - 1 not in sp) or sp[x - 1][0] > y or sp[x - 1][1] < y
                if nb:
                    s.tint(x, y, WHITE, 0.2)
    for _ in range(42):
        x, y = r.randint(28, 72), r.randint(8, 52)
        if x in sp and sp[x][0] + 3 < y < sp[x][1] - 3:
            s.px(x, y, lerp(cols[0], OL, 0.3) if r.random() < 0.6 else lerp(cols[3], WHITE, 0.3))
    if not ab:
        s.poly([(14, cy - 2), (8, cy - 6), (11, cy - 1)], (200, 190, 170))  # tail spine
        for sx, sy in ((62, cy - 8), (62, cy + 8)):
            eye(s, sx + 4, sy, 3, iris=(244, 212, 96))
        for sx, sy in ((56, cy - 10), (56, cy + 10)):
            s.ell(sx, sy, 2, 1, OL)
        s.line(74, cy, 76, cy, OL)
    else:
        for x in range(26, 76, 3):  # serrated blade edges
            t, b = sp[x]
            s.line(x, t, x - 1, t - 3, BONE)
            s.line(x, b, x - 1, b + 3, BONE)
        s.ell(52, cy, 14, 11, (222, 216, 232))  # skull on the back
        s.ell(52, cy, 13, 10, (196, 188, 212))
        for sy in (cy - 5, cy + 5):
            s.disc(50, sy, 4, (6, 4, 18))
            s.disc(50, sy, 1.5, (150, 255, 130))
            s.glow(50, sy, (150, 255, 130), 7)
        s.poly([(57, cy - 2), (57, cy + 2), (61, cy)], (12, 8, 24))
        for ty in range(cy - 7, cy + 8, 2):
            s.line(62, ty, 65, ty, WHITE)
            s.px(66, ty, (12, 8, 24))
        s.line(62, cy - 8, 62, cy + 8, (150, 140, 170))
        for k in range(10):  # barbed scorpion tail
            x = 14 - k * 2
            s.line(x, cy - 2, x - 2, cy - 5, BONE)
            s.line(x, cy + 2, x - 2, cy + 5, BONE)
        s.line(0, cy, 2, cy, (150, 255, 130))
        s.disc(2, cy, 1.5, (150, 255, 130))
        s.glow(2, cy, (150, 255, 130), 6)
        s.glow(10, cy, (150, 255, 130), 3)
    return finish(s)


def anglerfish(ab):
    s = S()
    cx, cy, rx, ry = 44, 35, 26, 19
    if ab:
        cols = ((38, 22, 58), (76, 44, 100), (120, 72, 132), (176, 128, 176))
        fin = (130, 70, 150)
    else:
        cols = ((34, 26, 34), (68, 50, 60), (108, 82, 86), (162, 128, 122))
        fin = (96, 70, 80)
    sp = ellipse_spans(cx, cy, rx, ry)
    paint(s, sp, cols, dither=0.22)
    tail(s, cx - rx + 3, cy, 12, 9, 0, fin)
    fin_top(s, sp, 36, 46, 6, fin)
    r = random.Random(9)
    for _ in range(70):
        x = r.randint(22, 66)
        if x in sp:
            t, b = sp[x]
            s.px(x, r.randint(t + 2, b - 2), lerp(cols[1], OL, 0.5))
    for _ in range(26):  # warty bumps
        x = r.randint(26, 62)
        t, b = sp[x]
        y = r.randint(t + 3, b - 5)
        s.px(x, y, lerp(cols[2], WHITE, 0.35))
        s.px(x + 1, y + 1, lerp(cols[1], OL, 0.5))
    shade_edges(s, sp)
    pect_c = lerp(fin, WHITE, 0.1)
    s.poly([(46, cy + 4), (34, cy + 8), (36, cy + 16), (46, cy + 11)], pect_c)
    for k in range(5):
        s.line(46, cy + 5 + k, 35, cy + 9 + k * 1.5, lerp(fin, OL, 0.35))
    open_mouth(s, 71, cy - 2, 9, cols[3], fang=True)
    for tx in range(56, 70, 3):  # extra needle teeth
        s.line(tx, cy - 2, tx - 1, cy + 2, WHITE)
        s.line(tx + 1, cy + 6, tx + 1, cy + 3, BONE)
    if not ab:
        eye(s, 62, cy - 10, 3, iris=(236, 200, 80))
        # lure: stalk arcs forward from the head
        for t in range(0, 21):
            u = t / 20
            x, y = 54 + u * 24, 18 - 12 * math.sin(u * math.pi * 0.85)
            s.px(x, y, (88, 66, 70))
            s.px(x, y + 1, (60, 44, 52))
        s.disc(80, 12, 3, (255, 230, 120))
        s.disc(80, 12, 1.5, WHITE)
        s.glow(80, 12, (255, 230, 120), 9)
        for a in (-0.6, 0.2, 1.0):
            s.line(80, 12, 80 + 5 * math.cos(a), 12 + 5 * math.sin(a), (255, 230, 150))
    else:
        veins(s, sp, 5, (200, 100, 220), 8, 28, 62)
        eye(s, 62, cy - 10, 3, iris=(255, 90, 100))
        eye(s, 55, cy - 13, 2, iris=(255, 90, 100))
        eye(s, 67, cy - 7, 1, iris=(255, 220, 90))
        s.glow(62, cy - 10, (255, 90, 100), 6)
        lures = [((52, 20), (80, 8), (255, 230, 120)), ((50, 21), (70, 2), (120, 255, 240)),
                 ((46, 17), (62, 4), (255, 130, 230)), ((40, 17), (34, 3), (255, 230, 120))]
        for k, ((ax, ay), (bx, by), col) in enumerate(lures):
            for t in range(0, 21):
                u = t / 20
                x = ax + (bx - ax) * u
                y = ay + (by - ay) * u - 6 * math.sin(u * math.pi) * (1 if bx > ax else -1) * 0.7
                s.px(x, y, (130, 90, 150))
            s.disc(bx, by, 3 if k == 0 else 2, col)
            s.px(bx, by, WHITE)
            s.glow(bx, by, col, 9 if k == 0 else 6)
        for mx, my in ((40, cy + 9), (53, cy + 11), (32, cy - 2)):  # parasitic males
            s.ell(mx, my, 4, 2.5, (214, 196, 226))
            s.poly([(mx - 4, my), (mx - 7, my - 2), (mx - 7, my + 2)], (190, 170, 210))
            s.px(mx + 2, my - 1, DARKP)
            s.px(mx + 3, my, MOUTH)
        for gx, gy in ((44, cy + 3), (30, cy + 6), (56, cy - 2)):
            s.glow(gx, gy, (200, 120, 255), 6)
    return finish(s)


def swordfish(ab):
    s = S()
    x0, x1, cy, H = 14, 66, 32, 10
    if ab:
        cols = ((46, 16, 34), (92, 34, 56), (150, 64, 70), (214, 130, 110))
        fin, billc = (124, 40, 72), (222, 210, 186)
    else:
        cols = ((20, 38, 80), (40, 70, 124), (110, 146, 178), (228, 238, 244))
        fin, billc = (38, 62, 112), (86, 96, 120)
    sp = body(s, x0, x1, cy, H, cols, pmin=1.6, a=1.5, b=0.65, nose=0.3)
    # bill
    s.poly([(64, cy - 2), (92, cy), (64, cy + 3)], billc)
    s.line(66, cy, 91, cy, lerp(billc, OL, 0.35))
    s.line(66, cy - 1, 88, cy - 1, lerp(billc, WHITE, 0.3))
    tail(s, x0, cy, 15, 15, 9, fin)
    fin_top(s, sp, 36, 54, 17 if not ab else 15, fin, lean=0.22)
    fin_top(s, sp, 22, 27, 4, fin)
    fin_bot(s, sp, 24, 32, 6, fin)
    pect(s, 56, cy + 5, 13, fin)
    s.poly([(46, cy + 9), (42, cy + 14), (49, cy + 12)], fin)
    scales(s, sp, 20, 62, 0.11)
    for x in range(22, 62, 6):  # faint vertical bands
        for y in range(sp[x][0] + 1, cy):
            s.tint(x, y, OL, 0.08)
    shade_edges(s, sp)
    lateral(s, sp, 22, 60, lambda x: cy - 1, lerp(cols[1], WHITE, 0.4))
    for x in range(x0 + 1, x0 + 8):
        s.px(x, cy - 1, OL)
    gill_plate(s, sp, 58, lerp(cols[1], OL, 0.5))
    if not ab:
        eye(s, 61, cy - 3, 3, iris=(196, 212, 240))
        s.line(58, cy + 4, 64, cy + 3, lerp(cols[1], OL, 0.5))
    else:
        for x in range(46, 91, 3):  # serrated saw bill
            s.poly([(x, cy - 1), (x + 2, cy - 1), (x, cy - 4)], billc)
            s.poly([(x, cy + 1), (x + 2, cy + 1), (x, cy + 4)], billc)
        s.line(65, cy - 5, 86, cy - 14, billc)
        s.line(66, cy - 4, 86, cy - 13, lerp(billc, OL, 0.3))
        s.line(65, cy + 6, 84, cy + 14, billc)
        s.line(66, cy + 5, 84, cy + 13, lerp(billc, OL, 0.3))
        for x in range(24, 62, 4):  # bone spines along the back
            t = sp[x][0]
            s.poly([(x, t), (x + 3, t), (x + 1, t - 5)], BONE)
        fx = list(range(37, 54, 1))
        rr = random.Random(2)
        for _ in range(9):  # holes in the sail
            hx, hy = rr.choice(fx), rr.randint(sp[40][0] - 12, sp[40][0] - 3)
            if s.solid(hx, hy):
                s.disc(hx, hy, 1, (0, 0, 0))
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        if dx * dx + dy * dy <= 1.5:
                            s.clear(hx + dx, hy + dy)
        for x in range(38, 54, 3):  # glowing veins in the fin
            s.line(x, sp[x][0] - 1, x + 2, sp[x][0] - 11, (255, 140, 60))
        s.glow(46, sp[46][0] - 8, (255, 140, 60), 7)
        for k in range(3):  # glowing cracks
            x, y = 28 + k * 11, cy - 3
            for _ in range(8):
                s.px(x, y, (255, 150, 60))
                x += rr.choice([1, 1, 2])
                y += rr.choice([-1, 0, 1])
            s.glow(x, y, (255, 150, 60), 4)
        eye(s, 61, cy - 3, 4, iris=(255, 170, 70))
        eye(s, 55, cy - 8, 1, iris=(255, 90, 90))
        s.glow(61, cy - 3, (255, 170, 70), 7)
        open_mouth(s, 66, cy + 3, 3, cols[3], fang=True)
    return finish(s)


SPECIES = [
    ("CATFISH", catfish, "WHISKER WRAITH"),
    ("KOI", koi, "FLESHBLOOM KOI"),
    ("SEAHORSE", seahorse, "THORN HORSE"),
    ("STINGRAY", stingray, "REAPER RAY"),
    ("ANGLERFISH", anglerfish, "LANTERN MOTHER"),
    ("SWORDFISH", swordfish, "IMPALER SWORDFISH"),
]
