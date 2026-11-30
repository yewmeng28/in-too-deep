> **Historical (Phase 1).** This describes the earlier externally-generated-art plan. The shipped art is procedurally drawn by the scripts in `tools/` (see README, "Regenerating the art").

# Phase 1 Report – Harbour Art (In Too Deep)

## Status
**Final artwork still not produced** – no image-generation tool is available here, and scripts never draw missing art. Done so far: documentation, folder structure, a visual concept reference board, and the asset pipeline for when externally generated art arrives.

## Delivered
- `docs/previews/harbour-reference-preview.png` – reference board (harbor_v2 primary, harbor_v1 secondary, labelled as concept references).
- `docs/ART_BIBLE.md`, `docs/HARBOUR_PROMPTS.md`, `docs/HARBOUR_MANIFEST.md`, `docs/ADDING_ASSETS.md`.
- `tools/harbour/`: `harbour_assets.py` (inspect, validate, resize, crop, spritesheet, manifest, preview-production), `make_reference_preview.py`, `asset_spec.json`, `production_layout.json`.

## Verification
Run against the current repo with no art present: `inspect`, `validate`, `manifest` and `preview-production` all handle absence cleanly (23 expected assets reported missing, no files written, no placeholders). A synthetic-fixture test of the error paths (bad dimensions, missing alpha, sheet mismatch) was **not run**, so those checks are untested against real files.

## Known issues
1. Reference names in the original brief differed from the repo's `harbor_v1/v2.png`; the repo names are used.
2. References contain lettered signs; production art must be text-free.
3. References are 1672×941 – below the 2048×1152 target, so not usable as production assets.
4. `production_layout.json` positions are unverified guesses until real art exists.
5. Placeholder detection is heuristic (name, identical-to-reference, very few colours) and only warns.

## Missing assets
All 23 in `asset_spec.json`: backgrounds (composite, sky, coastline, village, water), 4 buildings, player boat, 9 props (planks, post, crate, barrel, net, lantern, life ring, rope), 3 water sheets, seagull and flag sheets.

## Recommended next generation
1. **Fish Market** (`buildings/fish-market.png`) – the key facility; sets the style for the rest.
2. Full composite (`backgrounds/harbour-composite.png`) at ≥2048×1152 with UI-safe zones.
3. Remaining three buildings, player boat, then props, background layers, and finally animation sheets.
