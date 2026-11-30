"""Tilapia sprite (first fish of the fishing prototype). Run via tools/fishing/draw_fishing_assets.py."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fishlib import *  # noqa: E402,F401,F403


def tilapia():
    s = S()
    x0, x1, cy, H = 20, 76, 31, 11
    cols = ((62, 74, 70), (108, 126, 108), (186, 194, 170), (240, 218, 206))
    fin = (132, 118, 108)
    fin_hi = (214, 150, 150)  # pinkish fin edges
    sp = body(s, x0, x1, cy, H, cols, pmin=2.6, a=1.25, b=0.7, nose=0.34)
    tail(s, x0, cy, 11, 10, 2, fin, tip=fin_hi)
    fin_top(s, sp, 32, 66, 8, fin, spiky=True, lean=0.62, web=0.8)  # long continuous dorsal
    fin_bot(s, sp, 30, 46, 5, fin)
    pect(s, 60, cy + 4, 7, fin)
    s.poly([(52, cy + 9), (47, cy + 14), (56, cy + 13)], fin_hi)
    scales(s, sp, 26, 68, 0.16)
    for x in range(34, 60, 6):  # faint vertical bars
        top, bot = sp[x]
        for y in range(top + 2, bot - 3):
            s.tint(x, y, OL, 0.22)
            s.tint(x + 1, y, OL, 0.12)
    shade_edges(s, sp)
    lateral(s, sp, 28, 62, lambda x: cy - 2 + (x - 28) // 22, (74, 90, 84))
    gill_plate(s, sp, 64, (60, 72, 68))
    s.disc(67, cy + 1, 1.2, (26, 30, 36))  # opercular spot
    eye(s, 70, cy - 4, 3, iris=(226, 96, 64))
    s.line(66, cy + 5, 74, cy + 4, (90, 70, 74))
    s.line(75, cy + 3, 77, cy + 3, MOUTH)
    return finish(s)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "tilapia.png"
    tilapia().save(out)
    print("saved", out)
