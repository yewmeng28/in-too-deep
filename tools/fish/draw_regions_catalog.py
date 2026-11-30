#!/usr/bin/env python3
"""Catalog of the species that live in the mid/late/end-game regions, one row per region (normal forms).
Names and tiers come from tools/fish/species_catalog.json (exported from the game data).
Usage: draw_regions_catalog.py [out_dir]   (default docs/previews)"""
import json
import os
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from fishlib import CW, CH, GL, lerp, text, text_w  # noqa: E402

ROOT = os.path.join(HERE, "..", "..")
FISH = os.path.join(ROOT, "src", "assets", "fishing", "fish")
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "docs", "previews")
REGIONS = [
    ("FROSTBITE FJORD - MID GAME", ["arctic-char", "cod", "icefish", "wolffish", "narwhal", "greenland-shark"], (120, 190, 240)),
    ("JADE LANTERN LAGOON - MID GAME", ["goldfish", "carp", "koi", "arowana", "pufferfish", "dragon-carp"], (255, 150, 180)),
    ("CINDER CALDERA - LATE GAME", ["cinder-crab", "fire-eel", "lava-salamander", "pyre-puffer", "obsidian-ray", "magma-serpent"], (255, 140, 60)),
    ("SUNKEN ATLANTIS - END GAME", ["royal-angelfish", "nautilus", "pearl-clam", "leafy-sea-dragon", "merman", "mermaid"], (120, 240, 220)),
]
BG = {0: (24, 44, 78), 1: (44, 30, 64), 2: (60, 26, 24), 3: (14, 52, 70)}


def main():
    data = {s["id"]: s for s in json.load(open(os.path.join(HERE, "species_catalog.json")))}
    M, GAP, HEAD, SEC, LAB = 6, 6, 16, 11, 9
    cols = 6
    SW = M + cols * CW + (cols - 1) * GAP + M
    SH = HEAD + len(REGIONS) * (SEC + CH + LAB + 6) + M
    sheet = Image.new("RGB", (SW, SH))
    sd = ImageDraw.Draw(sheet)
    for y in range(SH):
        sd.line([(0, y), (SW, y)], fill=lerp((18, 34, 64), (10, 18, 36), y / SH))
    text(sheet, M, 3, "FISH CATALOG - NEW REGIONS", (226, 236, 250))
    for r, (title, ids, accent) in enumerate(REGIONS):
        y0 = HEAD + r * (SEC + CH + LAB + 6)
        text(sheet, M, y0, title, accent)
        for c, sid in enumerate(ids):
            x0 = M + c * (CW + GAP)
            y = y0 + SEC
            sd.rectangle([x0, y, x0 + CW - 1, y + CH - 1], fill=BG[r])
            for gy in range(y + 2, y + CH, 6):
                for gx in range(x0 + 2, x0 + CW, 6):
                    sheet.putpixel((gx, gy), lerp(BG[r], (255, 255, 255), 0.07))
            sp = Image.open(os.path.join(FISH, f"{sid}.png")).convert("RGBA")
            sheet.paste(sp, (x0, y), sp)
            tier = data[sid]["tier"]
            for i in range(5):
                sd.rectangle([x0 + 3 + i * 4, y + 3, x0 + 5 + i * 4, y + 5], fill=(255, 208, 74) if i < tier else (60, 70, 100))
            label = data[sid]["name"].upper()
            assert all(ch in GL for ch in label), label
            text(sheet, x0 + CW // 2 - text_w(label) // 2, y + CH + 2, label, (226, 236, 250))
    os.makedirs(OUT, exist_ok=True)
    sheet.save(os.path.join(OUT, "fish-catalog-4-new-regions.png"))
    sheet.resize((SW * 3, SH * 3), Image.NEAREST).save(os.path.join(OUT, "fish-catalog-4-new-regions-x3.png"))
    print(SW, SH)


if __name__ == "__main__":
    main()
