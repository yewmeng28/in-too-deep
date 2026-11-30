#!/usr/bin/env python3
"""Pixel-art gold coin (designed at 16x16, saved at 64x64, a stamped fish on the face) -> src/assets/harbour/coin.png. The UI shows it wherever it shows money
(the 🪙 emoji renders like a pale moon on some phones). Usage: make_coin.py [out_png]"""
import math
import os
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "..", "src", "assets", "harbour", "coin.png")

S = 16
OUTLINE = (112, 66, 16)
RIM_LIGHT, RIM, RIM_DARK = (255, 232, 130), (240, 176, 44), (196, 124, 22)
FACE, FACE_DARK = (255, 208, 72), (238, 172, 40)
RING = (214, 150, 28)
EMBOSS, EMBOSS_HI = (196, 124, 22), (255, 238, 160)

img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
px = img.load()
for y in range(S):
    for x in range(S):
        d = math.hypot(x - 7.5, y - 7.5)
        if d > 7.7:
            continue
        if d > 6.7:
            px[x, y] = OUTLINE + (255,)
        elif d > 5.6:
            px[x, y] = (RIM_LIGHT if x + y < 11 else RIM_DARK if x + y > 18 else RIM) + (255,)
        elif d > 4.9:
            px[x, y] = RING + (255,)
        else:
            px[x, y] = (FACE_DARK if x + y > 17 else FACE) + (255,)

# a small stamped fish on the face
fish = [(5, 7), (6, 7), (7, 7), (8, 7), (9, 7), (6, 6), (7, 6), (8, 6), (6, 8), (7, 8), (8, 8), (4, 6), (4, 8)]
for x, y in fish:
    px[x, y] = EMBOSS + (255,)
px[9, 7] = (255, 244, 190, 255)  # the eye
# Saved at 4x (nearest) so the pixel look survives; the UI scales it down smoothly (image-rendering: auto). Scaling the 16 px original down to
# ~12 css px with nearest-neighbour drops uneven rows/columns on some pixel densities, which made the coin look like a squeezed oval.
img = img.resize((S * 4, S * 4), Image.NEAREST)
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
img.save(OUT)
print("saved", os.path.abspath(OUT))
