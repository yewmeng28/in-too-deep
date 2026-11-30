# Phase 2 – First playable fishing loop (Stillwater Lake)

> Later work: see [PHASE3_HARBOUR_AND_LOCATIONS.md](PHASE3_HARBOUR_AND_LOCATIONS.md) – the game now opens in a harbour hub with four locations; the lake art moved to `src/assets/fishing/scenes/stillwater-*.png` and the test count is now 117.

Status (as of Phase 2; the suite has grown since – run `npm test`): **implemented; 101 unit tests passed (vitest 3.2.7); `tsc --noEmit` clean; `vite build` succeeds.**
**Not yet verified:** (1) the game has not been *seen running* – the headless-Chrome playthrough (`npm run smoke`) crashed on launch
inside the authoring sandbox, so rendering, the Phaser scene and the DOM UI are untested at runtime; (2) nothing has been tested on a
physical iPhone. Run the checks in [iPhone acceptance checklist](#iphone-acceptance-checklist) before calling this phase done.

## Starting point (what the repo contained)

The repository had **no code at all** – no `package.json`, no Phaser, no React, no scenes – only docs, the Golden Horizon
art archive, generated art and the Python art tools. So there was no existing architecture to preserve, and a runtime had
to be chosen. Decision (minimal, conventional, no UI framework):

| Choice | Why |
|---|---|
| **Phaser 3.90** (pinned `3.90.0`) | 2D renderer for the scene. Phaser 4 is out, but 3.x is the long-lived, well-known line; pinned to avoid surprise API breaks. |
| **TypeScript** (strict) | Explicit state machine / typed inputs. |
| **Vite** | Dev server + build; `dev:https` gives the HTTPS iOS needs for motion sensors. |
| **Vitest** | Unit tests for the pure game logic. |
| **Plain DOM** for HUD/buttons/menus | Crisp text at any iPhone resolution, safe-area insets, large touch targets, permission prompts need a real DOM gesture. No React added. |

Phaser only renders (`FishingScene`). All gameplay lives in framework-free `src/core/*` so it is unit-testable.

## Art (important)

No lake art existed in the repo and the Golden Horizon pack is isometric (unsuitable for a side-on scene – see
`docs/ASSET_SOURCES.md`). Per the pixel-art direction agreed in this project, the lake scene, rod, bobber, ripples,
splash and the **Tilapia** sprite are **generated pixel art** from `tools/fishing/draw_fishing_assets.py` (same pipeline as
the harbour preview and fish sheets). They are **self-generated placeholders-quality-final art, not licensed third-party
art**, live in `src/assets/fishing/`, and can be replaced file-for-file. Nothing in the scene is drawn with CSS/SVG/Phaser
shapes except the fishing line itself (a 1-px line) and the aim-trajectory dots.

Missing / not provided: sound assets (all audio is synthesised with Web Audio), a lake-specific fish sprite sheet beyond
Tilapia, an angler character.

## Running it

```bash
npm install
npm run dev            # http://localhost:5173  (desktop: keyboard / mouse / touch pads)
npm run dev:https      # https://<your-mac-ip>:5173 – REQUIRED for motion sensors on iPhone (self-signed cert)
npm test               # unit tests (vitest)
npm run build          # type-check + production build into dist/
npm run preview        # serve dist/
npm run smoke          # headless-Chrome playthrough (needs the dev/preview server running + Google Chrome)
```

Developer URL switches: `?fast=1` (bites in 1–2 s), `?debug=1` (sensor/state HUD + `window.__fishing`), `?seed=7` (deterministic RNG).

Desktop controls: **←/→** (A/D) aim / counter-steer, **↑/↓** (W/S) cast distance, **Space** cast / hook / fish again,
**hold E** reel, **C** recalibrate motion, **Esc** pause. Touch: on-screen ◀ ▶ ▲ ▼ pads, big CAST / HOOK! / HOLD TO REEL button.

## How the loop plays

1. **Start screen** → *Play with motion* (asks iOS permission from the tap, then calibration) or *Play with touch*.
2. **IDLE** – rod ready. **AIMING** – tilt left/right to move the aim across the lake, forward/back for distance
   (rate control; a dotted arc + target ring shows where it will land). **CAST** button, Space, *or* a wrist flick (pull back, swing forward).
3. **CASTING → WAITING_FOR_BITE** – line flies out, splash + ripple, random 4–12 s wait with 1–3 subtle bobber twitches.
4. **BITE_DETECTED** – bobber dives, splash, audio cue, big **HOOK!** prompt with a 1.5 s shrinking window.
5. **HOOKING** – `<0.12 s` after the bite = *early* (fish escapes), `≤0.65 s` = **PERFECT** (fish starts closer, more tired, lower tension),
   `≤1.5 s` = **GOOD**, later = missed (fish escapes). Press HOOK / Space / flick the phone up.
6. **FISH_FIGHT** – three gauges (line tension with green safe band, fish stamina, distance), plus a "pull meter" showing where the
   fish pulls (red dot) vs how you tilt (white dot). Tilt **against** the pull, **hold REEL**, release when the line turns amber/red.
7. **CAUGHT** (fish shown, species, random weight, session count) or **FISH_ESCAPED** (line snapped / fish ran off / too slow /
   early / missed hook) → **FISH AGAIN**.

## Architecture

```
src/core/            framework-free, deterministic, unit-tested game logic
  fishingTypes.ts      FishingState, FishingInput, EscapeReason, HookQuality, CatchResult
  FishingStateMachine  explicit transition table + enter/exit listeners; invalid transitions throw
  CastingSystem        aim (rate control), cast resolution (flick power)
  BitingSystem         random bite delay, hint schedule
  HookingSystem        early / perfect / good / late classification + reaction window
  FishFightSystem      tension / fishStamina / fishDistance simulation, line break, escape, catch
  FishBehaviour        data-driven movement phases: calm / dart / telegraph / burst / exhausted
  fishData.ts          species definitions (Tilapia); add a species = add an object
  FishingSession       drives the systems from the state machine; events + snapshot for the renderer/UI
src/input/
  motionMath.ts        orientation → screen-frame tilt (any screen angle, no gimbal lock)
  MotionProcessor      pure sensor processing: smoothing, dead-zone, sensitivity, calibration, cast/hook gestures
  MotionController     browser adapter: iOS permission flow, listeners, screen angle, background reset
  TouchController / KeyboardController / InputManager   fallbacks + merging + state-gated gestures
src/scenes/FishingScene.ts   Phaser: parallax lake, rod (2-piece, flexes), line, bobber, fish, ripples/splashes
src/ui/              DOM HUD, touch pads, prompts, result card, calibration, settings, pause, rotate overlay
src/audio/AudioFx.ts synthesised Web Audio cues (no vibration; works after the first tap)
src/GameApp.ts       composition root: input → session → scene/UI each frame
tests/               vitest suites (state machine, biting, hooking, fight, session, motion, controller, input manager)
tools/fishing/       pixel-art asset generator for the lake scene + Tilapia
```

### Motion controls – how the axes are handled

* iOS reports `deviceorientation` Euler angles relative to the *portrait* device frame, and an upright landscape phone sits at
  `gamma ≈ ±90°` (gimbal lock). So raw `beta/gamma` are **not used**. We compute gravity's "up" vector in the device frame
  (`(-sinγ·cosβ, sinβ, cosγ·cosβ)`), rotate it into **screen axes** using `screen.orientation.angle` (fallback `window.orientation`;
  0 / 90 / 180 / 270 all handled, re-read on rotation), and derive **roll** (tilt left/right, steering-wheel style) and
  **pitch** (top edge forward/back). Results are relative to the calibrated neutral pose.
* Smoothing: exponential low-pass (τ = 70 ms), dead-zone 2.5°, full scale ±26° roll / ±22° pitch × sensitivity (0.5–2×).
* Cast flick: `rotationRate` about the screen's horizontal axis — backswing (> 70°/s) then forward swing (> 130°/s) within
  0.8 s → cast, power from the forward peak, 1.4 s cooldown. Hook flick: sharp backward wrist tip (> 170°/s) or upward linear
  acceleration (> 7 m/s²), 0.8 s cooldown. Gestures are **state-gated** in `InputManager` (a stray flick can't reel in a waiting line).
* Calibration (start, ⚙ → Recalibrate, pause menu, key **C**): hold landscape → record neutral → confirm left/right and
  forward/back, with one-tap "flip axis" buttons if a direction is reversed on a given device.
* Permission is requested only from a tap (`startMotion` / ⚙ → Enable motion). Denied / unsupported / no-data (desktop) all fall
  back to touch + keyboard; nothing ever blocks play.
* Backgrounding the tab or rotating the screen resets the processor (and pauses the game); an explicit calibration survives,
  an automatic baseline is re-taken on the first fresh sample.

### Tuning knobs (all data, no code changes needed)

| What | Where |
|---|---|
| Bite delay 4–12 s, hint count | `DEFAULT_BITE` in `core/BitingSystem.ts` |
| Hook windows (0.12 / 0.65 / 1.5 s) | `DEFAULT_HOOK` in `core/HookingSystem.ts` |
| Tension/stamina/reel/drain rates, safe band 25–70, break grace | `DEFAULT_FIGHT` in `core/FishFightSystem.ts` |
| Fish strength, stamina, weight range, behaviour mix | `core/fishData.ts` (`TILAPIA`) |
| Motion ranges, dead-zone, gesture thresholds | `DEFAULT_MOTION` in `input/MotionProcessor.ts` |


## Test results

| Check | Result |
|---|---|
| `npm test` (vitest 3.2.7) | 8 files, **101 tests passed** – state machine (valid/invalid transitions), biting, hooking (early/late/good/perfect), fight (tension up/down, line break, stamina, retrieval, escape, timeout), full session loop, motion maths/calibration/gestures (simulated sensors, landscape 90°/270°), MotionController (permission granted/denied/unsupported/no-data, background reset), input merging + gesture gating |
| `npm run typecheck` | clean |
| `npm run build` | OK (`dist/`, ~1.5 MB JS, mostly Phaser) |
| `npm run smoke` (headless Chrome, touch + keyboard playthrough, portrait overlay) | **not run** – Chrome aborted at launch in the sandbox. Run it yourself: `VITE_DEV_FLAGS=1 npm run build && npm run preview` then `SMOKE_URL=http://localhost:4173 npm run smoke` |
| Physical iPhone | **not tested** |

## iPhone acceptance checklist

Run `npm run dev:https`, open `https://<mac-ip>:5173/?debug=1` in Safari on the same Wi-Fi (accept the self-signed certificate), then:

1. Tap **PLAY WITH MOTION** → iOS "Motion & Orientation Access" prompt appears; Allow. (Deny → toast + touch controls still work.)
2. Calibration: hold landscape → *I'm ready* → keep still 1.6 s → tilt left/right → tilt forward/back. Each bar must move the way you tilt;
   if reversed use *flip*. Check in **both** landscape directions (rotate the phone 180°) – the debug HUD shows the screen angle.
3. Aim: tilt right → aim ring moves right; tilt forward → ring moves farther. Neutral pose holds the aim still.
4. Cast with the button, then with the wrist flick (pull back slightly, swing forward). No accidental double casts.
5. Wait for a bite; flick up (or tap HOOK!) inside the 1.5 s window; confirm early/late both fail.
6. Fight: fish pull meter vs your tilt – tilt *against* the red dot; hold REEL; watch tension. Confirm the line can snap and the fish can be landed.
7. FISH AGAIN works; backgrounding Safari and returning pauses the game and re-baselines; rotating to portrait shows the rotate overlay.
8. Responsiveness: no frame hitching during the fight; buttons not covered by the notch / home indicator (safe-area insets).
9. Sound: first tap unlocks audio (iOS silent switch mutes Web Audio).
For fullscreen without Safari chrome: Share → Add to Home Screen (meta tags are set).

## Known limitations

* Not verified on device or in a running browser (see above). Motion thresholds (flick speeds, ±26°/±22° ranges) are educated defaults from
  the maths, not tuned on hardware – expect to adjust `DEFAULT_MOTION`.
* Screen-angle sign convention (`screen.orientation.angle` 90 = device top to the left) is assumed per spec; the flip buttons exist because iOS has historically differed.
* `screen.orientation.lock` is unsupported in iOS Safari – portrait just shows the rotate overlay.
* One species (Tilapia); the fish sprite, lake scene, rod, bobber and effects are generated pixel art (see Art); all sound is synthesised.
* Caught fish live in session memory only (no storage/selling – out of scope).
* Bundle is ~1.5 MB because the whole of Phaser is included.
