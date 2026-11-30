"""Shared helpers for the pixel fish sheets (96x60 sprites, facing right)."""
import math
import os
import random
from PIL import Image, ImageDraw

CW, CH = 96, 60
OUTLINE = (22, 24, 44, 255)
OL = OUTLINE[:3]
WHITE = (252, 252, 246)
DARKP = (16, 14, 30)
MOUTH = (104, 22, 48)
BONE = (246, 242, 255)
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def bayer(x, y):
    return (BAYER[y % 4][x % 4] + 0.5) / 16.0


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def rgba(c):
    return c if len(c) == 4 else (*c, 255)


class S:
    def __init__(self):
        self.im = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)
        self.glows = []

    def px(self, x, y, c):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < CW and 0 <= y < CH:
            self.im.putpixel((x, y), rgba(c))

    def get(self, x, y):
        x, y = int(round(x)), int(round(y))
        return self.im.getpixel((x, y)) if 0 <= x < CW and 0 <= y < CH else (0, 0, 0, 0)

    def clear(self, x, y):
        if 0 <= x < CW and 0 <= y < CH:
            self.im.putpixel((int(x), int(y)), (0, 0, 0, 0))

    def solid(self, x, y):
        return self.get(x, y)[3] > 0

    def tint(self, x, y, target, t):
        c = self.get(x, y)
        if c[3] > 0:
            self.px(x, y, lerp(c[:3], target, t))

    def line(self, x0, y0, x1, y1, c):
        self.d.line([(x0, y0), (x1, y1)], fill=rgba(c))

    def poly(self, pts, c):
        self.d.polygon(pts, fill=rgba(c))

    def disc(self, cx, cy, r, c):
        for dy in range(-int(r) - 1, int(r) + 2):
            for dx in range(-int(r) - 1, int(r) + 2):
                if dx * dx + dy * dy <= r * r + 0.4:
                    self.px(cx + dx, cy + dy, c)

    def ell(self, cx, cy, rx, ry, c):
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.px(x, y, c)

    def glow(self, x, y, c, r=5):
        self.glows.append((x, y, c, r))


# ---------- bodies ----------
def paint(s, spans, cols, dither=0.18):
    th = (0.36, 0.70) if len(cols) == 3 else (0.2, 0.42, 0.74)
    for x, (top, bot) in spans.items():
        for y in range(top, bot + 1):
            v = (y - top) / max(1, bot - top) + (bayer(x, y) - 0.5) * dither
            i = sum(1 for t in th if v >= t)
            s.px(x, y, cols[i])


def body(s, x0, x1, cy, H, cols, pmin=1.6, a=1.4, b=0.7, topf=1.0, botf=1.0, nose=0.28, dither=0.18):
    spans = {}
    n = x1 - x0
    for x in range(x0, x1 + 1):
        t = (x - x0) / n
        g = math.sin(math.pi * (t ** a)) ** b if 0 < t < 1 else 0
        hh = pmin + (H - pmin) * g
        if t > 0.5:
            hh = max(hh, nose * H)
        spans[x] = (int(round(cy - hh * topf)), int(round(cy + hh * botf)))
    paint(s, spans, cols, dither)
    return spans


def ellipse_spans(cx, cy, rx, ry):
    sp = {}
    for x in range(int(cx - rx), int(cx + rx) + 1):
        k = 1 - ((x - cx) / rx) ** 2
        if k > 0:
            hh = ry * math.sqrt(k)
            sp[x] = (int(round(cy - hh)), int(round(cy + hh)))
    return sp


# ---------- surface detail ----------
def shade_edges(s, sp, light=0.28, dark=0.32):
    for x, (top, bot) in sp.items():
        s.tint(x, top, WHITE, light)
        s.tint(x, top + 1, WHITE, light * 0.4)
        s.tint(x, bot, OL, dark)
        s.tint(x, bot - 1, OL, dark * 0.5)


def scales(s, sp, xa, xb, strength=0.18, size=3, pad=2, hl=0.12):
    ys = [sp[x][0] for x in sp]
    ytop = min(ys) + pad
    ybot = max(sp[x][1] for x in sp) - pad
    k = 0
    y = ytop
    while y <= ybot:
        off = (k % 2) * size
        for xs in range(xa + off, xb, size * 2):
            for dx, dy in ((0, 0), (1, 1), (2, 0)):
                x = xs + dx
                if x in sp and sp[x][0] + pad <= y + dy <= sp[x][1] - pad:
                    s.tint(x, y + dy, OL, strength)
            x = xs + 1
            if x in sp and sp[x][0] + pad <= y <= sp[x][1] - pad:
                s.tint(x, y, WHITE, hl)
        y += size - 1
        k += 1


def lateral(s, sp, xa, xb, yfn, c):
    for x in range(xa, xb):
        if x % 2 == 0 and x in sp:
            s.px(x, yfn(x), c)


def speckle(s, sp, seed, n, c, xa, xb, pad=2):
    r = random.Random(seed)
    for _ in range(n):
        x = r.randint(xa, xb)
        if x in sp:
            top, bot = sp[x]
            if bot - top > 2 * pad:
                s.px(x, r.randint(top + pad, bot - pad), c)


def patch(s, sp, cx, cy, rx, ry, c, seed=0, rough=0.25):
    r = random.Random(seed)
    lobes = [r.uniform(1 - rough, 1 + rough) for _ in range(8)]
    for x in range(int(cx - rx * 1.4), int(cx + rx * 1.4) + 1):
        if x not in sp:
            continue
        top, bot = sp[x]
        for y in range(top, bot + 1):
            ang = math.atan2((y - cy) / ry, (x - cx) / rx)
            lob = lobes[int((ang + math.pi) / (2 * math.pi) * 8) % 8]
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= lob * lob:
                s.px(x, y, c)


# ---------- fins ----------
def tail(s, x0, cy, length, h, notch, c, tip=None):
    s.poly([(x0 + 2, cy - 1), (x0 - length, cy - h), (x0 - length + notch, cy), (x0 - length, cy + h), (x0 + 2, cy + 1)], c)
    dark = lerp(c, OL, 0.32)
    light = lerp(c, WHITE, 0.25)
    for k in range(-h + 1, h, 2):
        s.line(x0, cy, x0 - length + 1, cy + k, dark if k % 4 else light)
    if tip:
        for k in (-h, h):
            s.px(x0 - length, cy + k, tip)


def fin_top(s, sp, xa, xb, h, c, spiky=False, lean=0.5, web=0.55):
    dark = lerp(c, OL, 0.32)
    light = lerp(c, WHITE, 0.3)
    for x in range(xa, xb + 1):
        u = (x - xa) / max(1, xb - xa)
        hh = h * (u / lean if u < lean else (1 - u) / (1 - lean))
        if spiky:
            hh = hh + 1 if x % 2 == 0 else hh * web
        top = sp[x][0]
        for k in range(int(round(hh)) + 1):
            col = dark if x % 2 == 0 else c
            if k == int(round(hh)):
                col = light
            s.px(x, top - k, col)


def fin_bot(s, sp, xa, xb, h, c, lean=0.5):
    dark = lerp(c, OL, 0.32)
    light = lerp(c, WHITE, 0.3)
    for x in range(xa, xb + 1):
        u = (x - xa) / max(1, xb - xa)
        hh = h * (u / lean if u < lean else (1 - u) / (1 - lean))
        bot = sp[x][1]
        for k in range(int(round(hh)) + 1):
            col = dark if x % 2 == 0 else c
            if k == int(round(hh)):
                col = light
            s.px(x, bot + k, col)


def pect(s, x, y, l, c, ang=0):
    dark = lerp(c, OL, 0.3)
    s.poly([(x, y), (x - l, y + 2), (x - l + 2, y + 5), (x - 1, y + 3)], c)
    s.line(x, y, x - l, y + 2, dark)
    s.line(x, y + 1, x - l + 2, y + 5, dark)


def gill_plate(s, sp, x, edge, hl=0.14):
    top, bot = sp[x]
    mid = (top + bot) / 2
    half = max(1.0, (bot - top) / 2)
    for y in range(top + 2, bot - 1):
        off = int(round(2 * ((y - mid) / half) ** 2))
        s.px(x + off, y, edge)
        for xx in range(x + off + 1, x + off + 4):
            s.tint(xx, y, WHITE, hl)


# ---------- faces ----------
def eye(s, cx, cy, r, iris=WHITE, pupil=DARKP, ring=None):
    s.disc(cx, cy, r + 1, OL)
    s.disc(cx, cy, r, iris)
    if r >= 3:
        s.disc(cx + 0.5, cy, r - 1.2, pupil)
        s.px(cx - 1, cy - 1, WHITE)
        s.px(cx - 2, cy - 1, lerp(iris, WHITE, 0.5))
        s.px(cx + 1, cy + 1, lerp(iris, WHITE, 0.3))
    elif r >= 2:
        s.disc(cx + 1, cy, r - 1.2, pupil)
        s.px(cx - 1, cy - 1, WHITE)
    else:
        s.px(cx, cy, pupil)


def open_mouth(s, x1, cy, size, belly, d=1, fang=False):
    start = -(size * 2 + 1)
    span = size * 2 + 3
    for j in range(start, 4):
        x = x1 + d * j
        frac = max(0.0, (j - start) / span)
        gap = int(round(size * frac))
        for y in range(cy + 1, cy + gap + 1):
            s.px(x, y, MOUTH)
        s.px(x, cy + gap + 1, belly)
        s.px(x, cy + gap + 2, lerp(belly, OL, 0.25))
        if gap >= 1 and j % 2 == 0:
            s.px(x, cy, WHITE)
            if fang and gap >= 2 and j % 4 == 0:
                s.px(x, cy + 1, WHITE)
                s.px(x, cy + 2, BONE)
        if gap >= 2 and j % 2 == 1:
            s.px(x, cy + gap, WHITE)
            if fang and gap >= 3 and j % 4 == 1:
                s.px(x, cy + gap - 1, WHITE)


def maw(s, cx, cy, r, teeth=10):
    s.disc(cx, cy, r + 1, (60, 12, 34))
    s.disc(cx, cy, r, MOUTH)
    s.disc(cx, cy + 1, max(1, r - 2), (50, 8, 26))
    for i in range(teeth):
        a = i / teeth * 2 * math.pi
        s.px(cx + math.cos(a) * (r - 0.3), cy + math.sin(a) * (r - 0.3), WHITE)
        s.px(cx + math.cos(a) * (r - 1.3), cy + math.sin(a) * (r - 1.3), BONE)


def veins(s, sp, seed, color, count, xa, xb):
    r = random.Random(seed)
    for _ in range(count):
        x = r.randint(xa, xb)
        if x not in sp:
            continue
        top, bot = sp[x]
        y = r.randint(top + 1, bot - 1)
        for _ in range(r.randint(6, 11)):
            if x in sp and sp[x][0] < y < sp[x][1]:
                s.px(x, y, color)
            x += r.choice([-1, -1, 0, 1])
            y += r.choice([-1, 0, 1])
            if x not in sp:
                break


def tentacle(s, x, y, length, ang, c, tip, seed=0, amp=1.3, glow=True):
    px_, py_ = x, y
    for i in range(length):
        px_ = x + math.cos(ang) * i + math.sin(i * 0.9 + seed) * amp * math.sin(ang)
        py_ = y + math.sin(ang) * i - math.sin(i * 0.9 + seed) * amp * math.cos(ang)
        s.px(px_, py_, c)
        if i < length * 0.6:
            s.px(px_ + (1 if abs(math.cos(ang)) < 0.7 else 0), py_ + (1 if abs(math.cos(ang)) >= 0.7 else 0), c)
    s.disc(px_, py_, 1, tip)
    if glow:
        s.glow(px_, py_, tip, 4)
    return px_, py_


def ribs(s, sp, xa, xb, cy, c):
    for x in range(xa, xb + 1):
        s.px(x, cy, c)
        if x % 3 == 0:
            s.px(x, cy - 1, lerp(c, (120, 110, 200), 0.4))
            s.px(x, cy + 1, lerp(c, (120, 110, 200), 0.4))
    for x in range(xa + 3, xb - 5, 4):
        top, bot = sp[x]
        s.line(x, cy - 1, x - 3, top + 2, c)
        s.line(x, cy + 1, x - 3, bot - 2, c)


# ---------- finalise ----------
def finish(s):
    im = s.im
    a = im.split()[3].load()
    out = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    op = out.load()
    for y in range(CH):
        for x in range(CW):
            if a[x, y] == 0:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < CW and 0 <= ny < CH and a[nx, ny] > 0:
                        op[x, y] = OUTLINE
                        break
    out.alpha_composite(im)
    p = out.load()
    for gx, gy, c, r in s.glows:
        for y in range(int(gy - r), int(gy + r) + 1):
            for x in range(int(gx - r), int(gx + r) + 1):
                if 0 <= x < CW and 0 <= y < CH:
                    dist = math.hypot(x - gx, y - gy)
                    if dist < r and bayer(x, y) < (1 - dist / r) * 0.7:
                        pr, pg, pb, pa = p[x, y]
                        if pa == 0:
                            p[x, y] = (*c, 110)
                        else:
                            p[x, y] = (*lerp((pr, pg, pb), c, 0.45), 255)
        if 0 <= int(gx) < CW and 0 <= int(gy) < CH:
            p[int(gx), int(gy)] = (*lerp(c, WHITE, 0.5), 255)
    return out


# ---------- tiny font + sheet ----------
GL = {
    "A": [".#.", "#.#", "###", "#.#", "#.#"], "B": ["##.", "#.#", "##.", "#.#", "##."],
    "C": [".##", "#..", "#..", "#..", ".##"], "D": ["##.", "#.#", "#.#", "#.#", "##."],
    "E": ["###", "#..", "##.", "#..", "###"], "F": ["###", "#..", "##.", "#..", "#.."],
    "G": [".##", "#..", "#.#", "#.#", ".##"], "H": ["#.#", "#.#", "###", "#.#", "#.#"],
    "I": ["###", ".#.", ".#.", ".#.", "###"], "J": ["..#", "..#", "..#", "#.#", ".#."],
    "K": ["#.#", "#.#", "##.", "#.#", "#.#"], "L": ["#..", "#..", "#..", "#..", "###"],
    "M": ["#...#", "##.##", "#.#.#", "#...#", "#...#"], "N": ["##.", "#.#", "#.#", "#.#", "#.#"],
    "O": [".#.", "#.#", "#.#", "#.#", ".#."], "P": ["##.", "#.#", "##.", "#..", "#.."],
    "Q": [".#.", "#.#", "#.#", "##.", ".##"], "R": ["##.", "#.#", "##.", "#.#", "#.#"],
    "S": [".##", "#..", ".#.", "..#", "##."], "T": ["###", ".#.", ".#.", ".#.", ".#."],
    "U": ["#.#", "#.#", "#.#", "#.#", "###"], "V": ["#.#", "#.#", "#.#", "#.#", ".#."],
    "W": ["#...#", "#...#", "#.#.#", "##.##", "#...#"], "X": ["#.#", "#.#", ".#.", "#.#", "#.#"],
    "Y": ["#.#", "#.#", ".#.", ".#.", ".#."], "Z": ["###", "..#", ".#.", "#..", "###"],
    "-": ["...", "...", "###", "...", "..."], " ": ["..", "..", "..", "..", ".."],
    "&": [".#.", "#.#", ".#.", "#.#", ".##"],
}


def text_w(t):
    return sum(len(GL[c][0]) + 1 for c in t) - 1


def text(img, x, y, t, c):
    for ch in t:
        g = GL[ch]
        for ry, row in enumerate(g):
            for rx, v in enumerate(row):
                if v == "#":
                    img.putpixel((x + rx, y + ry), c)
        x += len(g[0]) + 1


def make_sheet(title, species, outdir, stem, scale=4):
    os.makedirs(os.path.join(outdir, "fish-sprites"), exist_ok=True)
    M, GAP, HEAD, LAB = 6, 6, 22, 9
    rows = len(species)
    SW = M + CW + GAP + CW + M
    SH = HEAD + rows * (CH + LAB + 3) + M
    sheet = Image.new("RGB", (SW, SH))
    sd = ImageDraw.Draw(sheet)
    for y in range(SH):
        sd.line([(0, y), (SW, y)], fill=lerp((18, 34, 64), (10, 18, 36), y / SH))
    text(sheet, M, 3, title, (226, 236, 250))
    text(sheet, M + CW // 2 - text_w("NORMAL") // 2, HEAD - 7, "NORMAL", (130, 200, 230))
    text(sheet, M + CW + GAP + CW // 2 - text_w("ABERRANT") // 2, HEAD - 7, "ABERRANT", (230, 110, 150))
    for i, (n, fn, an) in enumerate(species):
        y0 = HEAD + i * (CH + LAB + 3)
        for j, (label, ab) in enumerate(((n, False), (an, True))):
            x0 = M + j * (CW + GAP)
            sd.rectangle([x0, y0, x0 + CW - 1, y0 + CH - 1], fill=(22, 44, 78) if not ab else (34, 26, 66))
            for gy in range(y0 + 2, y0 + CH, 6):
                for gx in range(x0 + 2, x0 + CW, 6):
                    sheet.putpixel((gx, gy), (30, 58, 98) if not ab else (46, 36, 86))
            spr = fn(ab)
            sheet.paste(spr, (x0, y0), spr)
            spr.save(os.path.join(outdir, "fish-sprites", f"{n.lower()}-{'aberrant' if ab else 'normal'}.png"))
            text(sheet, x0 + CW // 2 - text_w(label) // 2, y0 + CH + 2, label,
                 (226, 236, 250) if not ab else (255, 170, 200))
    sheet.save(os.path.join(outdir, f"{stem}.png"))
    sheet.resize((SW * scale, SH * scale), Image.NEAREST).save(os.path.join(outdir, f"{stem}-x{scale}.png"))
    return SW, SH
