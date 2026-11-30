import { describe, expect, it } from 'vitest';
import { TILAPIA } from '../src/core/fishData';
import { input, makeSession, run, toBite, toFight } from './helpers';

/** plays a competent fight and returns when a result state is reached */
function playFight(s: ReturnType<typeof makeSession>): void {
  for (let i = 0; i < 60 * 70 && s.state === 'FISH_FIGHT'; i++) {
    const snap = s.getSnapshot();
    s.update(1 / 60, input({ horizontal: Math.max(-1, Math.min(1, -snap.fishPull * 1.6)), reelHeld: snap.tension < 62 }));
  }
}

describe('FishingSession full loop', () => {
  it('goes IDLE -> AIMING -> CASTING -> WAITING -> BITE -> HOOKING -> FIGHT -> CAUGHT -> IDLE', () => {
    const s = makeSession(3);
    const seen: string[] = [s.state];
    s.machine.onEnter((to) => seen.push(to));
    s.update(1 / 60, input({ horizontal: 1 })); // tilting starts aiming
    expect(s.state).toBe('AIMING');
    run(s, 0.5, { horizontal: 1, vertical: 1 });
    s.update(1 / 60, input({ castPressed: true }));
    expect(s.state).toBe('CASTING');
    run(s, 1.1);
    expect(s.state).toBe('WAITING_FOR_BITE');
    let guard = 0;
    while (s.state === 'WAITING_FOR_BITE' && guard++ < 60 * 20) s.update(1 / 60, input());
    expect(s.state).toBe('BITE_DETECTED');
    run(s, 0.3);
    s.update(1 / 60, input({ hookPressed: true }));
    run(s, 0.6);
    expect(s.state).toBe('FISH_FIGHT');
    playFight(s);
    expect(s.state).toBe('CAUGHT');
    run(s, 0.7);
    expect(s.fishAgain()).toBe(true);
    expect(seen).toEqual([
      'IDLE', 'AIMING', 'CASTING', 'WAITING_FOR_BITE', 'BITE_DETECTED', 'HOOKING', 'FISH_FIGHT', 'CAUGHT', 'IDLE',
    ]);
  });

  it('casting directly from IDLE works with the default aim', () => {
    const s = makeSession(1);
    s.update(1 / 60, input({ castPressed: true }));
    expect(s.state).toBe('CASTING');
    expect(s.aim).toEqual({ x: 0, power: 0.5 });
  });

  it('aiming moves with tilt and is clamped; neutral holds it', () => {
    const s = makeSession(1);
    run(s, 3, { horizontal: 1, vertical: 1 });
    expect(s.aim.x).toBe(1);
    expect(s.aim.power).toBe(1);
    run(s, 3, { horizontal: -1, vertical: -1 });
    expect(s.aim.x).toBe(-1);
    expect(s.aim.power).toBe(0);
    const held = { ...s.aim };
    run(s, 1, {});
    expect(s.aim).toEqual(held);
  });

  it('a flick-cast supplies its own power and keeps the aimed direction', () => {
    const s = makeSession(1);
    run(s, 1, { horizontal: 1 });
    const x = s.aim.x;
    s.update(1 / 60, input({ castPressed: true, gestureCastPower: 1 }));
    expect(s.aim.power).toBe(1);
    expect(s.aim.x).toBe(x);
  });

  it('CASTING lasts the configured flight time and emits cast + landed events', () => {
    const s = makeSession(1);
    s.update(1 / 60, input({ castPressed: true }));
    run(s, 0.5);
    expect(s.state).toBe('CASTING');
    expect(s.getSnapshot().castProgress).toBeGreaterThan(0.4);
    run(s, 0.5);
    expect(s.state).toBe('WAITING_FOR_BITE');
    const t = s.drainEvents().map((e) => e.type);
    expect(t).toEqual(expect.arrayContaining(['cast', 'landed']));
  });

  it('weight rolls inside the species range and the catch is recorded for the session', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const s = makeSession(seed);
      toFight(s, true);
      playFight(s);
      expect(s.state).toBe('CAUGHT');
      const c = s.lastCatch!;
      expect(c.speciesName).toBe('Tilapia');
      expect(c.weightKg).toBeGreaterThanOrEqual(TILAPIA.weightRangeKg[0]);
      expect(c.weightKg).toBeLessThanOrEqual(TILAPIA.weightRangeKg[1]);
      expect(s.caughtThisSession).toContain(c);
    }
  });

  it('you can fish again immediately after both outcomes', () => {
    const s = makeSession(6);
    toBite(s);
    run(s, 1.7); // miss
    expect(s.state).toBe('FISH_ESCAPED');
    run(s, 0.7);
    s.update(1 / 60, input({ castPressed: true })); // Space / CAST dismisses the result
    expect(s.state).toBe('IDLE');
    s.update(1 / 60, input({ castPressed: true }));
    expect(s.state).toBe('CASTING');
  });

  it('cancel() backs out of aiming and of an empty line, and is ignored elsewhere', () => {
    const s = makeSession(1);
    run(s, 0.2, { horizontal: 1 });
    expect(s.cancel()).toBe(true);
    expect(s.state).toBe('IDLE');
    expect(s.cancel()).toBe(false);
  });

  it('ignores inputs that do not apply to the current state (no invalid-transition errors)', () => {
    const s = makeSession(1);
    expect(() => run(s, 2, { hookPressed: true, reelHeld: true })).not.toThrow(); // IDLE
    expect(s.state).toBe('IDLE');
    s.update(1 / 60, input({ castPressed: true }));
    expect(() => run(s, 0.5, { castPressed: true, hookPressed: true })).not.toThrow(); // CASTING
    expect(s.state).toBe('CASTING');
  });

  it('snapshot exposes the values the UI needs', () => {
    const s = makeSession(2);
    toFight(s, true);
    const snap = s.getSnapshot();
    expect(snap.state).toBe('FISH_FIGHT');
    expect(snap.tension).toBeGreaterThanOrEqual(0);
    expect(snap.fishStamina).toBeGreaterThan(0);
    expect(snap.fishDistance).toBeGreaterThan(0);
    expect(['SLACK', 'SAFE', 'WARNING', 'DANGER']).toContain(snap.tensionZone);
  });
});
