import { describe, expect, it } from 'vitest';
import { BitingSystem } from '../src/core/BitingSystem';
import { seededRng } from '../src/core/rng';
import { makeSession, run, input, toBite } from './helpers';

describe('BitingSystem', () => {
  const cfg = { minDelay: 4, maxDelay: 12, hints: [1, 3] as [number, number] };

  it('samples a bite delay inside the configured range', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const d = new BitingSystem(cfg, seededRng(seed)).begin();
      expect(d).toBeGreaterThanOrEqual(4);
      expect(d).toBeLessThanOrEqual(12);
    }
  });

  it('actually randomises the delay', () => {
    const delays = new Set(Array.from({ length: 30 }, (_, i) => new BitingSystem(cfg, seededRng(i + 1)).begin().toFixed(2)));
    expect(delays.size).toBeGreaterThan(20);
  });

  it('fires the bite exactly once, at the sampled delay', () => {
    const b = new BitingSystem(cfg, seededRng(7));
    const delay = b.begin();
    let bites = 0;
    let biteAt = -1;
    for (let t = 0; t < 20; t += 1 / 60) {
      if (b.update(1 / 60).bite) {
        bites++;
        biteAt = t;
      }
    }
    expect(bites).toBe(1);
    expect(biteAt).toBeCloseTo(delay, 1);
  });

  it('emits 1-3 hints, all before the bite', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const b = new BitingSystem(cfg, seededRng(seed));
      const delay = b.begin();
      let hints = 0;
      for (let t = 0; t < delay + 1; t += 1 / 60) {
        const ev = b.update(1 / 60);
        if (ev.hint) {
          hints++;
          expect(t).toBeLessThan(delay);
        }
      }
      expect(hints).toBeGreaterThanOrEqual(1);
      expect(hints).toBeLessThanOrEqual(3);
    }
  });

  it('does nothing when cancelled', () => {
    const b = new BitingSystem(cfg, seededRng(3));
    b.begin();
    b.cancel();
    expect(b.update(100)).toEqual({ hint: false, bite: false });
  });

  it('a session bites after the delay and enters BITE_DETECTED', () => {
    const s = makeSession(11, { bite: { minDelay: 2, maxDelay: 3, hints: [1, 1] } });
    s.update(1 / 60, input({ castPressed: true }));
    run(s, 1.1);
    expect(s.state).toBe('WAITING_FOR_BITE');
    run(s, 1.5);
    expect(s.state).toBe('WAITING_FOR_BITE'); // not before the minimum delay
    run(s, 1.6);
    expect(s.state).toBe('BITE_DETECTED');
    const types = s.drainEvents().map((e) => e.type);
    expect(types).toContain('hint');
    expect(types).toContain('bite');
  });

  it('pressing HOOK with nothing on the line reels the empty line in (no escape)', () => {
    const s = makeSession(2);
    s.update(1 / 60, input({ castPressed: true }));
    run(s, 1.1);
    expect(s.state).toBe('WAITING_FOR_BITE');
    s.update(1 / 60, input({ hookPressed: true }));
    expect(s.state).toBe('IDLE');
    expect(s.drainEvents().map((e) => e.type)).toContain('reeledIn');
  });

  it('toBite helper reaches BITE_DETECTED with default config', () => {
    const s = makeSession(5);
    toBite(s);
    expect(s.state).toBe('BITE_DETECTED');
  });
});
