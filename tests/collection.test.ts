import { describe, expect, it } from 'vitest';
import { Codex } from '../src/core/codex';
import { ALL_SPECIES } from '../src/core/fishData';
import { habitatsOf } from '../src/core/locations';
import type { CatchResult } from '../src/core/fishingTypes';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};
const catchOf = (speciesId: string, weightKg: number, base?: string): CatchResult => ({
  speciesId,
  speciesName: speciesId,
  weightKg,
  hookQuality: 'GOOD',
  spriteKey: 'fish-x',
  aberration: base ? { key: `${base}-hollow`, name: 'n', trait: 't', baseSpeciesId: base } : undefined,
});

describe('species collection', () => {
  it('counts catches and tracks the best weight, persisted across sessions', () => {
    const st = mem();
    const c = new Codex(st);
    expect(c.speciesRecord('tilapia')).toBeUndefined();
    c.record(catchOf('tilapia', 1.2));
    c.record(catchOf('tilapia', 2.0));
    c.record(catchOf('tilapia', 0.5));
    expect(c.speciesRecord('tilapia')).toEqual({ count: 3, minKg: 0.5, maxKg: 2.0 });
    expect(c.speciesCount).toBe(1);
    expect(new Codex(st).speciesRecord('tilapia')).toEqual({ count: 3, minKg: 0.5, maxKg: 2.0 });
  });

  it('files an aberrant catch under its base species', () => {
    const c = new Codex(mem());
    c.record(catchOf('sardine-hollow', 0.4, 'sardine'));
    expect(c.speciesRecord('sardine')?.count).toBe(1);
    expect(c.speciesRecord('sardine-hollow')).toBeUndefined();
  });

  it('records the heaviest and lightest of each aberrant form separately', () => {
    const st = mem();
    const c = new Codex(st);
    c.record(catchOf('sardine-hollow', 0.4, 'sardine'));
    c.record(catchOf('sardine-hollow', 0.9, 'sardine'));
    c.record(catchOf('sardine-hollow', 0.2, 'sardine'));
    expect(c.aberrationRecord('sardine-hollow')).toEqual({ count: 3, minKg: 0.2, maxKg: 0.9 });
    expect(c.aberrationRecord('sardine-glass')).toBeUndefined();
    expect(new Codex(st).aberrationRecord('sardine-hollow')?.maxKg).toBe(0.9);
  });

  it('survives corrupt storage', () => {
    const st = mem();
    st.setItem('itd.species.v1', '{oops');
    expect(new Codex(st).speciesCount).toBe(0);
    st.setItem('itd.species.v1', JSON.stringify({ perch: { count: 'x' }, tilapia: { count: 2, bestKg: 1 } }));
    const c = new Codex(st);
    expect(c.speciesCount).toBe(1);
    expect(c.speciesRecord('tilapia')).toEqual({ count: 2, minKg: 1, maxKg: 1 }); // an older save: bestKg stands in for both
  });
});

describe('habitatsOf', () => {
  it('every species can be caught somewhere', () => {
    for (const s of ALL_SPECIES) expect(habitatsOf(s.id).length, s.id).toBeGreaterThan(0);
  });
});
