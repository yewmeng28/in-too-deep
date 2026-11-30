#!/usr/bin/env python3
"""Render the 16 transparent-sky animation frames of the pixel harbour and pack them into one 4x4 sprite sheet
(src/assets/harbour/harbour-anim.png, 1600x720; each frame 400x180 = the 320x180 hotspot space + 40 px of extra scene on each side).
Usage: build_harbour_sheet.py [out_png] [--style=v2|v1]
  v2 (default) = the current buildings; v1 = the original harbour art (tools/harbour/draw_pixel_harbour_v1.py), also tagged in git as harbour-art-v1."""
import os
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
STYLE = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--style=")), "v2")
SCRIPT = "draw_pixel_harbour_v1.py" if STYLE == "v1" else "draw_pixel_harbour.py"
OUT = ARGS[0] if ARGS else os.path.join(HERE, "..", "..", "src", "assets", "harbour", "harbour-anim.png")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    frames = []
    for f in range(16):
        subprocess.run([sys.executable, os.path.join(HERE, SCRIPT), os.path.join(tmp, "h")],
                       env={**os.environ, "FRAME": str(f), "NOCLOUDS": "1", "LAYERS_DIR": os.path.dirname(OUT)}, check=True, stdout=subprocess.DEVNULL)
        frames.append(Image.open(os.path.join(tmp, f"h-frame{f}.png")).convert("RGBA"))
sheet = Image.new("RGBA", (400 * 4, 180 * 4))
for i, fr in enumerate(frames):
    sheet.paste(fr, ((i % 4) * 400, (i // 4) * 180))
sheet.save(OUT, optimize=True)
print("saved", os.path.abspath(OUT), os.path.getsize(OUT) // 1024, "KB")
