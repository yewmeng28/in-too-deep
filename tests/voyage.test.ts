import { describe, expect, it } from 'vitest';
import { BOATS, Progress } from '../src/core/progression';
import { perksFor } from '../src/core/research';
import { homeTravelSeconds, VOYAGE_BASE_S, VOYAGE_MAX_S } from '../src/core/voyage';

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('sailing home takes longer with a heavy catch', () => {
  it('an empty hull sails at once; any cargo takes at least a second', () => {
    expect(homeTravelSeconds(0, 1)).toBe(0);
    expect(homeTravelSeconds(-5, 1)).toBe(0);
    expect(homeTravelSeconds(0.05, 1)).toBeGreaterThanOrEqual(1);
  });

  it('grows with the weight but flattens (a square root), and never beats the cap', () => {
    let last = 0;
    for (const kg of [1, 5, 20, 80, 300, 1000, 5000]) {
      const s = homeTravelSeconds(kg, 1);
      expect(s).toBeGreaterThanOrEqual(last);
      expect(s).toBeLessThanOrEqual(VOYAGE_MAX_S);
      last = s;
    }
    expect(homeTravelSeconds(10, 1)).toBeCloseTo(VOYAGE_BASE_S + 2.2, 1);
    expect(homeTravelSeconds(1_000_000, 1)).toBe(VOYAGE_MAX_S);
    // doubling the cargo does not double the time
    expect(homeTravelSeconds(80, 1)).toBeLessThan(2 * homeTravelSeconds(40, 1));
  });

  it('a faster boat and the Tailwind research each shorten it', () => {
    const base = homeTravelSeconds(100, 1);
    expect(homeTravelSeconds(100, 1.3)).toBeLessThan(base);
    expect(homeTravelSeconds(100, 2.2)).toBeLessThan(homeTravelSeconds(100, 1.3));
    expect(homeTravelSeconds(100, 1, perksFor({ tailwind: 1 }).voyage)).toBeLessThan(base);
    expect(homeTravelSeconds(100, 1, perksFor({ tailwind: 3 }).voyage)).toBeLessThan(homeTravelSeconds(100, 1, perksFor({ tailwind: 1 }).voyage));
    expect(homeTravelSeconds(100, 2.2, perksFor({ tailwind: 3 }).voyage)).toBeLessThan(base / 2);
  });

  it('boats only get faster', () => {
    for (let i = 1; i < BOATS.length; i++) expect(BOATS[i].speed).toBeGreaterThan(BOATS[i - 1].speed);
    expect(BOATS[0].speed).toBe(1);
  });

  it('the time comes from what is really in the hull, and falls when you sell', () => {
    const p = new Progress(store());
    expect(p.voyageSeconds).toBe(0);
    p.recordCatch({ speciesId: 'cod', speciesName: 'Cod', weightKg: 20, hookQuality: 'GOOD', spriteKey: 'fish-cod', tier: 3, rarity: 'COMMON' });
    const heavy = p.voyageSeconds;
    expect(heavy).toBeGreaterThan(2);
    expect(p.holdWeight).toBeCloseTo(20, 5);
    p.grant(BOATS[1].cost);
    p.buyNextBoat();
    expect(p.voyageSeconds).toBeLessThan(heavy); // a faster boat
    p.addResearch(30);
    const withBoat = p.voyageSeconds;
    expect(p.buyTechnique('tailwind')).toBe(true);
    expect(p.voyageSeconds).toBeLessThan(withBoat); // and the research
    p.sellAll();
    expect(p.voyageSeconds).toBe(0);
  });

  it('a fish on deck (no room) is not carried', () => {
    const p = new Progress(store());
    for (let i = 0; i < p.holdCapacity; i++) p.recordCatch({ speciesId: 'sardine', speciesName: 'Sardine', weightKg: 0.1, hookQuality: 'GOOD', spriteKey: 'fish-sardine', tier: 1, rarity: 'COMMON' });
    const w = p.holdWeight;
    p.recordCatch({ speciesId: 'great-white', speciesName: 'Great White', weightKg: 300, hookQuality: 'GOOD', spriteKey: 'fish-great-white', tier: 5, rarity: 'COMMON' });
    expect(p.pending).not.toBeNull();
    expect(p.holdWeight).toBe(w);
  });
});
