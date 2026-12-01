import { describe, expect, it } from 'vitest';
import type { CatchResult } from '../src/core/fishingTypes';
import { getLocation, pickCatch } from '../src/core/locations';
import { effectiveGear, gearStats, Progress } from '../src/core/progression';
import { courierPayout, effectText, MAX_TECHNIQUE_LEVEL, NO_PERKS, perksFor, researchPointsFor, TECHNIQUES } from '../src/core/research';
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
    expect(perksFor({ courier: 2 }).courier).toBe(2);
    expect(perksFor({}).courier).toBe(0);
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

describe('the courier (send fish home from the sea)', () => {
  const sea = (p: Progress) => p.recordCatch(fish({ tier: 3, weightKg: 3 }));

  it('does nothing without the research, and pays more as it is upgraded', () => {
    const p = new Progress(store());
    const f = sea(p);
    expect(p.courierSend(f.id, 'tank')).toMatchObject({ ok: false });
    expect(p.courierSend(f.id, 'market')).toMatchObject({ ok: false });
    expect(courierPayout(0)).toBe(0);
    expect(courierPayout(1)).toBe(0);
    expect(courierPayout(2)).toBeCloseTo(0.7);
    expect(courierPayout(3)).toBeCloseTo(0.9);
  });

  it('level 1 sends a fish to the aquarium; the hull is freed and the tank gets it', () => {
    const p = new Progress(store());
    p.addResearch(40);
    expect(p.buyTechnique('courier')).toBe(true);
    expect(p.courierLevel).toBe(1);
    const f = sea(p);
    const used = p.usedCells;
    expect(p.courierSend(f.id, 'tank')).toEqual({ ok: true });
    expect(p.tank.some((x) => x.id === f.id)).toBe(true);
    expect(p.usedCells).toBe(used - f.cells.length);
    const g = sea(p);
    expect(p.courierSend(g.id, 'market')).toMatchObject({ ok: false }); // selling needs level 2
  });

  it('level 2 sells at 70% and level 3 at 90% of the value; a fish on deck can be sent too', () => {
    for (const [lv, frac] of [[2, 0.7], [3, 0.9]] as const) {
      const p = new Progress(store());
      p.addResearch(1000);
      for (let i = 0; i < lv; i++) p.buyTechnique('courier');
      expect(p.courierLevel).toBe(lv);
      const f = sea(p);
      const before = p.coins;
      const r = p.courierSend(f.id, 'market');
      expect(r).toMatchObject({ ok: true });
      expect(p.coins - before).toBe(Math.max(1, Math.round(f.value * frac)));
      expect(p.coins - before).toBeLessThan(f.value);
      expect(p.courierSend(f.id, 'market')).toMatchObject({ ok: false }); // already gone
    }
    const p = new Progress(store());
    p.addResearch(1000);
    for (let i = 0; i < 3; i++) p.buyTechnique('courier');
    for (let i = 0; i < p.holdCapacity; i++) p.recordCatch(fish({ weightKg: 0.1 }));
    const deck = p.recordCatch(fish({ weightKg: 0.1 }));
    expect(p.pending?.id).toBe(deck.id);
    expect(p.courierSend(deck.id, 'market')).toMatchObject({ ok: true });
    expect(p.pending).toBeNull();
  });

  it('selling in person (the harbour) is at full price', () => {
    const p = new Progress(store());
    const f = sea(p);
    expect(p.sellItem(f.id)).toBe(f.value);
  });
});
