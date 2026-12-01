import { describe, expect, it } from 'vitest';
import { isTyping, KeyboardController, type KeyTarget } from '../src/input/KeyboardController';

function fakeWindow() {
  const handlers: Record<string, ((e: any) => void)[]> = {};
  const target: KeyTarget = {
    addEventListener: (t, fn) => (handlers[t] ??= []).push(fn),
    removeEventListener: () => {},
  };
  const fire = (type: string, e: object) => {
    const ev = { preventDefault() { (ev as any).prevented = true; }, prevented: false, ...e };
    handlers[type]?.forEach((h) => h(ev));
    return ev as { prevented: boolean };
  };
  return { target, fire };
}

describe('typing in a text field', () => {
  it('knows what a text field is', () => {
    expect(isTyping({ tagName: 'INPUT' })).toBe(true);
    expect(isTyping({ tagName: 'textarea' })).toBe(true);
    expect(isTyping({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isTyping({ tagName: 'BUTTON' })).toBe(false);
    expect(isTyping(undefined)).toBe(false);
  });

  it('leaves W A S D E C Space to the field: no preventDefault, no game input', () => {
    const w = fakeWindow();
    const kb = new KeyboardController(w.target);
    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyE', 'KeyC', 'Space']) {
      expect(w.fire('keydown', { code, target: { tagName: 'INPUT' } }).prevented).toBe(false);
    }
    expect(kb.horizontal).toBe(0);
    expect(kb.reel).toBe(false);
    expect(kb.pollTriggers()).toEqual({ action: false, pause: false, recalibrate: false });
  });

  it('still drives the game when the key is not aimed at a field', () => {
    const w = fakeWindow();
    const kb = new KeyboardController(w.target);
    expect(w.fire('keydown', { code: 'KeyD', target: { tagName: 'DIV' } }).prevented).toBe(true);
    expect(kb.horizontal).toBe(1);
  });
});
