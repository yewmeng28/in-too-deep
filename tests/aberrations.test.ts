import { describe, expect, it } from 'vitest';
import { ABERRATIONS, ABERRATIONS_BY_SPECIES, aberrationKey, aberrationSpriteKey, applyAberration, pickAberration } from '../src/core/aberrations';
import { Codex } from '../src/core/codex';
import { SPECIES } from '../src/core/fishData';
import { FishFightSystem } from '../src/core/FishFightSystem';
import { getLocation, LOCATIONS, pickCatch } from '../src/core/locations';
import { seededRng } from '../src/core/rng';
import type { CatchResult } from '../src/core/fishingTypes';
import { input, makeSession, run } from './helpers';

const spriteFiles = Object.keys(import.meta.glob('../src/assets/fishing/fish/aberrant/*.png', { query: '?url', import: 'default' }));

describe('aberration data', () => {
  it('has 101 aberrations over 41 species, 2–5 per species, none orphaned', () => {
    expect(ABERRATIONS.length).toBe(101);
    expect(Object.keys(ABERRATIONS_BY_SPECIES).length).toBe(41);
    for (const [sid, list] of Object.entries(ABERRATIONS_BY_SPECIES)) {
      expect(SPECIES[sid]).toBeDefined();
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(list.length).toBeLessThanOrEqual(5);
    }
    expect(ABERRATIONS_BY_SPECIES.sardine.length).toBe(5);
    expect(Math.max(...Object.values(ABERRATIONS_BY_SPECIES).map((l) => l.length))).toBe(5);
  });

  it('keys, names and sprite keys are unique; traits and auras are filled in', () => {
    expect(new Set(ABERRATIONS.map(aberrationKey)).size).toBe(101);
    expect(new Set(ABERRATIONS.map((a) => a.name)).size).toBe(101);
    expect(new Set(ABERRATIONS.map(aberrationSpriteKey)).size).toBe(101);
    for (const a of ABERRATIONS) {
      expect(a.trait.length).toBeGreaterThan(10);
      expect(a.aura).toBeGreaterThan(0);
      expect(a.weight).toBeGreaterThan(0);
    }
  });

  it('every aberration has its sprite file on disk', () => {
    for (const a of ABERRATIONS) {
      expect(spriteFiles).toContain(`../src/assets/fishing/fish/aberrant/${aberrationKey(a)}.png`);
    }
    expect(spriteFiles.length).toBe(101);
  });
});

describe('applyAberration', () => {
  it('produces a distinct, harder-tier effective species that keeps the base valid', () => {
    for (const a of ABERRATIONS) {
      const base = SPECIES[a.speciesId];
      const eff = applyAberration(base, a);
      expect(eff.name).toBe(a.name);
      expect(eff.id).toBe(aberrationKey(a));
      expect(eff.spriteKey).toBe(aberrationSpriteKey(a));
      expect(eff.tier).toBe(Math.min(5, base.tier + 1));
      expect(eff.aberration?.baseSpeciesId).toBe(base.id);
      expect(eff.weightRangeKg[0]).toBeGreaterThan(base.weightRangeKg[0] * 0.99);
      expect(eff.weightRangeKg[1]).toBeGreaterThan(eff.weightRangeKg[0]);
      expect(eff.reelResistance).toBeLessThanOrEqual(0.9);
      expect(eff.behaviour.burstChance).toBeLessThanOrEqual(0.6);
      expect(eff.behaviour.dartChance).toBeLessThanOrEqual(0.95);
      expect(eff.stamina).toBeGreaterThan(0);
      expect(eff.stamina).toBeLessThanOrEqual(100);
      expect(base.aberration).toBeUndefined(); // base is never mutated
    }
  });

  it('applies the specific modifiers', () => {
    const hollow = ABERRATIONS.find((a) => aberrationKey(a) === 'sardine-hollow')!;
    const eff = applyAberration(SPECIES.sardine, hollow);
    expect(eff.pullStrength).toBeCloseTo(SPECIES.sardine.pullStrength * 1.5);
    expect(eff.stamina).toBe(70);
    const tabby = ABERRATIONS.find((a) => aberrationKey(a) === 'catfish-tabby')!;
    expect(applyAberration(SPECIES.catfish, tabby).behaviour.burstTelegraph).toBe(0.3);
    const sub = ABERRATIONS.find((a) => aberrationKey(a) === 'great-white-submarine')!;
    expect(applyAberration(SPECIES['great-white'], sub).reelResistance).toBeCloseTo(0.87);
    const mud = ABERRATIONS.find((a) => aberrationKey(a) === 'catfish-mudhide')!;
    expect(applyAberration(SPECIES.catfish, mud).reelResistance).toBeCloseTo(0.9); // 0.72 + 0.2 is clamped to the 0.9 cap
  });
});

describe('rolling aberrant catches', () => {
  it('pickAberration only returns that species\' own aberrations, weighted', () => {
    const rng = seededRng(3);
    expect(['argus', 'rug']).toContain(pickAberration('flounder', rng)?.id);
    expect(pickAberration('nonexistent', rng)).toBeNull();
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(pickAberration('sardine', rng)!.id);
    expect([...seen].sort()).toEqual(['canned', 'gilded', 'hollow', 'lanternjaw', 'shoal']);
  });

  it('chance 0 never gives aberrations; chance 1 always does (when the species has some)', () => {
    const loc = { ...getLocation('stillwater') };
    const rng = seededRng(8);
    for (let i = 0; i < 300; i++) expect(pickCatch({ ...loc, aberrantChance: 0 }, rng).aberration).toBeUndefined();
    for (let i = 0; i < 300; i++) {
      const c = pickCatch({ ...loc, aberrantChance: 1 }, rng);
      // aberrant whenever the species has any (some newer species, e.g. Carp, do not yet)
      expect(c.aberration !== undefined || !ABERRATIONS_BY_SPECIES[c.id]).toBe(true);
    }
  });

  it('observed aberrant frequency tracks each location\'s chance, and darker places are stranger', () => {
    const freq: Record<string, number> = {};
    for (const loc of LOCATIONS) {
      const rng = seededRng(21);
      let n = 0;
      const N = 6000;
      for (let i = 0; i < N; i++) if (pickCatch(loc, rng).aberration) n++;
      freq[loc.id] = n / N;
      // the chance only applies when the rolled species has aberrations
      const total = loc.species.reduce((a, s) => a + s.weight, 0);
      const eligible = loc.species.filter((s) => ABERRATIONS_BY_SPECIES[s.id]).reduce((a, s) => a + s.weight, 0) / total;
      expect(Math.abs(freq[loc.id] - loc.aberrantChance * eligible)).toBeLessThan(0.03);
    }
    expect(freq.trench).toBeGreaterThan(freq.mistveil);
    expect(freq.mistveil).toBeGreaterThan(freq.stillwater);
  });

  it('a session rolls an aberrant fish on cast and reports it in the snapshot and catch', () => {
    const s = makeSession(5);
    s.setLocation({ ...getLocation('trench'), aberrantChance: 1 });
    s.update(1 / 60, input({ castPressed: true }));
    expect(s.species.aberration).toBeDefined();
    expect(s.getSnapshot().species.aberration?.baseSpeciesId).toBeDefined();
    run(s, 1.1);
    let guard = 0;
    while (s.state === 'WAITING_FOR_BITE' && guard++ < 60 * 30) s.update(1 / 60, input());
    run(s, 0.3);
    s.update(1 / 60, input({ hookPressed: true }));
    run(s, 0.6);
    for (let i = 0; i < 60 * 130 && s.state === 'FISH_FIGHT'; i++) {
      const snap = s.getSnapshot();
      s.update(1 / 60, input({ horizontal: Math.max(-1, Math.min(1, -snap.fishPull * 1.6)), reelHeld: snap.tension < 62 }));
    }
    expect(s.state).toBe('CAUGHT');
    const c = s.lastCatch!;
    expect(c.rarity).toBe('ABERRANT');
    expect(c.aberration?.name).toBe(c.speciesName);
    expect(c.aberration?.trait.length).toBeGreaterThan(5);
  });
});

describe('fighting aberrations', () => {
  const bot = (id: string, seed: number): boolean => {
    const a = ABERRATIONS.find((x) => aberrationKey(x) === id)!;
    const f = new FishFightSystem(seededRng(seed));
    f.start(applyAberration(SPECIES[a.speciesId], a), 'GOOD');
    for (let i = 0; i < 60 * 130; i++) {
      const r = f.update(1 / 60, { counter: Math.max(-1, Math.min(1, -f.pull * 1.6)), reel: f.state.tension < 62 });
      if (r.outcome) return r.outcome === 'CAUGHT';
    }
    return false;
  };

  it('a skilled player can land every aberration (≥ 85%)', () => {
    for (const a of ABERRATIONS) {
      let ok = 0;
      for (let i = 1; i <= 10; i++) if (bot(aberrationKey(a), i)) ok++;
      expect(ok / 10).toBeGreaterThanOrEqual(0.85);
    }
  });

  it('nobody lands an aberration without reeling', () => {
    for (const a of ABERRATIONS) {
      const f = new FishFightSystem(seededRng(4));
      f.start(applyAberration(SPECIES[a.speciesId], a), 'GOOD');
      let out: string | null = null;
      for (let i = 0; i < 60 * 130 && !out; i++) out = f.update(1 / 60, { counter: -Math.sign(f.pull), reel: false }).outcome;
      expect(out).toBe('ESCAPED');
    }
  });
});

describe('Codex (aberration log)', () => {
  const store = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
  };
  const result = (key: string | null): CatchResult => ({
    speciesId: key ?? 'tilapia',
    speciesName: 'x',
    weightKg: 1,
    hookQuality: 'GOOD',
    spriteKey: 'fish-x',
    aberration: key ? { key, name: 'n', trait: 't', baseSpeciesId: 'b' } : undefined,
  });

  it('records only aberrant catches, reports first discoveries, and persists', () => {
    const st = store();
    const c = new Codex(st);
    expect(c.total).toBe(101);
    expect(c.record(result(null))).toBe(false);
    expect(c.count).toBe(0);
    expect(c.record(result('sardine-hollow'))).toBe(true);
    expect(c.record(result('sardine-hollow'))).toBe(false); // already known
    expect(c.has('sardine-hollow')).toBe(true);
    expect(c.count).toBe(1);
    const again = new Codex(st); // a new session sees the saved log
    expect(again.has('sardine-hollow')).toBe(true);
    expect(again.count).toBe(1);
  });

  it('ignores unknown keys and survives corrupt or missing storage', () => {
    const st = store();
    st.setItem('itd.codex.v1', JSON.stringify(['sardine-hollow', 'not-real']));
    expect(new Codex(st).count).toBe(1);
    st.setItem('itd.codex.v1', '{not json');
    expect(new Codex(st).count).toBe(0);
    expect(new Codex(undefined).record(result('koi-ember'))).toBe(true);
    const boom = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    expect(() => new Codex(boom).record(result('koi-ember'))).not.toThrow();
  });
});
