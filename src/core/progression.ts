import { SPECIES } from './fishData';
import type { CatchResult } from './fishingTypes';
import type { LocationDef } from './locations';

/** The rod and line the player fishes with. It changes how a fight feels, and gates the harder locations. */
export interface GearLevel {
  level: number;
  name: string;
  /** coins to buy this level (level 1 is free) */
  cost: number;
  /** >1 = reels the fish in faster */
  reelSpeed: number;
  /** <1 = the line takes less strain from pulls and from reeling */
  tension: number;
  /** how far (metres) the rod can cast at full power */
  reachM: number;
  blurb: string;
}

export const GEAR: readonly GearLevel[] = [
  { level: 1, name: 'Beginner Rod', cost: 0, reelSpeed: 1, tension: 1, reachM: 30, blurb: 'A plain rod and a thin line.' },
  { level: 2, name: 'Fiberglass Rod', cost: 250, reelSpeed: 1.1, tension: 0.93, reachM: 40, blurb: 'Springier, with a sturdier line.' },
  { level: 3, name: 'Carbon Rod', cost: 900, reelSpeed: 1.2, tension: 0.86, reachM: 52, blurb: 'Light, stiff and strong.' },
  { level: 4, name: 'Titanium Rod', cost: 1750, reelSpeed: 1.3, tension: 0.8, reachM: 66, blurb: 'Takes cold and punishment without flexing.' },
  { level: 5, name: 'Deep-Sea Rod', cost: 8500, reelSpeed: 1.4, tension: 0.74, reachM: 84, blurb: 'Built for big, heavy fish.' },
  { level: 6, name: 'Obsidian Rod', cost: 15000, reelSpeed: 1.5, tension: 0.68, reachM: 104, blurb: 'Volcanic glass: nothing burns it through.' },
  { level: 7, name: 'Atlantean Rod', cost: 37000, reelSpeed: 1.6, tension: 0.62, reachM: 130, blurb: 'Forged from the drowned city\'s own gold.' },
];
export const MAX_GEAR = GEAR.length;
export const gearOf = (level: number): GearLevel => GEAR[Math.min(MAX_GEAR, Math.max(1, Math.round(level))) - 1];

/** what the fight system needs from the equipped gear */
export interface GearStats {
  reelSpeed: number;
  tension: number;
  /** metres the rod casts at full power */
  reachM: number;
}
export const gearStats = (level: number): GearStats => {
  const g = gearOf(level);
  return { reelSpeed: g.reelSpeed, tension: g.tension, reachM: g.reachM };
};
export const NO_GEAR: GearStats = { reelSpeed: 1, tension: 1, reachM: 30 };

// ------------------------------------------------------------------ casting distance
/** the shortest cast, metres (power 0) */
export const MIN_CAST_M = 8;
export const MIN_REACH_M = GEAR[0].reachM;
export const MAX_REACH_M = GEAR[GEAR.length - 1].reachM;

/** Metres a cast of this power (0..1) travels with a rod that reaches reachM at full power. */
export function castDistanceM(power: number, reachM: number): number {
  const p = Math.min(1, Math.max(0, power));
  return Math.round(MIN_CAST_M + p * (reachM - MIN_CAST_M));
}

/** 0.45 (beginner rod) .. 1 (best rod): how much of the lake's depth a rod's full-power cast covers on screen. */
export function reachFraction(reachM: number): number {
  const t = Math.min(1, Math.max(0, (reachM - MIN_REACH_M) / (MAX_REACH_M - MIN_REACH_M)));
  return 0.45 + 0.55 * t;
}

// ------------------------------------------------------------------ selling
const TIER_BASE = [10, 30, 80, 200, 500];
const RARITY_MULT = { COMMON: 1, UNCOMMON: 1.25, RARE: 1.7, ABERRANT: 3 } as const;

/** Coins a landed fish sells for: tier × weight-for-its-kind × rarity (aberrations pay triple). */
export function sellValue(c: Pick<CatchResult, 'tier' | 'weightKg' | 'rarity' | 'aberration' | 'speciesId'>): number {
  const tier = Math.min(5, Math.max(1, c.tier ?? 1));
  const base = SPECIES[c.aberration?.baseSpeciesId ?? c.speciesId];
  const mid = base ? (base.weightRangeKg[0] + base.weightRangeKg[1]) / 2 : c.weightKg;
  const weightFactor = Math.min(2.2, Math.max(0.6, Math.sqrt(c.weightKg / mid)));
  const rarity = RARITY_MULT[c.rarity ?? 'COMMON'];
  return Math.max(1, Math.round(TIER_BASE[tier - 1] * weightFactor * rarity));
}

// ------------------------------------------------------------------ progress (persisted)
export interface HoldItem {
  name: string;
  weightKg: number;
  value: number;
  aberrant: boolean;
  spriteKey: string;
}

interface ProgressData {
  coins: number;
  gearLevel: number;
  totalCaught: number;
  hold: HoldItem[];
}

const KEY = 'itd.progress.v1';
/** sanity cap when loading a (possibly hand-edited) save; far above anything a real hold reaches */
const MAX_HOLD = 5000;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export interface UnlockStatus {
  unlocked: boolean;
  fishHave: number;
  fishNeed: number;
  gearHave: number;
  gearNeed: number;
}

export class Progress {
  private data: ProgressData = { coins: 0, gearLevel: 1, totalCaught: 0, hold: [] };
  /** dev switch (?unlockall): everything is open */
  unlockAll = false;

  constructor(private readonly storage: Store | undefined = safeStorage()) {
    try {
      const raw = this.storage?.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw) as Partial<ProgressData>;
        this.data = {
          coins: Math.max(0, Math.floor(Number(d.coins) || 0)),
          gearLevel: Math.min(MAX_GEAR, Math.max(1, Math.floor(Number(d.gearLevel) || 1))),
          totalCaught: Math.max(0, Math.floor(Number(d.totalCaught) || 0)),
          hold: Array.isArray(d.hold) ? d.hold.filter((h) => h && typeof h.value === 'number').slice(0, MAX_HOLD) : [],
        };
      }
    } catch {
      /* corrupt or unavailable storage → fresh progress */
    }
  }

  get coins(): number {
    return this.data.coins;
  }
  get gearLevel(): number {
    return this.data.gearLevel;
  }
  get gear(): GearLevel {
    return gearOf(this.data.gearLevel);
  }
  get totalCaught(): number {
    return this.data.totalCaught;
  }
  get hold(): readonly HoldItem[] {
    return this.data.hold;
  }
  get holdValue(): number {
    return this.data.hold.reduce((a, h) => a + h.value, 0);
  }
  get nextGear(): GearLevel | null {
    return this.data.gearLevel >= MAX_GEAR ? null : gearOf(this.data.gearLevel + 1);
  }

  private save(): void {
    try {
      this.storage?.setItem(KEY, JSON.stringify(this.data));
    } catch {
      /* private mode etc. */
    }
  }

  /** A fish was landed: it counts towards unlocks and goes into the hold. Returns what it is worth. */
  recordCatch(c: CatchResult): HoldItem {
    const item: HoldItem = { name: c.speciesName, weightKg: c.weightKg, value: sellValue(c), aberrant: !!c.aberration, spriteKey: c.spriteKey };
    this.data.totalCaught++;
    this.data.hold.push(item);
    this.save();
    return item;
  }

  /** Sell everything in the hold. Returns the coins earned. */
  sellAll(): number {
    const earned = this.holdValue;
    this.data.coins += earned;
    this.data.hold = [];
    this.save();
    return earned;
  }

  canBuyNext(): boolean {
    const n = this.nextGear;
    return !!n && this.data.coins >= n.cost;
  }

  /** Buy the next rod. Returns true on success (not enough coins / already maxed → false). */
  buyNextGear(): boolean {
    const n = this.nextGear;
    if (!n || this.data.coins < n.cost) return false;
    this.data.coins -= n.cost;
    this.data.gearLevel = n.level;
    this.save();
    return true;
  }

  /** dev helper */
  grant(coins: number): void {
    this.data.coins += Math.max(0, Math.floor(coins));
    this.save();
  }

  unlockStatus(loc: Pick<LocationDef, 'unlock'>): UnlockStatus {
    const u = loc.unlock;
    const byFish = this.data.totalCaught >= u.fish;
    const byGear = this.data.gearLevel >= u.gear;
    return { unlocked: this.unlockAll || byFish || byGear, fishHave: this.data.totalCaught, fishNeed: u.fish, gearHave: this.data.gearLevel, gearNeed: u.gear };
  }

  /** A location opens when you have caught enough fish OR own strong enough gear. */
  isUnlocked(loc: Pick<LocationDef, 'unlock'>): boolean {
    return this.unlockStatus(loc).unlocked;
  }

  unlockedIds(locs: readonly (Pick<LocationDef, 'unlock'> & { id: string })[]): Set<string> {
    return new Set(locs.filter((l) => this.isUnlocked(l)).map((l) => l.id));
  }
}

/** Human-readable "what do I need" line for a locked location (UI cards and the sailing toast share it). */
export function requirementText(loc: Pick<LocationDef, 'unlock'>, st: UnlockStatus): string {
  const rod = gearOf(loc.unlock.gear);
  return `Catch ${st.fishNeed} fish (${Math.min(st.fishHave, st.fishNeed)}/${st.fishNeed}) or own the ${rod.name} (rod level ${st.gearNeed}; you have ${st.gearHave})`;
}

export type SailCheck = { ok: true } | { ok: false; message: string };

/** Can the player sail to this location right now? (The app calls this before any travel.) */
export function sailCheck(loc: Pick<LocationDef, 'unlock' | 'name'>, progress: Progress): SailCheck {
  const st = progress.unlockStatus(loc);
  if (st.unlocked) return { ok: true };
  return { ok: false, message: `${loc.name} is locked – ${requirementText(loc, st)}.` };
}

function safeStorage(): Store | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
