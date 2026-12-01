import { describe, expect, it } from 'vitest';
import { APP_ID, exportSaveText, gameSaveAdapter, importSaveText, SAVE_KEYS } from '../src/cloud/gameSave';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
const progress = (o: object) => JSON.stringify({ coins: 0, gearLevel: 1, boatLevel: 1, totalCaught: 0, researchPoints: 0, ...o });

describe('the game save', () => {
  it('bundles the progress keys, and leaves device settings and anything else out', () => {
    const st = mem();
    st.setItem('itd.progress.v1', progress({ coins: 5 }));
    st.setItem('itd.codex.v1', '["a"]');
    st.setItem('itd.settings.v1', '{"sensitivity":2}');
    st.setItem('something.else', 'x');
    const g = gameSaveAdapter(st).read();
    expect(Object.keys(g.keys).sort()).toEqual(['itd.codex.v1', 'itd.progress.v1']);
    expect(g.app).toBe(APP_ID);
    expect(g.v).toBe(1);
  });

  it('writing replaces the progress keys exactly, removing ones the save does not have, and never touches other keys', () => {
    const st = mem();
    st.setItem('itd.codex.v1', '["old"]');
    st.setItem('itd.settings.v1', '{"keep":true}');
    st.setItem('other', 'keep');
    const ad = gameSaveAdapter(st);
    ad.write({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': progress({ coins: 9 }) } });
    expect(st.getItem('itd.progress.v1')).toContain('"coins":9');
    expect(st.getItem('itd.codex.v1')).toBeNull(); // the saved game had no codex: the old one goes
    expect(st.getItem('itd.settings.v1')).toBe('{"keep":true}');
    expect(st.getItem('other')).toBe('keep');
  });

  it('knows an empty save from a played one', () => {
    const ad = gameSaveAdapter(mem());
    expect(ad.isEmpty({ v: 1, app: APP_ID, keys: {} })).toBe(true);
    expect(ad.isEmpty({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': progress({}) } })).toBe(true);
    expect(ad.isEmpty({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': progress({ totalCaught: 1 }) } })).toBe(false);
    expect(ad.isEmpty({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': progress({ coins: 3 }) } })).toBe(false);
    expect(ad.isEmpty({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': 'not json' } })).toBe(true);
  });

  it('fingerprints change when the data changes and not otherwise', () => {
    const ad = gameSaveAdapter(mem());
    const a = { v: 1 as const, app: APP_ID, keys: { 'itd.progress.v1': progress({ coins: 1 }) } };
    const b = { v: 1 as const, app: APP_ID, keys: { 'itd.progress.v1': progress({ coins: 2 }) } };
    expect(ad.fingerprint(a)).toBe(ad.fingerprint({ ...a, keys: { ...a.keys } }));
    expect(ad.fingerprint(a)).not.toBe(ad.fingerprint(b));
  });

  it('describes a save in a line for the "keep which?" choice', () => {
    const ad = gameSaveAdapter(mem());
    expect(ad.summary({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': progress({ totalCaught: 142, coins: 5230, gearLevel: 4, boatLevel: 2 }) } })).toBe('142 fish caught · 5230 coins · rod 4 · boat 2');
    expect(ad.summary({ v: 1, app: APP_ID, keys: {} })).toBe('no progress yet');
  });

  it('only accepts a well-formed save of this game, ignoring unknown keys', () => {
    const ad = gameSaveAdapter(mem());
    const ok = ad.parse({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': progress({}), 'evil.key': '{}' } });
    expect(ok?.keys).toEqual({ 'itd.progress.v1': progress({}) });
    expect(ad.parse(null)).toBeNull();
    expect(ad.parse({ v: 2, app: APP_ID, keys: {} })).toBeNull();
    expect(ad.parse({ v: 1, app: 'another-game', keys: {} })).toBeNull();
    expect(ad.parse({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': 5 } })).toBeNull();
    expect(ad.parse({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': 'not json {' } })).toBeNull();
    expect(ad.parse({ v: 1, app: APP_ID, keys: { 'itd.progress.v1': 'x'.repeat(500_000) } })).toBeNull();
    expect(ad.parse('a string')).toBeNull();
  });

  it('round-trips through an exported file', () => {
    const st = mem();
    for (const k of SAVE_KEYS) st.setItem(k, k === 'itd.progress.v1' ? progress({ coins: 77 }) : '{}');
    const ad = gameSaveAdapter(st);
    const text = exportSaveText(ad.read());
    const back = importSaveText(text, ad);
    expect(back).toEqual(ad.read());
    expect(importSaveText('not a save', ad)).toBeNull();
    expect(importSaveText('{"hello":1}', ad)).toBeNull();
  });
});
