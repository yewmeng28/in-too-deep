# In Too Deep – Third-party Asset Sources

Licence facts below are taken only from the files shipped in each archive (copies in `docs/licences/`). Anything not stated there is marked **unverified**.

## Golden Horizon 2D (2 archives) – status: APPROVED FOR USE (owner direction: use pack as much as possible); AI-provenance/legal review still open

| | 01 Sprites, Icons, Effects | 02 Environments |
|---|---|---|
| Archive | `~/Downloads/Golden-Horizon-2D-01-Sprites-Icons-Effects.zip` (256 MB) | `~/Downloads/Golden-Horizon-2D-02-Environments.zip` (733 MB) |
| SHA-256 | `873e483e…ccd9b2fe` | `e148a126…a5cb8` (full hashes below) |
| Contents | 530 PNG (333 prepared sprites, 100 icons, 42 effects, 22 "polished" sprites, UI) + `inventory.json`, `manifest.json`, `START-HERE.html` | 185 PNG (48 backgrounds, 60 surfaces, 77 ground details) + same metadata |
| Creator | Fabian Berndsen | Fabian Berndsen |
| Source URL | **not stated in the archive** – please supply | same |

Full hashes: `873e483ed478c98b066203dde47d9a227b53202cdca6be833a24ed0dccd9b2fe`, `e148a126644d63c01b4dde3c4bdbbdf3b22ab376700d3f1f12af5ca3340a5cb8`.

### Licence (from `LICENSE.txt`)
- **CC BY 4.0**, "to the extent Fabian Berndsen holds rights that can be licensed."
- Commercial use: **permitted** (stated explicitly).
- Attribution: **required** – credit the creator, link the licence, indicate modifications, don't imply endorsement.
- Suggested credit: *Golden Horizon assets by Fabian Berndsen, licensed under CC BY 4.0. https://creativecommons.org/licenses/by/4.0/*. For modified assets add e.g. "Modified by [name]: recoloured and adapted for this project."
- Game code and Golden Horizon branding are not included.

### ⚠ Flags needing your approval
1. **AI-assisted artwork.** Both `LICENSE.txt` and `README.txt` disclose "AI-assisted original artwork". The creator's licence is limited to rights he "holds that can be licensed"; copyright in AI-assisted images can be uncertain. Not legal advice – please have the licence/AI provenance reviewed (and check App Store / platform disclosure rules) before shipping.
2. Source URL / purchase or download page not included – needed for the credits screen and your records.
3. Attribution must appear in the shipped game (credits screen) and be tracked for any modified asset (resizing/recolouring counts as modification).
4. The archives are ~1 GB. Recommend keeping them out of git (outside the repo or git-ignored/LFS) and copying only approved files.

## Art Bible fit assessment (viewed contact sheets of all harbour-relevant files)

**Overall: strong painterly quality, but a poor match for the harbour scene as specified.**

| Art Bible requirement | Golden Horizon |
|---|---|
| Hand-painted illustrated, smooth shapes | ✅ painterly; (slightly steampunk/ornate, more detailed than our smooth shapes) |
| Warm sun, soft shadows, **bright, colourful** | ⚠ warm, but moody/dusky; backgrounds are golden-hour or stormy |
| **Side/eye-level view, 16:9 landscape scene** | ❌ everything is **isometric / top-down**; backgrounds are 3:2 combat arenas viewed from above |
| Palette: red roofs, blue-white awning, turquoise water, purple research | ❌ dominant palette is teal + brass + sepia; no red roofs or blue-white striped market |
| Sky, clouds, distant islands, lighthouse hill | ❌ no sky/clouds/horizon layer (only `vrijhaven-east` shows a distant sea) |
| Consistent perspective across layers | ❌ isometric sprites cannot sit on a side-on dock without looking wrong |
| Resolution ≥2048×1152 for scenes | ⚠ backgrounds 3072×2048 ✅, but most sprites are only ~300–500 px (flagged `small-native-raster` in the pack's own inventory) |

### Potentially usable (isometric – only if we choose an isometric/3-4 view)
Sprites (prepared, transparent PNG, `2D/Prepared/Sprites/`): `fish-stall`, `market-stall`, `fisher-cottage`, `boathouse`, `harbour-office`, `workshop-house`, `merchant-house`, `jetty`, `harbour-crane`, `lighthouse`, `harbour-beacon`, `rowboat`, `punt`, `crate-stack`, `barrel-cache`, `bollards`, `street-lantern`, `notice-board`, `signpost`, `drying-rack`, `fish-trap`; `Polished/Sprites/trawler`, `boat-wreck` (1536×1024). Buildings are large enough (800–1500 px) but props are small.
Environments: `reed-delta` and `storm-harbor` (3072×2048 top-down quay arenas), `vrijhaven-east-v871`, surfaces `water-sea/shallow/deep/foam` and `planks` (1024² opaque tiles), `strip-planks`.

### Possibly usable regardless of perspective
- `gulls.png` (397×334, side view, transparent) – closest to our reference seagulls.
- `street-lantern`, `crate-stack`, `barrel-cache`, `fish-stall` fish emblem concept – props with mild perspective, but small and in the pack's teal/brass palette.

### Not available / gaps
Side-view buildings, sky/cloud layers, distant islands and sea arch, wave/ripple/splash animation sheets (the pack has only a few static water "spell" effects, no loopable frames), fish species sprites (no clear fish catalogue found in the harbour-relevant files; not exhaustively checked), Research Journal building.

## Recommendation
Don't integrate yet. Options:
1. **Keep the side-view Art Bible** and treat this pack as unsuitable except gulls/maybe a few props → still need generated or other-sourced scenery.
2. **Switch to an isometric harbour** (changes the Art Bible, composition and UI plan) and build the home base from these sprites + `reed-delta`-style background. This is a game-design decision for you.
3. Use it only for in-game props/icons, and source the scene from elsewhere.

Please tell me which option, and supply the source URLs; I'll then extract only the chosen files into `public/assets/harbour/`, preserve originals in `_originals/golden-horizon/`, update the spec/manifest with creator/licence per file, and add the credit text to a credits doc.

## Integration log
- Selected originals copied unmodified to `public/assets/harbour/_originals/golden-horizon/` (22 sprites, `reed-delta` background, `water-sea` tile, LICENSE/CREDITS), same relative paths as in the archive.
- Used in the revised preview: reed-delta, fish-stall, shop-ada, boathouse, harbour-office, lighthouse, harbour-crane, crate-stack, barrel-cache, drying-rack, fish-trap, notice-board, signpost, street-lantern, gulls, trawler. Extracted but unused so far: workshop-house, fisher-cottage, jetty, rowboat, punt, bollards, market-stall, water-sea.
- **Modifications (must be credited as modified):** trimmed, scaled, composited, drop shadows and glow derived from the sprites, water ripple displacement of the background, crop to 16:9.
- **Required credit text:** "Golden Horizon assets by Fabian Berndsen, licensed under CC BY 4.0. https://creativecommons.org/licenses/by/4.0/ — Modified for In Too Deep: cropped, scaled, composited and animated."

## Icon / creature review (all 110 icons + creature sprites viewed)
- **Fish: none.** No fish species art exists in the pack's icons or sprites. Fish appear only baked into scenes (`fish-stall` counter, `drying-rack`, a crate in `crate-stack`). Nearest creatures: `enemy-tideleviathan` (642×602) and `enemy-minecrab` – steampunk crabs, candidates for "aberrant" sea creatures, not fish. `enemy-eel` (233×245) is a lizard-like eel, small. **Fish catalogue art remains a gap** (needs another source or generation).
- **Research Journal art:** `Icons/button-spells` (book with compass star – best journal icon, 256², round porthole frame), `button-map` (chart icon), `field-compass`, `sun-compass`, `nav-astrolabe` (research instruments), `loot-chest`, `Sprites/sunken-amphoras`, `notice-board` (maps/charts, already used).
- **Harbour ambience added:** `cat`, `heron` (placed in the scene); `ducks` extracted, unused.
- UI buttons (`button-*`, 256², gold-ringed teal portholes) match the palette and could serve the HUD; not used yet.
- Extracted to `_originals/golden-horizon/`: cat, heron, ducks, sunken-amphoras, button-spells, button-map, field-compass, nav-astrolabe, sun-compass, loot-chest.
