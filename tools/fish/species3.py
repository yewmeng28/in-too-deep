"""Sheet 3: great white, hammerhead, octopus, jellyfish, sea turtle, hermit crab (normal + aberrant)."""
import math
import random

from fishlib import *
from species2 import stamp_path


def shark_tail(s, x0, cy, c):
    s.poly([(x0 + 5, cy - 3), (x0 - 15, cy - 23), (x0 - 9, cy - 7), (x0 - 4, cy)], c)
    s.poly([(x0 + 5, cy + 3), (x0 - 9, cy + 13), (x0 - 4, cy + 1)], c)
    d = lerp(c, OL, 0.35)
    s.line(x0 + 4, cy - 3, x0 - 14, cy - 22, lerp(c, WHITE, 0.2))
    s.line(x0, cy - 2, x0 - 9, cy - 8, d)


def shark(ab):
    s = S()
    x0, x1, cy, H = 20, 82, 30, 12
    if ab:
        cols = ((50, 40, 66), (84, 70, 104), (150, 134, 156), (222, 214, 226))
        fin = (62, 48, 80)
    else:
        cols = ((56, 72, 90), (88, 108, 128), (196, 208, 218), (242, 248, 250))
        fin = (66, 84, 104)
    shark_tail(s, x0, cy, fin)
    sp = body(s, x0, x1, cy, H, cols, pmin=2.0, a=1.45, b=0.62, nose=0.12, dither=0.08)
    s.poly([(38, sp[38][0] + 2), (48, sp[48][0] - 17), (54, sp[54][0] + 2)], fin)
    s.line(48, sp[48][0] - 16, 53, sp[53][0], lerp(fin, WHITE, 0.25))
    s.poly([(26, sp[26][0] + 1), (30, sp[30][0] - 6), (33, sp[33][0] + 1)], fin)
    s.poly([(30, sp[30][1] - 1), (32, sp[32][1] + 6), (36, sp[36][1] - 1)], fin)
    s.poly([(58, cy + 6), (44, cy + 20), (56, cy + 10)], fin)
    s.line(57, cy + 7, 46, cy + 19, lerp(fin, WHITE, 0.2))
    s.poly([(42, cy + 10), (36, cy + 15), (46, cy + 12)], fin)
    shade_edges(s, sp, 0.2, 0.25)
    r = random.Random(3)
    speckle(s, sp, 5, 120, lerp(cols[1], OL, 0.3), 24, 76)
    for x in range(24, 78, 2):
        s.tint(x, cy + 2 + int(round(1.3 * math.sin(x * 0.55))), WHITE, 0.2)
    for k in range(3 if not ab else 7):
        x = 40 + k * 6 if not ab else 28 + k * 7
        s.line(x, cy - 3 + k % 2, x + 4, cy + 3, lerp(cols[2], WHITE, 0.4))
    for x in range(x0 + 1, x0 + 8):
        s.px(x, cy - 1, OL)
    n = 5 if not ab else 8
    for i in range(n):
        x = 59 + i * 2 if not ab else 56 + i * 2
        c = lerp(cols[1], OL, 0.6) if not ab else (210, 50, 70)
        s.line(x, cy - 6, x - 1, cy + 3, c)
        if ab:
            s.glow(x, cy - 2, (255, 70, 90), 2)
    if not ab:
        eye(s, 74, cy - 3, 2, iris=(28, 30, 40), pupil=DARKP)
        s.px(80, cy + 1, OL)
        s.line(81, cy + 4, 69, cy + 8, MOUTH)
        for x in range(70, 81, 2):
            s.px(x, cy + 9 - (x - 70) // 3, WHITE)
            s.px(x, cy + 8 - (x - 70) // 3, WHITE) if x % 4 == 0 else None
    else:
        eye(s, 75, cy - 5, 2, iris=(230, 230, 244), pupil=(200, 200, 224))
        eye(s, 70, cy - 8, 2, iris=(230, 230, 244), pupil=(200, 200, 224))
        eye(s, 78, cy - 9, 1, iris=(255, 90, 90))
        s.glow(75, cy - 5, (230, 230, 255), 5)
        open_mouth(s, 83, cy + 2, 10, cols[3], fang=True)
        for j in range(60, 82, 3):  # inner ring of teeth
            s.line(j, cy + 6 + (j - 60) // 4, j, cy + 9 + (j - 60) // 4, WHITE)
        for k in range(4):
            x = 36 + k * 5
            s.poly([(x, sp[x][0]), (x + 3, sp[x][0]), (x + 1, sp[x][0] - 5)], BONE)
    return finish(s)


def hammerhead(ab):
    s = S()
    x0, x1, cy, H = 18, 72, 30, 11
    if ab:
        cols = ((44, 50, 70), (70, 96, 108), (150, 170, 150), (220, 226, 200))
        fin = (52, 64, 86)
    else:
        cols = ((100, 92, 82), (146, 136, 118), (212, 204, 182), (240, 236, 222))
        fin = (104, 96, 86)
    shark_tail(s, x0, cy, fin)
    sp = body(s, x0, x1, cy, H, cols, pmin=2.0, a=1.4, b=0.62, nose=0.5, dither=0.1)
    s.poly([(36, sp[36][0] + 2), (46, sp[46][0] - 20), (54, sp[54][0] + 2)], fin)
    s.line(46, sp[46][0] - 19, 53, sp[53][0], lerp(fin, WHITE, 0.25))
    s.poly([(26, sp[26][0] + 1), (30, sp[30][0] - 5), (33, sp[33][0] + 1)], fin)
    s.poly([(56, cy + 6), (42, cy + 20), (54, cy + 10)], fin)
    s.poly([(40, cy + 10), (34, cy + 15), (44, cy + 12)], fin)
    shade_edges(s, sp, 0.18, 0.25)
    speckle(s, sp, 3, 90, lerp(cols[1], OL, 0.3), 24, 66)
    for i in range(5):
        x = 56 + i * 2
        s.line(x, cy - 5, x - 1, cy + 3, (210, 50, 70) if ab else lerp(cols[1], OL, 0.6))
    # the hammer (cephalofoil)
    hsp = ellipse_spans(77, cy, 6, 18 if not ab else 19)
    paint(s, hsp, cols, dither=0.08)
    for x, (t, b) in hsp.items():
        s.tint(x, t, WHITE, 0.3)
        s.tint(x, b, OL, 0.3)
    for y in range(cy - 14, cy + 15, 4):  # nostril grooves along the leading edge
        s.px(82, y, lerp(cols[1], OL, 0.6))
        s.px(81, y, lerp(cols[1], OL, 0.6))
    if not ab:
        eye(s, 77, cy - 15, 2, iris=(236, 214, 120))
        eye(s, 77, cy + 15, 2, iris=(236, 214, 120))
        s.line(78, cy + 7, 70, cy + 9, MOUTH)
        for x in range(70, 78, 2):
            s.px(x, cy + 10 - (x - 70) // 4, WHITE)
    else:
        spots = [(77, cy - 16, 2, (255, 90, 90)), (79, cy - 11, 2, (255, 220, 90)), (76, cy - 6, 2, (120, 255, 220)),
                 (79, cy - 1, 3, (255, 90, 90)), (76, cy + 5, 2, (255, 220, 90)), (79, cy + 10, 2, (120, 255, 220)),
                 (77, cy + 16, 2, (255, 90, 90)), (73, cy - 13, 1, (255, 220, 90)), (73, cy + 13, 1, (255, 220, 90))]
        for ex, ey, er, ec in spots:
            eye(s, ex, ey, er, iris=ec)
            s.glow(ex, ey, ec, er + 3)
        for y in range(cy - 17, cy + 18, 5):  # crown spikes
            s.line(72, y, 69, y - 1, BONE)
        open_mouth(s, 72, cy + 8, 5, cols[3], fang=True)
        for k in range(3):
            x = 26 + k * 6
            s.poly([(x, sp[x][0]), (x + 3, sp[x][0]), (x + 1, sp[x][0] - 5)], BONE)
        s.glow(44, cy, (120, 255, 220), 5)
    return finish(s)


def arm(s, x, y, ang, L, curv, r0=3.4):
    path = []
    for i in range(L):
        t = i / L
        ang += curv * (0.25 + 1.9 * t * t)
        x += math.cos(ang) * 1.5
        y += math.sin(ang) * 1.5
        path.append((x, y, r0 * (1 - t * 0.82) + 0.6, ang))
    return path


def octopus(ab):
    s = S()
    if ab:
        cols = ((60, 34, 100), (96, 56, 144), (150, 96, 190), (214, 170, 230))
        sucker = (255, 200, 240)
    else:
        cols = ((158, 56, 40), (200, 88, 62), (234, 128, 92), (250, 190, 150))
        sucker = (255, 224, 200)
    paths = []
    n = 8 if not ab else 10
    for i in range(n):
        ang0 = math.pi / 2 + (i - (n - 1) / 2) * (0.2 if n == 8 else 0.17)
        x = 46 + (i - (n - 1) / 2) * (4.2 if n == 8 else 3.6)
        curv = 0.075 * (1 if i % 2 == 0 else -1) * (1.0 + (i % 3) * 0.15)
        paths.append(arm(s, x, 29, ang0, 20 + (i % 3) * 2, curv))
    for p in paths:
        for (x, y, r, a) in p:
            s.disc(x, y, r, cols[1])
    for p in paths:
        for (x, y, r, a) in p:
            s.disc(x - 0.7, y - 0.8, max(0.4, r - 1.3), cols[2])
    for p in paths:
        for i, (x, y, r, a) in enumerate(p):
            if i % 2 == 0 and r > 1.3:
                ox, oy = -math.sin(a) * r * 0.55, math.cos(a) * r * 0.55
                s.px(x + ox, y + oy, sucker)
                s.px(x + ox * 0.4, y + oy * 0.4, lerp(cols[0], OL, 0.3))
    for p in paths:
        for (x, y, r, a) in p[::5]:
            s.tint(x + r * 0.7, y + r * 0.7, OL, 0.3)
    if ab:
        for k, p in enumerate(paths):
            x, y, r, a = p[-1]
            col = [(255, 220, 90), (120, 255, 220), (255, 90, 120)][k % 3]
            eye(s, x, y, 2, iris=col)
            s.glow(x, y, col, 5)
    # head / mantle
    cx, cy = 46, 16
    sp = ellipse_spans(cx, cy, 18, 14)
    paint(s, sp, cols, dither=0.2)
    s.ell(46, 30, 13, 6, cols[1])
    s.ell(46, 30, 11, 4, cols[2])
    r = random.Random(5)
    for _ in range(55):
        x = r.randint(30, 62)
        if x in sp:
            t, b = sp[x]
            y = r.randint(t + 2, b - 2)
            s.tint(x, y, WHITE, 0.3)
            s.tint(x + 1, y + 1, OL, 0.25)
    shade_edges(s, sp, 0.2, 0.25)
    if not ab:
        for ex in (38, 54):
            eye(s, ex, 23, 3, iris=(240, 202, 70))
            s.line(ex - 2, 23, ex + 2, 23, DARKP)
        s.px(46, 28, OL)
        s.line(44, 29, 48, 29, lerp(cols[0], OL, 0.4))
    else:
        for ex, ey, er in ((37, 22, 3), (55, 22, 3), (46, 12, 2), (40, 9, 1), (52, 9, 1)):
            eye(s, ex, ey, er, iris=(255, 220, 90) if er > 2 else (120, 255, 220))
            if er >= 3:
                s.line(ex - 2, ey, ex + 2, ey, DARKP)
            s.glow(ex, ey, (255, 220, 90), er + 3)
        s.poly([(43, 28), (49, 28), (46, 33)], (40, 24, 40))  # beak
        s.poly([(45, 29), (47, 29), (46, 32)], BONE)
        for _ in range(10):
            s.glow(r.randint(32, 60), r.randint(5, 26), (120, 255, 220), 3)
    return finish(s)


def jellyfish(ab):
    s = S()
    cx, base = 48, 30
    sp = {}
    for x in range(25, 72):
        u = (x - cx) / 23
        k = 1 - u * u
        if k > 0:
            top = int(round(base - 17 * math.sqrt(k)))
            sp[x] = (top, base + (1 if (x // 3) % 2 == 0 else 0))
    if ab:
        cols = ((52, 34, 110), (86, 58, 156), (130, 96, 200), (190, 160, 236))
        tent, node = (176, 90, 190), (255, 110, 220)
    else:
        cols = ((120, 160, 226), (156, 194, 244), (196, 222, 252), (228, 242, 255))
        tent, node = (190, 214, 250), (255, 224, 246)
    # tentacles behind the bell
    r = random.Random(3)
    nt = 16 if not ab else 9
    for k in range(nt):
        x = 27 + k * (42 / (nt - 1))
        L = r.randint(18, 26) + (4 if ab else 0)
        ph = r.uniform(0, 6)
        for i in range(L):
            xx = x + math.sin(i * 0.5 + ph) * 1.8
            yy = base + 1 + i
            s.px(xx, yy, tent)
            if ab and i % 9 == 8:
                s.disc(xx, yy, 1, node)
                s.glow(xx, yy, node, 3)
        if ab:
            s.line(xx, yy, xx, yy + 2, BONE)
    # oral arms (frilly)
    for k, ax in enumerate((40, 46, 52, 58)):
        pts = [(ax, base + 1), (ax - 2 + k % 2 * 4, base + 8), (ax + 2 - k % 2 * 4, base + 15), (ax, base + 22)]
        stamp_path(s, pts, [3.0, 2.4, 2.0, 1.2],
                   lambda x, y, rr, i, n: (s.disc(x, y, rr, (240, 168, 214) if not ab else (120, 54, 160)),
                                           s.px(x + rr, y, lerp((240, 168, 214), WHITE, 0.4)) if i % 3 == 0 else None))
    paint(s, sp, cols, dither=0.25)
    for x, (t, b) in sp.items():
        s.tint(x, t, WHITE, 0.35)
        s.tint(x, t + 1, WHITE, 0.2)
        s.px(x, b, lerp(cols[1], OL, 0.3) if x % 2 else lerp(cols[2], WHITE, 0.3))
    for ang in range(-80, 81, 16):  # radial canals
        a = math.radians(ang)
        for i in range(4, 17):
            x, y = cx + math.sin(a) * i * 1.3, base - math.cos(a) * i
            s.tint(x, y, WHITE if ang % 32 else OL, 0.25)
    if not ab:
        for gx, gy in ((43, 24), (53, 24), (43, 28), (53, 28)):
            s.disc(gx, gy, 2.6, (240, 150, 200))
            s.disc(gx, gy, 1.2, (252, 214, 232))
        for _ in range(30):
            s.tint(r.randint(28, 68), r.randint(14, 28), WHITE, 0.4)
    else:
        s.ell(48, 22, 9, 7, (226, 220, 240))  # skull trapped in the bell
        s.ell(48, 22, 8, 6, (190, 184, 220))
        s.poly([(42, 26), (54, 26), (52, 30), (44, 30)], (206, 200, 230))
        for sx in (44, 52):
            s.disc(sx, 22, 2.6, (6, 4, 20))
            s.disc(sx, 22, 1, (150, 255, 130))
            s.glow(sx, 22, (150, 255, 130), 6)
        s.px(48, 24, OL)
        for tx in range(43, 54, 2):
            s.line(tx, 27, tx, 29, OL)
        for k in range(7):  # eyes along the bell rim
            x = 29 + k * 7
            t, b = sp.get(x, (0, base))
            eye(s, x, b - 2, 1, iris=(255, 220, 90))
        for x in range(30, 68, 5):
            t = sp[x][0]
            s.line(x, t, x, t - 3, BONE)
    return finish(s)


def turtle(ab):
    s = S()
    cx, cy, rx, ry = 44, 32, 26, 19
    if ab:
        cols = ((28, 40, 38), (48, 62, 54), (74, 90, 70), (112, 124, 98))
        skin = ((70, 80, 70), (110, 124, 100))
    else:
        cols = ((58, 78, 40), (90, 112, 52), (132, 142, 72), (176, 164, 94))
        skin = ((130, 146, 70), (180, 190, 108))
    # flippers + tail behind the shell
    s.poly([(58, 34), (78, 46), (84, 52), (72, 50), (56, 40)], skin[0])
    s.line(60, 36, 82, 51, skin[1])
    s.line(58, 38, 72, 49, lerp(skin[0], OL, 0.3))
    s.poly([(26, 34), (12, 42), (16, 46), (30, 40)], skin[0])
    s.line(26, 36, 14, 44, skin[1])
    s.poly([(18, 32), (10, 33), (18, 35)], skin[0])
    # neck + head
    stamp_path(s, [(66, 32), (72, 28)], [4.5, 3.8], lambda x, y, r, i, n: s.disc(x, y, r, skin[0]))
    hsp = ellipse_spans(78, 27, 8, 6)
    paint(s, hsp, (skin[1], skin[1], skin[0], skin[0]), dither=0.15) if False else paint(s, hsp, (skin[1], skin[0], skin[0]), dither=0.2)
    s.poly([(84, 26), (88, 28), (84, 30)], (210, 190, 120))
    # shell dome
    sp = {}
    for x in range(cx - rx, cx + rx + 1):
        u = (x - cx) / rx
        k = 1 - u * u
        if k > 0:
            sp[x] = (int(round(cy - ry * math.sqrt(k))), cy + 3)
    paint(s, sp, cols, dither=0.12)
    r = random.Random(7)
    # scutes: radial seams + a ring seam
    for ang in range(20, 170, 28):
        a = math.radians(ang)
        for i in range(3, 22):
            x, y = cx - math.cos(a) * i * 1.2, cy - math.sin(a) * i * 0.85
            if int(round(x)) in sp:
                s.tint(x, y, OL, 0.38)
    for a in range(0, 181, 4):
        x, y = cx + math.cos(math.radians(a)) * rx * 0.62, cy - math.sin(math.radians(a)) * ry * 0.62
        s.tint(x, y, OL, 0.38)
    for x, (t, b) in sp.items():
        s.tint(x, t, WHITE, 0.25)
        s.tint(x, t + 1, WHITE, 0.1)
        s.px(x, cy + 2, lerp(cols[1], OL, 0.5))
        if x % 4 == 0:
            for y in range(cy - 2, cy + 2):
                s.tint(x, y, OL, 0.35)
    s.ell(cx, cy + 5, rx - 3, 2.4, (214, 196, 140) if not ab else (160, 150, 120))  # plastron
    for x in range(cx - rx + 3, cx + rx - 2):
        s.px(x, cy + 7, lerp((214, 196, 140), OL, 0.4))
    for _ in range(30):
        x = r.randint(22, 66)
        if x in sp:
            s.tint(x, r.randint(sp[x][0] + 2, cy), WHITE, 0.2)
    if not ab:
        eye(s, 79, 25, 2, iris=(244, 204, 64))
        s.px(84, 26, OL)
        s.line(80, 29, 85, 29, lerp(skin[0], OL, 0.5))
        for _ in range(12):
            s.px(r.randint(72, 82), r.randint(24, 30), lerp(skin[1], WHITE, 0.3))
    else:
        # glowing cracks
        for k in range(5):
            x, y = 24 + k * 9 + r.randint(-1, 2), cy - 3
            for _ in range(10):
                s.px(x, y, (255, 150, 60))
                x += r.choice([-1, 0, 1])
                y -= r.choice([0, 1, 1, 2])
            s.glow(x, y, (255, 150, 60), 5)
        for _ in range(14):  # barnacles
            x = r.randint(22, 66)
            if x in sp:
                y = r.randint(sp[x][0] + 3, cy - 1)
                s.poly([(x - 1, y), (x + 1, y), (x, y - 2)], (232, 232, 220))
                s.px(x, y - 2, (30, 26, 36))
        for ex, ey, er in ((34, 20, 2), (46, 14, 3), (56, 22, 2), (28, 28, 1), (52, 29, 1)):
            eye(s, ex, ey, er, iris=(255, 90, 90))
            s.glow(ex, ey, (255, 90, 90), er + 3)
        for k, kx in enumerate((30, 40, 52, 60)):  # kelp tentacles
            y0 = sp[kx][0] if kx in sp else 20
            tentacle(s, kx, y0, 12 + k * 2, -1.57 + (k - 1.5) * 0.25, (50, 90, 60), (120, 255, 200), seed=k, amp=1.6)
        eye(s, 79, 25, 2, iris=(255, 90, 90))
        s.glow(79, 25, (255, 90, 90), 5)
        open_mouth(s, 87, 27, 3, skin[1], fang=True)
        # second head where the tail was
        s.ell(10, 31, 7, 6, skin[0])
        s.ell(10, 30, 6, 4, skin[1])
        eye(s, 12, 28, 2, iris=(120, 255, 220))
        s.glow(12, 28, (120, 255, 220), 5)
        open_mouth(s, 4, 30, 3, skin[1], d=-1, fang=True)
    return finish(s)


def crab_parts(s, ab):
    body_c = ((170, 56, 40), (214, 84, 52), (242, 128, 84), (252, 180, 130))
    if ab:
        body_c = ((90, 40, 110), (130, 60, 150), (176, 100, 190), (226, 168, 236))
    # legs
    legs = [((56, 40), (62, 50), (60, 57)), ((60, 40), (68, 50), (68, 58)), ((64, 38), (74, 47), (76, 57)),
            ((66, 36), (80, 43), (86, 52))]
    if ab:
        legs += [((54, 41), (58, 52), (50, 58)), ((62, 42), (72, 54), (74, 59))]
    for (a, b, c) in legs:
        s.line(a[0], a[1], b[0], b[1], body_c[1])
        s.line(b[0], b[1], c[0], c[1], body_c[1])
        s.px(b[0], b[1] - 1, body_c[2])
        s.px(c[0], c[1], body_c[3])
    # body
    s.ell(58, 33, 9, 8, body_c[1])
    s.ell(57, 31, 7, 5, body_c[2])
    s.ell(55, 29, 3, 2, body_c[3])
    # big claw (right) with two pincers
    stamp_path(s, [(64, 32), (72, 24)], [3.4, 3.0], lambda x, y, r, i, n: (s.disc(x, y, r, body_c[1]), s.px(x, y - 1, body_c[2])))
    s.poly([(70, 24), (78, 12), (84, 16), (82, 22), (76, 26)], body_c[1])
    s.poly([(72, 28), (84, 26), (88, 30), (80, 33), (74, 31)], body_c[0])
    s.line(80, 13, 83, 17, body_c[3])
    for k in range(4):
        s.px(76 + k * 2, 25 + (k % 2), WHITE)
    # small claw
    stamp_path(s, [(63, 37), (70, 40)], [2.2, 1.8], lambda x, y, r, i, n: s.disc(x, y, r, body_c[1]))
    s.poly([(70, 38), (76, 37), (74, 41), (70, 42)], body_c[0])
    # eye stalks + antennae
    stalks = [((58, 27), (57, 15)), ((61, 27), (62, 14))]
    if ab:
        stalks += [((55, 28), (50, 17)), ((63, 28), (68, 16))]
    for (a, b) in stalks:
        s.line(a[0], a[1], b[0], b[1], body_c[1])
        eye(s, b[0], b[1], 2, iris=(255, 90, 90) if ab else (250, 230, 120))
        if ab:
            s.glow(b[0], b[1], (255, 90, 90), 4)
    s.line(60, 27, 70, 8, (240, 160, 110) if not ab else (200, 120, 220))
    s.line(61, 28, 74, 12, (240, 160, 110) if not ab else (200, 120, 220))
    if ab:  # extra claw from underside
        stamp_path(s, [(56, 40), (52, 50)], [2.6, 2.0], lambda x, y, r, i, n: s.disc(x, y, r, body_c[1]))
        s.poly([(50, 50), (44, 54), (48, 58), (54, 55)], body_c[0])


def hermit_crab(ab):
    s = S()
    if not ab:
        cols = ((184, 140, 104), (226, 196, 150), (242, 224, 186), (252, 244, 220))
        # spiral shell (stacked whorls)
        s.ell(30, 6 + 2, 6, 5, cols[1])
        s.ell(29, 18, 13, 11, cols[1])
        s.ell(32, 36, 24, 20, cols[1])
        for (cx_, cy_, rx_, ry_) in ((30, 8, 6, 5), (29, 18, 13, 11), (32, 36, 24, 20)):
            for y in range(int(cy_ - ry_), int(cy_ + ry_) + 1):
                for x in range(int(cx_ - rx_), int(cx_ + rx_) + 1):
                    if ((x - cx_) / rx_) ** 2 + ((y - cy_) / ry_) ** 2 <= 1:
                        v = ((y - cy_) / ry_ + 1) / 2 + (bayer(x, y) - 0.5) * 0.2
                        if s.solid(x, y):
                            s.px(x, y, cols[3] if v < 0.2 else cols[2] if v < 0.45 else cols[1] if v < 0.8 else cols[0])
        for (cx_, cy_, rx_, ry_) in ((29, 18, 13, 11), (32, 36, 24, 20)):  # spiral stripes
            for a in range(110, 360, 3):
                x = cx_ + math.cos(math.radians(a)) * rx_ * 0.94
                y = cy_ - math.sin(math.radians(a)) * ry_ * 0.94
                s.tint(x, y, (120, 70, 40), 0.55)
        for k in range(1, 5):
            for a in range(190, 340, 4):
                x = 32 + math.cos(math.radians(a)) * 24 * (1 - k * 0.2)
                y = 36 - math.sin(math.radians(a)) * 20 * (1 - k * 0.2)
                s.tint(x, y, (150, 90, 60), 0.4)
        s.ell(50, 38, 6, 10, (60, 30, 40))  # aperture
        s.ell(50, 38, 5, 9, (40, 20, 34))
        for y in range(28, 49):
            s.tint(55, y, WHITE, 0.3)
    else:
        bone = ((150, 140, 156), (190, 182, 204), (222, 216, 234), (246, 242, 252))
        s.ell(34, 28, 22, 19, bone[1])
        s.ell(32, 26, 18, 14, bone[2])
        s.ell(30, 20, 11, 7, bone[3])
        for y in range(8, 48):
            for x in range(12, 58):
                if s.solid(x, y) and ((x - 34) / 22) ** 2 + ((y - 28) / 19) ** 2 > 0.78:
                    s.tint(x, y, OL, 0.25)
        for sx in (25, 42):  # sockets
            s.ell(sx, 26, 5, 6, (8, 6, 22))
            s.disc(sx, 28, 1.5, (150, 255, 130))
            s.glow(sx, 28, (150, 255, 130), 6)
        s.poly([(32, 34), (36, 34), (34, 39)], (14, 10, 28))
        s.rect = None
        for x in range(22, 47, 3):  # teeth
            s.line(x, 42, x, 47, WHITE)
            s.px(x, 48, bone[0])
        s.line(22, 41, 46, 41, bone[0])
        s.line(20, 38, 22, 46, bone[0])
        s.line(47, 38, 46, 46, bone[0])
        for k in range(6):  # cracks
            x, y = 34 + k * 3 - 8, 10
            for _ in range(6):
                s.px(x, y, lerp(bone[0], OL, 0.5))
                x += (k % 3) - 1
                y += 1
    crab_parts(s, ab)
    return finish(s)


SPECIES = [
    ("GREAT WHITE", shark, "MAW SHARK"),
    ("HAMMERHEAD", hammerhead, "CROWN HAMMERHEAD"),
    ("OCTOPUS", octopus, "EYESTALK OCTOPUS"),
    ("JELLYFISH", jellyfish, "SKULL JELLY"),
    ("SEA TURTLE", turtle, "BARNACLE ELDER"),
    ("HERMIT CRAB", hermit_crab, "HOLLOW CRAB"),
]
