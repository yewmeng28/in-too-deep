/**
 * The aquarium: instead of selling a fish you can keep it in a tank. Bigger tanks hold more fish and accept rarer ones - a tank has a
 * capacity, a highest species tier it can house, and whether it can keep aberrant forms at all. Pure rules; Progress stores the fish.
 */
import { ABERRATIONS, aberrationKey } from './aberrations';
import { SPECIES } from './fishData';

export interface TankLevel {
  level: number;
  name: string;
  /** how many fish it holds */
  capacity: number;
  /** the hardest species it can house (a species' tier 1..5; an aberrant form counts as its base species) */
  maxTier: number;
  /** can it keep aberrant sub-species? */
  aberrant: boolean;
  cost: number;
  blurb: string;
}

export const TANKS: readonly TankLevel[] = [
  { level: 1, name: 'Fish Bowl', capacity: 4, maxTier: 2, aberrant: false, cost: 0, blurb: 'A glass bowl on the counter: a few small, ordinary fish.' },
  { level: 2, name: 'Glass Tank', capacity: 8, maxTier: 3, aberrant: true, cost: 500, blurb: 'A proper tank. Bigger fish, and the first aberrant forms.' },
  { level: 3, name: 'Reef Tank', capacity: 14, maxTier: 4, aberrant: true, cost: 2500, blurb: 'Heated, filtered and planted: room for rare, showy fish.' },
  { level: 4, name: 'Grand Aquarium', capacity: 24, maxTier: 5, aberrant: true, cost: 10000, blurb: 'A show tank for anything the sea can offer, even the giants.' },
];
export const MAX_TANK = TANKS.length;
export const tankOf = (level: number): TankLevel => TANKS[Math.min(MAX_TANK, Math.max(1, Math.round(level))) - 1];

/** What a stored fish is, worked out from its sprite key ('fish-tilapia' or aberrant 'fish-ab-sardine-hollow'), so older saves work too. */
export type Motion = 'swim' | 'pulse' | 'scuttle' | 'flap' | 'sway' | 'still';

/** How each species moves in its animation strip. Must mirror KIND in tools/fish/animate_fish.py (everything else swims). */
const MOTION: Record<string, Motion> = {
  jellyfish: 'pulse', octopus: 'pulse', nautilus: 'pulse',
  'hermit-crab': 'scuttle', 'cinder-crab': 'scuttle',
  stingray: 'flap', 'obsidian-ray': 'flap', 'sea-turtle': 'flap',
  seahorse: 'sway', 'leafy-sea-dragon': 'sway',
  'pearl-clam': 'still',
};
export const motionOf = (speciesId: string): Motion => MOTION[speciesId] ?? 'swim';
/** Which creatures breathe through gills and so let out the odd bubble: fish, rays and seahorses - not jellyfish, crabs, the turtle or the clam. */
export const hasGills = (speciesId: string): boolean => {
  const m = motionOf(speciesId);
  return (m === 'swim' || m === 'sway' || speciesId === 'stingray' || speciesId === 'obsidian-ray') && speciesId !== 'sea-turtle';
};

export interface FishKind {
  speciesId: string;
  tier: number;
  aberrant: boolean;
  /** on-screen size multiplier from the species data (tilapia 0.75) */
  sizeScale: number;
  motion: Motion;
  /** does it blow the odd bubble out near its gills? */
  gills: boolean;
}

export function describeFish(spriteKey: string): FishKind | null {
  if (spriteKey.startsWith('fish-ab-')) {
    const key = spriteKey.slice('fish-ab-'.length);
    const ab = ABERRATIONS.find((a) => aberrationKey(a) === key);
    const base = ab ? SPECIES[ab.speciesId] : undefined;
    return base ? { speciesId: base.id, tier: base.tier, aberrant: true, sizeScale: base.sizeScale, motion: motionOf(base.id), gills: hasGills(base.id) } : null;
  }
  const sp = SPECIES[spriteKey.replace(/^fish-/, '')];
  return sp ? { speciesId: sp.id, tier: sp.tier, aberrant: false, sizeScale: sp.sizeScale, motion: motionOf(sp.id), gills: hasGills(sp.id) } : null;
}

export type TankCheck = { ok: true } | { ok: false; reason: string };

/** The first tank level that could house this fish (ignoring how full it is), or null if the sprite is unknown. */
export function minTankFor(spriteKey: string): TankLevel | null {
  const kind = describeFish(spriteKey);
  if (!kind) return null;
  return TANKS.find((t) => kind.tier <= t.maxTier && (!kind.aberrant || t.aberrant)) ?? null;
}

/** Can this tank take this fish right now? `count` = how many fish are already in it. */
export function tankCheck(tank: TankLevel, spriteKey: string, count: number): TankCheck {
  const kind = describeFish(spriteKey);
  if (!kind) return { ok: false, reason: 'This fish cannot live in a tank.' };
  const need = minTankFor(spriteKey);
  if (kind.aberrant && !tank.aberrant) return { ok: false, reason: `Aberrant fish need the ${TANKS.find((t) => t.aberrant)!.name} or better.` };
  if (kind.tier > tank.maxTier) return { ok: false, reason: `Too big for the ${tank.name}${need ? ` – needs the ${need.name}` : ''}.` };
  if (count >= tank.capacity) return { ok: false, reason: `The ${tank.name} is full (${tank.capacity} fish).` };
  return { ok: true };
}

/** Where and how a fish swims in the tank screen. Stable for a given fish id, so adding or removing a fish never reshuffles the rest. */
export interface SwimLane {
  /** distance from the top, % of the screen (always on screen, above the sand) */
  top: number;
  /** seconds for one crossing */
  dur: number;
  /** animation-delay in seconds: 0 or negative, so the fish starts part-way across (never invalid) */
  delay: number;
  /** sprite width, % of the screen */
  width: number;
  /** seconds for one full swim cycle (6 frames): fast swimmers beat quickly, slow ones lazily, big fish a little slower still */
  cycle: number;
  /** animation-delay for the frame strip, seconds (0 or negative, within one cycle): fish do not all flick their tails in step */
  frameDelay: number;
}

export function swimLane(id: string, sizeScale: number): SwimLane {
  let h = 7;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  // mix the bits so ids that differ only in their last character still get very different lanes
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  const dur = 16 + (h % 20);
  // swim speed = 1 / dur: the quickest crossings (16 s) beat in 0.5 s, the slowest (36 s) in 1.1 s; size slows the beat a little
  const speed = (36 - dur) / 20;
  const cycle = Math.round((1.1 - 0.6 * speed) * (0.9 + 0.2 * Math.min(2, Math.max(0.5, sizeScale))) * 100) / 100;
  // >>> (unsigned) matters: a signed >> goes negative for half of all ids, which put fish off-screen and made the delay invalid CSS
  return {
    top: 5 + ((h >>> 4) % 52),
    dur,
    delay: -((h >>> 9) % dur),
    width: Math.min(24, Math.max(6, 7 + sizeScale * 9)),
    cycle,
    frameDelay: -(((h >>> 13) % 1000) / 1000) * cycle,
  };
}
