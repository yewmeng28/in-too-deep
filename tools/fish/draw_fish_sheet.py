#!/usr/bin/env python3
"""Pixel-art fish sheets (96x60 sprites, facing right): normal + aberrated forms.
Usage: draw_fish_sheet.py [out_dir]   (default docs/previews)
Writes fish-sheet-1(.png|-x4.png), fish-sheet-2(...), and fish-sprites/*.png (transparent).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fishlib import make_sheet  # noqa: E402
import species1  # noqa: E402

out = sys.argv[1] if len(sys.argv) > 1 else "docs/previews"
print("sheet 1", make_sheet("FISH & ABERRATIONS I", species1.SPECIES, out, "fish-sheet-1"))
try:
    import species2  # noqa: E402
except ImportError:
    species2 = None
if species2:
    print("sheet 2", make_sheet("FISH & ABERRATIONS II", species2.SPECIES, out, "fish-sheet-2"))
try:
    import species3  # noqa: E402
except ImportError:
    species3 = None
if species3:
    print("sheet 3", make_sheet("FISH & ABERRATIONS III", species3.SPECIES, out, "fish-sheet-3"))
