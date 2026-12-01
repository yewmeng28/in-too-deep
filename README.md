<p align="center">
  <img src="src/assets/harbour/title-logo.png" alt="In Too Deep" width="460">
</p>

<p align="center">
  <b>A gyroscope fishing game for your phone.</b><br>
  Flick to cast, tilt to fight, and reel in the strangest fish in the sea.
</p>

<p align="center">
  <a href="https://yewmeng28.github.io/in-too-deep/"><b>▶ Play it now</b></a> &nbsp;·&nbsp; iPhone (landscape) or any browser &nbsp;·&nbsp;
  <a href="https://github.com/yewmeng28/in-too-deep/actions/workflows/ci.yml"><img src="https://github.com/yewmeng28/in-too-deep/actions/workflows/ci.yml/badge.svg" alt="CI" align="center"></a>
</p>

<table>
<tr><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/01-start.png" alt="The title screen" width="100%"><br><sub><b>The title.</b> A dusk seascape, a lighthouse and a lone boat.</sub></td><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02-harbour.png" alt="The harbour hub" width="100%"><br><sub><b>Your harbour.</b> Tap a shop sign to go in, or sail out to fish.</sub></td></tr>
</table>

---

## The game

You are a fisher with a beginner's rod, a rowboat and a small harbour. **Cast** by flicking your wrist, **wait** for the bobber to dip, **hook** the fish in the split-second it bites, then **fight** it: tilt your phone *against* its pull to keep the line from snapping while you hold REEL. Sell your catch, buy better gear and bigger boats, research new skills, and sail to ever stranger waters, from a calm mountain lake down to a volcano and the sunken city of Atlantis.

Everything is pixel art, and all of it is drawn by scripts in this repo.

### What's in it

- **Gyroscope fishing.** Tilt to aim, flick to cast, tilt against the fish to keep the line in the green. Touch pads and a keyboard work too, so it is fully playable without sensors.
- **8 fishing locations**, each with its own scenery, weather and fish, from Stillwater Lake to Sunken Atlantis.
- **41 species and 101 aberrant forms.** Now and then the fish on your line is *wrong*: a hollow sardine, a koi made of embers, a fish wearing a goldfish bowl. Aberrant catches fight differently, sell for triple and fill your aberration log.
- **A living harbour hub** with a Fish Market, Gear Shop, Boat Workshop and Research Journal. Tap any shop sign to go in.
- **A hull you pack.** Fish take up slots by weight (a sardine is one, a great white eight), and you fit them into your hull's grid like pieces. A bigger hull gives more slots, and a heavy load slows the sail home.
- **Progression you choose.** 7 rods, 4 boats, 4 hull sizes and 9 research techniques. Places unlock by fish caught *or* rod strength, and the late game needs the right boat too.
- **A fincyclopedia.** Every species and aberrant form you land is recorded with its heaviest and lightest catch.
- **Your own aquarium.** Keep the fish you love instead of selling them, watch them swim, and let visitors tip you for the rare ones.

---

## How to play

<table>
<tr><td width="33%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/06-aiming.png" alt="Aiming" width="100%"><br><sub><b>1 · Aim.</b> Tilt to move the target across the lake.</sub></td><td width="33%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/09-bite.png" alt="A bite" width="100%"><br><sub><b>2 · Hook.</b> The bobber dips: flick up inside the window.</sub></td><td width="33%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/11-fight.png" alt="Fighting a fish" width="100%"><br><sub><b>3 · Fight.</b> Tilt against the pull, hold REEL.</sub></td></tr>
</table>

1. **Aim** by tilting left/right (and forward/back for distance). Every rod can reach the whole lake; a better rod just means a longer line, in metres.
2. **Cast** with a wrist flick (pull back, swing forward) or the CAST button, then **wait** for a bite. A faster bobber means a fish is interested.
3. **Hook** it inside the 1.5 s window: a flick up or the HOOK! button. A *perfect* hook starts the fight with the fish closer.
4. **Fight.** Watch the pull meter: the red dot is where the fish pulls, the white dot is your tilt. Tilt **against** it, **hold REEL**, and let go when the line goes amber or red. Tension, stamina and distance are all in one panel.
5. **Land it.** It is stowed in your hull grid (no room? make some, or let it go).
6. **Sail home** and sell your catch or add it to your aquarium. A heavy hull makes the trip longer. (Research the **Courier** to send fish home from the sea instead.)

<table>
<tr><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/12-result.png" alt="The catch card" width="100%"><br><sub><b>A catch.</b> Weight, worth, difficulty and what it earned in research.</sub></td><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/12b-fish-info.png" alt="A fish info page" width="100%"><br><sub><b>Fish info.</b> Size, your heaviest and lightest, where it lives, its aberrant forms.</sub></td></tr>
</table>

### Controls

| | Aim & fight | Cast | Hook | Reel |
|---|---|---|---|---|
| **Gyroscope** (iPhone) | tilt the phone | flick back, then forward | flick up | hold REEL |
| **Touch** | ◀ ▶ ▲ ▼ pads | CAST button | HOOK! button | hold REEL |
| **Keyboard** | ← → (↑ ↓) | Space | Space | hold E |

`C` recalibrates the motion controls, `Esc` pauses. The game is landscape-only; in portrait it asks you to rotate.

---

## Eight places to fish

<table>
<tr><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/03-destinations.png" alt="Choosing where to fish" width="100%"><br><sub><b>Pick a spot.</b> Each location shows its fish and what it costs to reach.</sub></td><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02c-locked-destinations.png" alt="Locked locations" width="100%"><br><sub><b>Earn your way.</b> Places open by fish caught or rod strength, and the deepest need the right boat.</sub></td></tr>
</table>

<table>
<tr><td width="25%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-stillwater.png" alt="Stillwater Lake" width="100%"><br><sub><b>Stillwater Lake</b> </sub></td><td width="25%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-jadelotus.png" alt="Jade Lantern Lagoon" width="100%"><br><sub><b>Jade Lantern Lagoon</b> </sub></td><td width="25%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-trench.png" alt="The Trench" width="100%"><br><sub><b>The Trench</b> </sub></td><td width="25%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-atlantis.png" alt="Sunken Atlantis" width="100%"><br><sub><b>Sunken Atlantis</b> </sub></td></tr>
</table>

| Location | Feel | Opens with |
|---|---|---|
| **Stillwater Lake** | calm freshwater, pine hills | always open |
| **Driftwood Bay** | sunny sea bay, gulls and turtles | 8 fish *or* the Fiberglass Rod |
| **Mistveil Marsh** | mist, reeds, eels and crabs | 25 fish *or* the Carbon Rod |
| **Frostbite Fjord** | ice, aurora, narwhals | 45 fish *or* the Titanium Rod, and a Skiff |
| **Jade Lantern Lagoon** | lanterns, koi and dragon carp | 45 fish *or* the Titanium Rod, and a Skiff |
| **The Trench** | moonlit deep water, anglerfish | 80 fish **and** a Trawler |
| **Cinder Caldera** | lava, fire eels, obsidian rays | 120 fish **and** a Trawler |
| **Sunken Atlantis** | gold-lit ruins, mermaids and mermen | 200 fish **and** a Deep Cruiser |

The first five open with fish *or* a strong enough rod. The deepest three need real catching *and* the right boat, with no rod shortcut.

---

## A harbour to grow

Sell fish for coins, then spend them. Tap a shop sign (or the building itself) to go in.

<table>
<tr><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02h-fish-market.png" alt="The Fish Market" width="100%"><br><sub><b>Fish Market.</b> Sell your catch for coins.</sub></td><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02d-gear-shop.png" alt="The Gear Shop" width="100%"><br><sub><b>Gear Shop.</b> Seven rods: faster reeling, gentler on the line, longer casts.</sub></td></tr>
<tr><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02f-boat-workshop.png" alt="The Boat Workshop" width="100%"><br><sub><b>Boat Workshop.</b> Four boats that open the far waters and sail home faster, and four hull sizes.</sub></td><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02g-research.png" alt="The Research Journal" width="100%"><br><sub><b>Research Journal.</b> Landing fish earns points to spend on nine permanent techniques.</sub></td></tr>
</table>

- **Gear Shop:** each rod reels faster, strains the line less and casts further.
- **Boat Workshop:** four boats (they gate the far waters and sail home faster) and four hull sizes (more storage slots).
- **Research Journal:** points come from landing fish (more for hard fish, first-ever species and new aberrations). Spend them on a longer hook window, gentler line strain, quicker bites, faster reeling, tireless pursuit, better sale prices, more aberrations, a quicker sail home, and a **courier** that sends fish home from the sea.

---

## Pack your hull, sail home

<table>
<tr>
<td width="55%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02l-hull-storage.png" alt="The hull storage grid" width="100%"></td>
<td width="45%" valign="top">

Your hull is a grid, and every fish is a piece. A sardine takes one slot; a perch two or three; a swordfish six; a great white eight. Tap a fish to pick it up, tap a free spot to put it down (green means it fits), turn it, or **AUTO-PACK** the lot.

No room for a big catch? It waits on deck until you make space, sell it or let it go.

Sailing home takes longer the heavier your cargo is. A faster boat and the **Tailwind** research shorten the trip; an empty hull sails home at once.

</td>
</tr>
</table>

---

## Your aquarium

Instead of selling a fish, keep it. The aquarium is a full-screen tank where your fish swim, turn and blow bubbles from their gills; crabs crawl along the sand and the clam stays put. Tap a fish to see its weight and value.

<table>
<tr><td width="60%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02i-aquarium.png" alt="The aquarium, a Reef Tank with twelve fish swimming" width="100%"><br><sub><b>The tank.</b> Kept fish swim, wander up and down and blow bubbles. Aberrant ones glow.</sub></td><td width="40%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02k-aquarium-manage.png" alt="Managing the aquarium" width="100%"><br><sub><b>Manage & upgrade.</b> Choose what to keep, see what each fish earns, and upgrade the tank.</sub></td></tr>
</table>

| Tank | Cost | Fish | Takes species up to | Aberrant forms |
|---|---|---|---|---|
| Fish Bowl | free | 4 | difficulty 2 | no |
| Glass Tank | 500 | 8 | 3 | yes |
| Reef Tank | 2,500 | 14 | 4 | yes |
| Grand Aquarium | 10,000 | 24 | 5 (the giants too) | yes |

A fish that does not fit tells you why (*"Too big for the Glass Tank – needs the Reef Tank"*). Each upgrade also adds decor: kelp and rocks, coral, a rock arch and treasure chest, then marble ruins, a ship's wheel and glowing anemones.

**Visitor tips.** Kept fish earn coins while you play: each tips 1% of its sale value per minute, ×1.5 if aberrant, ×a bigger ticket price in grander tanks, plus up to +50% for variety. Tips wait for up to six hours; collect them on the aquarium screen. Keeping a fish costs you its sale price, and a showy, rare or aberrant one pays that back in an hour or two.

---

## A fincyclopedia of the strange

<table>
<tr><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02e-collection.png" alt="The fish collection" width="100%"><br><sub><b>The collection.</b> 41 species, locked silhouettes until you land them.</sub></td><td width="50%" valign="top"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02b-aberration-log.png" alt="The aberration log" width="100%"><br><sub><b>The aberration log.</b> 101 strange forms to find, each with its own trait.</sub></td></tr>
</table>

---

## All screenshots

<details>
<summary>Every screen, from a real playthrough (refreshed by CI on every push)</summary>

<!-- SCREENSHOTS:START -->
_Generated by CI from a real headless-Chrome playthrough on every push to `main` (see `.github/workflows/ci.yml`)._

#### Harbour and menus

<table>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/01-start.png" alt="Title screen"><br><sub>Title screen</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02-harbour.png" alt="Harbour hub"><br><sub>Harbour hub</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/03-destinations.png" alt="Choose where to fish"><br><sub>Choose where to fish</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02c-locked-destinations.png" alt="Locations unlock by fish caught or rod strength"><br><sub>Locations unlock by fish caught or rod strength</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02h-fish-market.png" alt="Fish Market"><br><sub>Fish Market</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02d-gear-shop.png" alt="Gear Shop"><br><sub>Gear Shop</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02f-boat-workshop.png" alt="Boat Workshop"><br><sub>Boat Workshop</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02l-hull-storage.png" alt="Hull storage: fit your catch into the grid"><br><sub>Hull storage: fit your catch into the grid</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02g-research.png" alt="Research Journal"><br><sub>Research Journal</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02e-collection.png" alt="Fish collection"><br><sub>Fish collection</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02b-aberration-log.png" alt="Aberration log"><br><sub>Aberration log</sub></td></tr>
</table>

#### Your aquarium

<table>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02i-aquarium.png" alt="A full-screen tank: kept fish swim, blow bubbles and earn visitor tips"><br><sub>A full-screen tank: kept fish swim, blow bubbles and earn visitor tips</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/02k-aquarium-manage.png" alt="Choose which fish to keep, see what each earns, and upgrade the tank"><br><sub>Choose which fish to keep, see what each earns, and upgrade the tank</sub></td></tr>
</table>

#### The fishing loop

<table>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/06-aiming.png" alt="Aim"><br><sub>Aim</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/07-casting.png" alt="Cast"><br><sub>Cast</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/09-bite.png" alt="Bite!"><br><sub>Bite!</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/11-fight.png" alt="Fight"><br><sub>Fight</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/12-result.png" alt="Catch result"><br><sub>Catch result</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/12b-fish-info.png" alt="Fish info"><br><sub>Fish info</sub></td></tr>
</table>

#### Locations

<table>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-stillwater.png" alt="Stillwater Lake"><br><sub>Stillwater Lake</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-driftwood.png" alt="Driftwood Bay"><br><sub>Driftwood Bay</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-mistveil.png" alt="Mistveil Marsh"><br><sub>Mistveil Marsh</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-frostbite.png" alt="Frostbite Fjord"><br><sub>Frostbite Fjord</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-jadelotus.png" alt="Jade Lantern Lagoon"><br><sub>Jade Lantern Lagoon</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-trench.png" alt="The Trench"><br><sub>The Trench</sub></td></tr>
<tr><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-cinder.png" alt="Cinder Caldera"><br><sub>Cinder Caldera</sub></td><td width="50%"><img src="https://raw.githubusercontent.com/yewmeng28/in-too-deep/screenshots/04-atlantis.png" alt="Sunken Atlantis"><br><sub>Sunken Atlantis</sub></td></tr>
</table>
<!-- SCREENSHOTS:END -->

</details>

---

## Play it on your phone

The latest `main` is deployed to GitHub Pages: **https://yewmeng28.github.io/in-too-deep/**. It is served over HTTPS, which iOS requires for the motion sensors. Open it in landscape, tap **PLAY WITH MOTION** (iOS asks for sensor permission), calibrate, and fish. On iPhone, *Share → Add to Home Screen* gives a full-screen app with its own icon. (Browsers cannot lock the orientation on iOS; turn off rotation lock if the phone will not turn.)

---

## For developers

Built with **Phaser 3 + TypeScript + Vite**, tested with **Vitest** (220 tests) and a headless-Chrome smoke test (`playwright-core`). The game rules are plain TypeScript in `src/core/` with no Phaser or DOM dependency.

```bash
npm install
npm run dev          # desktop: keyboard or touch pads, http://localhost:5173
npm run dev:https    # iPhone: open https://<mac-ip>:5173 on the same Wi-Fi (HTTPS is required for motion sensors)
npm test             # unit tests
npm run build        # production build into dist/
npm run smoke        # drive the real game in headless Chrome (needs a local Chrome; see scripts/smoke.mjs)
```

**URL switches** (handy while testing): `?fast=1` quick bites, `?seed=7` deterministic fish, `?debug=1` sensor HUD and `window.__fishing`, `?quiet=1` hides that HUD. The progression cheats `?unlockall=1` and `?coins=5000` only work in `npm run dev` and in builds made with `VITE_DEV_FLAGS=1` (the CI smoke test), never in the deployed game.

```
src/core/      game rules, no framework: state machine, casting, biting, fight, species, aberrations,
               locations, progression, research, aquarium, codex
src/scenes/    Phaser scenes: the harbour and the fishing spots
src/input/     motion sensors, touch and keyboard, merged and state-gated
src/ui/        DOM overlay: HUD, shops, collection, aquarium, title screen
src/assets/    generated pixel art (fish, scenes, harbour, backdrops)
tools/         the Python scripts that draw all of it
tests/         unit tests          scripts/   smoke test and screenshot tooling
docs/          design notes, controls, tuning and the iPhone test checklist
```

More: [`docs/PHASE2_FISHING.md`](docs/PHASE2_FISHING.md) (architecture, controls, tuning, iPhone checklist), [`docs/PHASE3_HARBOUR_AND_LOCATIONS.md`](docs/PHASE3_HARBOUR_AND_LOCATIONS.md) (harbour, locations, progression, aquarium), [`docs/ART_BIBLE.md`](docs/ART_BIBLE.md) and [`docs/ASSET_SOURCES.md`](docs/ASSET_SOURCES.md) (art direction and licences).

### Online saving

Optional accounts and cloud saves (guest play, email sign-in, sync across devices) use a shared Supabase project: the schema is in `supabase/migrations/`, the app-agnostic client in `src/cloud/`, and setup, security notes and how to add another game are in [`docs/CLOUD.md`](docs/CLOUD.md). Without Supabase settings the game just saves on the device.

### Regenerating the art

All pixel art is generated by the Python scripts in `tools/` (Python 3 and Pillow):

```bash
python3 -m pip install -r tools/requirements.txt
python3 tools/fishing/draw_fishing_assets.py    # fishing scenes, fish and aberrant sprites -> src/assets/fishing/
python3 tools/harbour/build_harbour_sheet.py    # animated harbour sheet (--style=v1 = the original buildings)
python3 tools/harbour/draw_screen_backdrops.py  # shop / menu room backdrops
python3 tools/harbour/draw_aquarium_art.py      # aquarium room + the four tank views
python3 tools/harbour/draw_voyage_art.py        # the sail-home scene: boat, waves, shore
python3 tools/harbour/draw_title_backdrop.py    # dusk title backdrop + drifting clouds
python3 tools/fish/animate_fish.py              # swim-animation strips + gill anchors (--style=v4 default; v1-v3 also kept)
python3 tools/fishing/make_title_logo.py        # title logo
python3 tools/fishing/make_coin.py              # the pixel-art coin
python3 tools/fishing/make_icons.py             # home-screen icons and the web manifest icons
```

### Deploying

Every push to `main` that passes the checks is deployed to GitHub Pages by `.github/workflows/ci.yml`. One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. The deploy builds with the Pages base path automatically (`BASE_PATH`, read by `vite.config.ts`). On a *private* repo, Pages needs a paid plan; without one the workflow skips the deploy and just uploads the build. The screenshot gallery below is regenerated by the same workflow.
