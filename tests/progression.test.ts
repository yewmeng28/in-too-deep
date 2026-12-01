import { describe, expect, it } from 'vitest';
import { FishFightSystem } from '../src/core/FishFightSystem';
import { SPECIES } from '../src/core/fishData';
import type { CatchResult } from '../src/core/fishingTypes';
import { LOCATIONS, getLocation, pickCatch, rarityOf } from '../src/core/locations';
import { BOATS, GEAR, HOLDS, MAX_GEAR, NO_GEAR, Progress, gearOf, gearStats, requirementText, sailCheck, sellValue } from '../src/core/progression';
import { seededRng } from '../src/core/rng';
import { input, makeSession, run } from './helpers';

const store = (initial?: string) => {
  const m = new Map<string, string>();
  if (initial !== undefined) m.set('itd.progress.v1', initial);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

const fish = (over: Partial<CatchResult> = {}): CatchResult => ({
  speciesId: 'tilapia',
  speciesName: 'Tilapia',
  weightKg: 1.3,
  hookQuality: 'GOOD',
  spriteKey: 'fish-tilapia',
  tier: 1,
  rarity: 'COMMON',
  ...over,
});

describe('gear', () => {
  it('has seven levels that only ever get better and more expensive', () => {
    expect(GEAR.length).toBe(7);
    expect(MAX_GEAR).toBe(7);
    expect(GEAR[0].cost).toBe(0);
    for (let i = 1; i < GEAR.length; i++) {
      expect(GEAR[i].level).toBe(i + 1);
      expect(GEAR[i].cost).toBeGreaterThan(GEAR[i - 1].cost);
      expect(GEAR[i].reelSpeed).toBeGreaterThan(GEAR[i - 1].reelSpeed);
      expect(GEAR[i].tension).toBeLessThan(GEAR[i - 1].tension);
    }
  });

  it('gearOf clamps, and the beginner rod changes nothing', () => {
    expect(gearOf(0).level).toBe(1);
    expect(gearOf(99).level).toBe(7);
    expect(gearStats(1)).toEqual(NO_GEAR);
  });
});

describe('gear changes the fight', () => {
  const pass = (gear: ReturnType<typeof gearStats>) => {
    const f = new FishFightSystem(seededRng(3));
    f.gear = gear;
    f.start(SPECIES.cod, 'GOOD');
    for (let i = 0; i < 60; i++) f.update(1 / 60, { counter: 0, reel: true }); // one second: before tension saturates at 100
    return f.state;
  };

  it('a better rod strains the line less and reels the fish in faster (same fish, same inputs)', () => {
    const basic = pass(gearStats(1));
    const top = pass(gearStats(5));
    expect(top.tension).toBeLessThan(basic.tension);
    expect(top.fishDistance).toBeLessThan(basic.fishDistance);
  });

  it('the session hands its gear to the fight when the hook is set', () => {
    const s = makeSession(4);
    s.gear = gearStats(4);
    s.update(1 / 60, input({ castPressed: true }));
    run(s, 1.1);
    let guard = 0;
    while (s.state === 'WAITING_FOR_BITE' && guard++ < 60 * 30) s.update(1 / 60, input());
    run(s, 0.3);
    s.update(1 / 60, input({ hookPressed: true }));
    run(s, 0.6);
    expect(s.state).toBe('FISH_FIGHT');
    expect(s.fight.gear).toEqual(gearStats(4));
  });
});

describe('selling', () => {
  it('pays more for higher tiers, heavier fish and rarer catches', () => {
    expect(sellValue(fish({ tier: 3 }))).toBeGreaterThan(sellValue(fish({ tier: 1 })));
    expect(sellValue(fish({ tier: 5 }))).toBeGreaterThan(sellValue(fish({ tier: 3 })));
    expect(sellValue(fish({ weightKg: 2.1 }))).toBeGreaterThan(sellValue(fish({ weightKg: 0.5 })));
    expect(sellValue(fish({ rarity: 'RARE' }))).toBeGreaterThan(sellValue(fish({ rarity: 'UNCOMMON' })));
    expect(sellValue(fish({ rarity: 'UNCOMMON' }))).toBeGreaterThan(sellValue(fish({ rarity: 'COMMON' })));
  });

  it('aberrations pay triple, judged against their base species', () => {
    const plain = sellValue(fish());
    const weird = sellValue(fish({ rarity: 'ABERRANT', aberration: { key: 'tilapia-fishbowl', name: 'Fishbowl Tilapia', trait: 't', baseSpeciesId: 'tilapia' } }));
    expect(weird).toBeGreaterThanOrEqual(plain * 3 - 1);
  });

  it('is always a positive whole number, even for odd input', () => {
    for (const w of [0.001, 1, 5000]) {
      const v = sellValue(fish({ weightKg: w, tier: undefined, rarity: undefined }));
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('Progress', () => {
  it('starts empty with the beginner rod', () => {
    const p = new Progress(store());
    expect(p.coins).toBe(0);
    expect(p.gearLevel).toBe(1);
    expect(p.totalCaught).toBe(0);
    expect(p.hold.length).toBe(0);
    expect(p.nextGear?.level).toBe(2);
  });

  it('a catch goes into the hold, counts toward unlocks, and sells for coins', () => {
    const p = new Progress(store());
    const item = p.recordCatch(fish({ tier: 2, weightKg: 3 }));
    expect(p.totalCaught).toBe(1);
    expect(p.hold.length).toBe(1);
    expect(p.holdValue).toBe(item.value);
    const earned = p.sellAll();
    expect(earned).toBe(item.value);
    expect(p.coins).toBe(item.value);
    expect(p.hold.length).toBe(0);
    expect(p.totalCaught).toBe(1); // selling never lowers the catch count
    expect(p.sellAll()).toBe(0);
  });

  it('buying gear needs the coins, deducts them, and stops at the top level', () => {
    const p = new Progress(store());
    expect(p.buyNextGear()).toBe(false); // broke
    expect(p.gearLevel).toBe(1);
    p.grant(GEAR[1].cost - 1);
    expect(p.canBuyNext()).toBe(false);
    p.grant(1);
    expect(p.buyNextGear()).toBe(true);
    expect(p.gearLevel).toBe(2);
    expect(p.coins).toBe(0);
    p.grant(1_000_000);
    while (p.buyNextGear()) {
      /* keep upgrading */
    }
    expect(p.gearLevel).toBe(7);
    expect(p.nextGear).toBeNull();
    expect(p.buyNextGear()).toBe(false);
    expect(p.coins).toBe(1_000_000 - GEAR.slice(2).reduce((a, g) => a + g.cost, 0));
  });

  it('persists across sessions', () => {
    const st = store();
    const a = new Progress(st);
    a.recordCatch(fish());
    a.recordCatch(fish());
    a.sellAll();
    a.grant(500);
    a.buyNextGear();
    const b = new Progress(st);
    expect(b.totalCaught).toBe(2);
    expect(b.gearLevel).toBe(2);
    expect(b.coins).toBe(a.coins);
  });

  it('an older save with more fish than the hull grid holds loses no value: what does not fit is sold on load', () => {
    const st = store();
    const item = { name: 'x', weightKg: 1, value: 10, aberrant: false, spriteKey: 'fish-tilapia' };
    st.setItem('itd.progress.v1', JSON.stringify({ coins: 5, gearLevel: 1, totalCaught: 700, hold: Array.from({ length: 700 }, () => item) }));
    const b = new Progress(st);
    expect(b.hold.length).toBeGreaterThan(0);
    expect(b.hold.length).toBeLessThan(700);
    expect(b.usedCells).toBeLessThanOrEqual(b.holdCapacity);
    expect(b.holdValue + b.coins).toBe(7005); // the hold and the coins together are what they were
    expect(b.legacySold?.count).toBe(700 - b.hold.length);
    expect(b.legacySold?.coins).toBe(b.coins - 5);
  });

  it('survives corrupt, hostile or unavailable storage', () => {
    expect(new Progress(store('{not json')).coins).toBe(0);
    const weird = new Progress(store(JSON.stringify({ coins: -50, gearLevel: 99, totalCaught: 'x', hold: 'no' })));
    expect(weird.coins).toBe(0);
    expect(weird.gearLevel).toBe(7);
    expect(weird.totalCaught).toBe(0);
    expect(weird.hold.length).toBe(0);
    const boom = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    const p = new Progress(boom);
    expect(() => p.recordCatch(fish())).not.toThrow();
    expect(new Progress(undefined).gearLevel).toBe(1);
  });
});

describe('unlocking locations', () => {
  const [stillwater, driftwood, mistveil, frostbite, jadelotus, trench, cinder, atlantis] = LOCATIONS;

  it('the first location is always open, the rest start locked', () => {
    const p = new Progress(store());
    expect(p.isUnlocked(stillwater)).toBe(true);
    for (const l of LOCATIONS.slice(1)) expect(p.isUnlocked(l)).toBe(false);
  });

  it('opens when you have caught enough fish OR own a strong enough rod', () => {
    // by fish alone
    const byFish = new Progress(store());
    for (let i = 0; i < driftwood.unlock.fish; i++) byFish.recordCatch(fish());
    expect(byFish.isUnlocked(driftwood)).toBe(true);
    expect(byFish.isUnlocked(mistveil)).toBe(false);
    // by gear alone, with no catches at all
    const byGear = new Progress(store());
    byGear.grant(GEAR[1].cost);
    byGear.buyNextGear();
    expect(byGear.totalCaught).toBe(0);
    expect(byGear.isUnlocked(driftwood)).toBe(true);
    expect(byGear.isUnlocked(mistveil)).toBe(false);
    // one fish short, and one rod level short, is not enough
    const neither = new Progress(store());
    for (let i = 0; i < driftwood.unlock.fish - 1; i++) neither.recordCatch(fish());
    expect(neither.isUnlocked(driftwood)).toBe(false);
  });

  it('requirements only ever rise from early to end game, and are reachable', () => {
    for (let i = 1; i < LOCATIONS.length; i++) {
      expect(LOCATIONS[i].unlock.fish).toBeGreaterThanOrEqual(LOCATIONS[i - 1].unlock.fish);
      expect(LOCATIONS[i].unlock.gear).toBeGreaterThanOrEqual(LOCATIONS[i - 1].unlock.gear);
    }
    for (const l of LOCATIONS) expect(l.unlock.gear).toBeLessThanOrEqual(MAX_GEAR);
    expect(atlantis.unlock.gear).toBe(MAX_GEAR); // the last place needs the best rod …
    expect(atlantis.unlock.fish).toBeGreaterThan(cinder.unlock.fish); // … or the most fish
    expect(trench.unlock.fish).toBeGreaterThan(jadelotus.unlock.fish);
    expect(frostbite.stage).toBe('MID');
  });

  it('reports progress for the UI and reveals what is missing', () => {
    const p = new Progress(store());
    p.recordCatch(fish());
    const st = p.unlockStatus(mistveil);
    expect(st).toMatchObject({ unlocked: false, fishHave: 1, fishNeed: mistveil.unlock.fish, gearHave: 1, gearNeed: mistveil.unlock.gear });
  });

  it('the unlockAll dev switch opens everything', () => {
    const p = new Progress(store());
    p.unlockAll = true;
    expect(LOCATIONS.every((l) => p.isUnlocked(l))).toBe(true);
  });

  it('unlockedIds lets the app announce what a catch or a purchase just opened', () => {
    const p = new Progress(store());
    const before = p.unlockedIds(LOCATIONS);
    for (let i = 0; i < 8; i++) p.recordCatch(fish());
    const fresh = [...p.unlockedIds(LOCATIONS)].filter((id) => !before.has(id));
    expect(fresh).toEqual(['driftwood']);
    expect(getLocation('driftwood').unlock.fish).toBe(8);
  });

  it('a full climb works: fish and coins together open the whole game', () => {
    const p = new Progress(store());
    // the rods and boats can be bought outright, but the late game also wants the fish: it needs BOTH
    p.grant(GEAR.slice(1).reduce((a, g) => a + g.cost, 0) + BOATS.slice(1).reduce((a, b) => a + b.cost, 0));
    while (p.buyNextGear()) {
      /* upgrade */
    }
    while (p.buyNextBoat()) {
      /* upgrade */
    }
    expect(p.isUnlocked(atlantis)).toBe(false); // best rod and best boat, but no fish yet
    for (let i = 0; i < atlantis.unlock.fish; i++) p.recordCatch(fish());
    expect(LOCATIONS.every((l) => p.isUnlocked(l))).toBe(true);
  });
});

describe('sailing checks (shared by the app and the destination cards)', () => {
  const p = () => new Progress(store());

  it('lets you sail to an open location, and refuses a locked one with a message that says what is missing', () => {
    const fresh = p();
    expect(sailCheck(getLocation('stillwater'), fresh)).toEqual({ ok: true });
    const r = sailCheck(getLocation('atlantis'), fresh);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.message).toContain('Sunken Atlantis is locked');
      expect(r.message).toContain('200 fish');
      expect(r.message).toContain('Deep Cruiser');
      expect(r.message).not.toContain('Atlantean Rod'); // the rod is no shortcut to the end game
    }
  });

  it('the requirement text shows live progress, capped at the target', () => {
    const q = p();
    for (let i = 0; i < 12; i++) q.recordCatch(fish());
    const txt = requirementText(getLocation('mistveil'), q.unlockStatus(getLocation('mistveil')));
    expect(txt).toContain('12/25');
    expect(txt).toContain('Carbon Rod');
    for (let i = 0; i < 30; i++) q.recordCatch(fish());
    expect(requirementText(getLocation('mistveil'), q.unlockStatus(getLocation('mistveil')))).toContain('25/25');
  });

  it('a purchase or a catch can flip the answer from refused to allowed', () => {
    const q = p();
    const dw = getLocation('driftwood');
    expect(sailCheck(dw, q).ok).toBe(false);
    q.grant(GEAR[1].cost);
    q.buyNextGear();
    expect(sailCheck(dw, q).ok).toBe(true);
  });
});

describe('pacing: the two unlock routes stay comparable', () => {
  // average coins a catch is worth at each location (Monte Carlo over the real species tables, rarity and aberration rolls)
  const avg: Record<string, number> = {};
  for (const loc of LOCATIONS) {
    const rng = seededRng(11);
    let total = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const sp = pickCatch(loc, rng);
      const w = sp.weightRangeKg[0] + (sp.weightRangeKg[1] - sp.weightRangeKg[0]) * rng.next();
      total += sellValue({
        tier: sp.tier,
        weightKg: w,
        speciesId: sp.id,
        rarity: sp.aberration ? 'ABERRANT' : rarityOf(loc, sp.id),
        aberration: sp.aberration ? { key: sp.id, name: sp.name, trait: '', baseSpeciesId: sp.aberration.baseSpeciesId } : undefined,
      });
    }
    avg[loc.id] = total / N;
  }

  /** a player who sells every catch, fishes at the richest open spot and buys the next boat or rod the moment they can */
  function greedySeller(): { viaGear: Record<string, number>; boatAt: number[] } {
    let coins = 0;
    let gear = 1;
    let boat = 1;
    let catches = 0;
    const viaGear: Record<string, number> = {};
    const boatAt: number[] = [];
    const isOpen = (l: (typeof LOCATIONS)[number]): boolean =>
      l.unlock.strict ? catches >= l.unlock.fish && boat >= l.unlock.boat : (catches >= l.unlock.fish || gear >= l.unlock.gear) && boat >= l.unlock.boat;
    while (catches < 900) {
      const best = LOCATIONS.filter(isOpen).sort((a, b) => avg[b.id] - avg[a.id])[0];
      coins += avg[best.id];
      catches++;
      for (let k = 0; k < 3; k++) {
        const nb = BOATS[boat];
        if (nb && coins >= nb.cost) {
          coins -= nb.cost;
          boat++;
          boatAt[boat] = catches;
        } else if (gear < GEAR.length && coins >= GEAR[gear].cost) {
          coins -= GEAR[gear].cost;
          gear++;
        }
      }
      for (const l of LOCATIONS) if (viaGear[l.id] === undefined && gear >= l.unlock.gear && boat >= l.unlock.boat) viaGear[l.id] = catches;
    }
    return { viaGear, boatAt };
  }

  it('pays more per catch the deeper you go', () => {
    const order = ['stillwater', 'driftwood', 'mistveil', 'trench', 'cinder', 'atlantis'];
    for (let i = 1; i < order.length; i++) expect(avg[order[i]]).toBeGreaterThan(avg[order[i - 1]]);
  });

  it('buying your way in is never trivially faster or slower than just fishing your way in', () => {
    const { viaGear } = greedySeller();
    for (const l of LOCATIONS.filter((x) => x.unlock.fish > 0 && !x.unlock.strict)) {
      const ratio = viaGear[l.id] / l.unlock.fish;
      expect(ratio).toBeGreaterThan(0.6); // gear route is not a shortcut that makes the catch count pointless …
      expect(ratio).toBeLessThan(1.3); // … and not a wall that makes the gear route pointless
    }
  });

  it('the boat the late game needs arrives around when the fish count does (neither a trivial nor a blocking gate)', () => {
    const { boatAt } = greedySeller();
    for (const l of LOCATIONS.filter((x) => x.unlock.strict)) {
      const ratio = boatAt[l.unlock.boat] / l.unlock.fish;
      expect(ratio, l.id).toBeGreaterThan(0.6);
      expect(ratio, l.id).toBeLessThan(1.3);
    }
  });

  it('every location is reachable by saving up (no dead ends), and each rod level opens one stage', () => {
    const { viaGear } = greedySeller();
    for (const l of LOCATIONS) expect(viaGear[l.id]).toBeDefined();
    const needs = LOCATIONS.map((l) => l.unlock.gear);
    expect(Math.max(...needs)).toBe(MAX_GEAR);
    for (let i = 1; i < needs.length; i++) expect(needs[i] - needs[i - 1]).toBeLessThanOrEqual(1);
  });
});

import { castDistanceM, MIN_CAST_M } from '../src/core/progression';
describe('casting distance', () => {
  it('better rods reach strictly further', () => {
    for (let i = 1; i < GEAR.length; i++) expect(GEAR[i].reachM).toBeGreaterThan(GEAR[i - 1].reachM);
  });
  it('a cast scales from the minimum to the rod\'s reach with power, clamped', () => {
    expect(castDistanceM(0, 30)).toBe(MIN_CAST_M);
    expect(castDistanceM(1, 30)).toBe(30);
    expect(castDistanceM(1, 130)).toBe(130);
    expect(castDistanceM(2, 30)).toBe(30);
    expect(castDistanceM(-1, 30)).toBe(MIN_CAST_M);
    expect(castDistanceM(0.5, 130)).toBeGreaterThan(castDistanceM(0.5, 30));
  });
});

describe('boat and hold', () => {
  it('start at the first tier; buying needs the coins and stops at the top', () => {
    const p = new Progress(store());
    expect(p.boat.name).toBe('Rowboat');
    expect(p.holdSpec.name).toBe('Cramped Hull');
    expect(p.buyNextBoat()).toBe(false);
    p.grant(BOATS.slice(1).reduce((a, b) => a + b.cost, 0));
    while (p.buyNextBoat()) {
      /* upgrade */
    }
    expect(p.boatLevel).toBe(BOATS.length);
    expect(p.nextBoat).toBeNull();
    expect(p.coins).toBe(0);
  });

  it('the hull grid only takes what fits; a fish with no room waits on deck but still counts as caught', () => {
    const p = new Progress(store());
    const cap = p.holdCapacity;
    for (let i = 0; i < cap; i++) expect(p.recordCatch(fish({ weightKg: 0.1 })).kept).toBe(true); // one cell each
    expect(p.holdFull).toBe(true);
    expect(p.usedCells).toBe(cap);
    const extra = p.recordCatch(fish({ weightKg: 0.1 }));
    expect(extra.kept).toBe(false);
    expect(p.pending?.id).toBe(extra.id);
    expect(p.hold.length).toBe(cap);
    expect(p.totalCaught).toBe(cap + 1);
    p.sellAll();
    expect(p.recordCatch(fish()).kept).toBe(true); // selling makes room again
  });

  it('a bigger hold holds more, and capacities only grow', () => {
    for (let i = 1; i < HOLDS.length; i++) expect(HOLDS[i].capacity).toBeGreaterThan(HOLDS[i - 1].capacity);
    const p = new Progress(store());
    p.grant(HOLDS[1].cost);
    expect(p.buyNextHold()).toBe(true);
    expect(p.holdCapacity).toBe(HOLDS[1].capacity);
  });

  it('boat and hold levels persist, and a hand-edited save is clamped', () => {
    const st = store();
    const a = new Progress(st);
    a.grant(BOATS[1].cost + HOLDS[1].cost);
    a.buyNextBoat();
    a.buyNextHold();
    const b = new Progress(st);
    expect(b.boatLevel).toBe(2);
    expect(b.holdLevel).toBe(2);
    st.setItem('itd.progress.v1', JSON.stringify({ boatLevel: 99, holdLevel: -4, researchPoints: -5, techniques: { quickEyes: 99, nonsense: 3 } }));
    const c = new Progress(st);
    expect([c.boatLevel, c.holdLevel, c.researchPoints, c.techniqueLevel('quickEyes')]).toEqual([BOATS.length, 1, 0, 3]);
  });

  it('mid-game spots need the boat as well as the fish or rod; late spots need fish AND boat', () => {
    const [, , , frostbite, , trench] = LOCATIONS;
    const p = new Progress(store());
    for (let i = 0; i < frostbite.unlock.fish; i++) p.recordCatch(fish());
    expect(p.isUnlocked(frostbite)).toBe(false); // plenty of fish, wrong boat
    p.grant(BOATS[1].cost);
    p.buyNextBoat();
    expect(p.isUnlocked(frostbite)).toBe(true);
    // the trench: a rod and boat bought outright are no use without the fish
    const q = new Progress(store());
    q.grant(GEAR.slice(1).reduce((a, g) => a + g.cost, 0) + BOATS.slice(1).reduce((a, b) => a + b.cost, 0));
    while (q.buyNextGear() || q.buyNextBoat()) {
      /* upgrade */
    }
    expect(q.isUnlocked(trench)).toBe(false);
    for (let i = 0; i < trench.unlock.fish; i++) q.recordCatch(fish());
    expect(q.isUnlocked(trench)).toBe(true);
    expect(requirementText(trench, new Progress(store()).unlockStatus(trench))).toMatch(/and own the Trawler/);
  });
});
