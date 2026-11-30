import { describe, expect, it } from 'vitest';
import { ABERRATIONS, aberrationKey } from '../src/core/aberrations';
import { describeFish, hasGills, MAX_TANK, minTankFor, motionOf, swimLane, TANKS, tankCheck, tankOf } from '../src/core/aquarium';
import { ALL_SPECIES } from '../src/core/fishData';
import type { CatchResult } from '../src/core/fishingTypes';
import { Progress } from '../src/core/progression';

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const fish = (o: Partial<CatchResult> = {}): CatchResult => ({ speciesId: 'tilapia', speciesName: 'Tilapia', weightKg: 1.2, hookQuality: 'GOOD', spriteKey: 'fish-tilapia', tier: 1, rarity: 'COMMON', ...o });
const firstAberrationOf = (speciesId: string) => aberrationKey(ABERRATIONS.find((a) => a.speciesId === speciesId)!);

describe('tank levels', () => {
  it('only ever grow: more room, harder fish, and a rising price', () => {
    for (let i = 1; i < TANKS.length; i++) {
      expect(TANKS[i].capacity).toBeGreaterThan(TANKS[i - 1].capacity);
      expect(TANKS[i].maxTier).toBeGreaterThanOrEqual(TANKS[i - 1].maxTier);
      expect(TANKS[i].cost).toBeGreaterThan(TANKS[i - 1].cost);
    }
    expect(TANKS[0].cost).toBe(0); // you start with a tank
    expect(TANKS[MAX_TANK - 1].maxTier).toBe(5); // the top tank takes every species
    expect(tankOf(99)).toBe(TANKS[MAX_TANK - 1]);
    expect(tankOf(0)).toBe(TANKS[0]);
  });

  it('every species and every aberrant form fits in the top tank', () => {
    const top = TANKS[MAX_TANK - 1];
    for (const s of ALL_SPECIES) expect(tankCheck(top, `fish-${s.id}`, 0).ok, s.id).toBe(true);
    for (const a of ABERRATIONS) expect(tankCheck(top, `fish-ab-${aberrationKey(a)}`, 0).ok, aberrationKey(a)).toBe(true);
  });
});

describe('what a fish is', () => {
  it('works out species, tier and aberrance from the sprite key', () => {
    expect(describeFish('fish-tilapia')).toMatchObject({ speciesId: 'tilapia', tier: 1, aberrant: false });
    expect(describeFish(`fish-ab-${firstAberrationOf('great-white')}`)).toMatchObject({ speciesId: 'great-white', tier: 5, aberrant: true });
    expect(describeFish('fish-nonsense')).toBeNull();
    expect(describeFish('fish-ab-nonsense')).toBeNull();
  });
});

describe('what a tank accepts', () => {
  const bowl = TANKS[0];
  it('refuses hard species and any aberrant form in the starter bowl, and says what would work', () => {
    expect(tankCheck(bowl, 'fish-tilapia', 0)).toEqual({ ok: true });
    const hard = tankCheck(bowl, 'fish-swordfish', 0);
    expect(hard.ok).toBe(false);
    if (!hard.ok) expect(hard.reason).toContain(minTankFor('fish-swordfish')!.name);
    const ab = tankCheck(bowl, `fish-ab-${firstAberrationOf('sardine')}`, 0);
    expect(ab.ok).toBe(false);
    if (!ab.ok) expect(ab.reason).toMatch(/aberrant/i);
  });

  it('refuses when full', () => {
    const r = tankCheck(bowl, 'fish-tilapia', bowl.capacity);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('full');
  });

  it('the cheapest tank for a fish rises with its rarity', () => {
    expect(minTankFor('fish-tilapia')!.level).toBe(1);
    expect(minTankFor('fish-catfish')!.level).toBeGreaterThan(1);
    expect(minTankFor('fish-great-white')!.level).toBe(MAX_TANK);
    expect(minTankFor(`fish-ab-${firstAberrationOf('sardine')}`)!.level).toBe(2); // aberrant, but an easy species
    expect(minTankFor('fish-nonsense')).toBeNull();
  });
});

describe('keeping fish in the aquarium', () => {
  it('moves a fish from the hold into the tank (it no longer sells), and back again', () => {
    const p = new Progress(store());
    const item = p.recordCatch(fish());
    expect(p.hold.length).toBe(1);
    expect(p.keepInTank(item.id)).toEqual({ ok: true });
    expect(p.hold.length).toBe(0);
    expect(p.tank.length).toBe(1);
    expect(p.tankValue).toBe(item.value);
    expect(p.sellAll()).toBe(0); // a kept fish is not sold
    expect(p.returnToHold(item.id)).toEqual({ ok: true });
    expect(p.tank.length).toBe(0);
    expect(p.hold.length).toBe(1);
  });

  it('keeps a fresh catch that did not fit in a full hold, straight into the tank', () => {
    const p = new Progress(store());
    for (let i = 0; i < p.holdCapacity; i++) p.recordCatch(fish());
    const extra = p.recordCatch(fish());
    expect(extra.kept).toBe(false);
    expect(p.keepInTank(extra.id)).toMatchObject({ ok: false }); // not in the hold, and nothing passed
    expect(p.keepInTank(extra.id, extra)).toEqual({ ok: true });
    expect(p.tank.length).toBe(1);
    expect(p.hold.length).toBe(p.holdCapacity);
  });

  it('refuses unknown fish, unsuitable fish and a full tank, and changes nothing', () => {
    const p = new Progress(store());
    expect(p.keepInTank('nope')).toMatchObject({ ok: false });
    const shark = p.recordCatch(fish({ speciesId: 'great-white', speciesName: 'Great White', spriteKey: 'fish-great-white', tier: 5 }));
    const r = p.keepInTank(shark.id);
    expect(r.ok).toBe(false);
    expect(p.hold.length).toBe(1);
    expect(p.tank.length).toBe(0);
    const cap = p.tankSpec.capacity;
    for (let i = 0; i < cap; i++) p.keepInTank(p.recordCatch(fish()).id);
    expect(p.tank.length).toBe(cap);
    const one = p.recordCatch(fish());
    expect(p.keepInTank(one.id)).toMatchObject({ ok: false });
    expect(p.tank.length).toBe(cap);
  });

  it('cannot bring a fish back when the hold is full', () => {
    const p = new Progress(store());
    const item = p.recordCatch(fish());
    p.keepInTank(item.id);
    for (let i = 0; i < p.holdCapacity; i++) p.recordCatch(fish());
    expect(p.returnToHold(item.id)).toMatchObject({ ok: false });
    expect(p.tank.length).toBe(1);
  });

  it('an upgrade needs the coins, opens up rarer fish and aberrant forms, and stops at the top', () => {
    const p = new Progress(store());
    const ab = p.recordCatch(fish({ speciesId: 'sardine-hollow', speciesName: 'Hollow Sardine', spriteKey: `fish-ab-${firstAberrationOf('sardine')}`, tier: 1, rarity: 'ABERRANT' }));
    expect(p.keepInTank(ab.id)).toMatchObject({ ok: false });
    expect(p.buyNextTank()).toBe(false);
    p.grant(TANKS[1].cost);
    expect(p.buyNextTank()).toBe(true);
    expect(p.tankSpec.name).toBe(TANKS[1].name);
    expect(p.keepInTank(ab.id)).toEqual({ ok: true });
    p.grant(TANKS.slice(2).reduce((a, t) => a + t.cost, 0));
    while (p.buyNextTank()) {
      /* upgrade */
    }
    expect(p.tankLevel).toBe(MAX_TANK);
    expect(p.nextTank).toBeNull();
  });

  it('persists the tank and its level, gives older saves ids, and survives a hand-edited save', () => {
    const st = store();
    const a = new Progress(st);
    a.grant(TANKS[1].cost);
    a.buyNextTank();
    a.keepInTank(a.recordCatch(fish()).id);
    const b = new Progress(st);
    expect(b.tankLevel).toBe(2);
    expect(b.tank.length).toBe(1);
    // an older save: hold items with no id
    st.setItem('itd.progress.v1', JSON.stringify({ hold: [{ name: 'x', weightKg: 1, value: 5, aberrant: false, spriteKey: 'fish-perch' }, { name: 'y', weightKg: 1, value: 5, aberrant: false, spriteKey: 'fish-perch' }] }));
    const c = new Progress(st);
    expect(new Set(c.hold.map((h) => h.id)).size).toBe(2);
    expect(c.keepInTank(c.hold[0].id)).toEqual({ ok: true });
    st.setItem('itd.progress.v1', JSON.stringify({ tankLevel: 99, tank: [{ value: 'bad' }, null, { name: 'z', value: 3, spriteKey: 'fish-carp', id: 'same' }, { name: 'z', value: 3, spriteKey: 'fish-carp', id: 'same' }] }));
    const d = new Progress(st);
    expect(d.tankLevel).toBe(MAX_TANK);
    expect(d.tank.length).toBe(2);
    expect(new Set(d.tank.map((h) => h.id)).size).toBe(2); // duplicate ids are made unique
  });
});

describe('swim lanes', () => {
  it('always put a fish on screen, above the sand, with a valid delay - for any id', () => {
    for (let i = 0; i < 3000; i++) {
      const id = `${Math.random().toString(36).slice(2, 8)}${i.toString(36)}`;
      const l = swimLane(id, [0.4, 0.75, 1.5, 3][i % 4]);
      expect(l.top).toBeGreaterThanOrEqual(5);
      expect(l.top).toBeLessThan(57);
      expect(l.dur).toBeGreaterThanOrEqual(16);
      expect(l.dur).toBeLessThan(36);
      expect(l.delay).toBeLessThanOrEqual(0);
      expect(l.delay).toBeGreaterThan(-l.dur);
      expect(Number.isFinite(l.delay)).toBe(true);
      expect(l.width).toBeGreaterThanOrEqual(6);
      expect(l.width).toBeLessThanOrEqual(24);
    }
  });

  it('is stable for a given fish and varies between fish', () => {
    expect(swimLane('abc', 0.75)).toEqual(swimLane('abc', 0.75));
    const tops = new Set(Array.from({ length: 40 }, (_, i) => swimLane(`fish${i}`, 0.75).top));
    expect(tops.size).toBeGreaterThan(10);
  });
});

describe('animation kinds and gills', () => {
  it('gives each creature its kind of motion; aberrant forms move like their base species', () => {
    expect(motionOf('perch')).toBe('swim');
    expect(motionOf('jellyfish')).toBe('pulse');
    expect(motionOf('hermit-crab')).toBe('scuttle');
    expect(motionOf('stingray')).toBe('flap');
    expect(motionOf('seahorse')).toBe('sway');
    expect(motionOf('pearl-clam')).toBe('still');
    expect(describeFish(`fish-ab-${firstAberrationOf('jellyfish')}`)?.motion).toBe('pulse');
  });

  it('only things that breathe through gills blow bubbles', () => {
    for (const id of ['perch', 'koi', 'great-white', 'stingray', 'seahorse']) expect(hasGills(id), id).toBe(true);
    for (const id of ['jellyfish', 'octopus', 'hermit-crab', 'pearl-clam', 'sea-turtle']) expect(hasGills(id), id).toBe(false);
    expect(describeFish('fish-perch')?.gills).toBe(true);
    expect(describeFish('fish-jellyfish')?.gills).toBe(false);
  });

  it('every motion kind is known to the animation strips (a sheet exists for every species)', () => {
    for (const s of ALL_SPECIES) expect(['swim', 'pulse', 'scuttle', 'flap', 'sway', 'still']).toContain(motionOf(s.id));
  });

  it('staggers the frame timing per fish, always 0 or negative and bounded', () => {
    for (let i = 0; i < 500; i++) {
      const l = swimLane(`id${i}${Math.random()}`, 0.75);
      expect(l.cycle).toBeGreaterThanOrEqual(0.4);
      expect(l.cycle).toBeLessThanOrEqual(1.5);
      expect(l.frameDelay).toBeLessThanOrEqual(0);
      expect(l.frameDelay).toBeGreaterThan(-l.cycle);
    }
  });
});

describe('swim rate follows swim speed', () => {
  it('faster crossings flick the tail faster; bigger fish beat a little slower', () => {
    const lanes = Array.from({ length: 400 }, (_, i) => swimLane(`speed${i}`, 0.75));
    const fast = lanes.filter((l) => l.dur <= 20);
    const slow = lanes.filter((l) => l.dur >= 32);
    expect(fast.length).toBeGreaterThan(5);
    expect(slow.length).toBeGreaterThan(5);
    const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(avg(fast.map((l) => l.cycle))).toBeLessThan(avg(slow.map((l) => l.cycle)));
    // same id => same speed, so only size differs
    expect(swimLane('same', 2).cycle).toBeGreaterThan(swimLane('same', 0.5).cycle);
  });
});
