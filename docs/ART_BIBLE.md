# In Too Deep – Art Bible

Established in Phase 1 (Harbour). Source of truth: `public/assets/references/harbor_v2.png` (composition, buildings, lighting) and `harbor_v1.png` (prop/boat/gull sheet, calm open-water look).

## Pillars
A 2.5D fishing and expedition game for iPhone (landscape). The harbour is the home base: welcoming, lively, memorable. Tone: bright, warm, inviting, with a hint of mystery beyond the horizon (the "too deep" hook lives out at sea, not in the harbour).

## Style
- Hand-painted, illustrated 2.5D. Smooth, slightly exaggerated shapes; chunky timber, rounded corners.
- Painterly shading with soft gradients and visible brush texture; thin, darker-warm outlines only where shapes need separating (no hard black outlines).
- Rich but controlled colour. Detail concentrated at the focal point (Fish Market), simplified toward the distance.
- NOT: pixel art, photoreal, flat vector, geometric placeholders, procedural/SVG/CSS-drawn art, clipart.

## Lighting
- One sun: high, warm, from upper-right/front. Soft warm key, cool blue-violet shadows (never black).
- Shadows fall to the lower-left on the dock. Lanterns add small warm glows (accent only).
- Distant layers get atmospheric haze: lighter, bluer, lower contrast.

## Palette
| Role | Colours (approx.) |
|---|---|
| Wood (dock, frames) | warm browns `#8A5A33`, `#B07A45`, dark `#4A2E1B` |
| Water | turquoise `#2FB8D6` → deep blue `#1B6FB5`; highlights `#E8FBFF` |
| Sky | `#3E8FE0` top → `#BFE4FF` horizon; clouds white with lavender-grey undersides |
| Roofs | brick red `#B33A2E` |
| Fish Market awning | blue `#3A63B8` + cream white |
| Gear Shop | green awning `#4E9A5B` |
| Boat Workshop | weathered timber, iron-grey accents |
| Research Journal | purple `#6B46A8` banner/sign, parchment cream |
| Accents | lifebuoy red/white, brass/lantern gold `#F2B84B`, flower pinks/oranges |

## Facility identification (must be distinguishable at a glance)
| Facility | Signature colour | Silhouette / motif |
|---|---|---|
| Fish Market | blue-white striped awning | large, two-storey half-timber, red roof, fish-on-ice counter, fish emblem |
| Gear Shop | green awning | medium, rods/reels outside, tackle boxes |
| Boat Workshop | timber/iron | open bay with hull, crane arm, ship's-wheel emblem |
| Research Journal | purple | smallest, scholarly, open-book emblem, charts/noticeboard |

Signage: **no baked-in text.** Signboards are blank or carry only a simple emblem (fish silhouette, crossed rods, ship's wheel, open book). The game renders text later. (Note: the references show lettered signs; do not reproduce lettering in final assets.)

## Perspective & scale
- Eye-level, slight top-down on the dock; 16:9 composition, master 2048×1152 (generate 4096×2304 if possible).
- Dock runs left→right at a gentle recession; boat at right midground; foreground posts/crates frame bottom corners.
- Scale anchor: dock post ≈ 1 human waist-height; crate ≈ 0.6 post; player boat ≈ 5–6× crate width.

## UI-safe zones (keep visually calm)
Top-left/top-right corners (HUD), bottom-centre strip (action buttons), right-edge midheight (map/fishing-grounds navigation). Keep detail and high-contrast structures out of these zones; sky and open water are ideal.

## Layer plan (parallax, back → front)
1. Sky + clouds → 2. distant islands/arch/cliffs → 3. lighthouse hill + hillside village → 4. background vegetation → 5. water (loopable) → 6. harbour buildings (4 shopfronts) → 7. dock deck + piles → 8. player boat → 9. mid props → 10. foreground posts, ropes, crates, nets, plants. Ambient: gulls, flags, lantern glow, water FX overlays.

## Animation style
Restrained and calm: slow cloud drift, gentle swell (no whitecaps), 2–4 px-equivalent boat bob and ±1.5° rock, small splashes. All loops seamless; frames identical in size, transparent where overlaid.

## File conventions
`public/assets/harbour/{backgrounds,buildings,boats,props,water,animations,references,_originals}`; kebab-case names; PNG (RGBA) for everything, WebP only for large opaque backgrounds. Keep raw generations in `_originals/` untouched.

## REVISION 1 – Isometric direction (supersedes side-view parts above where they conflict)
Decision: to minimise image generation, the harbour is now built from the Golden Horizon pack (see `docs/ASSET_SOURCES.md`).
- **View:** isometric / high 3-4 top-down (≈45°), not side-on. Home base = a quay plaza with water at its edges (`reed-delta` background, cropped to 16:9 at 3072×1728).
- **Palette:** warm golden-hour light, teal + brass + weathered wood, cream/teal striped awnings, terracotta roofs. (Replaces blue-white awning / bright midday sky / purple Research colour.)
- **Facilities:** Fish Market = `fish-stall`; Gear Shop = `shop-ada`; Boat Workshop = `boathouse` (hull inside); Research Journal = `harbour-office` (clock tower). Distinguished by silhouette, not colour.
- **Boat:** `trawler` moored in the lagoon, bottom-left. Landmark: `lighthouse`. Ambient: `gulls`, lantern glow.
- **UI-safe zone:** the open plaza centre/bottom and water bottom-centre.
- **Still unmet from original bible:** sky/clouds/distant islands (no horizon in an isometric quay), side-on sea views, fish-on-ice counter detail beyond the stall.
Preview: `docs/previews/harbour-revised-preview.png` (+ `.gif`), generated by `tools/harbour/compose_revised_preview.py`.


## REVISION 2 – Pixel-art direction (supersedes the "NOT: pixel art" line above)
Decision (owner, during Phases 1–3): the game ships with **pixel art**. Native resolutions: fishing scenes 480×270 (shown ×2), harbour 320×180 (×3),
fish sprites 96×60, dark warm-navy 1-px outlines, dithered gradients, limited per-scene palettes. All of it is generated by the scripts in `tools/`
(`harbour/`, `fish/`, `fishing/`) – see `docs/PHASE3_HARBOUR_AND_LOCATIONS.md`. Fishing locations: Stillwater Lake (bright day), Driftwood Bay (sunny sea),
Mistveil Marsh (dawn mist), The Trench (moonlit night). The Golden Horizon pack is not used by the pixel-art build.
