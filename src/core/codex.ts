import { ABERRATIONS, aberrationKey } from './aberrations';
import type { CatchResult } from './fishingTypes';

const KEY = 'itd.codex.v1';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

const SPECIES_KEY = 'itd.species.v1';
const ABERR_KEY = 'itd.aberr.v1';

/** Catch history of a species (all of its forms) or of one aberrant form: how many, and the lightest and heaviest landed. */
export interface WeightRecord {
  count: number;
  minKg: number;
  maxKg: number;
}
export type SpeciesRecord = WeightRecord;

function bump(rec: WeightRecord | undefined, kg: number): WeightRecord {
  return rec ? { count: rec.count + 1, minKg: Math.min(rec.minKg, kg), maxKg: Math.max(rec.maxKg, kg) } : { count: 1, minKg: kg, maxKg: kg };
}

/** Validate a stored record; older saves only had bestKg (the heaviest), which also stands in for the lightest. */
function parseRecord(r: unknown): WeightRecord | undefined {
  const o = r as { count?: number; minKg?: number; maxKg?: number; bestKg?: number } | null;
  if (!o || !Number.isFinite(o.count) || (o.count as number) <= 0) return undefined;
  const max = o.maxKg ?? o.bestKg;
  if (!Number.isFinite(max)) return undefined;
  const min = Number.isFinite(o.minKg) ? (o.minKg as number) : (max as number);
  return { count: o.count as number, minKg: min, maxKg: max as number };
}

/** The collection: which aberrant sub-species and species the player has caught, with weight records (persisted in localStorage). */
export class Codex {
  private found = new Set<string>();
  private species: Record<string, WeightRecord> = {};
  private aberrations: Record<string, WeightRecord> = {};

  constructor(private readonly storage: Store | undefined = safeStorage()) {
    try {
      const raw = this.storage?.getItem(KEY);
      if (raw) {
        const known = new Set(ABERRATIONS.map(aberrationKey));
        for (const k of JSON.parse(raw) as string[]) if (known.has(k)) this.found.add(k);
      }
    } catch {
      /* corrupt or unavailable storage → start empty */
    }
    this.species = this.load(SPECIES_KEY);
    const known = new Set(ABERRATIONS.map(aberrationKey));
    for (const [k, r] of Object.entries(this.load(ABERR_KEY))) if (known.has(k)) this.aberrations[k] = r;
  }

  private load(key: string): Record<string, WeightRecord> {
    const out: Record<string, WeightRecord> = {};
    try {
      const raw = this.storage?.getItem(key);
      if (raw) for (const [id, r] of Object.entries(JSON.parse(raw) as Record<string, unknown>)) {
        const rec = parseRecord(r);
        if (rec) out[id] = rec;
      }
    } catch {
      /* ignore */
    }
    return out;
  }

  private save(key: string, data: unknown): void {
    try {
      this.storage?.setItem(key, JSON.stringify(data));
    } catch {
      /* private mode etc. */
    }
  }

  /** Catch record for a species (all forms), or undefined if it has never been caught. */
  speciesRecord(id: string): WeightRecord | undefined {
    return this.species[id];
  }

  /** Catch record for one aberrant form. */
  aberrationRecord(key: string): WeightRecord | undefined {
    return this.aberrations[key];
  }

  /** How many different species have been caught. */
  get speciesCount(): number {
    return Object.keys(this.species).length;
  }

  has(key: string): boolean {
    return this.found.has(key);
  }

  get count(): number {
    return this.found.size;
  }

  get total(): number {
    return ABERRATIONS.length;
  }

  /** Record a catch. Returns true if it is the first time this aberration has been caught. */
  record(c: CatchResult): boolean {
    const sid = c.aberration?.baseSpeciesId ?? c.speciesId;
    this.species[sid] = bump(this.species[sid], c.weightKg);
    this.save(SPECIES_KEY, this.species);
    if (!c.aberration) return false;
    const key = c.aberration.key;
    this.aberrations[key] = bump(this.aberrations[key], c.weightKg);
    this.save(ABERR_KEY, this.aberrations);
    if (this.found.has(key)) return false;
    this.found.add(key);
    this.save(KEY, [...this.found]);
    return true;
  }
}

function safeStorage(): Store | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
