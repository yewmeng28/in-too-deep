import { MAX_TANK, TIPS_CAP_MIN, tankCheck, tankOf, tipsPerMinute, type TankCheck, type TankLevel } from './aquarium';
import { clampLevel, nextCost, perksFor, techniqueById, TECHNIQUES, type Perks, type TechniqueId, type TechniqueLevels } from './research';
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
  /** >1 = fish tire faster (research) */
  staminaDrain: number;
}
export const gearStats = (level: number): GearStats => {
  const g = gearOf(level);
  return { reelSpeed: g.reelSpeed, tension: g.tension, reachM: g.reachM, staminaDrain: 1 };
};
export const NO_GEAR: GearStats = { reelSpeed: 1, tension: 1, reachM: 30, staminaDrain: 1 };

/** The rod's stats with the player's research applied (what the fishing session actually uses). */
export function effectiveGear(level: number, perks: Perks): GearStats {
  const g = gearStats(level);
  return { ...g, reelSpeed: g.reelSpeed * perks.reelSpeed, tension: g.tension * perks.lineStrain, staminaDrain: perks.staminaDrain };
}

// ------------------------------------------------------------------ boat + hold
export interface BoatLevel {
  level: number;
  name: string;
  cost: number;
  blurb: string;
}
/** The boat gates the far locations: the late game needs the right hull as well as the fish. */
export const BOATS: readonly BoatLevel[] = [
  { level: 1, name: 'Rowboat', cost: 0, blurb: 'Two oars and plenty of optimism. Fine for the nearby waters.' },
  { level: 2, name: 'Skiff', cost: 1500, blurb: 'A small outboard that can cross to the cold fjord and the lantern lagoon.' },
  { level: 3, name: 'Trawler', cost: 8000, blurb: 'A deep-water hull with a winch. Reaches the trench and the caldera.' },
  { level: 4, name: 'Deep Cruiser', cost: 30000, blurb: 'Pressure-rated and gold-trimmed: the only way down to Atlantis.' },
];
export const MAX_BOAT = BOATS.length;
export const boatOf = (level: number): BoatLevel => BOATS[Math.min(MAX_BOAT, Math.max(1, Math.round(level))) - 1];

export interface HoldLevel {
  level: number;
  name: string;
  /** how many fish the hold takes before the next catch has to be let go */
  capacity: number;
  cost: number;
}
export const HOLDS: readonly HoldLevel[] = [
  { level: 1, name: 'Bucket', capacity: 12, cost: 0 },
  { level: 2, name: 'Ice Box', capacity: 20, cost: 150 },
  { level: 3, name: 'Cooler Hold', capacity: 32, cost: 700 },
  { level: 4, name: 'Refrigerated Hold', capacity: 50, cost: 3000 },
];
export const MAX_HOLD_LEVEL = HOLDS.length;
export const holdOf = (level: number): HoldLevel => HOLDS[Math.min(MAX_HOLD_LEVEL, Math.max(1, Math.round(level))) - 1];

// ------------------------------------------------------------------ casting distance
/** the shortest cast, metres (power 0) */
export const MIN_CAST_M = 8;

/** Metres a cast of this power (0..1) travels with a rod that reaches reachM at full power. */
export function castDistanceM(power: number, reachM: number): number {
  const p = Math.min(1, Math.max(0, power));
  return Math.round(MIN_CAST_M + p * (reachM - MIN_CAST_M));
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
  /** unique, so a fish can be picked out of the hold or the aquarium (older saves get one on load) */
  id: string;
  name: string;
  weightKg: number;
  value: number;
  aberrant: boolean;
  spriteKey: string;
}

interface ProgressData {
  coins: number;
  gearLevel: number;
  boatLevel: number;
  holdLevel: number;
  totalCaught: number;
  hold: HoldItem[];
  researchPoints: number;
  techniques: TechniqueLevels;
  tankLevel: number;
  /** fish kept in the aquarium instead of being sold */
  tank: HoldItem[];
  /** visitor tips banked so far (fractions of a coin carry over) and the time (ms) they were last settled up to */
  tankBank: number;
  tankStamp: number;
}

let idCounter = 0;
/** a short unique id for a fish (random + a counter, so two in the same millisecond differ) */
const newFishId = (): string => `${Math.random().toString(36).slice(2, 8)}${(idCounter++).toString(36)}`;

/** Validate a stored fish: keep only well-formed ones, give any without an id one. */
function parseFish(list: unknown, limit: number): HoldItem[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: HoldItem[] = [];
  for (const h of list as Partial<HoldItem>[]) {
    if (!h || typeof h.value !== 'number' || typeof h.spriteKey !== 'string') continue;
    let id = typeof h.id === 'string' && h.id && !seen.has(h.id) ? h.id : newFishId();
    while (seen.has(id)) id = newFishId();
    seen.add(id);
    out.push({ id, name: String(h.name ?? '?'), weightKg: Number(h.weightKg) || 0, value: Math.max(0, Math.floor(h.value)), aberrant: !!h.aberrant, spriteKey: h.spriteKey });
    if (out.length >= limit) break;
  }
  return out;
}

/** What recordCatch did with a landed fish. */
export type CatchRecord = HoldItem & { kept: boolean };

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
  boatHave: number;
  boatNeed: number;
  /** late/end-game spots: the rod is no shortcut - you need the fish AND the boat */
  strict: boolean;
}

export class Progress {
  private data: ProgressData = { coins: 0, gearLevel: 1, boatLevel: 1, holdLevel: 1, totalCaught: 0, hold: [], researchPoints: 0, techniques: {}, tankLevel: 1, tank: [], tankBank: 0, tankStamp: 0 };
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
          boatLevel: Math.min(MAX_BOAT, Math.max(1, Math.floor(Number(d.boatLevel) || 1))),
          holdLevel: Math.min(MAX_HOLD_LEVEL, Math.max(1, Math.floor(Number(d.holdLevel) || 1))),
          totalCaught: Math.max(0, Math.floor(Number(d.totalCaught) || 0)),
          // never trim a hold the player already has (an old save may hold more than today's capacity)
          hold: parseFish(d.hold, MAX_HOLD),
          researchPoints: Math.max(0, Math.floor(Number(d.researchPoints) || 0)),
          techniques: {},
          tankLevel: Math.min(MAX_TANK, Math.max(1, Math.floor(Number(d.tankLevel) || 1))),
          tank: parseFish(d.tank, 200),
          tankBank: Number.isFinite(Number(d.tankBank)) ? Math.max(0, Number(d.tankBank)) : 0,
          tankStamp: Number.isFinite(Number(d.tankStamp)) ? Math.max(0, Number(d.tankStamp)) : 0,
        };
        if (this.data.tank.length > 0 && this.data.tankStamp <= 0) this.data.tankStamp = Date.now(); // a tank from before tips existed starts earning now
        for (const t of TECHNIQUES) {
          const lv = clampLevel(t, (d.techniques as TechniqueLevels | undefined)?.[t.id]);
          if (lv > 0) this.data.techniques[t.id] = lv;
        }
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
  get boatLevel(): number {
    return this.data.boatLevel;
  }
  get boat(): BoatLevel {
    return boatOf(this.data.boatLevel);
  }
  get nextBoat(): BoatLevel | null {
    return this.data.boatLevel >= MAX_BOAT ? null : boatOf(this.data.boatLevel + 1);
  }
  get holdLevel(): number {
    return this.data.holdLevel;
  }
  get holdSpec(): HoldLevel {
    return holdOf(this.data.holdLevel);
  }
  get nextHold(): HoldLevel | null {
    return this.data.holdLevel >= MAX_HOLD_LEVEL ? null : holdOf(this.data.holdLevel + 1);
  }
  get holdCapacity(): number {
    return this.holdSpec.capacity;
  }
  get holdFull(): boolean {
    return this.data.hold.length >= this.holdCapacity;
  }
  get tankLevel(): number {
    return this.data.tankLevel;
  }
  get tankSpec(): TankLevel {
    return tankOf(this.data.tankLevel);
  }
  get nextTank(): TankLevel | null {
    return this.data.tankLevel >= MAX_TANK ? null : tankOf(this.data.tankLevel + 1);
  }
  get tank(): readonly HoldItem[] {
    return this.data.tank;
  }
  /** coins per minute the visitors tip for the fish in the tank */
  get tipsPerMinute(): number {
    return tipsPerMinute(this.data.tank, this.tankSpec);
  }

  /** Bring the banked tips up to `now` at the CURRENT rate (call before the tank changes, so old fish are paid at the old rate). */
  private settleTank(now: number): void {
    const d = this.data;
    if (d.tank.length === 0 || d.tankStamp <= 0) {
      d.tankStamp = now;
      return;
    }
    const mins = Math.min(TIPS_CAP_MIN, Math.max(0, (now - d.tankStamp) / 60000)); // a clock set back earns nothing, never a negative
    const rate = this.tipsPerMinute;
    d.tankBank = Math.min(rate * TIPS_CAP_MIN, d.tankBank + rate * mins);
    d.tankStamp = now;
  }

  /** Whole coins of tips waiting right now (does not change anything). */
  pendingTips(now: number = Date.now()): number {
    const d = this.data;
    if (d.tank.length === 0 || d.tankStamp <= 0) return Math.floor(d.tankBank);
    const mins = Math.min(TIPS_CAP_MIN, Math.max(0, (now - d.tankStamp) / 60000));
    const rate = this.tipsPerMinute;
    return Math.floor(Math.min(rate * TIPS_CAP_MIN, d.tankBank + rate * mins));
  }

  /** Take the waiting tips as coins. Returns how many. */
  collectTips(now: number = Date.now()): number {
    this.settleTank(now);
    const n = Math.floor(this.data.tankBank);
    if (n <= 0) return 0;
    this.data.tankBank -= n;
    this.data.coins += n;
    this.save();
    return n;
  }

  /** the coins the fish in the tank would have sold for (what you are choosing to keep) */
  get tankValue(): number {
    return this.data.tank.reduce((a, h) => a + h.value, 0);
  }
  get researchPoints(): number {
    return this.data.researchPoints;
  }
  get perks(): Perks {
    return perksFor(this.data.techniques);
  }
  techniqueLevel(id: TechniqueId): number {
    return this.data.techniques[id] ?? 0;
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

  /**
   * A fish was landed: it always counts towards unlocks, but it only goes into the hold if there is room (otherwise it is let go
   * and pays nothing). Returns what it is worth and whether it was kept.
   */
  recordCatch(c: CatchResult): CatchRecord {
    const value = Math.max(1, Math.round(sellValue(c) * this.perks.sellValue));
    const item: HoldItem = { id: newFishId(), name: c.speciesName, weightKg: c.weightKg, value, aberrant: !!c.aberration, spriteKey: c.spriteKey };
    this.data.totalCaught++;
    const kept = !this.holdFull;
    if (kept) this.data.hold.push(item);
    this.save();
    return { ...item, kept };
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

  canBuyBoat(): boolean {
    const n = this.nextBoat;
    return !!n && this.data.coins >= n.cost;
  }

  buyNextBoat(): boolean {
    const n = this.nextBoat;
    if (!n || this.data.coins < n.cost) return false;
    this.data.coins -= n.cost;
    this.data.boatLevel = n.level;
    this.save();
    return true;
  }

  canBuyHold(): boolean {
    const n = this.nextHold;
    return !!n && this.data.coins >= n.cost;
  }

  buyNextHold(): boolean {
    const n = this.nextHold;
    if (!n || this.data.coins < n.cost) return false;
    this.data.coins -= n.cost;
    this.data.holdLevel = n.level;
    this.save();
    return true;
  }

  canBuyTank(): boolean {
    const n = this.nextTank;
    return !!n && this.data.coins >= n.cost;
  }

  buyNextTank(now: number = Date.now()): boolean {
    const n = this.nextTank;
    if (!n || this.data.coins < n.cost) return false;
    this.settleTank(now);
    this.data.coins -= n.cost;
    this.data.tankLevel = n.level;
    this.save();
    return true;
  }

  /** Could this fish go into the tank right now? */
  tankAccepts(item: Pick<HoldItem, 'spriteKey'>): TankCheck {
    return tankCheck(this.tankSpec, item.spriteKey, this.data.tank.length);
  }

  /**
   * Keep a fish in the aquarium instead of selling it. It is taken out of the hold; for a fresh catch that did not fit in a full hold,
   * pass the catch as `extra` and it goes straight in.
   */
  keepInTank(id: string, extra?: HoldItem, now: number = Date.now()): TankCheck {
    const idx = this.data.hold.findIndex((h) => h.id === id);
    const item = idx >= 0 ? this.data.hold[idx] : extra && extra.id === id ? extra : undefined;
    if (!item) return { ok: false, reason: 'That fish is not in your hold.' };
    const check = this.tankAccepts(item);
    if (!check.ok) return check;
    this.settleTank(now);
    if (idx >= 0) this.data.hold.splice(idx, 1);
    this.data.tank.push({ id: item.id, name: item.name, weightKg: item.weightKg, value: item.value, aberrant: item.aberrant, spriteKey: item.spriteKey });
    this.save();
    return { ok: true };
  }

  /** Move a fish from the tank back into the hold (so it can be sold). Needs room in the hold. */
  returnToHold(id: string, now: number = Date.now()): TankCheck {
    const idx = this.data.tank.findIndex((h) => h.id === id);
    if (idx < 0) return { ok: false, reason: 'That fish is not in the tank.' };
    if (this.holdFull) return { ok: false, reason: 'Your fish hold is full – sell something first.' };
    this.settleTank(now);
    this.data.hold.push(this.data.tank.splice(idx, 1)[0]);
    this.save();
    return { ok: true };
  }

  /** Add research points (earned by landing fish). */
  addResearch(points: number): void {
    this.data.researchPoints += Math.max(0, Math.floor(points));
    this.save();
  }

  canBuyTechnique(id: TechniqueId): boolean {
    const t = techniqueById(id);
    const cost = t ? nextCost(t, this.techniqueLevel(id)) : null;
    return cost !== null && this.data.researchPoints >= cost;
  }

  /** Spend research points on the next level of a technique. */
  buyTechnique(id: TechniqueId): boolean {
    const t = techniqueById(id);
    if (!t || !this.canBuyTechnique(id)) return false;
    const lv = this.techniqueLevel(id);
    this.data.researchPoints -= nextCost(t, lv)!;
    this.data.techniques[id] = lv + 1;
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
    const byBoat = this.data.boatLevel >= u.boat;
    const strict = !!u.strict;
    const open = strict ? byFish && byBoat : (byFish || byGear) && byBoat;
    return {
      unlocked: this.unlockAll || open,
      fishHave: this.data.totalCaught,
      fishNeed: u.fish,
      gearHave: this.data.gearLevel,
      gearNeed: u.gear,
      boatHave: this.data.boatLevel,
      boatNeed: u.boat,
      strict,
    };
  }

  /**
   * Early and mid spots open with enough fish OR a strong enough rod, and the right boat. The late and end-game spots (strict) need
   * enough fish AND the right boat - no rod shortcut.
   */
  isUnlocked(loc: Pick<LocationDef, 'unlock'>): boolean {
    return this.unlockStatus(loc).unlocked;
  }

  unlockedIds(locs: readonly (Pick<LocationDef, 'unlock'> & { id: string })[]): Set<string> {
    return new Set(locs.filter((l) => this.isUnlocked(l)).map((l) => l.id));
  }
}

/** Human-readable "what do I need" line for a locked location (UI cards and the sailing toast share it). */
export function requirementText(loc: Pick<LocationDef, 'unlock'>, st: UnlockStatus): string {
  const fish = `Catch ${st.fishNeed} fish (${Math.min(st.fishHave, st.fishNeed)}/${st.fishNeed})`;
  const boat = boatOf(st.boatNeed).name;
  const haveBoat = st.boatHave >= st.boatNeed;
  if (st.strict) return `${fish} and own the ${boat}${haveBoat ? '' : ` (you have the ${boatOf(st.boatHave).name})`}`;
  const rod = gearOf(loc.unlock.gear);
  const base = `${fish} or own the ${rod.name} (rod level ${st.gearNeed}; you have ${st.gearHave})`;
  return st.boatNeed > 1 ? `${base}, and own the ${boat}${haveBoat ? '' : ` (you have the ${boatOf(st.boatHave).name})`}` : base;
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
