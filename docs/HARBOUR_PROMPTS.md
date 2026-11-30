> **Historical (Phase 1).** This describes the earlier externally-generated-art plan. The shipped art is procedurally drawn by the scripts in `tools/` (see README, "Regenerating the art").

# Harbour – External Image-Generation Prompts

Use with an image generator that supports **reference images** (attach `public/assets/references/harbor_v2.png` and `harbor_v1.png` every time) and, for objects, **transparent-background output** (or generate on flat magenta `#FF00FF` and key out). Save raw outputs to `public/assets/harbour/_originals/` before any processing.

## Shared style block (prepend to every prompt)
> Hand-painted 2.5D game environment art for a cosy fishing adventure game called "In Too Deep". Smooth, slightly exaggerated shapes, painterly shading, warm high sunlight from upper-right, soft cool-violet shadows, rich but controlled colour, detailed weathered wood, rope and nets. Match the attached reference images exactly in style, lighting and proportions. No pixel art, no photorealism, no flat vector look. **No text, letters or numbers anywhere.** Signboards blank or carrying only a simple emblem.

**Object suffix:** "Single isolated object, centred, three-quarter eye-level view, fully visible with padding, on a transparent background (or flat #FF00FF), no ground shadow baked in, no cropping."

## 1. Composite & scenery (16:9, ≥2048×1152)
| File | Prompt (after style block) |
|---|---|
| `backgrounds/harbour-composite.png` | Wide harbour scene as in reference v2: Fish Market (blue-white awning, fish emblem on blank sign) far left, Gear Shop, Boat Workshop with crane, small purple Research Journal, wooden dock, moored blue-and-white fishing boat right, turquoise bay, rocky arch island, cliff with lighthouse and hillside village, big clouds, 2–3 distant gulls. Keep the **top 12%, bottom-centre strip and right edge calm and uncluttered for UI**. No signage text. |
| `backgrounds/sky.png` | Sky only: deep blue to pale horizon, soft cumulus clouds, no sun disc, no land. Make **horizontally tileable** (wider than 16:9, e.g. 4096×1152). |
| `backgrounds/clouds-*.png` (optional) | 3–4 separate cumulus clouds, transparent background, white tops, lavender-grey bellies. |
| `backgrounds/distant-coastline.png` | Distant rocky islands, sea arch and cliffs, hazy blue atmospheric perspective, transparent sky and water areas, bottom edge sits on the horizon line. Wide strip. |
| `backgrounds/background-village.png` | Lighthouse (red/white) on a green cliff-top with hillside cottages, pines, deciduous trees. Transparent surround, hazy, lower contrast than foreground. |
| `backgrounds/water-background.png` | Calm turquoise harbour water, top-down-tilted view, gentle swell, soft highlights, faint reflections of sky; no objects, no foam. Opaque, horizontally tileable. |
| `backgrounds/vegetation-*.png` | Background trees/bushes/flower clusters, transparent, same painterly style. |

## 2. Buildings (each isolated on transparent, front-facing with slight 3/4, same sun direction)
| File | Prompt |
|---|---|
| `buildings/fish-market.png` | Charming two-storey half-timber waterfront fish market, red tiled roof, wooden shopfront, **blue-and-white striped awning**, fish counter with fresh fish on ice, wooden crates and baskets, hanging nets, hanging lanterns, flower boxes. Wooden signboard with a **small elegant fish silhouette emblem and no text**. Most detailed building. |
| `buildings/gear-shop.png` | Medium wooden shop, **green awning**, fishing rods leaning outside, reels, bait buckets, tackle boxes on shelves, lanterns. Blank signboard with small crossed-rods emblem. |
| `buildings/boat-workshop.png` | Open-fronted timber workshop, half-built wooden hull visible inside, crane arm with chain, timber stacks, tools, coiled ropes, lifebuoy. Blank signboard with ship's-wheel emblem. |
| `buildings/research-journal.png` | Smaller scholarly stone-and-timber building, **purple banner/sign with open-book emblem (no text)**, noticeboard with maps and charts, brass globe/sextant, bookshelves visible through windows. |
| `buildings/market-counter.png` | Fish-market display counter: wooden counter with crushed ice tray and assorted fresh fish (no heads cropped, anatomically correct), price-board with blank chalk. |

## 3. Boat
| File | Prompt |
|---|---|
| `boats/player-boat.png` | Small blue-and-white fishing trawler, red waterline trim, wheelhouse with windows, mast with rigging, lifebuoy, fishing gear on deck. Side view slightly 3/4, facing left (toward dock). Hull bottom cut flat at waterline; **no water, no reflection, no text**. Also deliver a **separate** `player-boat-reflection.png` (vertically mirrored, faded) and `mooring-line.png`. |

## 4. Props (object suffix applies; one file each)
`dock-post.png` (weathered timber post with coiled rope), `crate.png` (+ `crate-large.png`), `barrel.png`, `fishing-net.png` (hanging net with orange floats; also a draped net variant), `lantern.png` (brass lantern, warm glass; also `lantern-glow.png` soft additive glow on transparent), `life-ring.png` (red/white), `rope.png` (coil; also `rope-hanging.png` between two posts), `dock-planks.png` (tileable wood deck, opaque), `dock-pilings.png` (support piles, transparent), `signpost-blank.png` (two blank directional boards), `tackle-box.png`, `fishing-rod.png`, `flower-planter.png`, `seagull-perched.png`.

## 5. Animation sheets (identical frame size, transparent unless noted, first frame ≈ last frame continuity)
| File | Spec |
|---|---|
| `water/wave-spritesheet.png` | 8 frames, 512×512 each, **seamless in both loop time and tiling**; turquoise surface highlights and soft swell lines only. Overlay (semi-transparent highlights). |
| `water/ripple-spritesheet.png` | 8 frames, 256×256, expanding ring ripple around a post, fading out; last frame empty. |
| `water/splash-spritesheet.png` | 8 frames, 256×256, small fish-jump splash, droplets, ends with settling ripples. |
| `animations/boat-bobbing.png` | Prefer **no sheet**: boat is one PNG and rocking is done by transform later. If a sheet is wanted: 8 frames, vertical offset sine ±4 px and ±1.5° tilt, identical canvas. |
| `animations/seagull-flying.png` | 8-frame wing-flap cycle, 256×256, side view, white/grey with yellow beak, looping. |
| `animations/flag-animation.png` | 6 frames, 128×192, small pennant/flag waving; blank, two-colour. |
| `animations/net-sway.png` (opt.) | 6 frames hanging net swaying gently. |

**Generation tip for frames:** generators drift between frames. Generate frame 1, then use it as an image reference for each subsequent frame with an "identical object, only change X" instruction, or generate the sheet in one go and slice with a script. Reject sets with proportion drift.
