"""Extra aberrant sub-species, made by mutating the NORMAL fish sprites with a small kit of operators
(palette remap, spikes, eyes, glows, cracks, barnacles, tentacles...). The original aberrant forms from the
fish sheets are variant #1 of each species; these are variants #2 / #3.

Usage (normally via tools/fishing/draw_fishing_assets.py):  aberrant_variants.py [out_dir]
"""
import math
import os
import random
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fishlib import *  # noqa: E402,F401,F403
import fishlib  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
SPRITES = os.path.join(ROOT, "docs", "previews", "fish-sprites")

STEM = {"sardine": "sardine", "perch": "perch", "mackerel": "mackerel", "catfish": "catfish", "koi": "koi",
        "pufferfish": "pufferfish", "eel": "eel", "anglerfish": "anglerfish", "great-white": "great white",
        "octopus": "octopus", "stingray": "stingray", "seahorse": "seahorse", "hammerhead": "hammerhead",
        "swordfish": "swordfish", "sea-turtle": "sea turtle", "flounder": "flounder", "jellyfish": "jellyfish", "hermit-crab": "hermit crab"}
EYE = {"sardine": (70, 27), "perch": (70, 27), "mackerel": (74, 27), "catfish": (68, 27), "koi": (70, 29),
       "pufferfish": (55, 26), "eel": (82, 23), "anglerfish": (62, 25), "great-white": (74, 27),
       "octopus": (46, 22), "stingray": (66, 22), "seahorse": (56, 11), "tilapia": (70, 27), "hammerhead": (77, 15), "swordfish": (61, 29), "sea-turtle": (79, 25), "flounder": (58, 24), "jellyfish": (48, 22), "hermit-crab": (58, 28)}


# ---------------------------------------------------------------- loading / geometry
NEW_SPRITES = os.path.join(ROOT, "src", "assets", "fishing", "fish")


def load(species):
    if species == "tilapia":
        import tilapia as tl
        im = tl.tilapia()
    elif species not in STEM:  # the newer species live with the game assets
        im = Image.open(os.path.join(NEW_SPRITES, f"{species}.png")).convert("RGBA")
    else:
        im = Image.open(os.path.join(SPRITES, f"{STEM[species]}-normal.png")).convert("RGBA")
    # strip the 1px outline so mutations can grow the silhouette; finish() re-outlines everything
    a = im.load()
    kill = []
    for y in range(CH):
        for x in range(CW):
            if a[x, y] == OUTLINE:
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if not (0 <= nx < CW and 0 <= ny < CH) or a[nx, ny][3] == 0:
                        kill.append((x, y))
                        break
    for x, y in kill:
        a[x, y] = (0, 0, 0, 0)
    s = S()
    s.im = im
    s.d = fishlib.ImageDraw.Draw(im)
    return s


def edges(s):
    top, bot = {}, {}
    for x in range(CW):
        ys = [y for y in range(CH) if s.solid(x, y)]
        if ys:
            top[x], bot[x] = min(ys), max(ys)
    return top, bot


def nose(s):
    for x in range(CW - 1, -1, -1):
        ys = [y for y in range(CH) if s.solid(x, y)]
        if ys:
            return x, (min(ys) + max(ys)) // 2
    return CW // 2, CH // 2


def opaque_pts(s):
    return [(x, y) for y in range(CH) for x in range(CW) if s.solid(x, y)]


# ---------------------------------------------------------------- operators
def gradmap(s, dark, mid, light, keep_dark=0.0):
    """re-colour by luminance: keeps all the shading, swaps the palette"""
    for (x, y) in opaque_pts(s):
        r, g, b, _ = s.get(x, y)
        lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
        c = lerp(dark, mid, lum / 0.5) if lum < 0.5 else lerp(mid, light, (lum - 0.5) / 0.5)
        s.px(x, y, c)


def spikes(s, side, xa, xb, step, h, color, tip=None, jitter=0, seed=1):
    r = random.Random(seed)
    top, bot = edges(s)
    for x in range(xa, xb, step):
        if x not in top:
            continue
        hh = h + (r.randint(-jitter, jitter) if jitter else 0)
        if side == "top":
            y = top[x]
            s.poly([(x, y + 1), (x + 2, y + 1), (x + 1, y - hh)], color)
            if tip:
                s.px(x + 1, y - hh, tip)
        else:
            y = bot[x]
            s.poly([(x, y - 1), (x + 2, y - 1), (x + 1, y + hh)], color)
            if tip:
                s.px(x + 1, y + hh, tip)


def vein_lines(s, color, n, seed, length=(6, 12)):
    r = random.Random(seed)
    pts = opaque_pts(s)
    for _ in range(n):
        x, y = r.choice(pts)
        for _ in range(r.randint(*length)):
            if s.solid(x, y):
                s.px(x, y, color)
            x += r.choice([-1, 0, 1, 1])
            y += r.choice([-1, 0, 1])


def cracks(s, color, n, seed, glow_color=None):
    r = random.Random(seed)
    pts = opaque_pts(s)
    for _ in range(n):
        x, y = r.choice(pts)
        for _ in range(r.randint(5, 10)):
            if s.solid(x, y):
                s.px(x, y, color)
            x += r.choice([-1, 0, 1, 1])
            y += r.choice([-1, 0, 1])
        if glow_color:
            s.glow(x, y, glow_color, 4)


def barnacles(s, n, seed):
    r = random.Random(seed)
    pts = [p for p in opaque_pts(s) if not s.get(p[0], p[1] - 1)[3] == 0]
    for _ in range(n):
        x, y = r.choice(pts)
        s.poly([(x - 1, y), (x + 1, y), (x, y - 2)], (236, 236, 224))
        s.px(x, y - 2, (30, 26, 36))


def blobs(s, n, seed, color, rmin=1, rmax=2):
    r = random.Random(seed)
    pts = opaque_pts(s)
    for _ in range(n):
        x, y = r.choice(pts)
        s.disc(x, y, r.randint(rmin, rmax), color)


def specks(s, n, seed, color):
    r = random.Random(seed)
    pts = opaque_pts(s)
    for _ in range(n):
        x, y = r.choice(pts)
        s.px(x, y, color)


def glow_pts(s, pts, color, rad=3):
    for (x, y) in pts:
        s.glow(x, y, color, rad)


def body_dots(s, step, color, glow=True, offset=3, along="bottom"):
    top, bot = edges(s)
    out = []
    for x in range(min(top) + 6, max(top) - 6, step):
        if x in top:
            y = (bot[x] - offset) if along == "bottom" else (top[x] + offset)
            if s.solid(x, y):
                s.px(x, y, color)
                if glow:
                    s.glow(x, y, color, 3)
                out.append((x, y))
    return out


def stripes(s, color, step, glow_c=None, wave=1.4):
    top, bot = edges(s)
    for x0 in range(min(top) + 8, max(top) - 12, step):
        for dx in range(0, 2):
            x = x0 + dx
            if x in top:
                for y in range(top[x] + 2, (top[x] + bot[x]) // 2):
                    yy = y + int(round(wave * math.sin(x * 0.8)))
                    if s.solid(x, yy):
                        s.px(x, yy, color)
        if glow_c and x0 in top:
            s.glow(x0, (top[x0] + bot[x0]) // 2 - 2, glow_c, 4)


def big_eye(s, pos, r, iris, pupil=DARKP, glow_c=None):
    eye(s, pos[0], pos[1], r, iris=iris, pupil=pupil)
    if glow_c:
        s.glow(pos[0], pos[1], glow_c, r + 4)


def extra_eyes(s, pts, r, iris, glow_c=None):
    for p in pts:
        eye(s, p[0], p[1], r, iris=iris)
        if glow_c:
            s.glow(p[0], p[1], glow_c, r + 3)


def lightning(s, color, n, seed):
    r = random.Random(seed)
    pts = opaque_pts(s)
    for _ in range(n):
        x, y = r.choice(pts)
        for _ in range(r.randint(6, 10)):
            if s.solid(x, y):
                s.px(x, y, color)
            x += r.choice([-2, -1, 1, 2])
            y += r.choice([-2, 2, 3, -3])
        s.glow(x, y, color, 5)


def crystals(s, xa, xb, n, seed, color, edge=(220, 250, 255)):
    r = random.Random(seed)
    top, _ = edges(s)
    xs = sorted(r.sample(range(xa, xb), n))
    for x in xs:
        if x in top:
            y = top[x]
            h = r.randint(6, 11)
            s.poly([(x - 1, y + 1), (x + 3, y + 1), (x + 1, y - h)], color)
            s.line(x + 1, y - h, x + 1, y, edge)
            s.glow(x + 1, y - h, edge, 4)


def stars(s, n, seed):
    r = random.Random(seed)
    pts = opaque_pts(s)
    for _ in range(n):
        x, y = r.choice(pts)
        s.px(x, y, (255, 255, 255) if r.random() < 0.6 else (190, 210, 255))
    for _ in range(3):
        x, y = r.choice(pts)
        s.glow(x, y, (255, 255, 255), 3)


# ---------------------------------------------------------------- the variants
def v_perch_drowned(s, g):
    gradmap(s, (30, 42, 34), (104, 136, 104), (206, 226, 196))
    barnacles(s, 9, 4)
    big_eye(s, g["eye"], 3, (224, 226, 212), pupil=(206, 208, 196))
    top, bot = edges(s)
    for x in (g["xa"] + 20, g["xa"] + 32, g["xa"] + 44):
        tentacle(s, x, bot.get(x, 40), 9, math.pi / 2, (58, 120, 70), (140, 200, 110), seed=x, amp=1.4, glow=False)
    blobs(s, 5, 7, (70, 110, 70), 1, 2)


def v_catfish_mudhide(s, g):
    gradmap(s, (26, 30, 18), (92, 100, 46), (190, 190, 108))
    top, bot = edges(s)
    for x in range(g["xa"] + 6, g["xb"] - 8, 5):
        if x in top:
            for y in range(top[x] + 2, min(bot[x] - 6, top[x] + 14)):
                if (y + x) % 3:
                    s.tint(x, y, OL, 0.35)
    blobs(s, 6, 5, (78, 124, 60), 2, 3)
    barnacles(s, 5, 8)
    extra_eyes(s, [(g["eye"][0], g["eye"][1]), (g["eye"][0] - 6, g["eye"][1] - 2), (g["eye"][0] - 11, g["eye"][1])], 1, (255, 230, 80), (255, 220, 80))


def v_pufferfish_toxic(s, g):
    gradmap(s, (30, 0, 54), (104, 214, 56), (252, 250, 140))
    specks(s, 30, 3, (150, 40, 200))
    blobs(s, 6, 4, (120, 40, 190), 1, 2)
    top, bot = edges(s)
    drips = [(x, bot[x] + 2 + (x % 4)) for x in range(g["xa"] + 8, g["xb"] - 6, 7) if x in bot]
    for (x, y) in drips:
        s.line(x, bot[x], x, y, (110, 255, 90))
    glow_pts(s, drips, (110, 255, 90), 3)
    glow_pts(s, [(g["eye"][0] - 12, g["eye"][1] - 8), (g["eye"][0] - 20, g["eye"][1] - 3)], (160, 255, 120), 4)
    big_eye(s, g["eye"], 3, (255, 240, 70), glow_c=(190, 255, 100))


def v_eel_bone(s, g):
    gradmap(s, (22, 18, 28), (146, 136, 124), (242, 236, 220))
    top, bot = edges(s)
    for x in range(min(top) + 6, max(top) - 8, 4):
        if x in top:
            for y in range(top[x] + 1, bot[x]):
                if s.solid(x, y) and y % 2 == 0:
                    s.px(x, y, (36, 30, 40))
    big_eye(s, g["eye"], 2, (40, 255, 190), glow_c=(40, 255, 190))
    nx, ny = g["nose"]
    open_mouth(s, nx + 1, ny - 1, 2, (200, 190, 176), fang=True)


def v_angler_mirror(s, g):
    gradmap(s, (36, 44, 60), (168, 188, 208), (255, 255, 255))
    cracks(s, (30, 36, 54), 9, 6)
    s.disc(80, 12, 3, (255, 255, 255))
    s.glow(80, 12, (230, 245, 255), 12)
    big_eye(s, g["eye"], 3, (255, 255, 255), glow_c=(220, 240, 255))


def v_octopus_voidbloom(s, g):
    gradmap(s, (8, 0, 28), (98, 18, 148), (255, 150, 232))
    stars(s, 22, 3)
    top, bot = edges(s)
    pts = [(x, y) for (x, y) in opaque_pts(s) if y > 30 and (x * 7 + y * 3) % 13 == 0]
    glow_pts(s, pts, (255, 80, 220), 3)
    for (x, y) in pts:
        s.px(x, y, (255, 150, 240))


# ================================================================ classic aberrations (recolour + feature style)
def v_sardine_lanternjaw(s, g):
    gradmap(s, (6, 26, 48), (20, 116, 128), (150, 255, 235))
    body_dots(s, 5, (120, 255, 240))
    big_eye(s, g["eye"], 4, (255, 236, 110), glow_c=(255, 230, 110))
    nx, ny = g["nose"]
    open_mouth(s, nx, ny, 4, (60, 160, 160), fang=True)


def v_sardine_gilded(s, g):
    gradmap(s, (74, 40, 6), (226, 164, 36), (255, 244, 176))
    spikes(s, "top", g["xa"] + 4, g["xb"] - 4, 3, 6, (255, 214, 80), tip=(255, 255, 200), jitter=1)
    big_eye(s, g["eye"], 3, (230, 40, 56))
    glow_pts(s, [(g["eye"][0] - 22 + i * 9, g["eye"][1] + 2 - (i % 2) * 5) for i in range(4)], (255, 220, 100), 3)


def v_perch_thornback(s, g):
    gradmap(s, (34, 4, 8), (170, 28, 40), (255, 160, 130))
    spikes(s, "top", g["xa"] + 6, g["xb"] - 6, 3, 8, BONE, jitter=2)
    spikes(s, "bottom", g["xa"] + 14, g["xb"] - 12, 4, 4, BONE)
    big_eye(s, g["eye"], 3, (255, 214, 60), glow_c=(255, 120, 60))
    vein_lines(s, (90, 10, 24), 8, 3)


def v_catfish_bloodmoon(s, g):
    gradmap(s, (18, 2, 6), (118, 18, 30), (240, 120, 110))
    nx, ny = g["nose"]
    for k, a in enumerate((-0.25, 0.1, 0.5, 0.95)):
        tentacle(s, nx - 2, ny + 2, 18, a, (150, 30, 40), (255, 80, 70), seed=k, amp=1.5)
    extra_eyes(s, [(g["eye"][0] - 7, g["eye"][1] - 1), (g["eye"][0] - 13, g["eye"][1])], 2, (255, 60, 60), (255, 60, 60))
    big_eye(s, g["eye"], 3, (255, 60, 60), glow_c=(255, 60, 60))
    vein_lines(s, (255, 190, 180), 5, 2, (5, 9))


def v_pufferfish_lantern(s, g):
    gradmap(s, (4, 16, 64), (40, 120, 224), (196, 244, 255))
    cx = (g["xa"] + g["xb"]) // 2
    s.glow(cx - 2, 31, (150, 240, 255), 14)
    extra_eyes(s, [(g["eye"][0], g["eye"][1]), (g["eye"][0] - 5, g["eye"][1] - 4), (g["eye"][0] - 9, g["eye"][1] + 1), (g["eye"][0] + 1, g["eye"][1] + 6), (g["eye"][0] - 6, g["eye"][1] + 5)], 1, (255, 255, 200), (255, 255, 200))
    specks(s, 40, 9, (230, 250, 255))


def v_eel_stormcoil(s, g):
    gradmap(s, (8, 12, 54), (66, 104, 228), (226, 244, 255))
    lightning(s, (255, 244, 110), 4, 5)
    big_eye(s, g["eye"], 2, (255, 250, 150), glow_c=(255, 250, 150))


def v_angler_grinmaw(s, g):
    gradmap(s, (4, 8, 36), (28, 66, 148), (150, 202, 255))
    s.glow(80, 12, (255, 60, 60), 12)
    s.disc(80, 12, 3, (255, 70, 60))
    spikes(s, "top", g["xa"] + 8, g["xb"] - 12, 4, 6, BONE, jitter=1)
    big_eye(s, g["eye"], 3, (255, 70, 60), glow_c=(255, 70, 60))
    extra_eyes(s, [(g["eye"][0] - 6, g["eye"][1] - 3)], 1, (255, 70, 60), (255, 70, 60))
    for x in range(g["xb"] - 22, g["xb"] - 2, 3):
        s.line(x, 38, x, 41, WHITE)


def v_mackerel_voidstripe(s, g):
    gradmap(s, (2, 0, 12), (44, 8, 92), (176, 104, 255))
    stripes(s, (200, 120, 255), 4, glow_c=(190, 110, 255))
    big_eye(s, g["eye"], 3, (230, 150, 255), glow_c=(200, 120, 255))


def v_koi_ember(s, g):
    gradmap(s, (12, 4, 4), (176, 36, 10), (255, 190, 90))
    cracks(s, (255, 170, 40), 8, 5, glow_color=(255, 150, 40))
    big_eye(s, g["eye"], 3, (255, 220, 80), glow_c=(255, 150, 40))


def v_seahorse_coral(s, g):
    gradmap(s, (86, 18, 36), (238, 90, 92), (255, 214, 192))
    pts = [(46, 28), (50, 22), (50, 34), (46, 40), (52, 16)]
    for i, (x, y) in enumerate(pts):
        tentacle(s, x, y, 9, -2.4 + i * 0.28, (240, 110, 140), (255, 230, 130), seed=i, amp=1.2)
    specks(s, 20, 6, (255, 240, 200))


def v_stingray_starfield(s, g):
    gradmap(s, (2, 6, 34), (18, 40, 116), (116, 168, 255))
    stars(s, 40, 5)
    s.glow(50, 28, (255, 80, 220), 13)
    s.glow(60, 38, (80, 200, 255), 10)


def v_greatwhite_ghost(s, g):
    gradmap(s, (54, 66, 90), (164, 186, 214), (250, 255, 255))
    vein_lines(s, (90, 110, 150), 6, 3, (8, 14))
    s.disc(g["eye"][0], g["eye"][1], 4, (10, 14, 30))
    s.disc(g["eye"][0], g["eye"][1], 1.5, (120, 255, 240))
    s.glow(g["eye"][0], g["eye"][1], (120, 255, 240), 8)
    for x in range(58, 70, 2):
        s.line(x, 24, x - 1, 32, (120, 255, 240))
    s.glow(64, 28, (120, 255, 240), 4)


def v_octopus_voidbloom(s, g):
    gradmap(s, (8, 0, 28), (98, 18, 148), (255, 150, 232))
    stars(s, 22, 3)
    pts = [(x, y) for (x, y) in opaque_pts(s) if y > 30 and (x * 7 + y * 3) % 13 == 0]
    glow_pts(s, pts, (255, 80, 220), 3)
    for (x, y) in pts:
        s.px(x, y, (255, 150, 240))


def v_tilapia_crystalback(s, g):
    gradmap(s, (10, 26, 56), (74, 166, 208), (232, 250, 255))
    crystals(s, g["xa"] + 8, g["xb"] - 10, 6, 4, (120, 220, 255))
    big_eye(s, g["eye"], 3, (200, 250, 255), glow_c=(160, 240, 255))


# ================================================================ concept aberrations
# These are not recolours: the fish becomes (or is wearing / carrying) something else.
def _outline_poly(s, pts, fill, edge=None):
    s.poly(pts, fill)
    if edge:
        for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
            s.line(x0, y0, x1, y1, edge)


def _swap_canvas(s, im):
    s.im = im
    s.d = fishlib.ImageDraw.Draw(im)


def v_sardine_canned(s, g):
    """tin-plate hide with a pull-tab ring and the lid rolled back on its spine"""
    gradmap(s, (46, 52, 68), (158, 170, 188), (252, 254, 255))
    top, bot = edges(s)
    for y in range(22, 39, 3):  # tin ribbing
        for x in range(g["xa"] + 3, g["xb"] - 4):
            if s.solid(x, y):
                s.tint(x, y, OL, 0.3)
    for x in range(g["xa"] + 8, g["xb"] - 8, 9):  # seam lines
        for y in range(top.get(x, 20) + 1, bot.get(x, 40)):
            if s.solid(x, y):
                s.tint(x, y, OL, 0.18)
    cx, cy = 46, top[46] - 6
    for r, c in ((6, (196, 204, 216, 255)), (4, (150, 160, 178, 255)), (2, (196, 204, 216, 255))):  # rolled-back lid
        s.d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=c)
    s.line(cx + 6, cy, cx + 13, top[58], (196, 204, 216))
    s.line(cx + 6, cy + 1, cx + 13, top[58] + 1, (120, 130, 148))
    tx = 70
    s.d.ellipse([tx - 4, top[tx] - 9, tx + 4, top[tx] - 1], outline=(236, 206, 96, 255))  # pull tab
    s.d.ellipse([tx - 3, top[tx] - 8, tx + 3, top[tx] - 2], outline=(236, 206, 96, 255))
    for (x, y) in ((30, 33), (36, 30), (52, 34), (58, 31)):  # a sheen of oil
        s.disc(x, y, 1.5, (240, 214, 120))


def v_sardine_shoal(s, g):
    """one 'fish' made of hundreds of tiny sardines"""
    pts = opaque_pts(s)
    mask = set(pts)
    tile = [".BBBB..", "tSSSSSe", ".sssSs.", "......."]
    pal = {"B": (70, 112, 170), "S": (186, 212, 236), "s": (234, 246, 255), "t": (108, 150, 194), "e": (18, 26, 48), ".": (22, 36, 78)}
    for (x, y) in pts:
        row = y % 4
        off = ((y // 4) % 2) * 3
        ch = tile[row][(x + off) % 7]
        c = pal[ch]
        if (x // 7 + y // 4) % 3 == 0 and ch in "BSs":
            c = lerp(c, (255, 190, 120), 0.35)  # a few warm-coloured fish in the shoal
        s.px(x, y, c)
    ex, ey = g["eye"]
    s.disc(ex, ey, 5, (22, 36, 78))
    s.disc(ex, ey, 4, (236, 244, 255))
    s.disc(ex + 1, ey, 2, DARKP)
    s.px(ex - 1, ey - 1, WHITE)


def v_perch_bottled(s, g):
    """swimming inside a corked glass bottle"""
    base = s.im.copy()
    bb = base.getbbox()
    fish = base.crop(bb)
    fish = fish.resize((int(fish.width * 0.64), int(fish.height * 0.64)), Image.NEAREST)
    canvas = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    _swap_canvas(s, canvas)
    glass = (176, 230, 206)
    s.d.rounded_rectangle([6, 10, 64, 50], radius=12, fill=(*glass, 56), outline=(*glass, 255))
    s.d.rectangle([62, 24, 80, 36], fill=(*glass, 56), outline=(*glass, 255))
    s.d.rectangle([60, 25, 66, 35], fill=(*glass, 56))
    s.d.rectangle([80, 22, 84, 38], fill=(*glass, 200), outline=(*glass, 255))
    s.d.rectangle([84, 24, 91, 36], fill=(156, 108, 62, 255), outline=(110, 72, 40, 255))
    for k in range(3):
        s.line(86 + k * 2, 25, 86 + k * 2, 35, (120, 82, 46))
    s.d.rectangle([8, 34, 63, 48], fill=(96, 170, 236, 70))  # water line
    s.line(8, 34, 63, 34, (190, 226, 250))
    canvas.alpha_composite(fish, (14, 22))
    s.line(11, 15, 11, 28, (255, 255, 255))
    s.line(13, 14, 22, 14, (255, 255, 255))
    for (x, y) in ((54, 40), (57, 44), (51, 45), (60, 38)):
        s.d.ellipse([x - 1, y - 1, x + 1, y + 1], outline=(236, 250, 255, 255))


def v_catfish_tabby(s, g):
    """literally a cat-fish: ears, slit pupils, nose, whiskers, tabby stripes"""
    gradmap(s, (96, 46, 14), (226, 132, 44), (255, 226, 172))
    top, bot = edges(s)
    for x in range(g["xa"] + 10, g["xb"] - 12, 5):
        for y in range(top[x] + 1, (top[x] + bot[x]) // 2 + 3):
            if s.solid(x, y):
                s.px(x, y, (124, 58, 16))
    ex, ey = g["eye"]
    t1, t2 = top[60], top[70]
    for (ax, ay, bx, by, tx_, ty_) in ((57, t1, 65, t1, 59, t1 - 9), (68, t2, 76, t2, 74, t2 - 9)):  # ears
        s.poly([(ax, ay + 1), (bx, by + 1), (tx_, ty_)], (226, 132, 44))
        s.poly([(ax + 2, ay), (bx - 2, by), (tx_, ty_ + 3)], (250, 164, 170))
        s.line(ax, ay + 1, tx_, ty_, (124, 58, 16))
    s.disc(ex, ey, 3, (230, 246, 90))  # cat eye with a slit pupil
    s.line(ex, ey - 3, ex, ey + 3, DARKP)
    s.line(ex + 1, ey - 2, ex + 1, ey + 2, DARKP)
    nx, ny = g["nose"]
    s.poly([(nx - 4, ny - 1), (nx, ny - 1), (nx - 2, ny + 2)], (250, 130, 150))
    for k, dy in enumerate((-3, 0, 3)):  # white whiskers
        s.line(nx - 3, ny + 1 + dy // 3, nx + 9, ny - 3 + k * 3 + dy // 2, (250, 250, 250))


def v_pufferfish_balloon(s, g):
    """a glossy red party balloon, knotted and on a string"""
    gradmap(s, (110, 8, 20), (232, 46, 58), (255, 214, 206))
    top, bot = edges(s)
    cx = 45
    for t in range(0, 12):  # glossy highlight arc
        s.px(34 + t // 2, 22 - int(3 * math.sin(t / 3.8)), (255, 255, 255))
    s.px(33, 25, (255, 255, 255))
    s.px(33, 26, (255, 255, 255))
    by = bot[cx]
    s.poly([(cx - 3, by), (cx + 3, by), (cx, by + 4)], (166, 22, 34))  # knot
    s.px(cx, by + 4, (120, 12, 24))
    for i in range(1, 11):  # string
        s.px(cx + int(round(2.2 * math.sin(i * 0.9))), by + 4 + i, (236, 236, 244))


def v_eel_ouroboros(s, g):
    """curled into a ring, biting its own tail"""
    canvas = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    _swap_canvas(s, canvas)
    cols = ((46, 62, 42), (82, 108, 62), (112, 134, 76), (208, 198, 112))
    cx, cy, R = 46, 30, 20
    a0, a1 = -58.0, -392.0
    n = 260
    pts = []
    for i in range(n):
        u = i / (n - 1)
        a = math.radians(a0 + (a1 - a0) * u)
        pts.append((cx + R * math.cos(a), cy + R * math.sin(a), u, a))
    def rad(u):
        r = 1.6 + 2.6 * min(1.0, u * 2.2)
        return r + (1.2 if u > 0.93 else 0)
    for x, y, u, a in pts:
        r = rad(u)
        s.disc(x, y + 0.8, r, cols[3])
        s.disc(x, y, r - 0.5, cols[2])
        s.disc(x, y - 0.6, r - 1.2, cols[1])
        s.disc(x, y - 1.2, r - 1.9, cols[0])
    for i, (x, y, u, a) in enumerate(pts):  # dorsal frill on the outside of the ring + belly dots
        if 0.05 < u < 0.9 and i % 2 == 0:
            ox, oy = math.cos(a), math.sin(a)
            r = rad(u)
            s.px(x + ox * (r + 1), y + oy * (r + 1), (76, 98, 58))
            s.px(x + ox * (r + 2), y + oy * (r + 2), (118, 140, 84))
        if i % 9 == 0:
            s.px(x - math.cos(a) * (rad(u) - 1), y - math.sin(a) * (rad(u) - 1), (236, 226, 150))
    hx, hy, _, ha = pts[-1]
    eye(s, int(hx) + 2, int(hy) - 3, 2, iris=(250, 224, 90))
    tx, ty, _, _ = pts[0]
    s.disc(tx, ty, 1, (60, 84, 52))  # the tail tip, caught in the jaws
    s.line(int(hx) - 2, int(hy) - 7, int(hx) + 5, int(hy) - 6, MOUTH)
    for k in range(3):
        s.px(int(hx) + k * 2, int(hy) - 8, WHITE)


def v_angler_lamppost(s, g):
    """the lure is a Victorian streetlamp"""
    for y in range(0, 15):
        for x in range(50, CW):
            s.im.putpixel((x, y), (0, 0, 0, 0))
    iron, brass = (40, 44, 58), (214, 170, 70)
    for y in range(7, 19):
        s.line(57, y, 58, y, iron)  # post
    s.line(55, 18, 60, 18, brass)
    s.line(56, 15, 59, 15, iron)
    for x, y in ((58, 7), (59, 6), (61, 5), (63, 5), (65, 5), (67, 5)):  # the curved arm
        s.px(x, y, iron)
        s.px(x, y + 1, iron)
    s.rect = None
    s.poly([(67, 7), (75, 7), (74, 14), (68, 14)], (255, 238, 150))  # lantern glass
    for x in (67, 71, 75):
        s.line(x, 7, x - (1 if x == 75 else 0), 14, iron)
    s.line(67, 7, 75, 7, iron)
    s.line(68, 14, 74, 14, iron)
    s.poly([(66, 7), (76, 7), (71, 1)], iron)  # cap
    s.px(71, 0, brass)
    s.disc(71, 10, 2, (255, 255, 230))
    s.glow(71, 10, (255, 236, 150), 11)
    ex, ey = g["eye"]
    eye(s, ex, ey, 3, iris=(236, 200, 80))


def v_mackerel_glitch(s, g):
    """a corrupted render: sliced scanlines, RGB channel split, dropped blocks"""
    r = random.Random(12)
    base = s.im.copy()
    out = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    for dx, tint in ((-3, (255, 40, 190)), (3, (30, 240, 255))):
        ghost = base.copy()
        gp = ghost.load()
        for y in range(CH):
            for x in range(CW):
                if gp[x, y][3]:
                    gp[x, y] = (*tint, 150)
        out.alpha_composite(ghost, (dx, 0))
    y = 0
    while y < CH:
        h = r.randint(2, 6)
        off = r.choice([0, 0, 0, -7, -4, 5, 8, 11])
        band = base.crop((0, y, CW, y + h))
        out.paste(band, (off, y), band)
        y += h
    op = out.load()
    for y in range(0, CH, 3):  # scanlines
        for x in range(CW):
            if op[x, y][3]:
                c = op[x, y]
                op[x, y] = (int(c[0] * 0.72), int(c[1] * 0.72), int(c[2] * 0.8), c[3])
    for _ in range(14):  # blocks of noise / dropout
        bx, by = r.randint(16, 80), r.randint(14, 44)
        w, h = r.randint(3, 9), r.randint(1, 3)
        kind = r.random()
        for yy in range(by, by + h):
            for xx in range(bx, bx + w):
                if 0 <= xx < CW and 0 <= yy < CH and op[xx, yy][3]:
                    op[xx, yy] = (0, 0, 0, 0) if kind < 0.35 else (255, 255, 255, 255) if kind < 0.55 else (255, 40, 190, 255) if kind < 0.8 else (30, 240, 255, 255)
    _swap_canvas(s, out)


def v_koi_origami(s, g):
    """folded paper: flat colours, triangular facets and crease lines"""
    pts = opaque_pts(s)
    paper = [(250, 246, 238), (240, 120, 48), (206, 52, 52), (36, 36, 44)]
    for (x, y) in pts:
        r, gg, b, _ = s.get(x, y)
        best = min(paper, key=lambda p: (p[0] - r) ** 2 + (p[1] - gg) ** 2 + (p[2] - b) ** 2)
        facet = ((x + y) // 7 + (x - y) // 7) % 3
        c = lerp(best, WHITE, 0.14) if facet == 0 else lerp(best, OL, 0.16) if facet == 1 else best
        if (x + y) % 7 == 0 or (x - y) % 7 == 0:
            c = lerp(c, OL, 0.32)
        s.px(x, y, c)
    ex, ey = g["eye"]
    s.disc(ex, ey, 2, (28, 28, 36))
    s.px(ex - 1, ey - 1, WHITE)


def v_seahorse_knight(s, g):
    """a marble chess knight, on its pedestal"""
    for y in range(44, CH):
        for x in range(CW):
            s.im.putpixel((x, y), (0, 0, 0, 0))
    gradmap(s, (84, 90, 106), (196, 202, 214), (255, 255, 255))
    vein_lines(s, (130, 136, 156), 6, 4, (6, 12))
    mar = (226, 230, 238)
    s.d.rectangle([32, 43, 60, 46], fill=mar + (255,))  # collar, stem and base of the chess piece
    s.d.rectangle([35, 47, 57, 50], fill=(206, 210, 222, 255))
    s.d.rectangle([28, 51, 64, 55], fill=mar + (255,))
    s.d.rectangle([26, 56, 66, 58], fill=(176, 182, 198, 255))
    for x in range(30, 64, 6):
        s.line(x, 51, x, 55, (170, 176, 194))
    s.line(32, 43, 60, 43, WHITE)
    s.line(55, 7, 50, 12, (150, 156, 174))  # mane carved in stone
    for k in range(5):
        s.line(48, 14 + k * 5, 52, 12 + k * 5, (150, 156, 174))


def v_stingray_kite(s, g):
    """a diamond kite: paper quadrants, wooden spars, bow-tie tail, string"""
    pts = opaque_pts(s)
    for (x, y) in pts:
        quad = (x < 50) == (y < 30)
        base = (214, 52, 60) if quad else (250, 206, 70)
        s.px(x, y, lerp(base, OL, 0.18) if (x + y) % 5 == 0 else base)
    wood = (172, 122, 72)
    s.line(22, 30, 80, 30, wood)
    s.line(22, 31, 80, 31, (120, 80, 46))
    s.line(50, 3, 50, 57, wood)
    s.line(51, 3, 51, 57, (120, 80, 46))
    for bx in (14, 8, 3):  # bow-tie tail
        s.poly([(bx, 30), (bx + 3, 27), (bx + 3, 33)], (60, 120, 220))
        s.poly([(bx, 30), (bx - 3, 27), (bx - 3, 33)], (240, 90, 160))
    for i in range(0, 30):  # the string, running off to a hand somewhere out of frame
        s.px(80 + i * 0.5, 30 - i * 0.8, (240, 240, 248))
    s.d.ellipse([46, 26, 54, 34], outline=(60, 40, 30, 255))  # reinforcing patch


def v_greatwhite_submarine(s, g):
    """riveted steel hull, portholes and a periscope"""
    gradmap(s, (30, 40, 56), (112, 130, 152), (224, 232, 242))
    top, bot = edges(s)
    for x in range(g["xa"] + 4, g["xb"] - 6, 10):  # hull plate seams + rivets
        for y in range(top[x] + 2, bot[x] - 1):
            if s.solid(x, y):
                s.tint(x, y, OL, 0.28)
        s.px(x + 1, top[x] + 3, (214, 222, 234))
        s.px(x + 1, bot[x] - 3, (214, 222, 234))
    for x in range(g["xa"] + 6, g["xb"] - 10, 4):
        s.px(x, top[x] + 2, (214, 222, 234))
    for (px_, py_) in ((40, 31), (52, 31), (64, 31)):  # portholes
        s.disc(px_, py_, 4, (176, 130, 60))
        s.disc(px_, py_, 3, (22, 40, 70))
        s.px(px_ - 1, py_ - 1, (180, 220, 255))
        s.px(px_, py_ - 1, (120, 180, 240))
    y0 = top[58] - 1  # periscope
    s.line(58, y0, 58, y0 - 9, (150, 160, 176))
    s.line(59, y0, 59, y0 - 9, (96, 108, 124))
    s.line(58, y0 - 9, 63, y0 - 9, (150, 160, 176))
    s.line(58, y0 - 8, 63, y0 - 8, (96, 108, 124))
    s.disc(64, y0 - 9, 1.5, (120, 200, 255))


def v_hammerhead_clawhammer(s, g):
    """a wooden handle for a body and a steel claw-hammer for a head"""
    for y in range(CH):
        for x in range(68, CW):
            s.im.putpixel((x, y), (0, 0, 0, 0))
    gradmap(s, (50, 30, 16), (164, 106, 56), (238, 196, 134))
    top, bot = edges(s)
    for y in range(20, 42, 3):  # wood grain
        for x in range(g["xa"] + 6, 66):
            if s.solid(x, y) and (x * 5 + y) % 9 < 5:
                s.tint(x, y, OL, 0.3)
    for x in range(22, 34):  # a rubber grip near the tail
        for y in range(top.get(x, 30) + 1, bot.get(x, 31)):
            if s.solid(x, y):
                s.px(x, y, (40, 40, 48) if (x + y) % 4 else (70, 70, 80))
    steel = ((60, 68, 84), (150, 162, 180), (236, 242, 250))
    s.d.rectangle([68, 24, 82, 37], fill=steel[1] + (255,))  # the head, across the handle
    s.d.rectangle([68, 24, 82, 26], fill=steel[2] + (255,))
    s.d.rectangle([68, 35, 82, 37], fill=steel[0] + (255,))
    s.d.rectangle([69, 38, 83, 48], fill=steel[1] + (255,))  # striking face (flat end)
    s.d.rectangle([69, 38, 71, 48], fill=steel[2] + (255,))
    s.d.rectangle([81, 38, 83, 48], fill=steel[0] + (255,))
    s.line(69, 48, 83, 48, (206, 214, 226))
    s.poly([(68, 24), (82, 24), (78, 14), (70, 8), (64, 8), (69, 15)], steel[1])  # the claw
    s.line(68, 24, 64, 9, steel[2])
    s.line(76, 17, 71, 11, steel[0])
    s.line(71, 24, 71, 15, steel[0])  # the V-notch of the claw
    s.disc(75, 31, 1, (60, 68, 84))  # bolt


def v_swordfish_cutlass(s, g):
    """the bill is a pirate cutlass, complete with hilt"""
    for y in range(CH):
        for x in range(67, CW):
            s.im.putpixel((x, y), (0, 0, 0, 0))
    brass, brass_d = (226, 182, 74), (150, 108, 36)
    s.d.ellipse([66, 22, 72, 40], fill=brass + (255,), outline=brass_d + (255,))  # guard
    s.d.ellipse([68, 26, 70, 36], fill=(46, 36, 30, 255))
    s.line(67, 24, 67, 38, (255, 236, 150))
    blade = [(72, 31), (79, 30.5), (85, 29), (90, 26), (94, 21)]
    for i in range(len(blade) - 1):
        (x0, y0), (x1, y1) = blade[i], blade[i + 1]
        steps = 12
        for k in range(steps):
            t = k / steps
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            taper = 1.0 - (i + t) / 4.4
            w = max(0.6, 2.4 * taper)
            s.disc(x, y, w, (200, 210, 224))
            s.px(x, y - w * 0.8, (252, 254, 255))
            s.px(x, y + w * 0.8, (110, 122, 142))
    for i in range(0, 20):  # the fuller (groove)
        s.px(73 + i * 0.95, 31 - i * 0.28 - (i / 20) ** 2 * 3, (126, 138, 156))


def v_octopus_teapot(s, g):
    """spilling out of a porcelain teapot"""
    octo = s.im.copy()
    canvas = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    _swap_canvas(s, canvas)
    porc, blue = (244, 246, 252), (52, 92, 184)
    s.d.ellipse([20, 29, 72, 59], fill=porc + (255,))  # pot body
    s.d.ellipse([22, 31, 70, 57], outline=(210, 216, 232, 255))
    for k in range(3):  # blue bands + flowers
        s.d.arc([24, 33, 68, 55], 20 + k * 8, 160 - k * 8, fill=blue + (255,))
    for (x, y) in ((34, 50), (46, 52), (58, 50)):
        s.disc(x, y, 2, blue)
        s.px(x, y, (255, 255, 255))
    s.poly([(68, 43), (84, 31), (87, 33), (73, 50)], porc)  # spout
    s.line(68, 43, 84, 31, (210, 216, 232))
    s.line(73, 50, 87, 33, blue)
    s.d.ellipse([10, 36, 24, 54], outline=porc + (255,))  # handle
    s.d.ellipse([12, 38, 22, 52], outline=blue + (255,))
    s.d.ellipse([28, 28, 64, 38], fill=(60, 36, 40, 255))  # the dark opening
    canvas.alpha_composite(octo)
    for (x, y, h) in ((36, 3, 5), (46, 1, 7), (56, 3, 5)):  # steam from the angry octopus
        for j in range(h):
            s.px(x + int(round(1.4 * math.sin(j * 1.2))), y - j - 1 + 3, (240, 246, 252))


def v_turtle_island(s, g):
    """it carries a whole island: grass, a palm tree and a little hut"""
    top, bot = edges(s)
    for x in range(24, 66):
        if x in top:
            for k in range(0, 5):
                c = (90, 176, 84) if k < 3 else (214, 194, 120)
                s.px(x, top[x] + k, lerp(c, (60, 120, 60), 0.2 if k == 1 else 0))
    # palm tree
    base = (36, top[36])
    trunk = [(36, base[1]), (37, base[1] - 6), (39, base[1] - 12), (39, base[1] - 17)]
    for (x0, y0), (x1, y1) in zip(trunk, trunk[1:]):
        s.line(x0, y0, x1, y1, (120, 78, 44))
        s.line(x0 + 1, y0, x1 + 1, y1, (160, 108, 60))
    tx, ty = trunk[-1]
    for (dx, dy) in ((-9, 2), (-6, -3), (0, -5), (6, -3), (9, 2), (-4, 5), (4, 5)):
        s.line(tx, ty, tx + dx, ty + dy, (58, 140, 64))
        s.line(tx, ty - 1, tx + dx, ty + dy - 1, (96, 182, 84))
    s.disc(tx - 1, ty + 1, 1, (110, 70, 40))
    s.disc(tx + 2, ty + 1, 1, (110, 70, 40))
    # hut
    hx, hy = 52, top[52]
    s.d.rectangle([hx, hy - 6, hx + 8, hy], fill=(236, 210, 150, 255))
    s.d.rectangle([hx + 3, hy - 4, hx + 5, hy], fill=(90, 56, 40, 255))
    s.poly([(hx - 2, hy - 6), (hx + 10, hy - 6), (hx + 4, hy - 12)], (206, 70, 56))
    s.line(hx - 2, hy - 6, hx + 4, hy - 12, (150, 40, 36))
    # a tiny flag
    s.line(hx + 4, hy - 12, hx + 4, hy - 17, (60, 44, 36))
    s.poly([(hx + 5, hy - 17), (hx + 10, hy - 15), (hx + 5, hy - 13)], (250, 220, 70))


def v_tilapia_fishbowl(s, g):
    """wears a goldfish bowl for a helmet"""
    fish = s.im.copy()
    cx, cy, R = 62, 30, 17
    glass = (200, 240, 255)
    ov = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))  # glass goes on its own layer so it blends over the fish
    d = fishlib.ImageDraw.Draw(ov)
    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=(*glass, 46), outline=(*glass, 255))
    d.ellipse([cx - R + 1, cy - R + 1, cx + R - 1, cy + R - 1], outline=(*glass, 120))
    d.rectangle([cx - R + 3, cy, cx + R - 3, cy + R - 4], fill=(110, 190, 240, 56))  # the water inside
    d.line([(cx - R + 3, cy), (cx + R - 3, cy)], fill=(200, 236, 255, 255))
    for t in range(10):
        ov.putpixel((cx - 11 + t, cy - 10 + int(4 * math.sin(t / 3.2))), (255, 255, 255, 255))
    for (x, y) in ((cx + 6, cy - 6), (cx + 9, cy - 10), (cx + 4, cy - 11)):
        d.ellipse([x - 1, y - 1, x + 1, y + 1], outline=(240, 252, 255, 255))
    gold, gold_d = (226, 182, 74), (150, 108, 36)
    d.rectangle([cx - R - 2, cy - 11, cx - R + 2, cy + 11], fill=gold + (255,), outline=gold_d + (255,))  # collar
    for y in range(cy - 9, cy + 10, 4):
        ov.putpixel((cx - R, y), gold_d + (255,))
    fish.alpha_composite(ov)
    _swap_canvas(s, fish)


def v_flounder_rug(s, g):
    """a flat patterned carpet with fringe, flapping along the bottom"""
    cx, cy, rx, ry = 46, 31, 34, 17
    keep = ((58, 24), (66, 26))
    pts = opaque_pts(s)
    for (x, y) in pts:
        if any((x - ex) ** 2 + (y - ey) ** 2 <= 20 for ex, ey in keep):
            continue  # leave the eyes alone
        r = math.hypot((x - cx) / rx, (y - cy) / ry)
        dx, dy = abs(x - cx), abs(y - cy)
        if r > 0.9:
            c = (232, 196, 96) if (x + y) % 3 else (176, 130, 40)  # gold edging
        elif r > 0.72:
            c = (28, 52, 122) if (x // 3 + y // 2) % 2 else (236, 224, 190)  # patterned border band
        elif dx / 15 + dy / 7.5 < 1:
            c = (236, 224, 190) if dx / 15 + dy / 7.5 > 0.66 else (28, 52, 122) if dx / 15 + dy / 7.5 > 0.36 else (196, 50, 52)  # medallion
        else:
            c = (168, 36, 44) if (x + y) % 6 else (200, 70, 60)
        s.px(x, y, c)
    for y in range(cy - 8, cy + 9, 2):  # tassels at both ends
        for k in (1, 2, 3):
            s.px(cx - rx - k, y, (236, 224, 190))
            s.px(cx + rx + k - 1, y, (236, 224, 190))


def v_jellyfish_umbrella(s, g):
    """the bell is a black umbrella: ribs, scalloped hem, brass tip and a crook handle"""
    for (x, y) in opaque_pts(s):
        r_, g_, b_, _ = s.get(x, y)
        lum = (0.299 * r_ + 0.587 * g_ + 0.114 * b_) / 255.0
        if y <= 31:
            s.px(x, y, lerp((14, 16, 34), (74, 84, 140), lum))
        else:
            s.px(x, y, lerp((70, 78, 110), (200, 210, 236), lum))  # the oral arms and tentacles: pale silk cords
    for ang in range(-80, 81, 20):  # ribs from the tip to the hem
        a = math.radians(ang)
        for i in range(2, 19):
            x, y = 48 + math.sin(a) * i * 1.3, 30 - math.cos(a) * i * 0.95
            if s.solid(x, y):
                s.px(x, y, (170, 176, 210))
    for x in range(26, 71, 4):  # a cream hem band
        for y in range(27, 31):
            if s.solid(x, y):
                s.px(x, y, (232, 220, 186))
    s.line(48, 12, 48, 6, (214, 170, 70))
    s.px(48, 5, (255, 226, 130))
    for y in range(31, 46):  # J-shaped wooden handle hanging down the middle
        s.px(48, y, (122, 82, 46))
        s.px(49, y, (166, 112, 62))
    for k in range(5):
        s.px(47 - k // 2, 46 + (1 if k > 1 else 0) + k // 3, (122, 82, 46))
        s.px(46 - k // 2, 47 + k // 3, (166, 112, 62))


def v_hermitcrab_boot(s, g):
    """no shell: it lives in a rubber boot lying on its side"""
    for y in range(CH):
        for x in range(0, 49):
            s.im.putpixel((x, y), (0, 0, 0, 0))
    rubber, rubber_d, rubber_l = (236, 196, 52), (170, 128, 20), (255, 236, 130)
    s.poly([(7, 8), (24, 8), (24, 18), (50, 18), (50, 47), (7, 47)], rubber)
    s.d.ellipse([7, 3, 24, 14], fill=rubber + (255,))  # toe cap
    s.d.rectangle([7, 8, 11, 47], fill=(48, 38, 30, 255))  # the sole
    s.line(12, 10, 12, 45, rubber_l)
    s.line(13, 20, 49, 20, rubber_l)
    s.line(24, 46, 49, 46, rubber_d)
    s.line(23, 14, 23, 20, rubber_d)
    s.d.rectangle([44, 18, 50, 47], fill=(196, 52, 48, 255))  # red cuff
    s.line(44, 18, 44, 47, (230, 100, 90))
    s.d.ellipse([46, 18, 56, 47], fill=(40, 26, 36, 255), outline=(196, 52, 48, 255))  # the dark opening the crab climbs out of
    for (x, y) in ((16, 30), (20, 36), (16, 42)):  # mud splashes
        s.disc(x, y, 1.5, (118, 82, 44))


# species -> [(variant id, display name, function)]
VARIANTS = {
    # classic (recolour / feature) and concept (the fish becomes something else) aberrations live side by side
    "sardine": [("lanternjaw", "Lanternjaw Sardine", v_sardine_lanternjaw), ("gilded", "Gilded Sardine", v_sardine_gilded),
                ("canned", "Canned Sardine", v_sardine_canned), ("shoal", "Shoal Sardine", v_sardine_shoal)],
    "perch": [("thornback", "Thornback Perch", v_perch_thornback), ("bottled", "Bottled Perch", v_perch_bottled)],
    "catfish": [("bloodmoon", "Bloodmoon Catfish", v_catfish_bloodmoon), ("tabby", "Tabby Catfish", v_catfish_tabby)],
    "pufferfish": [("lantern", "Lantern Puffer", v_pufferfish_lantern), ("balloon", "Balloon Puffer", v_pufferfish_balloon)],
    "eel": [("stormcoil", "Stormcoil Eel", v_eel_stormcoil), ("ouroboros", "Ouroboros Eel", v_eel_ouroboros)],
    "anglerfish": [("grinmaw", "Grinmaw Angler", v_angler_grinmaw), ("lamppost", "Lamppost Angler", v_angler_lamppost)],
    "mackerel": [("voidstripe", "Voidstripe Mackerel", v_mackerel_voidstripe), ("glitch", "Glitch Mackerel", v_mackerel_glitch)],
    "koi": [("ember", "Ember Koi", v_koi_ember), ("origami", "Origami Koi", v_koi_origami)],
    "seahorse": [("coral", "Coralhorse", v_seahorse_coral), ("knight", "Knight Seahorse", v_seahorse_knight)],
    "stingray": [("starfield", "Starfield Ray", v_stingray_starfield), ("kite", "Kite Ray", v_stingray_kite)],
    "great-white": [("ghost", "Ghost White", v_greatwhite_ghost), ("submarine", "Submarine Shark", v_greatwhite_submarine)],
    "hammerhead": [("clawhammer", "Claw-Hammer Shark", v_hammerhead_clawhammer)],
    "swordfish": [("cutlass", "Cutlass Swordfish", v_swordfish_cutlass)],
    "octopus": [("voidbloom", "Voidbloom Octopus", v_octopus_voidbloom), ("teapot", "Teapot Octopus", v_octopus_teapot)],
    "sea-turtle": [("island", "Island Turtle", v_turtle_island)],
    "tilapia": [("crystalback", "Crystalback Tilapia", v_tilapia_crystalback), ("fishbowl", "Fishbowl Tilapia", v_tilapia_fishbowl)],
    "flounder": [("rug", "Rug Flounder", v_flounder_rug)],
    "jellyfish": [("umbrella", "Umbrella Jelly", v_jellyfish_umbrella)],
    "hermit-crab": [("boot", "Boot Crab", v_hermitcrab_boot)],
}


def build(species, vid, fn):
    s = load(species)
    top, bot = edges(s)
    g = {"eye": EYE[species], "nose": nose(s), "xa": min(top), "xb": max(top)}
    fn(s, g)
    return finish(s)


def build_all(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    names = {}
    for species, vs in VARIANTS.items():
        for vid, name, fn in vs:
            build(species, vid, fn).save(os.path.join(out_dir, f"{species}-{vid}.png"))
            names[f"{species}-{vid}"] = name
    return names


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "aberrant-out"
    print(len(build_all(out)), "variants written to", out)
