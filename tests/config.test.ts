import { describe, expect, it } from 'vitest';
import { readDevFlags } from '../src/config';

describe('readDevFlags', () => {
  it('parses every flag when cheats are allowed (dev server / CI smoke build)', () => {
    expect(readDevFlags('?fast=1&debug=1&seed=7&unlockall=1&coins=5000', true)).toEqual({ fast: true, debug: true, quiet: false, seed: 7, unlockAll: true, coins: 5000 });
  });

  it('ignores the progression cheats in a deployed build, but keeps the harmless testing flags', () => {
    const f = readDevFlags('?fast=1&debug=1&seed=7&unlockall=1&coins=999999', false);
    expect(f.unlockAll).toBe(false);
    expect(f.coins).toBe(0);
    expect(f).toMatchObject({ fast: true, debug: true, seed: 7 });
  });

  it('is all-off with no query string', () => {
    expect(readDevFlags('', true)).toEqual({ fast: false, debug: false, quiet: false, seed: null, unlockAll: false, coins: 0 });
  });

  it('rejects junk values for coins and seed', () => {
    expect(readDevFlags('?coins=abc&seed=', true)).toMatchObject({ coins: 0, seed: null });
    expect(readDevFlags('?coins=-5', true).coins).toBe(0);
    expect(readDevFlags('?coins=12.9', true).coins).toBe(12);
  });
});

import { fitZoom } from '../src/config';
describe('fitZoom', () => {
  it('fits the core area by height on a wide phone and by width on a squarer screen', () => {
    expect(fitZoom(844, 390, 320, 180)).toBeCloseTo(390 / 180);
    expect(fitZoom(1024, 768, 320, 180)).toBeCloseTo(1024 / 320);
    expect(fitZoom(960, 540, 320, 180)).toBe(3);
  });
  it('survives a zero-sized view', () => expect(fitZoom(0, 0, 320, 180)).toBe(1));
});

import { fishingView } from '../src/config';
describe('fishingView', () => {
  it('fills the width of a wide phone and keeps the bottom of the scene', () => {
    const v = fishingView(844, 390);
    expect(v.zoom).toBeCloseTo(844 / 480);
    const visH = 390 / v.zoom;
    expect(v.centerY + visH / 2).toBeCloseTo(256); // bottom edge sits just above the scene's bottom (dock underside trimmed)
    expect(v.centerY - visH / 2).toBeGreaterThan(0); // some sky trimmed off the top
  });
  it('is unchanged on a 16:9 screen', () => {
    const v = fishingView(960, 540);
    expect(v.zoom).toBe(2);
    expect(v.centerY).toBe(135); // exactly 16:9: the whole scene is shown, centred
  });
  it('centres when the screen is taller than the scene', () => expect(fishingView(800, 800).centerY).toBe(135));
});

describe('quiet', () => {
  it('is its own switch, for hiding the debug HUD', () => {
    expect(readDevFlags('?debug=1&quiet=1', false)).toMatchObject({ debug: true, quiet: true });
  });
});
