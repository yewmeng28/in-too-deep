export type FishingState =
  | 'IDLE'
  | 'AIMING'
  | 'CASTING'
  | 'WAITING_FOR_BITE'
  | 'BITE_DETECTED'
  | 'HOOKING'
  | 'FISH_FIGHT'
  | 'CAUGHT'
  | 'FISH_ESCAPED';

export type EscapeReason =
  | 'EARLY_HOOK' // hooked before the fish had properly taken the bait
  | 'MISSED_HOOK' // reaction window expired
  | 'LINE_BROKE' // tension exceeded the limit
  | 'FISH_GOT_AWAY' // fish dragged the line out to its full length
  | 'TOO_SLOW'; // fight timed out

export type HookQuality = 'EARLY' | 'LATE' | 'GOOD' | 'PERFECT';

/** Normalised player intent for one frame, merged from motion / touch / keyboard. */
export interface FishingInput {
  /** -1 (left) .. +1 (right). Aim in AIMING, counter-steer in FISH_FIGHT. */
  horizontal: number;
  /** -1 (back) .. +1 (forward). Cast power / trajectory in AIMING. */
  vertical: number;
  /** edge-triggered: begin a cast (button, key, or flick gesture) */
  castPressed: boolean;
  /** edge-triggered: set the hook (button, key, or upward flick) */
  hookPressed: boolean;
  /** held: reel the line in */
  reelHeld: boolean;
  /** edge-triggered: toggle aiming mode (optional shortcut) */
  aimToggle?: boolean;
  /** 0..1 power from a flick gesture, if one triggered the cast */
  gestureCastPower?: number;
}

export const EMPTY_INPUT: FishingInput = {
  horizontal: 0,
  vertical: 0,
  castPressed: false,
  hookPressed: false,
  reelHeld: false,
};

export interface CatchResult {
  speciesId: string;
  speciesName: string;
  weightKg: number;
  hookQuality: HookQuality;
  spriteKey: string;
  tier?: number;
  rarity?: 'COMMON' | 'UNCOMMON' | 'RARE' | 'ABERRANT';
  /** set when the catch was an aberrant sub-species */
  aberration?: { key: string; name: string; trait: string; baseSpeciesId: string };
  locationId?: string;
}

export interface AimState {
  /** -1 .. +1 across the lake */
  x: number;
  /** 0 (near) .. 1 (far) */
  power: number;
}
