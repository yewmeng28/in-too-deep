#!/usr/bin/env python3
"""App icons + web-app manifest (static/): a pixel Tilapia over the lake, so 'Add to Home Screen' on iOS/Android gets a real icon
and a landscape, chrome-free window. Usage: make_icons.py   (needs Pillow; run after draw_fishing_assets.py)"""
import json
import math
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
OUT = os.path.join(ROOT, "static")
FISH = os.path.join(ROOT, "src", "assets", "fishing", "fish", "tilapia.png")
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
os.makedirs(os.path.join(OUT, "icons"), exist_ok=True)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def icon(size, pad):
    """pixel-art master drawn at 64x64 then enlarged with nearest-neighbour so it stays crisp; `pad` shrinks the fish for maskable use"""
    N = 64
    im = Image.new("RGB", (N, N))
    px = im.load()
    stops = [(60, 140, 220), (46, 120, 196), (30, 92, 166), (18, 62, 126)]
    for y in range(N):
        t = y / (N - 1) * (len(stops) - 1)
        i = min(int(t), len(stops) - 2)
        f = min(1, max(0, ((t - i) - 0.3) / 0.4))
        for x in range(N):
            px[x, y] = stops[i + 1] if (BAYER[y % 4][x % 4] + 0.5) / 16 < f else stops[i]
    for k in range(5):  # ripples
        r = 8 + k * 6
        for a in range(0, 360, 3):
            x, y = 32 + math.cos(math.radians(a)) * r, 40 + math.sin(math.radians(a)) * r * 0.32
            if 0 <= int(x) < N and 0 <= int(y) < N and (a // 6 + k) % 2 == 0:
                px[int(x), int(y)] = lerp(px[int(x), int(y)], (220, 245, 255), 0.55)
    fish = Image.open(FISH).convert("RGBA")
    fish = fish.crop(fish.getbbox())
    scale = (0.62 if pad else 0.78) * N / fish.width
    fish = fish.resize((max(1, int(fish.width * scale)), max(1, int(fish.height * scale))), Image.NEAREST)
    im.paste(fish, ((N - fish.width) // 2, (N - fish.height) // 2 - 3), fish)
    return im.resize((size, size), Image.NEAREST)


icon(512, False).save(os.path.join(OUT, "icons", "icon-512.png"))
icon(192, False).save(os.path.join(OUT, "icons", "icon-192.png"))
icon(512, True).save(os.path.join(OUT, "icons", "icon-512-maskable.png"))
icon(180, False).save(os.path.join(OUT, "icons", "apple-touch-icon.png"))

manifest = {
    "name": "In Too Deep",
    "short_name": "In Too Deep",
    "description": "A gyroscope fishing game: cast, hook, fight and reel in strange fish.",
    "start_url": "./",
    "scope": "./",  # relative, so the same manifest works under the Pages sub-path and on a custom domain
    "display": "standalone",
    "orientation": "landscape",
    "background_color": "#0a1f3d",
    "theme_color": "#000000",
    "icons": [
        {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
        {"src": "icons/icon-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}
with open(os.path.join(OUT, "manifest.webmanifest"), "w") as f:
    json.dump(manifest, f, indent=2)
    f.write("\n")
print("icons + manifest written to", os.path.abspath(OUT))
