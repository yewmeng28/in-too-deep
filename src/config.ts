/** Fishing scenes are authored at 480x270 and harbour at 320x180; the canvas is 960x540 so both
 * scale by a whole number (2x / 3x) and pixels stay square. */
export const CANVAS_W = 960;
export const CANVAS_H = 540;
export const GAME_W = 480;
export const GAME_H = 270;
export const FISH_ZOOM = 2;
export const HARBOUR_W = 320;
export const HARBOUR_H = 180;
/** The harbour sheet frames are 400 wide: the 320 px hotspot space plus HARBOUR_PAD px of extra scene on each side, which on a
 * wide phone screen fills the area under the notch / rounded corners. Hotspots stay in the 320 px space (sprite drawn at x = -PAD). */
export const HARBOUR_PAD = 40;
export const HARBOUR_SHEET_W = HARBOUR_W + 2 * HARBOUR_PAD;
export const HARBOUR_BG = '#0b1c30';

/**
 * Fishing-scene camera for a view of viewW x viewH: fit the scene's full WIDTH (so a wide phone screen is filled edge to edge, not
 * letterboxed) and keep the bottom of the scene (dock, rod, water) in view, trimming empty sky off the top instead.
 */
export function fishingView(viewW: number, viewH: number, worldW = GAME_W, worldH = GAME_H): { zoom: number; centerY: number } {
  if (!(viewW > 0) || !(viewH > 0)) return { zoom: 1, centerY: worldH / 2 };
  const zoom = viewW / worldW;
  const visH = viewH / zoom;
  // the bottom 14 px (the jetty's underside) is the least important, so give them up too and keep more of the sky (moon, sun)
  const bottom = worldH - 14;
  return { zoom, centerY: visH <= bottom ? bottom - visH / 2 : worldH / 2 };
}

/** Camera zoom that keeps the whole core area (coreW x coreH world px) visible in a view of viewW x viewH CSS px. */
export function fitZoom(viewW: number, viewH: number, coreW: number, coreH: number): number {
  if (!(viewW > 0) || !(viewH > 0)) return 1;
  return Math.min(viewW / coreW, viewH / coreH);
}
export const HORIZON_Y = 124;

/** Query-string developer switches, e.g. /?fast=1&debug=1 */
export interface DevFlags {
  /** shorten the bite delay so testing is quick */
  fast: boolean;
  /** show the sensor debug HUD and expose window.__fishing */
  debug: boolean;
  /** with ?debug: keep window.__fishing but hide the debug HUD (used for clean screenshots) */
  quiet: boolean;
  /** seed for deterministic RNG (testing) */
  seed: number | null;
  /** open every location (testing) */
  unlockAll: boolean;
  /** grant this many coins on start (testing) */
  coins: number;
}

/**
 * Progression cheats (?unlockall, ?coins=N) work in `npm run dev` and in builds made with VITE_DEV_FLAGS=1 (the CI smoke test),
 * but NOT in the production build that is deployed, so the live game cannot be unlocked from the URL.
 * (?debug, ?fast and ?seed stay available everywhere: they help with on-device testing and are not progression cheats.)
 */
export const cheatsAllowed = (): boolean => !!(import.meta.env.DEV || import.meta.env.VITE_DEV_FLAGS);

export function readDevFlags(search: string = typeof location === 'undefined' ? '' : location.search, allowCheats: boolean = cheatsAllowed()): DevFlags {
  const q = new URLSearchParams(search);
  const seed = q.get('seed');
  const coins = Number(q.get('coins'));
  return { fast: q.has('fast'), debug: q.has('debug'), quiet: q.has('quiet'), unlockAll: allowCheats && q.has('unlockall'), coins: allowCheats && Number.isFinite(coins) && coins > 0 ? Math.floor(coins) : 0, seed: seed !== null && seed !== '' && !Number.isNaN(Number(seed)) ? Number(seed) : null };
}
