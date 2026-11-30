import { describe, expect, it } from 'vitest';
import { DEFAULT_HOOK, HookingSystem } from '../src/core/HookingSystem';
import { input, makeSession, run, toBite } from './helpers';

describe('HookingSystem.evaluate', () => {
  const h = new HookingSystem(DEFAULT_HOOK);
  it('classifies by time since the bite', () => {
    expect(h.evaluate(0)).toBe('EARLY');
    expect(h.evaluate(0.1)).toBe('EARLY');
    expect(h.evaluate(0.2)).toBe('PERFECT');
    expect(h.evaluate(0.65)).toBe('PERFECT');
    expect(h.evaluate(0.9)).toBe('GOOD');
    expect(h.evaluate(1.5)).toBe('GOOD');
    expect(h.evaluate(1.6)).toBe('LATE');
  });
  it('reaction window is ~1.5 s and reports what is left', () => {
    expect(DEFAULT_HOOK.windowEnd).toBeCloseTo(1.5);
    expect(h.isExpired(1.4)).toBe(false);
    expect(h.isExpired(1.51)).toBe(true);
    expect(h.remaining(0)).toBe(1);
    expect(h.remaining(0.75)).toBeCloseTo(0.5);
    expect(h.remaining(5)).toBe(0);
  });
});

describe('hooking inside a session', () => {
  it('hooking too EARLY (before the fish commits) makes the fish escape', () => {
    const s = makeSession(1);
    toBite(s);
    run(s, 0.04);
    s.update(1 / 60, input({ hookPressed: true }));
    expect(s.state).toBe('FISH_ESCAPED');
    expect(s.escapeReason).toBe('EARLY_HOOK');
    expect(s.drainEvents()).toContainEqual({ type: 'hookResult', quality: 'EARLY' });
  });

  it('missing the window (LATE) makes the fish escape', () => {
    const s = makeSession(1);
    toBite(s);
    run(s, 1.6);
    expect(s.state).toBe('FISH_ESCAPED');
    expect(s.escapeReason).toBe('MISSED_HOOK');
    expect(s.hookQuality).toBe('LATE');
  });

  it('a hook press that lands just after the window also fails', () => {
    const s = makeSession(1);
    toBite(s);
    run(s, 1.49);
    s.update(0.05, input({ hookPressed: true }));
    expect(s.state).toBe('FISH_ESCAPED');
  });

  it('a GOOD hook moves to HOOKING and then FISH_FIGHT', () => {
    const s = makeSession(1);
    toBite(s);
    run(s, 1.0);
    s.update(1 / 60, input({ hookPressed: true }));
    expect(s.state).toBe('HOOKING');
    expect(s.hookQuality).toBe('GOOD');
    run(s, 0.6);
    expect(s.state).toBe('FISH_FIGHT');
  });

  it('a PERFECT hook starts the fight with better conditions than a GOOD one', () => {
    const good = makeSession(4);
    toBite(good);
    run(good, 1.0);
    good.update(1 / 60, input({ hookPressed: true }));
    run(good, 0.6);
    const perfect = makeSession(4);
    toBite(perfect);
    run(perfect, 0.3);
    perfect.update(1 / 60, input({ hookPressed: true }));
    expect(perfect.hookQuality).toBe('PERFECT');
    run(perfect, 0.6);
    const g = good.getSnapshot();
    const p = perfect.getSnapshot();
    expect(p.fishDistance).toBeLessThan(g.fishDistance);
    expect(p.fishStamina).toBeLessThan(g.fishStamina);
    expect(p.tension).toBeLessThan(g.tension);
  });
});
