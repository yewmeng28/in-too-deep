#!/usr/bin/env python3
"""Render the 16 transparent-sky animation frames of the pixel harbour and pack them into one 4x4 sprite sheet
(src/assets/harbour/harbour-anim.png, 1600x720; each frame 400x180 = the 320x180 hotspot space + 40 px of extra scene on each side). Usage: build_harbour_sheet.py [out_png]"""
import os
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "..", "src", "assets", "harbour", "harbour-anim.png")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    frames = []
    for f in range(16):
        subprocess.run([sys.executable, os.path.join(HERE, "draw_pixel_harbour.py"), os.path.join(tmp, "h")],
                       env={**os.environ, "FRAME": str(f), "NOCLOUDS": "1", "LAYERS_DIR": os.path.dirname(OUT)}, check=True, stdout=subprocess.DEVNULL)
        frames.append(Image.open(os.path.join(tmp, f"h-frame{f}.png")).convert("RGBA"))
sheet = Image.new("RGBA", (400 * 4, 180 * 4))
for i, fr in enumerate(frames):
    sheet.paste(fr, ((i % 4) * 400, (i // 4) * 180))
sheet.save(OUT, optimize=True)
print("saved", os.path.abspath(OUT), os.path.getsize(OUT) // 1024, "KB")
