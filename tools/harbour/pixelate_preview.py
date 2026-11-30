#!/usr/bin/env python3
"""Pixel-art rendering of the harbour preview. Usage: pixelate_preview.py [src] [out_prefix]"""
import sys
from PIL import Image, ImageEnhance
src = sys.argv[1] if len(sys.argv) > 1 else "docs/previews/harbour-revised-preview.png"
out = sys.argv[2] if len(sys.argv) > 2 else "docs/previews/harbour-pixel"
im = Image.open(src).convert("RGB")
for w, colors in ((320, 40), (480, 56)):
    h = round(w * 9 / 16)
    small = im.resize((w, h), Image.BOX)
    small = ImageEnhance.Color(small).enhance(1.25)
    small = ImageEnhance.Contrast(small).enhance(1.1)
    q = small.quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    q.save(f"{out}-{w}px.png")
    q.resize((w * (1920 // w), h * (1920 // w)), Image.NEAREST).save(f"{out}-{w}px-x.png")
    print(w, h, colors)
