import { ABERRATIONS, aberrationKey } from './aberrations';
import type { CatchResult } from './fishingTypes';

const KEY = 'itd.codex.v1';
const SPECIES_KEY = 'itd.species.v1';

/** What the player has landed of one species (aberrant catches count towards their base species). */
export interface SpeciesRecord {
  count: number;
  bestKg: number;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The aberration log: which aberrant sub-species the player has ever caught (persisted in localStorage). */
export class Codex {
  private found = new Set<string>();
  private species: Record<string, SpeciesRecord> = {};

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
    try {
      const raw = this.storage?.getItem(SPECIES_KEY);
      if (raw) {
        for (const [id, r] of Object.entries(JSON.parse(raw) as Record<string, SpeciesRecord>)) {
          if (r && Number.isFinite(r.count) && Number.isFinite(r.bestKg) && r.count > 0) this.species[id] = { count: r.count, bestKg: r.bestKg };
        }
      }
    } catch {
      /* ignore */
    }
  }

  /** Catch record for a species, or undefined if it has never been caught. */
  speciesRecord(id: string): SpeciesRecord | undefined {
    return this.species[id];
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
    const prev = this.species[sid];
    this.species[sid] = { count: (prev?.count ?? 0) + 1, bestKg: Math.max(prev?.bestKg ?? 0, c.weightKg) };
    try {
      this.storage?.setItem(SPECIES_KEY, JSON.stringify(this.species));
    } catch {
      /* private mode etc. */
    }
    if (!c.aberration) return false;
    if (this.found.has(c.aberration.key)) return false;
    this.found.add(c.aberration.key);
    try {
      this.storage?.setItem(KEY, JSON.stringify([...this.found]));
    } catch {
      /* private mode etc. */
    }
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
