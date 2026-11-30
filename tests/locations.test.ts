import { describe, expect, it } from 'vitest';
import { ALL_SPECIES, SPECIES } from '../src/core/fishData';
import { FishFightSystem } from '../src/core/FishFightSystem';
import { DEFAULT_LOCATION, getLocation, LOCATIONS, pickSpecies, rarityOf } from '../src/core/locations';
import { seededRng } from '../src/core/rng';
import { FishingStateMachine } from '../src/core/FishingStateMachine';
import { input, makeSession, run, toBite } from './helpers';

describe('locations', () => {
  it('there are eight distinct locations, ordered from early to end game', () => {
    expect(LOCATIONS.map((l) => l.id)).toEqual(['stillwater', 'driftwood', 'mistveil', 'frostbite', 'jadelotus', 'trench', 'cinder', 'atlantis']);
    expect(new Set(LOCATIONS.map((l) => l.name)).size).toBe(8);
    const order = { EARLY: 0, MID: 1, LATE: 2, END: 3 } as const;
    const stages = LOCATIONS.map((l) => order[l.stage]);
    expect([...stages].sort((a, b) => a - b)).toEqual(stages); // never goes backwards
    expect(LOCATIONS[LOCATIONS.length - 1].stage).toBe('END');
  });

  it('every location only references known species, with positive weights and sane bite timing', () => {
    for (const l of LOCATIONS) {
      expect(l.species.length).toBeGreaterThanOrEqual(4);
      for (const s of l.species) {
        expect(SPECIES[s.id]).toBeDefined();
        expect(s.weight).toBeGreaterThan(0);
      }
      expect(l.biteDelay[0]).toBeGreaterThan(0);
      expect(l.biteDelay[1]).toBeGreaterThan(l.biteDelay[0]);
      expect(l.hints[1]).toBeGreaterThanOrEqual(l.hints[0]);
    }
  });

  it('every species is catchable somewhere, and every species has a unique sprite key', () => {
    const used = new Set(LOCATIONS.flatMap((l) => l.species.map((s) => s.id)));
    for (const s of ALL_SPECIES) expect(used.has(s.id)).toBe(true);
    expect(new Set(ALL_SPECIES.map((s) => s.spriteKey)).size).toBe(ALL_SPECIES.length);
    expect(ALL_SPECIES.length).toBe(41);
  });

  it('getLocation falls back to the default for unknown ids', () => {
    expect(getLocation('trench').id).toBe('trench');
    expect(getLocation('nope')).toBe(DEFAULT_LOCATION);
  });

  it('pickSpecies only returns species from the table and follows the weights', () => {
    const loc = getLocation('stillwater');
    const rng = seededRng(5);
    const counts: Record<string, number> = {};
    const N = 6000;
    for (let i = 0; i < N; i++) {
      const s = pickSpecies(loc, rng);
      counts[s.id] = (counts[s.id] ?? 0) + 1;
    }
    expect(Object.keys(counts).sort()).toEqual(loc.species.map((s) => s.id).sort());
    const total = loc.species.reduce((a, s) => a + s.weight, 0);
    for (const s of loc.species) {
      expect(Math.abs(counts[s.id] / N - s.weight / total)).toBeLessThan(0.03);
    }
  });

  it('rarity follows the share of the table', () => {
    const loc = getLocation('stillwater');
    expect(rarityOf(loc, 'tilapia')).toBe('COMMON');
    expect(rarityOf(loc, 'catfish')).toBe('UNCOMMON');
    expect(rarityOf(loc, 'carp')).toBe('RARE');
    expect(rarityOf(getLocation('jadelotus'), 'dragon-carp')).toBe('RARE');
    expect(rarityOf(getLocation('trench'), 'great-white')).toBe('RARE');
    expect(rarityOf(loc, 'not-here')).toBe('RARE');
  });
});

describe('session + locations', () => {
  it('setLocation applies the location bite timing and species table', () => {
    const s = makeSession(2);
    s.setLocation(getLocation('mistveil'));
    expect(s.location?.id).toBe('mistveil');
    const ids = new Set(getLocation('mistveil').species.map((x) => x.id));
    for (let i = 0; i < 20; i++) {
      s.update(1 / 60, input({ castPressed: true }));
      expect(ids.has(s.species.aberration?.baseSpeciesId ?? s.species.id)).toBe(true);
      s.resetToIdle();
    }
  });

  it('a seeded session picks a (varying) species per cast from the location table', () => {
    const s = makeSession(9);
    s.setLocation(getLocation('trench'));
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      s.update(1 / 60, input({ castPressed: true }));
      seen.add(s.species.id);
      s.resetToIdle();
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });

  it('the bite delay respects the location (slow marsh vs. dev ?fast override)', () => {
    const marsh = makeSession(3);
    marsh.setLocation(getLocation('mistveil'));
    marsh.update(1 / 60, input({ castPressed: true }));
    run(marsh, 1.1);
    const d = marsh.biting.biteDelay;
    expect(d).toBeGreaterThanOrEqual(6);
    expect(d).toBeLessThanOrEqual(14);

    const fast = makeSession(3);
    fast.biteOverride = { minDelay: 1, maxDelay: 2, hints: [1, 1] };
    fast.setLocation(getLocation('mistveil'));
    fast.update(1 / 60, input({ castPressed: true }));
    run(fast, 1.1);
    expect(fast.biting.biteDelay).toBeLessThanOrEqual(2);
  });

  it('setLocation / resetToIdle abandon a fight cleanly and fishing works again after', () => {
    const s = makeSession(4);
    s.setLocation(getLocation('driftwood'));
    toBite(s);
    expect(s.state).toBe('BITE_DETECTED');
    s.setLocation(getLocation('trench')); // sail away mid-bite
    expect(s.state).toBe('IDLE');
    s.update(1 / 60, input({ castPressed: true }));
    expect(s.state).toBe('CASTING');
    toBite(makeSession(4)); // sanity: helper still works for fresh sessions
  });

  it('caught fish carry tier, rarity and location', () => {
    const s = makeSession(1);
    s.setLocation(getLocation('stillwater'));
    // deterministic quick catch: drive the fight system directly through the session
    s.update(1 / 60, input({ castPressed: true }));
    run(s, 1.1);
    let guard = 0;
    while (s.state === 'WAITING_FOR_BITE' && guard++ < 60 * 20) s.update(1 / 60, input());
    run(s, 0.3);
    s.update(1 / 60, input({ hookPressed: true }));
    run(s, 0.6);
    for (let i = 0; i < 60 * 95 && s.state === 'FISH_FIGHT'; i++) {
      const snap = s.getSnapshot();
      s.update(1 / 60, input({ horizontal: Math.max(-1, Math.min(1, -snap.fishPull * 1.6)), reelHeld: snap.tension < 62 }));
    }
    expect(s.state).toBe('CAUGHT');
    const c = s.lastCatch!;
    expect(c.locationId).toBe('stillwater');
    expect(['COMMON', 'UNCOMMON', 'RARE']).toContain(c.rarity);
    expect(c.tier).toBeGreaterThanOrEqual(1);
  });
});

describe('mid / late / end-game regions', () => {
  const ids = (loc: string) => getLocation(loc).species.map((x) => x.id);
  const sprites = Object.keys(import.meta.glob('../src/assets/fishing/fish/*.png', { query: '?url', import: 'default' }));
  const sceneFiles = Object.keys(import.meta.glob('../src/assets/fishing/scenes/*.png', { query: '?url', import: 'default' }));

  it('Koi moved out of the lake and the marsh into the oriental lagoon', () => {
    expect(ids('stillwater')).not.toContain('koi');
    expect(ids('mistveil')).not.toContain('koi');
    expect(ids('jadelotus')).toContain('koi');
    expect(ids('jadelotus')).toContain('dragon-carp');
  });

  it('each new region has its own species, and the merfolk live only in Atlantis', () => {
    expect(ids('frostbite')).toEqual(expect.arrayContaining(['arctic-char', 'cod', 'icefish', 'wolffish', 'narwhal', 'greenland-shark']));
    expect(ids('cinder')).toEqual(expect.arrayContaining(['cinder-crab', 'fire-eel', 'lava-salamander', 'obsidian-ray', 'pyre-puffer', 'magma-serpent']));
    expect(ids('atlantis')).toEqual(expect.arrayContaining(['merman', 'mermaid', 'nautilus', 'pearl-clam', 'royal-angelfish', 'leafy-sea-dragon']));
    for (const l of LOCATIONS) if (l.id !== 'atlantis') expect(l.species.map((x) => x.id)).not.toContain('merman');
    for (const l of LOCATIONS) if (l.id !== 'atlantis') expect(l.species.map((x) => x.id)).not.toContain('mermaid');
  });

  it('the merfolk and other bosses are rare catches', () => {
    expect(rarityOf(getLocation('atlantis'), 'merman')).toBe('RARE');
    expect(rarityOf(getLocation('atlantis'), 'mermaid')).toBe('RARE');
    expect(rarityOf(getLocation('cinder'), 'magma-serpent')).toBe('RARE');
    expect(rarityOf(getLocation('frostbite'), 'narwhal')).toBe('RARE');
  });

  it('difficulty ramps with the stage (average tier of what lives there)', () => {
    const avgTier = (id: string) => {
      const loc = getLocation(id);
      const total = loc.species.reduce((a, s) => a + s.weight, 0);
      return loc.species.reduce((a, s) => a + SPECIES[s.id].tier * s.weight, 0) / total;
    };
    expect(avgTier('stillwater')).toBeLessThan(avgTier('frostbite'));
    expect(avgTier('frostbite')).toBeLessThan(avgTier('cinder'));
    expect(avgTier('stillwater')).toBeLessThan(avgTier('atlantis'));
    expect(avgTier('atlantis')).toBeGreaterThan(3.3);
  });

  it('every location has its art on disk, including optional overlay layers', () => {
    for (const l of LOCATIONS) {
      for (const part of ['sky', 'clouds', 'far', 'near', 'water', 'shimmer', 'preview']) {
        expect(sceneFiles).toContain(`../src/assets/fishing/scenes/${l.id}-${part}.png`);
      }
      if (l.look.overlay) expect(sceneFiles).toContain(`../src/assets/fishing/scenes/${l.id}-overlay.png`);
    }
  });

  it('every species that can be caught anywhere has a sprite', () => {
    for (const l of LOCATIONS) for (const s of l.species) expect(sprites).toContain(`../src/assets/fishing/fish/${s.id}.png`);
    expect(sprites.length).toBeGreaterThanOrEqual(41);
  });

  it('particles and overlays are configured sensibly', () => {
    const kinds = LOCATIONS.map((l) => l.look.particles?.kind).filter(Boolean);
    expect(new Set(kinds)).toEqual(new Set(['snow', 'petal', 'ember', 'bubble']));
    for (const l of LOCATIONS) {
      if (l.look.particles) expect(l.look.particles.count).toBeGreaterThan(10);
      if (l.look.overlay) expect(l.look.overlay.speed).toBeGreaterThan(0);
    }
  });
});

describe('FishingStateMachine.reset', () => {
  it('forces IDLE from any state and notifies listeners once', () => {
    const m = new FishingStateMachine('FISH_FIGHT');
    const log: string[] = [];
    m.onEnter((to, from) => log.push(`${from}->${to}`));
    m.reset();
    expect(m.state).toBe('IDLE');
    expect(log).toEqual(['FISH_FIGHT->IDLE']);
    m.reset();
    expect(log.length).toBe(1);
  });
});

/** a skilled bot: tilt exactly against the pull, pulse the reel below the danger band */
function fightBot(id: string, seed: number): { caught: boolean; seconds: number } {
  const f = new FishFightSystem(seededRng(seed));
  f.start(SPECIES[id], 'GOOD');
  for (let i = 0; i < 60 * 130; i++) {
    const r = f.update(1 / 60, { counter: Math.max(-1, Math.min(1, -f.pull * 1.6)), reel: f.state.tension < 62 });
    if (r.outcome) return { caught: r.outcome === 'CAUGHT', seconds: f.elapsed };
  }
  return { caught: false, seconds: 130 };
}

describe('species balance (simulated players – not human playtests)', () => {
  it('a skilled player lands every species at least 90% of the time', () => {
    for (const s of ALL_SPECIES) {
      let ok = 0;
      for (let i = 1; i <= 15; i++) if (fightBot(s.id, i).caught) ok++;
      expect(ok / 15).toBeGreaterThanOrEqual(0.9);
    }
  });

  it('higher tiers take longer to land than beginner fish', () => {
    const avg = (id: string) => {
      let t = 0;
      for (let i = 1; i <= 10; i++) t += fightBot(id, i).seconds;
      return t / 10;
    };
    expect(avg('great-white')).toBeGreaterThan(avg('tilapia') + 6);
    expect(avg('hammerhead')).toBeGreaterThan(avg('perch') + 5);
    expect(avg('catfish')).toBeGreaterThan(avg('tilapia'));
  });

  it('nobody can win by never reeling', () => {
    for (const s of ALL_SPECIES) {
      const f = new FishFightSystem(seededRng(3));
      f.start(s, 'GOOD');
      let outcome: string | null = null;
      for (let i = 0; i < 60 * 100 && !outcome; i++) outcome = f.update(1 / 60, { counter: -Math.sign(f.pull), reel: false }).outcome;
      expect(outcome).toBe('ESCAPED');
    }
  });

  it('weight ranges are valid and tiers are 1..5', () => {
    for (const s of ALL_SPECIES) {
      expect(s.weightRangeKg[0]).toBeGreaterThan(0);
      expect(s.weightRangeKg[1]).toBeGreaterThan(s.weightRangeKg[0]);
      expect([1, 2, 3, 4, 5]).toContain(s.tier);
    }
  });
});
