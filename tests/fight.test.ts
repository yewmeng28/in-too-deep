import { describe, expect, it } from 'vitest';
import { DEFAULT_FIGHT, FishFightSystem } from '../src/core/FishFightSystem';
import { TILAPIA, type FishSpecies } from '../src/core/fishData';
import { seededRng } from '../src/core/rng';
import { input, makeSession, run, toFight } from './helpers';

/** a fish that pulls hard to the right all the time, so counter / tension logic is easy to assert */
const BRUTE: FishSpecies = {
  ...TILAPIA,
  id: 'brute',
  pullStrength: 90,
  behaviour: { ...TILAPIA.behaviour, calmPull: [0.9, 0.9], calmDuration: [100, 100], dartChance: 0, burstChance: 0 },
};

function fight(species: FishSpecies = TILAPIA, seed = 1, q: 'GOOD' | 'PERFECT' = 'GOOD'): FishFightSystem {
  const f = new FishFightSystem(seededRng(seed));
  f.start(species, q);
  return f;
}
type In = { counter: number; reel: boolean };
const step = (f: FishFightSystem, secs: number, inp: In | ((f: FishFightSystem) => In)) => {
  const get = (): In => (typeof inp === 'function' ? inp(f) : inp);
  let last = f.update(0, get());
  for (let i = 0; i < Math.round(secs * 60); i++) {
    last = f.update(1 / 60, get());
    if (last.outcome) break;
  }
  return last;
};
/** tilt against the fish (exactly opposite to its current pull) */
const against = (f: FishFightSystem): number => -Math.sign(f.pull);

describe('FishFightSystem ranges and start state', () => {
  it('starts inside its documented ranges', () => {
    const f = fight();
    expect(f.state.tension).toBeGreaterThanOrEqual(0);
    expect(f.state.tension).toBeLessThanOrEqual(100);
    expect(f.state.fishStamina).toBeGreaterThan(0);
    expect(f.state.fishStamina).toBeLessThanOrEqual(100);
    expect(f.state.fishDistance).toBeGreaterThan(0);
    expect(f.state.fishDistance).toBeLessThan(100);
  });

  it('keeps every variable clamped to 0..100 under arbitrary abuse', () => {
    const f = fight(BRUTE);
    for (let i = 0; i < 60 * 40; i++) {
      const r = f.update(1 / 60, { counter: Math.sin(i) * 3, reel: i % 90 < 60 });
      expect(f.state.tension).toBeGreaterThanOrEqual(0);
      expect(f.state.tension).toBeLessThanOrEqual(100);
      expect(f.state.fishStamina).toBeGreaterThanOrEqual(0);
      expect(f.state.fishDistance).toBeGreaterThanOrEqual(0);
      expect(f.state.fishDistance).toBeLessThanOrEqual(100);
      if (r.outcome) break;
    }
  });
});

describe('tension', () => {
  it('rises while reeling and falls when the reel is released', () => {
    const f = fight(TILAPIA, 3);
    f.state.tension = 30;
    const before = f.state.tension;
    step(f, 1.0, { counter: 0, reel: true });
    const reeled = f.state.tension;
    expect(reeled).toBeGreaterThan(before);
    step(f, 1.2, { counter: 0, reel: false });
    expect(f.state.tension).toBeLessThan(reeled);
  });

  it('a fish pulling unopposed builds more tension than one that is countered', () => {
    const a = fight(BRUTE, 1);
    const b = fight(BRUTE, 1);
    step(a, 1.5, { counter: 0, reel: false });
    step(b, 1.5, (f) => ({ counter: against(f), reel: false })); // tilt against whichever way the brute pulls
    expect(a.state.tension).toBeGreaterThan(b.state.tension + 10);
  });

  it('countering the WRONG way is worse than not countering', () => {
    const none = fight(BRUTE, 1);
    const wrong = fight(BRUTE, 1);
    step(none, 1.0, { counter: 0, reel: false });
    step(wrong, 1.0, (f) => ({ counter: -against(f), reel: false })); // tilt WITH the pull
    expect(wrong.state.tension).toBeGreaterThan(none.state.tension);
  });

  it('reeling while tension is already high punishes harder than reeling in the safe zone', () => {
    const safe = fight(TILAPIA, 2);
    const hot = fight(TILAPIA, 2);
    safe.state.tension = 40;
    hot.state.tension = 90;
    step(safe, 0.3, { counter: 0, reel: true });
    step(hot, 0.3, { counter: 0, reel: true });
    expect(hot.state.tension - 90).toBeGreaterThan(safe.state.tension - 40);
  });

  it('tension never goes below 0', () => {
    const f = fight(TILAPIA, 2);
    step(f, 5, { counter: 0, reel: false });
    expect(f.state.tension).toBe(0);
  });

  it('classifies tension zones', () => {
    const f = fight();
    f.state.tension = 10;
    expect(f.zone()).toBe('SLACK');
    f.state.tension = 50;
    expect(f.zone()).toBe('SAFE');
    f.state.tension = 80;
    expect(f.zone()).toBe('WARNING');
    f.state.tension = 95;
    expect(f.zone()).toBe('DANGER');
  });
});

describe('line breaking', () => {
  it('snaps after tension is held at 100 for the grace period', () => {
    const f = fight(BRUTE, 1);
    f.state.tension = 100;
    const r = step(f, 2, { counter: 1, reel: true }); // wrong way + reeling
    expect(r.outcome).toBe('ESCAPED');
    expect(r.reason).toBe('LINE_BROKE');
  });

  it('does not snap on a momentary spike (forgiving grace period)', () => {
    const f = fight(TILAPIA, 1);
    f.state.tension = 100;
    const r = f.update(0.1, { counter: 0, reel: false }); // released immediately
    expect(r.outcome).toBeNull();
  });

  it('a session whose player mashes REEL and ignores the fish loses the line', () => {
    const s = makeSession(8);
    toFight(s, true);
    run(s, 40, { reelHeld: true, horizontal: 0 });
    // either it broke, or the fish got away – it must NOT be a free catch while ignoring tension management
    expect(['FISH_ESCAPED', 'CAUGHT']).toContain(s.state);
    const broke = Array.from({ length: 12 }).some((_, i) => {
      const t = makeSession(100 + i);
      toFight(t, false);
      run(t, 40, { reelHeld: true });
      return t.escapeReason === 'LINE_BROKE';
    });
    expect(broke).toBe(true);
  });
});

describe('stamina and retrieval', () => {
  it('stamina drains faster when reeling inside the safe zone than when idle', () => {
    const idle = fight(TILAPIA, 5);
    const good = fight(TILAPIA, 5);
    good.state.tension = 45;
    const startA = idle.state.fishStamina;
    step(idle, 1, { counter: 0, reel: false });
    // hold tension in the safe band by pulsing the reel
    for (let i = 0; i < 60; i++) good.update(1 / 60, { counter: 0, reel: good.state.tension < 55 });
    expect(startA - idle.state.fishStamina).toBeLessThan(startA - good.state.fishStamina);
  });

  it('an exhausted fish stops pulling and is reeled in faster', () => {
    const tired = fight(TILAPIA, 5);
    const fresh = fight(TILAPIA, 5);
    tired.state.fishStamina = 0;
    tired.state.tension = 40;
    fresh.state.tension = 40;
    const dT = tired.state.fishDistance;
    const dF = fresh.state.fishDistance;
    step(tired, 1, { counter: 0, reel: true });
    step(fresh, 1, { counter: 0, reel: true });
    expect(dT - tired.state.fishDistance).toBeGreaterThan(dF - fresh.state.fishDistance);
    expect(Math.abs(tired.pull)).toBeLessThan(0.01);
    expect(tired.phase).toBe('EXHAUSTED');
  });

  it('reaching distance 0 counts as CAUGHT', () => {
    const f = fight(TILAPIA, 5);
    f.state.fishStamina = 0;
    f.state.fishDistance = 2;
    f.state.tension = 40;
    const r = step(f, 2, { counter: 0, reel: true });
    expect(r.outcome).toBe('CAUGHT');
    expect(f.state.fishDistance).toBe(0);
  });

  it('a skilled scripted player (counter + pulse the reel) lands a tilapia reliably', () => {
    let caught = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const f = fight(TILAPIA, seed, 'GOOD');
      let outcome: string | null = null;
      for (let i = 0; i < 60 * 60 && !outcome; i++) {
        const counter = Math.max(-1, Math.min(1, -f.pull * 1.6)); // tilt against the pull
        const reel = f.state.tension < 62; // release before it gets dangerous
        const r = f.update(1 / 60, { counter, reel });
        outcome = r.outcome;
      }
      if (outcome === 'CAUGHT') caught++;
    }
    expect(caught).toBeGreaterThanOrEqual(19); // beginner-friendly fish
  });

  it('a passive player (never reels) does not catch the fish – it times out or escapes', () => {
    const f = fight(TILAPIA, 9);
    const r = step(f, 70, { counter: 0, reel: false });
    expect(r.outcome).toBe('ESCAPED');
  });
});

describe('escaping', () => {
  it('the fish escapes if it drags the line all the way out', () => {
    const f = fight(TILAPIA, 4);
    f.state.fishDistance = 99.9;
    f.state.tension = 0;
    const r = step(f, 5, { counter: 0, reel: false });
    expect(r.outcome).toBe('ESCAPED');
    expect(r.reason).toBe('FISH_GOT_AWAY');
  });

  it('the fight times out when the player takes too long', () => {
    const f = fight(TILAPIA, 4);
    f.state.fishDistance = 50;
    // keep it alive but unproductive: tiny reel pulses cannot beat the timeout
    let r = f.update(0, { counter: 0, reel: false });
    for (let i = 0; i < 60 * 61 && !r.outcome; i++) {
      f.state.fishDistance = 50;
      f.state.fishStamina = 100;
      r = f.update(1 / 60, { counter: -f.pull, reel: false });
    }
    expect(r.outcome).toBe('ESCAPED');
    expect(r.reason).toBe('TOO_SLOW');
    expect(f.elapsed).toBeGreaterThanOrEqual(DEFAULT_FIGHT.maxFightTime);
  });

  it('a session records the reason and offers FISH AGAIN', () => {
    const s = makeSession(8);
    toFight(s, false);
    for (let i = 0; i < 60 * 80 && s.state === 'FISH_FIGHT'; i++) s.update(1 / 60, input({ reelHeld: false }));
    expect(s.state).toBe('FISH_ESCAPED');
    expect(s.escapeReason).not.toBeNull();
    expect(s.fishAgain()).toBe(false); // result lockout
    run(s, 0.7);
    expect(s.fishAgain()).toBe(true);
    expect(s.state).toBe('IDLE');
  });
});

describe('fish behaviour', () => {
  it('produces lateral movement in both directions and telegraphs bursts', () => {
    const f = fight(TILAPIA, 21);
    const signs = new Set<number>();
    const phases = new Set<string>();
    for (let i = 0; i < 60 * 40; i++) {
      f.state.fishStamina = 100; // keep it lively
      f.state.fishDistance = 50;
      f.state.tension = 40;
      f.update(1 / 60, { counter: -f.pull, reel: false });
      if (Math.abs(f.pull) > 0.2) signs.add(Math.sign(f.pull));
      phases.add(f.phase);
    }
    expect(signs.size).toBe(2);
    expect(phases.has('DART')).toBe(true);
    expect(phases.has('TELEGRAPH')).toBe(true);
    expect(phases.has('BURST')).toBe(true);
  });
});
