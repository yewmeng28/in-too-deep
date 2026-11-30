#!/usr/bin/env python3
"""Render 16 frames of the pixel harbour (water, gulls, clouds, boat bob, crane sway) and assemble a GIF.
Usage: animate_pixel_harbour.py [out_prefix] [scale]"""
import os, subprocess, sys, tempfile
from PIL import Image
prefix = sys.argv[1] if len(sys.argv) > 1 else "docs/previews/harbour-animated"
scale = int(sys.argv[2]) if len(sys.argv) > 2 else 4
here = os.path.dirname(os.path.abspath(__file__))
with tempfile.TemporaryDirectory() as tmp:
    frames = []
    for f in range(16):
        subprocess.run([sys.executable, os.path.join(here, "draw_pixel_harbour.py"), os.path.join(tmp, "h")],
                       env={**os.environ, "FRAME": str(f)}, check=True, stdout=subprocess.DEVNULL)
        im = Image.open(os.path.join(tmp, f"h-frame{f}.png")).convert("RGB")
        frames.append(im.resize((im.width * scale, im.height * scale), Image.NEAREST))
    frames[0].save(f"{prefix}.gif", save_all=True, append_images=frames[1:], duration=120, loop=0, optimize=False)
    # contact sheet of 4 frames (native res, 2x) for quick viewing
    w, h = frames[0].size
    sheet = Image.new("RGB", (w, h))
    for i in range(4):
        sheet.paste(frames[i * 4].resize((w // 2, h // 2), Image.NEAREST), ((i % 2) * w // 2, (i // 2) * h // 2))
    sheet.save(f"{prefix}-sheet.png")
print("saved", prefix)
