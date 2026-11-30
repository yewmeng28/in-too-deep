import { ABERRATIONS, aberrationKey } from './aberrations';
import type { CatchResult } from './fishingTypes';

const KEY = 'itd.codex.v1';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** The aberration log: which aberrant sub-species the player has ever caught (persisted in localStorage). */
export class Codex {
  private found = new Set<string>();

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
