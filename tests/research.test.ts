import { describe, expect, it } from 'vitest';
import type { CatchResult } from '../src/core/fishingTypes';
import { getLocation, pickCatch } from '../src/core/locations';
import { effectiveGear, gearStats, Progress } from '../src/core/progression';
import { effectText, MAX_TECHNIQUE_LEVEL, NO_PERKS, perksFor, researchPointsFor, TECHNIQUES } from '../src/core/research';
import { seededRng } from '../src/core/rng';

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const fish = (o: Partial<CatchResult> = {}): CatchResult => ({ speciesId: 'tilapia', speciesName: 'Tilapia', weightKg: 1.2, hookQuality: 'GOOD', spriteKey: 'fish-tilapia', tier: 1, rarity: 'COMMON', ...o });

describe('research points', () => {
  it('pay more for harder fish, a first-ever species and a new aberration', () => {
    expect(researchPointsFor({ tier: 1 }, false, false)).toBe(1);
    expect(researchPointsFor({ tier: 3 }, false, false)).toBe(3);
    expect(researchPointsFor({ tier: 3 }, true, false)).toBe(18);
    expect(researchPointsFor({ tier: 2, aberrant: true }, false, false)).toBe(5);
    expect(researchPointsFor({ tier: 2, aberrant: true }, true, true)).toBe(2 + 10 + 3 + 15);
    expect(researchPointsFor({}, false, false)).toBe(1); // a missing tier counts as 1
  });
});

describe('techniques', () => {
  it('no research means no change', () => {
    expect(perksFor({})).toEqual(NO_PERKS);
    expect(effectiveGear(1, NO_PERKS)).toEqual(gearStats(1));
  });

  it('every technique has rising costs per level and a real effect', () => {
    for (const t of TECHNIQUES) {
      expect(t.costs.length).toBe(MAX_TECHNIQUE_LEVEL);
      for (let i = 1; i < t.costs.length; i++) expect(t.costs[i]).toBeGreaterThan(t.costs[i - 1]);
      expect(effectText(t, 0)).toMatch(/No effect/);
      expect(effectText(t, 2)).toMatch(/\d+%/);
    }
  });

  it('each level nudges its own multiplier the right way, and levels are clamped', () => {
    const p = perksFor({ quickEyes: 3, calmLine: 3, patience: 3, strongArms: 3, tireless: 3, fishmonger: 3, oddity: 3 });
    expect(p.hookWindow).toBeGreaterThan(1);
    expect(p.lineStrain).toBeLessThan(1);
    expect(p.biteDelay).toBeLessThan(1);
    expect(p.reelSpeed).toBeGreaterThan(1);
    expect(p.staminaDrain).toBeGreaterThan(1);
    expect(p.sellValue).toBeGreaterThan(1);
    expect(p.aberrantChance).toBeGreaterThan(1);
    expect(perksFor({ tailwind: 3 }).voyage).toBeLessThan(1);
    expect(perksFor({}).voyage).toBe(1);
    expect(perksFor({ quickEyes: 1 }).hookWindow).toBeLessThan(perksFor({ quickEyes: 2 }).hookWindow);
    expect(perksFor({ quickEyes: 99 }).hookWindow).toBe(perksFor({ quickEyes: 3 }).hookWindow);
  });

  it('feeds the equipped rod: stronger arms reel faster, a calm line strains less, tired fish drain sooner', () => {
    const base = gearStats(3);
    const g = effectiveGear(3, perksFor({ strongArms: 2, calmLine: 2, tireless: 1 }));
    expect(g.reelSpeed).toBeGreaterThan(base.reelSpeed);
    expect(g.tension).toBeLessThan(base.tension);
    expect(g.staminaDrain).toBeGreaterThan(1);
    expect(g.reachM).toBe(base.reachM);
  });
});

describe('spending research points', () => {
  it('needs the points, deducts them, raises the level, and stops at the maximum', () => {
    const p = new Progress(store());
    expect(p.buyTechnique('quickEyes')).toBe(false);
    p.addResearch(30);
    expect(p.canBuyTechnique('quickEyes')).toBe(true);
    expect(p.buyTechnique('quickEyes')).toBe(true);
    expect(p.researchPoints).toBe(0);
    expect(p.techniqueLevel('quickEyes')).toBe(1);
    expect(p.buyTechnique('quickEyes')).toBe(false); // level 2 costs more
    p.addResearch(10_000);
    while (p.buyTechnique('quickEyes')) {
      /* max out */
    }
    expect(p.techniqueLevel('quickEyes')).toBe(MAX_TECHNIQUE_LEVEL);
    expect(p.canBuyTechnique('quickEyes')).toBe(false);
  });

  it('persists, and Fishmonger raises what a catch sells for', () => {
    const st = store();
    const a = new Progress(st);
    const plain = a.recordCatch(fish({ tier: 3, weightKg: 3 })).value;
    a.addResearch(100);
    a.buyTechnique('fishmonger');
    const better = a.recordCatch(fish({ tier: 3, weightKg: 3 })).value;
    expect(better).toBeGreaterThan(plain);
    const b = new Progress(st);
    expect(b.techniqueLevel('fishmonger')).toBe(1);
    expect(b.researchPoints).toBe(70);
  });
});

describe('research in the fishing session', () => {
  it('an Oddity Lure raises the aberration rate', () => {
    const loc = getLocation('trench');
    const rate = (mult: number): number => {
      const rng = seededRng(5);
      let n = 0;
      for (let i = 0; i < 4000; i++) if (pickCatch(loc, rng, mult).aberration) n++;
      return n / 4000;
    };
    expect(rate(1.6)).toBeGreaterThan(rate(1));
  });
});
