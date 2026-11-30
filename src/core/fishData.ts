import type { FishBehaviourConfig } from './FishBehaviour';

export interface FishSpecies {
  id: string;
  name: string;
  /** kg, inclusive range for the random weight roll */
  weightRangeKg: [number, number];
  spriteKey: string;
  /** 1 (beginner) .. 5 (very hard) – informational, drives the UI hint */
  tier: 1 | 2 | 3 | 4 | 5;
  /** starting stamina (0..100 scale) */
  stamina: number;
  /** how hard the fish pulls the line (tension per second at full unopposed pull) */
  pullStrength: number;
  /** how strongly the fish resists reeling while it still has stamina (0..1) */
  reelResistance: number;
  /** <1 = tires more slowly (a longer fight) */
  staminaDrainMult: number;
  /** overrides the global fight time limit for big fish */
  maxFightTime?: number;
  /** on-screen size multiplier for the sprite */
  sizeScale: number;
  behaviour: FishBehaviourConfig;
  /** set on the effective species of an aberrant catch */
  aberration?: { id: string; baseSpeciesId: string; trait: string; aura: number; name: string };
}

/** Beginner-friendly baseline: short lateral movements with the odd small burst. */
const BASE: FishBehaviourConfig = {
  calmDuration: [0.8, 1.8],
  calmPull: [0.1, 0.3],
  dartDuration: [0.5, 1.0],
  dartPull: [0.4, 0.65],
  dartChance: 0.55,
  burstChance: 0.12,
  burstTelegraph: 0.45,
  burstDuration: 0.55,
  burstPull: 0.9,
  burstPush: 16,
};
const b = (o: Partial<FishBehaviourConfig>): FishBehaviourConfig => ({ ...BASE, ...o });

/** movement styles */
const DRIFTER = b({});
const DARTER = b({ calmDuration: [0.4, 1.0], calmPull: [0.15, 0.4], dartDuration: [0.4, 0.8], dartPull: [0.5, 0.8], dartChance: 0.7, burstChance: 0.08, burstTelegraph: 0.4, burstDuration: 0.45, burstPush: 12 });
const BRUISER = b({ calmDuration: [1.2, 2.5], calmPull: [0.2, 0.4], dartDuration: [0.8, 1.4], dartPull: [0.45, 0.7], dartChance: 0.5, burstChance: 0.14, burstTelegraph: 0.5, burstDuration: 0.65, burstPull: 0.95, burstPush: 14 });
const RUNNER = b({ calmDuration: [0.5, 1.2], calmPull: [0.2, 0.5], dartDuration: [0.4, 0.8], dartPull: [0.5, 0.85], dartChance: 0.5, burstChance: 0.22, burstTelegraph: 0.38, burstDuration: 0.55, burstPull: 1, burstPush: 16 });
const FLAT = b({ calmDuration: [1.5, 3], calmPull: [0.05, 0.2], dartDuration: [0.6, 1.0], dartPull: [0.3, 0.5], dartChance: 0.35, burstChance: 0.06, burstTelegraph: 0.5, burstDuration: 0.5, burstPush: 10 });
const ERRATIC = b({ calmDuration: [0.3, 0.8], calmPull: [0.15, 0.35], dartDuration: [0.3, 0.6], dartPull: [0.4, 0.75], dartChance: 0.8, burstChance: 0.08, burstTelegraph: 0.4, burstDuration: 0.45, burstPush: 12 });
const HEAVY = b({ calmDuration: [0.9, 1.8], calmPull: [0.25, 0.45], dartDuration: [0.7, 1.2], dartPull: [0.5, 0.8], dartChance: 0.5, burstChance: 0.18, burstTelegraph: 0.5, burstDuration: 0.6, burstPull: 1, burstPush: 15 });

/** harder variants for the higher tiers: more frequent / longer bursts that drag the line out */
const BRUISER_T3 = b({ ...BRUISER, burstChance: 0.2, burstPush: 18 });
const ERRATIC_T3 = b({ ...ERRATIC, burstChance: 0.12, burstPush: 15, dartPull: [0.45, 0.8] });
const RUNNER_T4 = b({ ...RUNNER, burstChance: 0.3, burstPush: 22, dartPull: [0.55, 0.9] });
const ERRATIC_T4 = b({ ...ERRATIC, burstChance: 0.16, burstPush: 18, dartPull: [0.5, 0.85], calmPull: [0.2, 0.4] });
const HEAVY_T4 = b({ ...HEAVY, burstChance: 0.24, burstPush: 20 });
const HEAVY_T5 = b({ ...HEAVY, burstChance: 0.3, burstPush: 26, calmPull: [0.3, 0.5], dartPull: [0.6, 0.9] });

/** slow, heavy things that barely move but are very hard to lift */
const SLUGGISH = b({ calmDuration: [1.8, 3.2], calmPull: [0.3, 0.5], dartDuration: [0.8, 1.3], dartPull: [0.45, 0.7], dartChance: 0.3, burstChance: 0.1, burstTelegraph: 0.55, burstDuration: 0.7, burstPull: 1, burstPush: 20 });
const FEINTER = b({ ...HEAVY_T5, burstTelegraph: 0.3, dartChance: 0.6 });
/** end-game: frequent long runs, hard darts and little warning */
const ENDGAME = b({ ...HEAVY_T5, burstChance: 0.34, burstPush: 30, calmPull: [0.35, 0.55], dartPull: [0.65, 0.95], burstTelegraph: 0.3 });
const SIREN = b({ ...ERRATIC_T4, burstChance: 0.24, burstPush: 24, dartChance: 0.8, burstTelegraph: 0.3 });
const STILL = b({ calmDuration: [2.5, 4.5], calmPull: [0.15, 0.3], dartDuration: [0.6, 1.0], dartPull: [0.3, 0.5], dartChance: 0.2, burstChance: 0.06, burstTelegraph: 0.6, burstDuration: 0.6, burstPush: 14 });

const sp = (s: Omit<FishSpecies, 'spriteKey'>): FishSpecies => ({ ...s, spriteKey: `fish-${s.id}` });

export const TILAPIA = sp({ id: 'tilapia', name: 'Tilapia', weightRangeKg: [0.4, 2.2], tier: 1, stamina: 100, pullStrength: 34, reelResistance: 0.45, staminaDrainMult: 1, sizeScale: 0.75, behaviour: DRIFTER });

const ALL: FishSpecies[] = [
  TILAPIA,
  sp({ id: 'perch', name: 'Perch', weightRangeKg: [0.2, 1.5], tier: 1, stamina: 100, pullStrength: 40, reelResistance: 0.5, staminaDrainMult: 1, sizeScale: 0.75, behaviour: DARTER }),
  sp({ id: 'sardine', name: 'Sardine', weightRangeKg: [0.05, 0.2], tier: 1, stamina: 90, pullStrength: 28, reelResistance: 0.3, staminaDrainMult: 1.1, sizeScale: 0.6, behaviour: DARTER }),
  sp({ id: 'koi', name: 'Koi', weightRangeKg: [1, 6], tier: 2, stamina: 100, pullStrength: 54, reelResistance: 0.6, staminaDrainMult: 0.85, sizeScale: 0.85, behaviour: DRIFTER }),
  sp({ id: 'mackerel', name: 'Mackerel', weightRangeKg: [0.3, 2.5], tier: 2, stamina: 100, pullStrength: 52, reelResistance: 0.6, staminaDrainMult: 0.9, sizeScale: 0.85, behaviour: RUNNER }),
  sp({ id: 'flounder', name: 'Flounder', weightRangeKg: [0.5, 4], tier: 2, stamina: 100, pullStrength: 44, reelResistance: 0.62, staminaDrainMult: 0.9, sizeScale: 0.85, behaviour: FLAT }),
  sp({ id: 'pufferfish', name: 'Pufferfish', weightRangeKg: [0.3, 1.5], tier: 2, stamina: 100, pullStrength: 50, reelResistance: 0.55, staminaDrainMult: 1, sizeScale: 0.7, behaviour: ERRATIC }),
  sp({ id: 'hermit-crab', name: 'Hermit Crab', weightRangeKg: [0.1, 1.2], tier: 2, stamina: 100, pullStrength: 46, reelResistance: 0.62, staminaDrainMult: 0.9, sizeScale: 0.8, behaviour: FLAT }),
  sp({ id: 'seahorse', name: 'Seahorse', weightRangeKg: [0.01, 0.08], tier: 2, stamina: 80, pullStrength: 36, reelResistance: 0.35, staminaDrainMult: 1.1, sizeScale: 0.55, behaviour: ERRATIC }),
  sp({ id: 'catfish', name: 'Catfish', weightRangeKg: [1, 9], tier: 3, stamina: 100, pullStrength: 68, reelResistance: 0.72, staminaDrainMult: 0.7, sizeScale: 0.95, behaviour: BRUISER_T3 }),
  sp({ id: 'eel', name: 'Eel', weightRangeKg: [0.5, 3], tier: 3, stamina: 100, pullStrength: 62, reelResistance: 0.6, staminaDrainMult: 1, sizeScale: 0.8, behaviour: ERRATIC_T3 }),
  sp({ id: 'sea-turtle', name: 'Sea Turtle', weightRangeKg: [30, 110], tier: 3, stamina: 100, pullStrength: 70, reelResistance: 0.75, staminaDrainMult: 0.7, maxFightTime: 75, sizeScale: 0.95, behaviour: FLAT }),
  sp({ id: 'anglerfish', name: 'Anglerfish', weightRangeKg: [5, 30], tier: 3, stamina: 100, pullStrength: 70, reelResistance: 0.72, staminaDrainMult: 0.7, maxFightTime: 70, sizeScale: 0.95, behaviour: BRUISER_T3 }),
  sp({ id: 'jellyfish', name: 'Jellyfish', weightRangeKg: [0.5, 6], tier: 3, stamina: 100, pullStrength: 58, reelResistance: 0.5, staminaDrainMult: 1, sizeScale: 0.8, behaviour: ERRATIC_T3 }),
  sp({ id: 'swordfish', name: 'Swordfish', weightRangeKg: [25, 90], tier: 4, stamina: 100, pullStrength: 92, reelResistance: 0.75, staminaDrainMult: 0.65, maxFightTime: 80, sizeScale: 1.1, behaviour: RUNNER_T4 }),
  sp({ id: 'octopus', name: 'Octopus', weightRangeKg: [3, 25], tier: 4, stamina: 100, pullStrength: 84, reelResistance: 0.7, staminaDrainMult: 0.7, maxFightTime: 70, sizeScale: 0.95, behaviour: ERRATIC_T4 }),
  sp({ id: 'stingray', name: 'Stingray', weightRangeKg: [8, 60], tier: 4, stamina: 100, pullStrength: 88, reelResistance: 0.78, staminaDrainMult: 0.65, maxFightTime: 80, sizeScale: 1.0, behaviour: HEAVY_T4 }),
  sp({ id: 'hammerhead', name: 'Hammerhead Shark', weightRangeKg: [40, 180], tier: 5, stamina: 100, pullStrength: 112, reelResistance: 0.78, staminaDrainMult: 0.6, maxFightTime: 90, sizeScale: 1.15, behaviour: HEAVY_T5 }),
  sp({ id: 'great-white', name: 'Great White Shark', weightRangeKg: [150, 500], tier: 5, stamina: 100, pullStrength: 130, reelResistance: 0.82, staminaDrainMult: 0.55, maxFightTime: 90, sizeScale: 1.2, behaviour: HEAVY_T5 }),

  // ================= mid / late / end-game regions =================
  // ---- Frostbite Fjord (cold)
  sp({ id: 'arctic-char', name: 'Arctic Char', weightRangeKg: [0.5, 6], tier: 3, stamina: 100, pullStrength: 56, reelResistance: 0.62, staminaDrainMult: 0.8, sizeScale: 0.85, behaviour: RUNNER }),
  sp({ id: 'cod', name: 'Cod', weightRangeKg: [2, 40], tier: 3, stamina: 100, pullStrength: 60, reelResistance: 0.68, staminaDrainMult: 0.75, maxFightTime: 75, sizeScale: 0.95, behaviour: BRUISER_T3 }),
  sp({ id: 'icefish', name: 'Icefish', weightRangeKg: [0.2, 1.5], tier: 3, stamina: 85, pullStrength: 46, reelResistance: 0.5, staminaDrainMult: 1, sizeScale: 0.8, behaviour: ERRATIC_T3 }),
  sp({ id: 'wolffish', name: 'Wolffish', weightRangeKg: [5, 25], tier: 4, stamina: 100, pullStrength: 80, reelResistance: 0.7, staminaDrainMult: 0.75, maxFightTime: 80, sizeScale: 0.95, behaviour: BRUISER_T3 }),
  sp({ id: 'narwhal', name: 'Narwhal', weightRangeKg: [800, 1600], tier: 5, stamina: 100, pullStrength: 118, reelResistance: 0.76, staminaDrainMult: 0.65, maxFightTime: 95, sizeScale: 1.2, behaviour: HEAVY_T5 }),
  sp({ id: 'greenland-shark', name: 'Greenland Shark', weightRangeKg: [300, 1000], tier: 5, stamina: 100, pullStrength: 96, reelResistance: 0.8, staminaDrainMult: 0.6, maxFightTime: 100, sizeScale: 1.2, behaviour: SLUGGISH }),
  // ---- Jade Lantern Lagoon (oriental)
  sp({ id: 'goldfish', name: 'Goldfish', weightRangeKg: [0.05, 0.6], tier: 2, stamina: 100, pullStrength: 40, reelResistance: 0.45, staminaDrainMult: 1, sizeScale: 0.7, behaviour: DARTER }),
  sp({ id: 'carp', name: 'Carp', weightRangeKg: [2, 25], tier: 3, stamina: 100, pullStrength: 58, reelResistance: 0.66, staminaDrainMult: 0.8, maxFightTime: 70, sizeScale: 0.9, behaviour: BRUISER }),
  sp({ id: 'arowana', name: 'Arowana', weightRangeKg: [1, 8], tier: 4, stamina: 100, pullStrength: 84, reelResistance: 0.65, staminaDrainMult: 0.8, maxFightTime: 80, sizeScale: 0.95, behaviour: RUNNER_T4 }),
  sp({ id: 'dragon-carp', name: 'Dragon Carp', weightRangeKg: [20, 90], tier: 5, stamina: 100, pullStrength: 112, reelResistance: 0.76, staminaDrainMult: 0.65, maxFightTime: 95, sizeScale: 1.1, behaviour: FEINTER }),
  // ---- Cinder Caldera (volcanic)
  sp({ id: 'cinder-crab', name: 'Cinder Crab', weightRangeKg: [5, 40], tier: 4, stamina: 100, pullStrength: 84, reelResistance: 0.74, staminaDrainMult: 0.7, maxFightTime: 85, sizeScale: 0.95, behaviour: STILL }),
  sp({ id: 'fire-eel', name: 'Fire Eel', weightRangeKg: [2, 14], tier: 4, stamina: 100, pullStrength: 88, reelResistance: 0.62, staminaDrainMult: 0.8, maxFightTime: 80, sizeScale: 0.85, behaviour: ERRATIC_T4 }),
  sp({ id: 'lava-salamander', name: 'Lava Salamander', weightRangeKg: [1, 10], tier: 4, stamina: 100, pullStrength: 82, reelResistance: 0.68, staminaDrainMult: 0.8, sizeScale: 0.85, behaviour: ERRATIC_T3 }),
  sp({ id: 'pyre-puffer', name: 'Pyre Puffer', weightRangeKg: [1, 6], tier: 4, stamina: 100, pullStrength: 90, reelResistance: 0.6, staminaDrainMult: 0.85, sizeScale: 0.8, behaviour: ERRATIC_T4 }),
  sp({ id: 'obsidian-ray', name: 'Obsidian Ray', weightRangeKg: [40, 200], tier: 5, stamina: 100, pullStrength: 120, reelResistance: 0.78, staminaDrainMult: 0.62, maxFightTime: 95, sizeScale: 1.1, behaviour: HEAVY_T5 }),
  sp({ id: 'magma-serpent', name: 'Magma Serpent', weightRangeKg: [300, 900], tier: 5, stamina: 100, pullStrength: 128, reelResistance: 0.8, staminaDrainMult: 0.58, maxFightTime: 100, sizeScale: 1.25, behaviour: ENDGAME }),
  // ---- Sunken Atlantis (end game)
  sp({ id: 'royal-angelfish', name: 'Royal Angelfish', weightRangeKg: [0.5, 4], tier: 4, stamina: 100, pullStrength: 96, reelResistance: 0.62, staminaDrainMult: 0.8, sizeScale: 0.8, behaviour: ERRATIC_T4 }),
  sp({ id: 'nautilus', name: 'Nautilus', weightRangeKg: [1, 8], tier: 4, stamina: 100, pullStrength: 86, reelResistance: 0.74, staminaDrainMult: 0.7, maxFightTime: 80, sizeScale: 0.85, behaviour: STILL }),
  sp({ id: 'pearl-clam', name: 'Pearl Clam', weightRangeKg: [20, 120], tier: 4, stamina: 100, pullStrength: 70, reelResistance: 0.8, staminaDrainMult: 0.6, maxFightTime: 95, sizeScale: 1.1, behaviour: SLUGGISH }),
  sp({ id: 'leafy-sea-dragon', name: 'Leafy Sea Dragon', weightRangeKg: [0.05, 0.5], tier: 4, stamina: 90, pullStrength: 90, reelResistance: 0.6, staminaDrainMult: 0.85, sizeScale: 0.7, behaviour: ERRATIC_T4 }),
  sp({ id: 'merman', name: 'Merman', weightRangeKg: [70, 130], tier: 5, stamina: 100, pullStrength: 118, reelResistance: 0.78, staminaDrainMult: 0.62, maxFightTime: 100, sizeScale: 1.1, behaviour: ENDGAME }),
  sp({ id: 'mermaid', name: 'Mermaid', weightRangeKg: [55, 95], tier: 5, stamina: 100, pullStrength: 108, reelResistance: 0.72, staminaDrainMult: 0.65, maxFightTime: 95, sizeScale: 1.05, behaviour: SIREN }),
];

export const SPECIES: Record<string, FishSpecies> = Object.fromEntries(ALL.map((s) => [s.id, s]));
export const ALL_SPECIES: readonly FishSpecies[] = ALL;
export const DEFAULT_SPECIES = TILAPIA;
