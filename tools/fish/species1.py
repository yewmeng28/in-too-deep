"""Sheet 1: sardine, perch, mackerel, flounder, pufferfish, eel (normal + aberrant)."""
import math
import random

from fishlib import *


def sardine(ab):
    s = S()
    x0, x1, cy, H = 22, 75, 30, 8
    if ab:
        cols = ((26, 22, 64), (44, 38, 98), (76, 68, 140), (122, 114, 190))
        fin = (132, 122, 204)
    else:
        cols = ((28, 84, 110), (46, 110, 150), (150, 196, 220), (234, 244, 250))
        fin = (84, 128, 170)
    sp = body(s, x0, x1, cy, H, cols, pmin=2.2)
    tail(s, x0, cy, 12, 9, 4, fin)
    fin_top(s, sp, 42, 54, 4, fin)
    fin_bot(s, sp, 32, 43, 3, fin)
    pect(s, 62, cy + 3, 6, fin)
    s.poly([(50, cy + 7), (46, cy + 11), (52, cy + 11)], fin)
    if not ab:
        scales(s, sp, 32, 64, 0.16)
        shade_edges(s, sp)
        lateral(s, sp, 32, 62, lambda x: cy - 1, (60, 100, 134))
        for x in range(36, 60, 6):
            s.px(x, cy - 3, (26, 54, 88))
            s.px(x + 1, cy - 3, (26, 54, 88))
        gill_plate(s, sp, 65, (60, 96, 132))
        eye(s, 70, cy - 3, 3, iris=(236, 204, 100))
        s.line(66, cy + 3, 74, cy + 2, (70, 100, 130))
        s.line(75, cy + 1, 77, cy + 1, MOUTH)
    else:
        s.ell(48, cy - 2, 7, 2, (120, 116, 190))  # swim bladder
        ribs(s, sp, 28, 60, cy, BONE)
        for x in range(30, 60, 4):  # fin-bone rays
            s.line(x, sp[x][0] - 1, x + 1, sp[x][0] - 4, (190, 180, 250)) if 42 <= x <= 54 else None
        s.ell(70, cy - 1, 8, 6, (190, 180, 250))  # skull
        s.ell(70, cy - 1, 7, 5, (40, 34, 86))
        s.line(64, cy + 3, 74, cy + 3, (190, 180, 250))
        s.disc(71, cy - 3, 4, (8, 6, 26))
        s.disc(71, cy - 3, 1.5, (190, 255, 120))
        s.glow(71, cy - 3, (190, 255, 120), 7)
        s.glow(62, cy + 3, (255, 80, 160), 5)  # exposed heart
        s.px(62, cy + 3, (255, 150, 200))
        open_mouth(s, 77, cy + 1, 4, (122, 114, 190), fang=True)
        for x in (26, 34, 42, 50, 58):
            s.glow(x, cy + 2, (120, 255, 230), 3)
    return finish(s)


def perch(ab):
    s = S()
    x0, x1, cy, H = 19, 75, 30, 11
    if ab:
        cols = ((44, 34, 76), (86, 60, 120), (148, 96, 156), (220, 176, 196))
        fin, bars, dors = (190, 56, 110), (40, 24, 70), (190, 56, 110)
    else:
        cols = ((36, 84, 56), (62, 118, 64), (126, 160, 70), (232, 224, 150))
        fin, bars, dors = (226, 112, 56), (28, 58, 42), (122, 150, 62)
    sp = body(s, x0, x1, cy, H, cols, pmin=2.4, a=1.3)
    tail(s, x0, cy, 10, 9, 3, fin)
    fin_top(s, sp, 37, 56, 10 if ab else 7, dors, spiky=True, lean=0.35)
    fin_top(s, sp, 24, 35, 5, fin)
    fin_bot(s, sp, 28, 40, 5, fin)
    pect(s, 58, cy + 4, 6, fin)
    s.poly([(46, cy + 10), (41, cy + 14), (49, cy + 14)], fin)
    scales(s, sp, 24, 66, 0.15)
    for x in range(31, 64, 6):
        top, bot = sp[x]
        for y in range(top + 1, bot - 3):
            s.px(x, y, bars)
            if (x + y) % 2:
                s.px(x + 1, y, bars)
    shade_edges(s, sp)
    lateral(s, sp, 28, 62, lambda x: cy - 3 + (x - 28) // 20, lerp(cols[1], OL, 0.45))
    gill_plate(s, sp, 63, lerp(cols[1], OL, 0.5))
    if not ab:
        s.disc(66, cy + 1, 1, (40, 40, 40))
        eye(s, 70, cy - 3, 3, iris=(244, 204, 60))
        s.line(75, cy + 2, 77, cy + 2, MOUTH)
        s.line(66, cy + 4, 74, cy + 3, lerp(cols[1], OL, 0.45))
    else:
        veins(s, sp, 4, (214, 40, 74), 8, 24, 60)
        for sx, sy in ((38, cy + 3), (52, cy + 1), (30, cy - 2)):  # sores
            s.disc(sx, sy, 2, (240, 150, 160))
            s.px(sx, sy, (150, 30, 60))
        eye(s, 71, cy - 3, 3, iris=(255, 60, 70))
        eye(s, 66, cy - 8, 1, iris=(255, 224, 80))
        eye(s, 73, cy - 8, 2, iris=(255, 224, 80))
        eye(s, 58, cy - 11, 1, iris=(120, 255, 200))
        eye(s, 67, cy + 1, 1, iris=(255, 224, 80))
        eye(s, 48, cy - 11, 1, iris=(255, 224, 80))
        for ex, ey in ((71, cy - 3), (66, cy - 8), (73, cy - 8)):
            s.glow(ex, ey, (255, 70, 80), 3)
        open_mouth(s, 77, cy + 1, 5, cols[3], fang=True)
    return finish(s)


def mackerel(ab):
    s = S()
    x0, x1, cy, H = 16, 80, 30, 9
    if ab:
        cols = ((40, 20, 60), (80, 44, 90), (160, 104, 156), (238, 200, 214))
        fin, stripe = (206, 90, 60), (255, 150, 60)
    else:
        cols = ((20, 54, 92), (36, 100, 122), (120, 176, 196), (228, 240, 242))
        fin, stripe = (48, 86, 126), (12, 28, 58)
    sp = body(s, x0, x1, cy, H, cols, pmin=1.6, a=1.5, b=0.65, nose=0.22)
    if ab:
        tail(s, x0, cy - 4, 12, 8, 4, fin, tip=(255, 210, 120))
        tail(s, x0, cy + 4, 12, 8, 4, fin, tip=(255, 210, 120))
    else:
        tail(s, x0, cy, 13, 12, 6, fin)
    fin_top(s, sp, 34, 52, 8, fin, spiky=True, lean=0.3)
    fin_top(s, sp, 26, 32, 4, fin)
    fin_bot(s, sp, 30, 38, 4, fin)
    for x in range(20, 27, 3):
        fin_top(s, sp, x, x + 2, 2, fin)
        fin_bot(s, sp, x, x + 2, 2, fin)
    pect(s, 60, cy + 4, 6, fin)
    s.poly([(52, cy + 8), (48, cy + 12), (55, cy + 11)], fin)
    scales(s, sp, 22, 66, 0.12)
    for x in range(24, 68):
        top = sp[x][0]
        s.tint(x, top + 1, (60, 190, 150), 0.45)
        for k in (2, 4, 6):
            y = top + k + int(round(1.4 * math.sin(x * 0.8 + k)))
            if y < cy - 1:
                s.px(x, y, stripe)
    shade_edges(s, sp)
    lateral(s, sp, 22, 64, lambda x: cy - 1, (70, 120, 140) if not ab else (150, 90, 140))
    for x in range(x0 + 2, x0 + 8):
        s.px(x, cy, OL)  # caudal keel
    gill_plate(s, sp, 67, lerp(cols[1], OL, 0.5))
    if not ab:
        eye(s, 74, cy - 3, 3, iris=(240, 240, 214))
        s.line(66, cy + 4, 76, cy + 3, lerp(cols[1], OL, 0.45))
        s.line(79, cy + 1, 80, cy + 1, MOUTH)
    else:
        tx, ty = 46, sp[46][0] - 2
        s.disc(tx, ty, 7, (232, 130, 140))
        s.disc(tx - 1, ty - 2, 4, (248, 172, 172))
        for dx, dy in ((-3, 2), (3, 0), (0, -4), (4, 4), (-4, -1)):
            s.px(tx + dx, ty + dy, (170, 50, 80))
        s.disc(tx + 2, ty + 2, 2, WHITE)  # eye growing inside the tumour
        s.px(tx + 3, ty + 2, DARKP)
        s.glow(tx + 2, ty + 2, (170, 255, 160), 5)
        r = random.Random(5)
        for k in range(3):  # cracked skin, glowing flesh
            x = 28 + k * 14
            y = cy - 4
            for _ in range(7):
                s.px(x, y, stripe)
                x += r.choice([1, 1, 2])
                y += r.choice([-1, 0, 1, 1])
            s.glow(x, y, (255, 150, 60), 4)
        eye(s, 74, cy - 3, 4, iris=(255, 230, 90))
        eye(s, 66, cy - 8, 1, iris=(255, 90, 60))
        s.glow(74, cy - 3, (255, 210, 80), 7)
        open_mouth(s, 81, cy + 1, 4, cols[3], fang=True)
    return finish(s)


def ring(s, x, y, r, c1, c2):
    s.disc(x, y, r, c1)
    s.disc(x, y, r - 1.5, c2)
    s.px(x, y, c1)


def flounder(ab):
    s = S()
    cx, cy, rx, ry = 46, 31, 34, 17
    if ab:
        cols = ((70, 54, 116), (104, 80, 146), (130, 104, 168))
        fin, spot, spot2 = (60, 124, 150), (44, 30, 84), (150, 224, 232)
    else:
        cols = ((166, 126, 84), (192, 152, 104), (206, 170, 120))
        fin, spot, spot2 = (146, 106, 70), (108, 76, 54), (236, 210, 160)
    sp = ellipse_spans(cx, cy, rx, ry)
    paint(s, sp, cols, dither=0.0)
    r = random.Random(8 if ab else 3)
    for x, (top, bot) in sp.items():
        for y in range(top, bot + 1):
            rr = math.hypot((x - cx) / rx, (y - cy) / ry)
            if rr > 0.85:
                ray = (x * 2 + y) % 3 == 0 or abs(math.atan2(y - cy, x - cx) * 40 % 3) < 1
                s.px(x, y, lerp(fin, OL, 0.28) if ray else lerp(fin, WHITE, 0.08))
            elif r.random() < 0.11:
                s.px(x, y, spot)
            elif r.random() < 0.07:
                s.px(x, y, spot2)
    for _ in range(9):
        ring(s, r.randint(22, 66), r.randint(20, 42), r.choice([2, 3, 3]), spot, lerp(cols[1], WHITE, 0.2))
    for _ in range(8):
        s.disc(r.randint(18, 70), r.randint(18, 44), 1.5, spot)
    shade_edges(s, {x: (t, b) for x, (t, b) in sp.items()}, 0.12, 0.2)
    tail(s, cx - rx + 2, cy, 8, 6, 0, fin)
    if not ab:
        eye(s, 58, cy - 7, 3, iris=(250, 240, 200))
        eye(s, 66, cy - 5, 3, iris=(250, 240, 200))
        s.line(77, cy + 1, 75, cy + 4, MOUTH)
        s.px(70, cy + 1, spot)
        s.px(71, cy + 1, spot)
    else:
        eyes = [(66, cy - 9, 4, (255, 210, 70)), (74, cy - 3, 3, (255, 80, 80)), (57, cy - 11, 2, (120, 255, 220)),
                (50, cy - 7, 3, (255, 210, 70)), (40, cy - 4, 2, (255, 80, 80)), (30, cy - 8, 3, (120, 255, 220)),
                (54, cy + 4, 2, (255, 210, 70)), (36, cy + 8, 2, (120, 255, 220)), (22, cy + 4, 1, (255, 80, 80))]
        for ex, ey, er, ec in eyes:
            eye(s, ex, ey, er, iris=ec)
            s.glow(ex, ey, ec, 2 + er)
        for k, a_deg in enumerate((205, 235, 262, 292, 322, 25, 60, 95, 130, 160)):
            a = math.radians(a_deg)
            tentacle(s, cx + math.cos(a) * rx, cy + math.sin(a) * ry, 7, a, fin, (150, 240, 230), seed=k)
        open_mouth(s, 80, cy, 4, cols[2], fang=True)
    return finish(s)


def puffer(ab):
    s = S()
    if ab:
        cx, cy, rx, ry = 44, 29, 24, 20
        cols = ((60, 38, 100), (96, 62, 140), (150, 100, 172), (210, 162, 198))
        fin = (176, 90, 150)
    else:
        cx, cy, rx, ry = 45, 31, 19, 15
        cols = ((150, 134, 54), (200, 180, 84), (226, 210, 120), (246, 238, 200))
        fin = (200, 164, 82)
    sp = ellipse_spans(cx, cy, rx, ry)
    if ab:
        for k in range(34):
            ang = math.radians(-100 + k * (330 / 34))
            if math.cos(ang) < -0.8:
                continue
            bx, by = cx + math.cos(ang) * rx, cy + math.sin(ang) * ry
            L = 5 + (k % 3)
            s.line(bx, by, bx + math.cos(ang) * L, by + math.sin(ang) * L, (250, 238, 214))
            s.px(bx + math.cos(ang) * (L + 1), by + math.sin(ang) * (L + 1), (255, 180, 120))
    paint(s, sp, cols, dither=0.22)
    tail(s, cx - rx + 2, cy, 9, 8, 1, fin)
    r = random.Random(2)
    if not ab:
        fin_top(s, sp, 38, 44, 4, fin)
        pect(s, 49, cy + 3, 7, fin)
        for _ in range(26):  # dark back spots
            x = r.randint(30, 58)
            top, bot = sp[x]
            s.disc(x, r.randint(top + 2, top + 8), 1, (96, 82, 30)) if r.random() < 0.5 else s.px(x, r.randint(top + 2, top + 8), (96, 82, 30))
        for x in range(34, 56, 4):  # belly stripes
            s.line(x, cy + 6, x + 1, sp[x][1] - 1, (190, 170, 110))
        for _ in range(40):  # tiny spines as light flecks
            x = r.randint(30, 60)
            top, bot = sp[x]
            s.tint(x, r.randint(top + 1, bot - 1), WHITE, 0.4)
        shade_edges(s, sp)
        eye(s, 55, cy - 5, 3, iris=(250, 224, 110))
        s.line(56, cy + 5, 62, cy + 5, MOUTH)
        s.px(62, cy + 3, WHITE)
        s.px(63, cy + 3, WHITE)
        s.px(62, cy + 4, MOUTH)
        s.px(63, cy + 4, WHITE)
    else:
        fin_top(s, sp, 36, 44, 5, fin)
        pect(s, 50, cy + 4, 8, fin)
        shade_edges(s, sp)
        for _ in range(30):
            x = r.randint(26, 62)
            top, bot = sp[x]
            s.tint(x, r.randint(top + 2, bot - 2), (240, 200, 255), 0.35)
        veins(s, sp, 9, (220, 90, 150), 6, 26, 60)
        eye(s, 53, cy - 6, 6, iris=(210, 255, 90))
        s.line(54, cy - 11, 54, cy - 1, DARKP)
        s.line(55, cy - 11, 55, cy - 1, DARKP)
        s.glow(53, cy - 6, (200, 255, 80), 10)
        open_mouth(s, 64, cy + 3, 5, cols[3], fang=True)
        for gx, gy in ((34, 18), (28, 30), (36, 40), (44, 44), (30, 22), (48, 12)):
            s.glow(gx, gy, (120, 255, 230), 4)
    return finish(s)


def eel(ab):
    s = S()
    N = 240
    pts = []
    for i in range(N):
        u = i / (N - 1)
        pts.append((12 + u * 72, 31 + 9 * math.sin(u * math.pi * 3.0 + 0.9) * (0.75 + 0.25 * u), u))
    if ab:
        cols = ((30, 44, 62), (56, 86, 94), (74, 112, 108), (176, 206, 112))
        fin = (96, 72, 136)
    else:
        cols = ((46, 62, 42), (82, 108, 62), (112, 134, 76), (208, 198, 112))
        fin = (76, 98, 58)

    def rad(u):
        r = 2.5 + 1.5 * math.sin(min(1.0, u * 1.3) * math.pi * 0.5)
        if u > 0.92:
            r += 0.9
        if ab and u < 0.06:
            r += 1.4
        return r

    for x, y, u in pts:
        r = rad(u)
        s.disc(x, y + 1, r, cols[3])
        s.disc(x, y + 0.2, r - 0.6, cols[2])
        s.disc(x, y - 0.5, r - 1.3, cols[1])
        s.disc(x, y - 1.2, r - 2.0, cols[0])
    for i, (x, y, u) in enumerate(pts):
        r = rad(u)
        if int(u * 46) % 2 == 0 and u > 0.08:
            s.tint(x, y - r + 1, OL, 0.18)
        if i % 3 == 0:
            s.tint(x, y, WHITE, 0.22)  # lateral line
        if i % 6 == 0:
            s.px(x, y + r - 1, lerp(cols[3], WHITE, 0.4))
        if 0.04 < u < 0.9:
            s.px(x, y - r - 0.6, fin)
            if i % 2 == 0:
                s.px(x, y - r - 1.6, lerp(fin, OL, 0.3))
            if i % 4 == 0:
                s.px(x, y - r - 2.6, lerp(fin, WHITE, 0.2))
    hx, hy, _ = pts[-1]
    px_, py_, _ = pts[-16]
    s.ell(px_, py_ + 2, 3, 2, fin)
    s.px(px_ + 2, py_ + 2, lerp(fin, WHITE, 0.3))
    if not ab:
        s.line(pts[-12][0], pts[-12][1] - 3, pts[-12][0], pts[-12][1] + 1, OL)  # gill slit
        eye(s, hx - 2, hy - 1, 2, iris=(244, 220, 110))
        s.px(hx + 3, hy - 1, OL)
        s.line(hx + 1, hy + 2, hx + 4, hy + 2, MOUTH)
    else:
        for i in range(10, N - 10, 14):
            x, y, u = pts[i]
            s.glow(x, y + 1, (120, 255, 230), 3)
        eye(s, hx - 2, hy - 1, 2, iris=(255, 90, 70))
        eye(s, hx - 6, hy - 3, 1, iris=(255, 210, 90))
        s.glow(hx - 2, hy - 1, (255, 90, 70), 5)
        open_mouth(s, int(hx) + 4, int(hy) - 1, 3, cols[3], fang=True)
        tx, ty, _ = pts[0]
        s.disc(tx - 1, ty, 5, cols[2])
        s.disc(tx - 1, ty - 1, 4, cols[1])
        s.disc(tx - 1, ty - 2, 2.5, cols[0])
        eye(s, int(tx) - 1, int(ty) - 3, 2, iris=(120, 255, 220))
        eye(s, int(tx) + 2, int(ty) - 4, 1, iris=(255, 210, 90))
        s.glow(int(tx) - 1, int(ty) - 3, (120, 255, 220), 5)
        open_mouth(s, int(tx) - 5, int(ty) - 1, 3, cols[3], d=-1, fang=True)
        a, b, _ = pts[-10]
        tentacle(s, a, b - 4, 12, math.radians(-100), (200, 120, 230), (255, 120, 220), seed=1, amp=1.6)
        a, b, _ = pts[-30]
        tentacle(s, a, b - 4, 8, math.radians(-95), (200, 120, 230), (255, 120, 220), seed=3, amp=1.1)
    return finish(s)


SPECIES = [
    ("SARDINE", sardine, "HOLLOW SARDINE"),
    ("PERCH", perch, "MANY-EYED PERCH"),
    ("MACKEREL", mackerel, "TWIN-TAIL MACKEREL"),
    ("FLOUNDER", flounder, "ARGUS FLOUNDER"),
    ("PUFFERFISH", puffer, "MAW PUFFER"),
    ("EEL", eel, "TWO-HEADED EEL"),
]
