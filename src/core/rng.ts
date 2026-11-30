/** Injectable random source so gameplay logic is deterministic under test. */
export interface Rng {
  /** uniform in [0, 1) */
  next(): number;
}

export const mathRng: Rng = { next: () => Math.random() };

/** mulberry32 – small, fast, seedable. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    next() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

export const randRange = (rng: Rng, lo: number, hi: number): number => lo + (hi - lo) * rng.next();
export const randSign = (rng: Rng): -1 | 1 => (rng.next() < 0.5 ? -1 : 1);
