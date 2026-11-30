# In Too Deep

Gyroscopic mobile fishing game.

A 2.5D fishing and expedition game for iPhone (landscape). Phase 2 delivers the first playable fishing loop
(aim → cast → wait → hook → fight → reel → catch / escape), and Phase 3 adds a pixel-art harbour hub plus eight fishing locations
(Stillwater Lake, Driftwood Bay, Mistveil Marsh, Frostbite Fjord, Jade Lantern Lagoon, The Trench, Cinder Caldera, Sunken Atlantis) with 41 species and 101 aberrant sub-species. Places unlock by catching fish or upgrading your rod (sell fish at the market, buy gear at the shop).

```bash
npm install
npm run dev          # desktop: keyboard (←/→ aim & counter, Space cast/hook, hold E reel) or touch pads
npm run dev:https    # iPhone: open https://<mac-ip>:5173 on the same Wi-Fi (HTTPS is required for motion sensors)
npm test             # unit tests
```

See [`docs/PHASE3_HARBOUR_AND_LOCATIONS.md`](docs/PHASE3_HARBOUR_AND_LOCATIONS.md) (harbour, locations, species) and
[`docs/PHASE2_FISHING.md`](docs/PHASE2_FISHING.md) for architecture, controls, tuning and the iPhone test checklist,
and [`docs/ART_BIBLE.md`](docs/ART_BIBLE.md) / [`docs/ASSET_SOURCES.md`](docs/ASSET_SOURCES.md) for art direction and asset licences.

## Play it

Every push to `main` that passes the checks is deployed to GitHub Pages: **https://yewmeng28.github.io/in-too-deep/** (HTTPS, so iPhone motion controls work).
One-time setup: repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. The deploy job (`.github/workflows/ci.yml`) builds with the Pages
base path automatically (`BASE_PATH`, read by `vite.config.ts`; locally it stays `/`). On a custom domain the base path resolves to `/`, so nothing needs changing.

## Screenshots

<!-- SCREENSHOTS:START -->
_Screenshots appear here after the first CI run on `main` (`.github/workflows/ci.yml`)._
<!-- SCREENSHOTS:END -->
