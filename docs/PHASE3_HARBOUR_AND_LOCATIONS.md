# Phase 3 – Harbour hub + four fishing locations

Scope note: Phase 2 listed "full harbour navigation" and "multiple fishing regions" as out of scope. This phase was requested
explicitly afterwards, so it adds exactly that: a harbour home base, destination picking, three more fishing scenes and 18 more
species. Still **out of scope** (shown as "coming soon" stubs where they would appear): selling fish, the Fish Market economy,
equipment shop/upgrades, boat storage grid, boat travel mechanics, encyclopedia, missions, and the **aberrant fish system**
(aberrant sub-species were added afterwards – see the section below).

Status: **implemented, type-checked, unit-tested (`npm test`), production build OK.** The headless-Chrome smoke test runs in CI (`.github/workflows/ci.yml`); there has been no hands-on or on-device playtest yet, so treat the Phaser scenes/UI as lightly verified.

## What was added

**Harbour hub (`HarbourScene`)** – the animated pixel harbour from `tools/harbour` (16-frame loop: water, gulls, boat bob, crane
sway, drifting clouds, lantern glow) with tappable hotspots:
the **boat** and the **signpost** open the destination picker; the Fish Market, Gear Shop, Boat Workshop and Research Journal
show a "coming soon" toast. A bobbing arrow points at the boat. The "SET SAIL" button and the keyboard Space key also open the
picker. A "Fish hold" chip shows this session's catch (session memory only, no persistence).

**Destination picker** – a card per location: scene thumbnail, name, tagline, time of day, bite-wait range, and the species
you can catch there (uncommon = green chip, rare = gold). "FISH HERE" fades out of the harbour and into the scene.

**Four fishing locations** (data in `src/core/locations.ts`, art from `tools/fishing/draw_fishing_assets.py`)

| Location | Look | Species (weight) | Pace |
|---|---|---|---|
| **Stillwater Lake** | bright day, pines, hills | Tilapia 45, Perch 30, Catfish 18, Koi 7 | bite 4–12 s; beginner |
| **Driftwood Bay** | sunny sea, whitecaps, lighthouse island, sea arch, sailboat, gliding seagulls | Sardine 28, Mackerel 26, Flounder 14, Pufferfish 12, Seahorse 8, Sea Turtle 7, Swordfish 5 | 4–11 s |
| **Mistveil Marsh** | dawn sun, lavender→peach sky, cypress + hanging moss, drifting fog, lily pads | Eel 30, Catfish 26, Perch 18, Hermit Crab 14, Koi 12 | slow 6–14 s, 2–4 nibbles |
| **The Trench** | moonlit night, stars, moon path, dark island + ship silhouette, glowing plankton, tinted dock/rod | Anglerfish 28, Jellyfish 22, Octopus 18, Stingray 15, Hammerhead 10, Great White 7 | slowest 7–16 s; hardest |

**41 playable species** (`src/core/fishData.ts`), each with weight range, stamina, pull strength, reel resistance, tiring rate,
fight-time limit, on-screen size and a movement style (drifter / darter / bruiser / runner / flat / erratic / heavy, with
harder variants for tiers 3–5). The species is rolled from the location's weighted table **at each cast**. Caught fish carry
tier (★), rarity (common/uncommon/rare from the table share) and location, shown on the result card.

**Plumbing** – `FishingSession.setLocation()` / `resetToIdle()` (leaving mid-bite or mid-fight is safe),
`FishingStateMachine.reset()`, `GameApp.travelToLocation()/travelToHarbour()` with a camera fade and a double-fire-safe
fallback timer, ⚓ button in the fishing UI (available while idle / aiming / waiting), location chip, input latches drained
while in the harbour (a Space press there can't auto-cast later).

**Canvas** – 960×540. Fishing art is 480×270 (camera zoom ×2), harbour art is 320×180 core (+40 px of extra scene each side) so pixels stay square with
nearest-neighbour scaling.

## Difficulty balance (simulated players, not human playtests)

`tests/locations.test.ts` and a throwaway bot sim were used to tune the species numbers. A bot that perfectly tilts against the pull and
pulses the reel lands every species ≥ 90 % of the time, with fights growing from ≈9 s (Sardine) to ≈24 s (Great White). A bot with a
quarter-second perception lag and imperfect counter-steer (closer to a human) lands tiers 1–3 ≈100 %, Swordfish ≈83 %, Hammerhead ≈80 %,
Great White ≈45 % (fights of 30–60 s). No species can be landed without reeling. Expect to retune after real hands-on play.

## Art pipeline

```bash
python3 tools/fishing/draw_fishing_assets.py   # shared sprites, 4 scenes (+ previews), fish sprites → src/assets/fishing/
python3 tools/harbour/build_harbour_sheet.py   # 16 harbour frames → src/assets/harbour/harbour-anim.png (4x4, 1600x720; frames 400x180)
```
All art is self-generated pixel art (placeholder-quality-final, replaceable file-for-file); fish sprites are the normal forms from the fish sheets
(`docs/previews/fish-sprites/`), Tilapia from `tools/fish/tilapia.py`. Assets are discovered by filename (`import.meta.glob`), so a new
location = `<id>-{sky,clouds,far,near,water,shimmer[,fog],preview}.png` + an entry in `locations.ts`.

## What to check first (nothing below has been run in a browser)

1. `npm run dev` → start screen → *Play with touch* → you should land in the harbour (animated), with ⚓ SET SAIL at the bottom.
2. Tap the boat / the signpost / SET SAIL → destination picker with 4 cards and thumbnails. Tap a shop → "coming soon" toast.
3. Sail to each location: fade, correct backdrop, drifting clouds (+ fog in the marsh, gulls in the bay), species sprite changes per cast.
4. Leave with ⚓ (while idle / aiming / waiting), sail somewhere else, fish again – no stale rod/line/fish from the previous visit.
5. `VITE_DEV_FLAGS=1 npm run build && npm run preview` then `SMOKE_URL=http://localhost:4173 npm run smoke` (updated to visit all four locations).

## Known limitations / ideas

* Unverified at runtime (see above); thumbnails are the full 480×270 previews scaled down by CSS.
* Species behaviour is parameter-tuned, not hand-authored per species; sprites of vertical creatures (octopus, jellyfish, seahorse) are simply flipped like fish.
* Aberrant fish, selling, shops and the encyclopedia are the obvious next phase; hooks: `CatchResult` already carries tier/rarity/location, species data is open for an `aberrant` variant.
* Bundle ≈1.6 MB (Phaser dominates).


## Aberrant sub-species (Dredge-style)

Ordinary fish can come up as a mutated **aberrant sub-species**: its own sprite, name, one-line trait and a different fight. **101** of them across all 41 species (the first 57 on the original 19, then two each for the 22 newer ones),
in two flavours that sit side by side:

* **Classic** (the original style: a mutated *look*): X-ray, extra eyes, glow, spikes, recolours – Hollow / Lanternjaw / Gilded Sardine, Many-Eyed / Thornback / Drowned Perch,
  Whisker Wraith / Bloodmoon / Mudhide Catfish, Maw / Toxic / Lantern Puffer, Two-Headed / Stormcoil / Boneworm Eel, Lantern Mother / Grinmaw / Mirror Angler, Twin-Tail / Voidstripe Mackerel,
  Fleshbloom / Ember Koi, Thorn Horse / Coralhorse, Reaper / Starfield Ray, Maw Shark / Ghost White, Crown Hammerhead, Impaler Swordfish, Eyestalk / Voidbloom Octopus, Barnacle Elder,
  Skull Jelly, Hollow Crab, Argus Flounder, Crystalback Tilapia.
* **Concept** (the fish *becomes, wears or carries something else*): Canned Sardine (tin hide, pull-tab, rolled lid), Shoal Sardine (hundreds of tiny sardines), Bottled Perch,
  Tabby Catfish (cat ears and whiskers), Balloon Puffer, Ouroboros Eel (a ring biting its tail), Lamppost Angler, Glitch Mackerel (corrupted render), Origami Koi,
  Knight Seahorse (marble chess piece), Kite Ray, Submarine Shark, Claw-Hammer Shark, Cutlass Swordfish, Teapot Octopus, Island Turtle (palm tree and hut), Fishbowl Tilapia,
  Rug Flounder (a patterned carpet), Umbrella Jelly, Boot Crab (a rubber boot for a shell).

Per species: Sardine 5; Perch, Catfish, Pufferfish, Eel, Anglerfish 4; Mackerel, Koi, Seahorse, Stingray, Great White, Octopus 3; the other seven 2. (The first brief was "up to 3 per
species"; keeping all the classic ones *and* adding concept ones pushed six species past that. To trim back to 3, delete entries from `ABERRATIONS` in `src/core/aberrations.ts`;
tests, the log and sheets adapt automatically except the counts in `tests/aberrations.test.ts`.)

**Spawning** – when a cast rolls a species that has aberrations, `location.aberrantChance` decides whether it is aberrant, then one of its
variants is picked (weighted): Stillwater 4 %, Driftwood 6 %, Mistveil 10 %, **The Trench 22 %**.

**Gameplay** – `applyAberration()` builds the effective species: tier +1 (max 5), heavier weight range, +15 s fight limit, and per-variant
modifiers (`src/core/aberrations.ts`): pull strength, reel resistance, tiring rate, starting stamina (brittle fish start tired but hit hard),
burst frequency/length, dart frequency, burst warning time (short = hard to read), calm length. Archetypes: *brittle* (Hollow Sardine, Origami Koi, Fishbowl Tilapia, Skull Jelly, Thorn Horse), *armoured* (Canned Sardine, Mudhide, Island Turtle – slow to tire),
*erratic* (Shoal Sardine, Ouroboros, Knight Seahorse, Balloon Puffer), *zoomies* (Tabby Catfish, Kite Ray), *no-warning bursts* (Many-Eyed, Argus, Glitch Mackerel, Mirror Angler), *heavy*. Hooking one plays an eerie sting, shakes the screen, pops a warning toast with its trait, and draws a pulsing coloured aura behind the fish.

**Catch card** – purple "ABERRANT CATCH!" style, trait line, and a gold **NEW DISCOVERY** badge the first time.

**Aberration Log** (harbour → ☠ ABERRATION LOG) – a grid of all 101; undiscovered entries are black silhouettes labelled ???. Discoveries persist in
`localStorage` (`itd.codex.v1`, `src/core/codex.ts`); the Fish hold chip counts aberrant fish this session. Destination cards show each place's aberration chance.

**Art** – the original aberrant forms from the fish sheets are one variant per species (`ABERRANT_ORIGINALS` in `draw_fishing_assets.py`); everything else is generated from the normal
sprites in `tools/fish/aberrant_variants.py`: classic ones with a kit of operators (palette remap, spikes, glows, cracks, eyes…), concept ones with hand-built drawing functions
(compositing objects, cutting and redrawing parts of the silhouette). `draw_fishing_assets.py` writes all 101 to `src/assets/fishing/fish/aberrant/<species>-<variant>.png`.

**Balance** – (simulated players, see above) a perfect player lands all 101 (≥ 85 %). A laggy human-like bot finds most about as easy as their base fish, brittle ones
shorter but spikier, and the elite ones hard: Impaler / Cutlass Swordfish ≈28 %, Maw Shark ≈13 %, Crown / Claw-Hammer Shark ≈30 %, Submarine Shark ≈18 %, Ghost White ≈40 %, Teapot Octopus ≈53 %.
To add one: a sprite `fish/aberrant/<species>-<id>.png` + an `ab(...)` entry in `ABERRATIONS`.

## Fish catalog sheets

`docs/previews/fish-catalog-{1-freshwater,2-coastal,3-deep}[-x3].png` – every species beside its aberrant sub-species, split by habitat
(6 / 7 / 6 species). Columns: Normal | Aberrant I | II | III; the pips in each corner show difficulty tier. Regenerate with:

```bash
python3 tools/fish/draw_species_catalog.py     # names/tiers come from tools/fish/species_catalog.json (exported from the game data)
```
After changing species/aberrations in `src/core`, re-export that JSON first (the export snippet is a ten-line script over `ALL_SPECIES`, `ABERRATIONS`, `LOCATIONS`).


## Mid / late / end-game regions (added after the first four)

Four more locations, each with its own backdrop art, species, pacing, atmosphere and a **stage** label on its destination card (Early / Mid / Late / End game).
There is **no progression gating yet** – every location is open from the start; the stage is a recommendation and the ordering of the picker.

| Location | Stage | Look & atmosphere | Species (weight) | Pace |
|---|---|---|---|---|
| **Frostbite Fjord** | Mid | arctic dusk, **aurora** curtains drifting over snowy peaks, frosted pines, icebergs and floes; **snowfall** | Arctic Char 26, Cod 24, Icefish 16, Wolffish 12, Jellyfish 6, Octopus 5, **Narwhal 6**, **Greenland Shark 5** | bite 6–15 s |
| **Jade Lantern Lagoon** | Mid | sunset over karst peaks and a pagoda, a **red torii gate** in the water, cherry-blossom trees, stone lanterns, lotus pads and flowers; **drifting petals** | Goldfish 26, Carp 24, **Koi 20**, Arowana 12, Pufferfish 10 (fugu), **Dragon Carp 8** | bite 5–13 s |
| **Cinder Caldera** | Late | a huge **erupting volcano** with lava streams, basalt shore with glowing cracks, orange reflection column, drifting ash smoke; **rising embers** | Cinder Crab 20, Fire Eel 20, Pyre Puffer 16, Lava Salamander 16, Obsidian Ray 12, **Magma Serpent 6**, Eel 5, Pufferfish 5 | bite 7–16 s |
| **Sunken Atlantis** | End | twilight sky with a pearl moon, a **ruined marble city** with a golden-domed temple and aqueduct, broken columns and a trident statue, a **glowing drowned city beneath the water**, light shafts; **rising bubbles** | Royal Angelfish 17, Nautilus 17, Pearl Clam 15, Leafy Sea Dragon 13, Seahorse 8, Jellyfish 7, Octopus 6, Sea Turtle 5, **Merman 6**, **Mermaid 5** | bite 8–18 s |

**Koi moved** from Stillwater Lake and Mistveil Marsh into the lagoon (Stillwater gained the common freshwater Carp as an uncommon catch so the starter lake still has four species).
**22 new species** (41 total), mostly new silhouettes: Narwhal with a spiral tusk, Icefish you can see through, Wolffish with great teeth, Greenland Shark with an eye-parasite, a flowing-veil Goldfish,
Arowana, a flaming-maned **Dragon Carp**, Cinder Crab, Fire Eel, a feather-gilled **Lava Salamander**, Obsidian Ray, Pyre Puffer, a coiling **Magma Serpent**, Royal Angelfish, Nautilus, a **Pearl Clam**
(glowing pearl), Leafy Sea Dragon, and the humanoid **Merman** (crowned, trident) and **Mermaid** (flowing hair). Several are remixes of existing sprites (Cinder Crab, Fire Eel, Obsidian Ray, Pyre Puffer,
Greenland Shark, Dragon Carp, Leafy Sea Dragon) in `tools/fish/species4.py`; the rest are drawn from scratch.
Catalog sheet: `docs/previews/fish-catalog-4-new-regions[-x3].png`; all eight scenes: `docs/previews/fishing-locations.png`.

**Engine additions** – `LocationDef.stage`; `look.overlay` (a scrolling translucent layer – aurora, mist, smoke, light shafts – file `<id>-overlay.png`, replaces the old fog flag);
`look.particles` (snow / petal / ember / bubble, a pool of 8×8 sprites from `shared/particles.png`); new behaviour presets (sluggish, feinter, end-game, siren) in `src/core/fishData.ts`.
The destination cards carry the stage chip and the aberration chance.

**Balance (simulated players)** – a perfect player lands all 41 species. A laggy human-like bot: mid-game fish are mostly easy-to-moderate, the late-game fish moderate, and the end-game bosses hard
(Narwhal ≈80 %, Dragon Carp ≈77 %, Obsidian Ray ≈77 %, Magma Serpent ≈13 %, Merman ≈27 %, Mermaid ≈23 %, versus the older Great White ≈40 %).
Fights run from ≈15 s to ≈60 s. Tune in `fishData.ts`.

**Caveats** – nothing has been run in a browser (the particle/overlay code is new and unverified at runtime).
Regenerate art with `python3 tools/fishing/draw_fishing_assets.py`.


## Aberrations for the newer species + redesigned Atlantis sprites

**44 more aberrant sub-species** (two for each of the 22 newer species) – the aberration total is now **101** and every species in every region can turn up strange. Mostly *concept* aberrations:

* **Cold:** Frozen Char (in an ice block), Aurora Char, Bellyful Cod (see-through belly: a fish, a boot, a tin can), Salt Cod (dried, hung on a line), Shattered Icefish, Snowglobe Icefish,
  Wolf-Head Wolffish, Frostjaw Wolffish, Candy-Cane Narwhal, Tusk-Hydra Narwhal (five tusks), Berg Shark (iceberg fin + penguin), Barnacle Leviathan.
* **Oriental:** Coin Goldfish, Bubble-Eye Goldfish, **Koinobori Carp** (a windsock streamer on its pole), Woodblock Carp (indigo wave print + red seal), Jade Arowana (on a plinth), Phoenix Arowana,
  Thunder Dragon Carp, Parade Dragon (a New Year dance costume on poles).
* **Volcanic:** Forge Crab (an anvil for a shell), Ashen Crab, Fuse Eel (dynamite), Candle Eel, Lava-Lamp Salamander (in a capsule), Charcoal Salamander, Firework Puffer, Marshmallow Puffer (on a skewer),
  Arrowhead Ray (knapped flint, fletched), Shadow Ray, Chain Serpent, Basalt Serpent (hexagonal columns with magma between).
* **Atlantis:** Stained-Glass Angelfish, Gilded-Mask Angelfish, Clockwork Nautilus (gears), Galaxy Nautilus, **Treasure Clam** (a chest of gold), Mimic Clam (teeth, tongue, an eye for a pearl),
  Maple Dragon, Ghost-Kelp Dragon, Statue Merman (broken, mossy marble), **Drowned King** (ribs, fishbone tail, weed hair), Siren Mermaid, Figurehead Mermaid (carved wood).
Traits and fight modifiers are in `src/core/aberrations.ts`; art is `tools/fish/aberrant_variants2.py`. A perfect player lands all 101 (≥ 85 %).

**Redesigned sprites** – the Royal Angelfish (curved sweeping fins, scalloped tail fan, royal bars, eye stripe and crown crest), the Pearl Clam (a fluted giant shell opened to iridescent nacre, a frilled mantle
and a large glowing pearl) and the Merman and Mermaid (now upright portraits: faces, hair, arms, scaled S-curved tails with flukes; the Merman has a crown, beard and golden trident, the Mermaid flowing hair,
a shell top and a glowing pearl) in `tools/fish/species4.py`.

**Catalog sheets** now cover every species and aberration: `docs/previews/fish-catalog-{1-freshwater,2-coastal,3-deep,4-cold,5-oriental,6-volcanic,7-atlantis}[-x3].png`
(plus `fish-catalog-4-new-regions` – normal forms by region). Regenerate: `python3 tools/fish/draw_species_catalog.py` (after re-exporting `species_catalog.json`).


## Progression: unlocking locations (fish, rod and boat)

Each location has `unlock: { fish, gear, boat, strict? }` in `src/core/locations.ts`:

* **Early / mid-game** spots open with **enough fish caught OR a strong enough rod**, *and* the right boat.
* **Late / end-game** spots (`strict`: the Trench, Cinder Caldera, Sunken Atlantis) need **enough fish AND the right boat** – the rod is no shortcut.

| Location | Fish caught | …or rod | Boat |
|---|---|---|---|
| Stillwater Lake | – (always open) | Beginner (1) | Rowboat |
| Driftwood Bay | 8 | Fiberglass (2) | Rowboat |
| Mistveil Marsh | 25 | Carbon (3) | Rowboat |
| Frostbite Fjord, Jade Lantern Lagoon | 45 | Titanium (4) | Skiff |
| The Trench | 80 **and** | – | Trawler |
| Cinder Caldera | 120 **and** | – | Trawler |
| Sunken Atlantis | 200 **and** | – | Deep Cruiser |

To make "upgrading your gear" possible there is now a small economy (this was out of scope before; it is the minimum the unlock rule needs):

* **Fish Market** (harbour → tap the market stall): your catch sits in a *fish hold*; sell it all for coins. Value = tier base (10 / 30 / 80 / 200 / 500) × weight-for-its-species × rarity
  (uncommon ×1.25, rare ×1.7, **aberrant ×3**).
* **Gear Shop** (harbour → tap the gear shop): buy the next rod – 250, 900, 1 750, 8 500, 15 000, 37 000 coins (7 rods in all). Each rod **changes the fight**: it reels the fish in faster (+10 % … +60 %) and strains the line less
  (−7 % … −38 % tension), and the shop shows which locations each level opens.
* **Destination picker** shows locked locations greyed out with a 🔒 and exactly what is missing ("Catch 25 fish (12/25) **or** own the Carbon Rod"; late game: "Catch 80 fish (12/80) **and** own the Trawler").
  Sailing to a locked place is refused with a toast, and the app announces "🔓 New location unlocked" after a catch or a purchase that opens one.
* **Boat Workshop** (harbour → the workshop):
  * **Boat** – Rowboat, Skiff (1 500), Trawler (8 000), Deep Cruiser (30 000). The boat gates the far locations (table above).
  * **Hull storage** – a grid you fit your catch into, like pieces (`src/core/hull.ts`). Every fish takes a footprint decided by its weight (< 0.3 kg 1 slot, up to 4 kg 3, up to 40 kg 5, 120 kg 6, 350 kg 8, 800 kg 9, heavier 12), in a shape picked per species
    (eels, swordfish, narwhals and other long fish stay straight). Grids: Cramped Hull 6×3 (free), Roomy Hull 7×4 (150), Cargo Hull 8×5 (700), Freighter Hull 9×6 (3 000).
    A catch is stowed at the first spot it fits (turned if need be); with no room it waits **on deck** until you make space, sell it, keep it for the aquarium or let it go (it is let go when you fish again or sail off).
    Open the **hull screen** from the 🎒 button, the catch card or the harbour: tap a fish to pick it up, tap a free spot to put it down (green = fits), TURN rotates, AUTO-PACK re-packs everything, SELL / 🐠 TANK / LET GO act on the picked fish.
  * **Sailing home** takes time in proportion to what is in the hull: `1.5 s + 2.2 s × √(kg / 10)` (at most 18 s), divided by the boat's speed (Rowboat ×1, Skiff ×1.3, Trawler ×1.7, Deep Cruiser ×2.2) and shortened by the
    **Tailwind** research (−10 % per level). An empty hull sails home at once; TURN BACK cancels the trip. The voyage screen is a pixel-art scene (sky and clouds, a shore that grows, three parallax wave layers, your boat riding them); a heavier load makes the boat sit lower and the waves pass more slowly. (`src/core/voyage.ts`)
  * **Selling and keeping happen at the harbour.** At sea you cannot sell a fish or add it to the aquarium; you sail home first (the hull screen's SELL and 🐠 TANK work directly there). The **Courier** research (3 levels, 40 / 120 / 250 RP) lifts that: level 1 sends a fish home to your aquarium from the sea, level 2 also sells fish at the market for 70 % of their value, level 3 for 90 %.
* **Research Journal** (harbour → the research house): landing a fish earns **research points** (`src/core/research.ts`) – its difficulty tier, +5 × tier the first time you land a species, +3 for an
  aberrant catch and +15 for an aberrant form you have never caught. Spend them on nine permanent techniques, three levels each (30 / 80 / 160 RP):
  Quick Eyes (+10 % hook window per level), Calm Line (−5 % line strain), Patient Angler (−8 % wait for a bite), Strong Arms (+5 % reel speed), Tired Fish (+8 % stamina drain),
  Fishmonger (+5 % sale price), Oddity Lure (+20 % aberration chance), Tailwind (−10 % time to sail home), and Courier (see above).
* **Aquarium** (harbour bar → 🐠 AQUARIUM, or 🐠 KEEP IN TANK on the catch card): instead of selling a fish you can **keep** it in a tank and watch it swim. The tank has a capacity, a
  hardest species it can house (the species' difficulty tier; an aberrant form counts as its base species) and whether it can keep aberrant forms at all (`src/core/aquarium.ts`):

  | Tank | Cost | Fish | Species up to | Aberrant forms |
  |---|---|---|---|---|
  | Fish Bowl | free | 4 | tier 2 | no |
  | Glass Tank | 500 | 8 | tier 3 | yes |
  | Reef Tank | 2 500 | 14 | tier 4 | yes |
  | Grand Aquarium | 10 000 | 24 | tier 5 (everything) | yes |

  **Revenue – visitor tips.** Fish kept in the tank earn coins in real time: each fish tips **1% of its sale value per minute**, ×1.5 if aberrant, ×a **ticket price** per tank (×1 / 1.25 / 1.5 / 2),
  and ×(1 + 5% per different species, up to +50%). Tips wait for you for up to **6 hours** (so being away never wastes much and idling does not pay forever); press **COLLECT TIPS** on the aquarium screen
  (the harbour button also shows what is waiting). Keeping a fish therefore costs its sale price, and a showy, rare or aberrant fish pays that back in an hour or two. The manage panel shows each fish's share
  and what a fish in your hold would add. Old fish are always paid at the rate they earned when the tank changes. (`src/core/aquarium.ts`, `Progress.collectTips`.)
  The aquarium is its own **full-screen scene**: the whole screen is the tank, with the fish swimming, bubbles rising and light drifting; tap a fish to see its name, weight and value. **MANAGE & UPGRADE** opens a panel to pick fish from your hold (ADD) or move them back (TO HOLD); a fish that cannot go in says why ("Too big for the Glass Tank – needs the Reef Tank"). Each tank level has a bigger, more decorated water view.
* Progress (coins, rod / boat / hold levels, total catches, the hold, research points and techniques) is saved in `localStorage` (`itd.progress.v1`, `src/core/progression.ts`) alongside the collection.

Dev switches: `?unlockall=1` opens every location, `?coins=5000` grants coins (e.g. `/?fast=1&debug=1&unlockall=1&coins=5000`). Pacing numbers (thresholds, costs, sell values) are first guesses, not playtested.
