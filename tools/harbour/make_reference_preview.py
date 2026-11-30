#!/usr/bin/env python3
"""Reference board: shows the existing concept references only. No generated art."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
REF = ROOT / "public/assets/references"
OUT = ROOT / "docs/previews/harbour-reference-preview.png"

def font(size, bold=False):
    for p in ("/System/Library/Fonts/Helvetica.ttc", "/System/Library/Fonts/Supplemental/Arial.ttf",
              "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try: return ImageFont.truetype(p, size, index=1 if bold and p.endswith(".ttc") else 0)
        except OSError: continue
    return ImageFont.load_default()

def main():
    v2 = Image.open(REF / "harbor_v2.png").convert("RGB")
    v1 = Image.open(REF / "harbor_v1.png").convert("RGB")
    M, W = 64, 1800
    bg, ink, dim, accent = (24, 32, 44), (240, 236, 226), (160, 172, 188), (242, 184, 75)
    v1s = v1.resize((round(v1.width * 0.5), round(v1.height * 0.5)), Image.LANCZOS)  # uniform scale
    H = M + 70 + 36 + v2.height + 40 + 36 + v1s.height + M
    img = Image.new("RGB", (W, H), bg); d = ImageDraw.Draw(img)
    y = M
    d.text((M, y), "IN TOO DEEP", font=font(44, True), fill=accent)
    d.text((M + 330, y + 14), "Harbour – concept reference board", font=font(26), fill=ink)
    y += 70
    d.text((M, y), "PRIMARY SCENE REFERENCE  ·  harbor_v2.png  ·  1672×941 (native)", font=font(20, True), fill=accent)
    y += 36
    img.paste(v2, (M, y)); d.rectangle([M - 3, y - 3, M + v2.width + 2, y + v2.height + 2], outline=accent, width=3)
    y += v2.height + 40
    d.text((M, y), "SECONDARY PROP REFERENCE  ·  harbor_v1.png  ·  shown at 50%", font=font(20, True), fill=(120, 190, 230))
    y += 36
    img.paste(v1s, (M, y)); d.rectangle([M - 2, y - 2, M + v1s.width + 1, y + v1s.height + 1], outline=(120, 190, 230), width=2)
    tx = M + v1s.width + 48
    for i, line in enumerate([
        "CONCEPT REFERENCES ONLY",
        "Not production-ready game assets.",
        "Low resolution (1672×941); contain lettered signs",
        "that final assets must NOT include.",
        "",
        "Use for composition, style, lighting and palette.",
        "Do not crop props from these into the game.",
        "",
        "Production art: public/assets/harbour/_originals/",
    ]):
        d.text((tx, y + i * 30), line, font=font(22, i == 0), fill=accent if i == 0 else (ink if line else dim))
    img.save(OUT, optimize=True); print(f"wrote {OUT.relative_to(ROOT)} {img.size}")

if __name__ == "__main__": main()
