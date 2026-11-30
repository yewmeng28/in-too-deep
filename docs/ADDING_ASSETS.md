> **Historical (Phase 1).** This describes the earlier externally-generated-art plan. The shipped art is procedurally drawn by the scripts in `tools/` (see README, "Regenerating the art").

# Adding externally generated harbour art – In Too Deep

Prompts: `docs/HARBOUR_PROMPTS.md`. Expected files, sizes and transparency: `tools/harbour/asset_spec.json`. Requires Python 3 + Pillow. All commands run from the repo root; `H=tools/harbour/harbour_assets.py`.

## Workflow
1. **Drop raw generations** (untouched) in `public/assets/harbour/_originals/`.
2. **Inspect:** `python3 $H inspect public/assets/harbour/_originals/*.png`
3. **Process** into the final location, one file at a time (no auto background removal – clean cut-outs should come from the generator, or be done by hand in an image editor):
   - Resize (keeps aspect ratio, refuses to upscale): `python3 $H resize SRC public/assets/harbour/props/crate.png --width 512`
   - Crop (explicit box only): `python3 $H crop SRC DST --box X Y W H`
   - Sprite sheet: put equally sized `frame_00.png … frame_NN.png` in a folder, then `python3 $H spritesheet FRAMES_DIR public/assets/harbour/water/wave-spritesheet.png` (writes a `.json` sidecar; errors if frame sizes differ).
4. **Validate:** `python3 $H validate` – reports missing files, wrong format/size, missing transparency, sheet size mismatches, first/last frame loop jumps, suspected placeholders, naming problems. Missing files are reported but not treated as failures; errors give exit code 1.
5. **Update manifest:** `python3 $H manifest` – rewrites only the "Verified assets" block of `docs/HARBOUR_MANIFEST.md`, listing files that passed validation.
6. **Previews**
   - Concept reference board (existing references only): `python3 tools/harbour/make_reference_preview.py` → `docs/previews/harbour-reference-preview.png`
   - Production composition: `python3 $H preview-production` → `docs/previews/harbour-production-preview.png`. Refuses to write if any layer is missing or invalid; `--allow-partial` composes only what exists (gaps are left empty, nothing is substituted). Layer order/positions live in `tools/harbour/production_layout.json` (starting guesses – tune once real art lands).

## Rules
- kebab-case lowercase file names; PNG (RGBA) for assets, WebP only for large opaque backgrounds.
- No baked-in text on signs. No placeholder/geometric stand-ins: if an asset isn't right, leave it missing.
- Variants not in `asset_spec.json` produce a warning – add them to the spec if intended.
