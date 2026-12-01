import { describe, expect, it } from 'vitest';
import { ABERRATIONS, aberrationKey } from '../src/core/aberrations';
import { ABERRANT_APPEAL, describeFish, habitatOf, hasGills, TIPS_CAP_MIN, TIPS_PER_MIN, tipsBreakdown, tipsPerMinute, MAX_TANK, minTankFor, motionOf, swimLane, TANKS, tankCheck, tankOf } from '../src/core/aquarium';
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

  it('keeps a fresh catch that did not fit in a full hull, straight into the tank (from the deck)', () => {
    const p = new Progress(store());
    for (let i = 0; i < p.holdCapacity; i++) p.recordCatch(fish());
    const extra = p.recordCatch(fish());
    expect(extra.kept).toBe(false);
    expect(p.pending?.id).toBe(extra.id);
    const before = p.hold.length;
    expect(p.keepInTank(extra.id)).toEqual({ ok: true }); // found on deck
    expect(p.tank.length).toBe(1);
    expect(p.pending).toBeNull();
    expect(p.hold.length).toBe(before);
    // and the catch card's own copy of the fish works too, once the deck has moved on
    const other = p.recordCatch(fish());
    p.dropPending();
    expect(p.keepInTank(other.id, other)).toEqual({ ok: true });
    expect(p.tank.length).toBe(2);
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

describe('visitor tips (aquarium revenue)', () => {
  const tf = (spriteKey: string, value: number, aberrant = false) => ({ spriteKey, value, aberrant });
  const bowl = TANKS[0];

  it('an empty tank earns nothing, and tips scale with what the fish would have sold for', () => {
    expect(tipsPerMinute([], bowl)).toBe(0);
    expect(tipsPerMinute([tf('fish-perch', 100)], bowl)).toBeCloseTo(100 * TIPS_PER_MIN * 1.05, 6);
    expect(tipsPerMinute([tf('fish-perch', 200)], bowl)).toBeGreaterThan(tipsPerMinute([tf('fish-perch', 100)], bowl));
  });

  it('aberrant fish draw more, a grander tank charges more, and variety adds a capped bonus', () => {
    const plain = tipsPerMinute([tf('fish-perch', 100)], TANKS[1]);
    const weird = tipsPerMinute([tf(`fish-ab-${firstAberrationOf('perch')}`, 100, true)], TANKS[1]);
    expect(weird / plain).toBeCloseTo(ABERRANT_APPEAL, 6);
    const fish = [tf('fish-perch', 100)];
    for (let i = 1; i < TANKS.length; i++) expect(tipsPerMinute(fish, TANKS[i])).toBeGreaterThan(tipsPerMinute(fish, TANKS[i - 1]));
    const same = tipsBreakdown([tf('fish-perch', 100), tf('fish-perch', 100)], bowl);
    const mixed = tipsBreakdown([tf('fish-perch', 100), tf('fish-carp', 100)], bowl);
    expect(mixed.total).toBeGreaterThan(same.total);
    const lots = tipsBreakdown(ALL_SPECIES.slice(0, 30).map((s) => tf(`fish-${s.id}`, 10)), TANKS[3]);
    expect(lots.variety).toBeCloseTo(1.5, 6); // capped at +50%
    expect(lots.per.reduce((a, b) => a + b, 0)).toBeCloseTo(lots.total, 6);
  });

  const MIN = 60_000;
  const tanked = (p: Progress, now: number, value = 100) => {
    const item = p.recordCatch(fish({ weightKg: 1, tier: 1 }));
    // make the value predictable by setting it on the stored fish
    const h = p.hold.find((x) => x.id === item.id)!;
    (h as { value: number }).value = value;
    expect(p.keepInTank(item.id, undefined, now)).toEqual({ ok: true });
  };

  it('tips accumulate with time, are collected as whole coins, and the fraction carries over', () => {
    const p = new Progress(store());
    const t0 = 1_000_000_000_000;
    tanked(p, t0, 100); // 100 * 0.01 * 1 * 1.05 = 1.05 coins/min
    expect(p.pendingTips(t0)).toBe(0);
    expect(p.pendingTips(t0 + 10 * MIN)).toBe(10); // 10.5 -> 10
    const before = p.coins;
    expect(p.collectTips(t0 + 10 * MIN)).toBe(10);
    expect(p.coins).toBe(before + 10);
    expect(p.pendingTips(t0 + 10 * MIN)).toBe(0);
    const later = p.pendingTips(t0 + 20 * MIN); // the 0.5 coin carried over + another 10.5 earned = 11
    expect(later).toBeGreaterThanOrEqual(10);
    expect(later).toBeLessThanOrEqual(11);
  });

  it('stops growing after the cap, so being away never pays more than six hours', () => {
    const p = new Progress(store());
    const t0 = 2_000_000_000_000;
    tanked(p, t0, 100);
    const rate = p.tipsPerMinute;
    expect(p.pendingTips(t0 + 24 * 60 * MIN)).toBe(Math.floor(rate * TIPS_CAP_MIN));
    expect(p.pendingTips(t0 + 7 * 60 * MIN)).toBe(p.pendingTips(t0 + 100 * 60 * MIN));
  });

  it('pays old fish at the old rate when the tank changes, and a clock set back earns nothing', () => {
    const p = new Progress(store());
    const t0 = 3_000_000_000_000;
    tanked(p, t0, 100);
    const r1 = p.tipsPerMinute;
    tanked(p, t0 + 60 * MIN, 100); // an hour later a second fish arrives (a different value of the rate from now on)
    expect(p.pendingTips(t0 + 60 * MIN)).toBe(Math.floor(r1 * 60));
    expect(p.tipsPerMinute).toBeGreaterThan(r1);
    expect(p.pendingTips(t0)).toBeGreaterThanOrEqual(Math.floor(r1 * 60)); // asking about an earlier moment never goes negative or loses banked tips
  });

  it('removing a fish keeps the tips already earned, then earns nothing from it', () => {
    const p = new Progress(store());
    const t0 = 4_000_000_000_000;
    tanked(p, t0, 100);
    const id = p.tank[0].id;
    expect(p.returnToHold(id, t0 + 30 * MIN)).toEqual({ ok: true });
    const banked = p.pendingTips(t0 + 30 * MIN);
    expect(banked).toBeGreaterThan(0);
    expect(p.pendingTips(t0 + 300 * MIN)).toBe(banked); // an empty tank earns nothing more
    expect(p.collectTips(t0 + 300 * MIN)).toBe(banked);
  });

  it('persists the bank and an older tank without a timestamp starts earning from load', () => {
    const st = store();
    const a = new Progress(st);
    const t0 = Date.now() - 20 * MIN;
    tanked(a, t0, 100);
    const b = new Progress(st);
    expect(b.pendingTips(t0 + 20 * MIN)).toBe(a.pendingTips(t0 + 20 * MIN));
    st.setItem('itd.progress.v1', JSON.stringify({ tank: [{ id: 'x', name: 'Perch', weightKg: 1, value: 100, aberrant: false, spriteKey: 'fish-perch' }], tankBank: -5, tankStamp: 'junk' }));
    const c = new Progress(st);
    expect(c.pendingTips(Date.now())).toBe(0);
    expect(c.pendingTips(Date.now() + 30 * MIN)).toBeGreaterThan(0);
  });
});

describe('where creatures live in the tank', () => {
  it('crabs and the clam are seabed creatures, rays and flatfish glide along the bottom, jellyfish drift', () => {
    for (const id of ['hermit-crab', 'cinder-crab', 'pearl-clam']) expect(habitatOf(id), id).toBe('seabed');
    for (const id of ['stingray', 'obsidian-ray', 'flounder']) expect(habitatOf(id), id).toBe('bottom');
    for (const id of ['jellyfish', 'nautilus']) expect(habitatOf(id), id).toBe('drifter');
    for (const id of ['perch', 'koi', 'great-white', 'sea-turtle', 'seahorse']) expect(habitatOf(id), id).toBe('open');
    expect(describeFish('fish-hermit-crab')?.habitat).toBe('seabed');
    expect(describeFish(`fish-ab-${firstAberrationOf('hermit-crab')}`)?.habitat).toBe('seabed'); // aberrant forms live where their species does
  });

  it('seabed creatures sit on the sand and the clam never moves; open-water fish are placed by height', () => {
    for (let i = 0; i < 500; i++) {
      const id = `s${i}${Math.random()}`;
      const crab = swimLane(id, 0.6, 'seabed', 'scuttle');
      expect(crab.bottom).not.toBeNull();
      expect(crab.bottom as number).toBeGreaterThanOrEqual(11.5);
      expect(crab.bottom as number).toBeLessThan(14.5);
      expect(crab.still).toBe(false);
      expect(crab.drift).toBe(0); // it does not float up
      expect(crab.dur).toBeGreaterThanOrEqual(60); // and crawls slowly
      const clam = swimLane(id, 0.8, 'seabed', 'still');
      expect(clam.still).toBe(true);
      expect(clam.x).toBeGreaterThanOrEqual(4);
      expect(clam.x).toBeLessThan(80);
      const ray = swimLane(id, 1, 'bottom', 'flap');
      expect(ray.bottom as number).toBeGreaterThanOrEqual(12.5);
      expect(Math.abs(ray.drift)).toBeLessThanOrEqual(3);
      const fishy = swimLane(id, 0.75, 'open', 'swim');
      expect(fishy.bottom).toBeNull();
    }
  });

  it('open-water fish wander vertically too: the second lane is always in the water, and they change height', () => {
    let moved = 0;
    for (let i = 0; i < 1000; i++) {
      const l = swimLane(`w${i}${Math.random()}`, 0.75);
      const end = l.top + l.drift;
      expect(end).toBeGreaterThanOrEqual(5);
      expect(end).toBeLessThan(58);
      expect(l.driftDur).toBeGreaterThanOrEqual(9);
      expect(l.driftDelay).toBeLessThanOrEqual(0);
      expect(l.driftDelay).toBeGreaterThan(-l.driftDur);
      if (Math.abs(l.drift) >= 8) moved++;
    }
    expect(moved).toBeGreaterThan(500); // most fish make a real change of height
  });

  it('jellyfish drift slowly with a long vertical bob', () => {
    const j = swimLane('jelly', 0.7, 'drifter', 'pulse');
    expect(j.dur).toBeGreaterThanOrEqual(48);
    expect(j.drift).toBeGreaterThan(0);
  });
});
