#!/usr/bin/env python3
"""Catalog sheets: every species (normal) next to its aberrant sub-species, split by habitat.
Species/aberration names, tiers and locations come from tools/fish/species_catalog.json, which is exported from the game
data (src/core/fishData.ts + aberrations.ts + locations.ts) so the sheets can't drift from the game.
Usage: draw_species_catalog.py [out_dir]   (default docs/previews)
"""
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

GROUPS = [
    ("1-freshwater", "FRESHWATER AND MARSH", ["tilapia", "perch", "catfish", "koi", "eel", "hermit-crab"]),
    ("2-coastal", "COASTAL WATERS", ["sardine", "mackerel", "flounder", "pufferfish", "seahorse", "sea-turtle", "swordfish"]),
    ("3-deep", "DEEP WATER AND NIGHT", ["anglerfish", "jellyfish", "octopus", "stingray", "hammerhead", "great-white"]),
    ("4-cold", "COLD - FROSTBITE FJORD", ["arctic-char", "cod", "icefish", "wolffish", "narwhal", "greenland-shark"]),
    ("5-oriental", "ORIENTAL - JADE LANTERN LAGOON", ["goldfish", "carp", "arowana", "dragon-carp"]),
    ("6-volcanic", "VOLCANIC - CINDER CALDERA", ["cinder-crab", "fire-eel", "lava-salamander", "pyre-puffer", "obsidian-ray", "magma-serpent"]),
    ("7-atlantis", "SUNKEN ATLANTIS", ["royal-angelfish", "nautilus", "pearl-clam", "leafy-sea-dragon", "merman", "mermaid"]),
]
ROMAN = ["I", "II", "III", "IV", "V"]
GOLD, DIM = (255, 208, 74), (60, 70, 100)


def clean(t):
    t = t.upper()
    for ch in t:
        assert ch in GL, f"font has no glyph for {ch!r} in {t!r}"
    return t


def cell(sheet, x0, y0, sprite, label, tier, aberrant, empty=False):
    d = ImageDraw.Draw(sheet)
    bg = (22, 44, 78) if not aberrant else (34, 26, 66)
    if empty:
        bg = (16, 24, 44)
    d.rectangle([x0, y0, x0 + CW - 1, y0 + CH - 1], fill=bg)
    for gy in range(y0 + 2, y0 + CH, 6):
        for gx in range(x0 + 2, x0 + CW, 6):
            sheet.putpixel((gx, gy), (30, 58, 98) if not aberrant else (46, 36, 86))
    if empty:
        text(sheet, x0 + CW // 2 - 1, y0 + CH // 2 - 2, "-", (70, 82, 120))
        return
    sheet.paste(sprite, (x0, y0), sprite)
    for i in range(5):  # difficulty pips
        c = (255, 120, 190) if aberrant else GOLD
        d.rectangle([x0 + 3 + i * 4, y0 + 3, x0 + 5 + i * 4, y0 + 5], fill=c if i < tier else DIM)
    text(sheet, x0 + CW // 2 - text_w(label) // 2, y0 + CH + 2, label, (255, 170, 200) if aberrant else (226, 236, 250))


def main():
    data = {s["id"]: s for s in json.load(open(os.path.join(HERE, "species_catalog.json")))}
    M, GAP, HEAD, LAB = 6, 6, 24, 9
    os.makedirs(OUT, exist_ok=True)
    for stem, title, ids in GROUPS:
        rows = len(ids)
        n_ab = max(len(data[i]["aberrations"]) for i in ids)  # columns adapt to the group: normal + up to five aberrations
        cols = 1 + n_ab
        SW = M + cols * CW + (cols - 1) * GAP + M
        SH = HEAD + rows * (CH + LAB + 3) + M
        sheet = Image.new("RGB", (SW, SH))
        sd = ImageDraw.Draw(sheet)
        for y in range(SH):
            sd.line([(0, y), (SW, y)], fill=lerp((18, 34, 64), (10, 18, 36), y / SH))
        text(sheet, M, 3, clean("FISH CATALOG - " + title), (226, 236, 250))
        heads = [("NORMAL", (130, 200, 230))] + [(f"ABERRANT {r}", (230, 110, 150)) for r in ROMAN[:n_ab]]
        for c, (h, col) in enumerate(heads):
            text(sheet, M + c * (CW + GAP) + CW // 2 - text_w(h) // 2, HEAD - 8, h, col)
        for r, sid in enumerate(ids):
            sp = data[sid]
            y0 = HEAD + r * (CH + LAB + 3)
            cell(sheet, M, y0, Image.open(os.path.join(FISH, f"{sid}.png")).convert("RGBA"), clean(sp["name"]), sp["tier"], False)
            for c in range(n_ab):
                x0 = M + (c + 1) * (CW + GAP)
                if c < len(sp["aberrations"]):
                    a = sp["aberrations"][c]
                    img = Image.open(os.path.join(FISH, "aberrant", f"{a['key']}.png")).convert("RGBA")
                    cell(sheet, x0, y0, img, clean(a["name"]), min(5, sp["tier"] + 1), True)
                else:
                    cell(sheet, x0, y0, None, "", 0, True, empty=True)
        sheet.save(os.path.join(OUT, f"fish-catalog-{stem}.png"))
        sheet.resize((SW * 3, SH * 3), Image.NEAREST).save(os.path.join(OUT, f"fish-catalog-{stem}-x3.png"))
        print(stem, SW, SH, f"{rows} species")


if __name__ == "__main__":
    main()
