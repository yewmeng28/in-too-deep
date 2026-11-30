/** Fishing scenes are authored at 480x270 and harbour at 320x180; the canvas is 960x540 so both
 * scale by a whole number (2x / 3x) and pixels stay square. */
export const CANVAS_W = 960;
export const CANVAS_H = 540;
export const GAME_W = 480;
export const GAME_H = 270;
export const FISH_ZOOM = 2;
export const HARBOUR_W = 320;
export const HARBOUR_H = 180;
export const HARBOUR_ZOOM = 3;
export const HORIZON_Y = 124;

/** Query-string developer switches, e.g. /?fast=1&debug=1 */
export interface DevFlags {
  /** shorten the bite delay so testing is quick */
  fast: boolean;
  /** show the sensor debug HUD and expose window.__fishing */
  debug: boolean;
  /** seed for deterministic RNG (testing) */
  seed: number | null;
  /** open every location (testing) */
  unlockAll: boolean;
  /** grant this many coins on start (testing) */
  coins: number;
}

export function readDevFlags(search: string = typeof location === 'undefined' ? '' : location.search): DevFlags {
  const q = new URLSearchParams(search);
  const seed = q.get('seed');
  const coins = Number(q.get('coins'));
  return { fast: q.has('fast'), debug: q.has('debug'), unlockAll: q.has('unlockall'), coins: Number.isFinite(coins) && coins > 0 ? Math.floor(coins) : 0, seed: seed !== null && seed !== '' && !Number.isNaN(Number(seed)) ? Number(seed) : null };
}
