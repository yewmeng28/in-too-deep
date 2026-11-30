import { describe, expect, it } from 'vitest';
import { InputManager } from '../src/input/InputManager';
import { KeyboardController, type KeyTarget } from '../src/input/KeyboardController';
import { MotionController } from '../src/input/MotionController';
import { TouchController } from '../src/input/TouchController';
import type { FishingState } from '../src/core/fishingTypes';

function setup() {
  const handlers = new Map<string, (e: any) => void>();
  const target: KeyTarget = {
    addEventListener: (t, f) => handlers.set(t, f),
    removeEventListener: (t) => handlers.delete(t),
  };
  const keyboard = new KeyboardController(target);
  const touch = new TouchController();
  const motion = new MotionController(undefined);
  const mgr = new InputManager({ motion, touch, keyboard });
  const key = (type: 'keydown' | 'keyup', code: string) => handlers.get(type)!({ code, preventDefault() {} });
  return { mgr, keyboard, touch, motion, key };
}

describe('InputManager', () => {
  it('Space casts in IDLE, hooks in BITE_DETECTED, and dismisses results', () => {
    const { mgr, key } = setup();
    key('keydown', 'Space'); key('keyup', 'Space');
    expect(mgr.poll('IDLE').input.castPressed).toBe(true);
    key('keydown', 'Space'); key('keyup', 'Space');
    const bite = mgr.poll('BITE_DETECTED').input;
    expect(bite.hookPressed).toBe(true);
    expect(bite.castPressed).toBe(false);
    key('keydown', 'Space'); key('keyup', 'Space');
    expect(mgr.poll('CAUGHT').input.castPressed).toBe(true);
  });

  it('arrow keys steer, E reels while held, and triggers are one-shot', () => {
    const { mgr, key } = setup();
    key('keydown', 'ArrowLeft');
    key('keydown', 'KeyE');
    let f = mgr.poll('FISH_FIGHT').input;
    expect(f.horizontal).toBe(-1);
    expect(f.reelHeld).toBe(true);
    key('keyup', 'ArrowLeft'); key('keyup', 'KeyE');
    f = mgr.poll('FISH_FIGHT').input;
    expect(f.horizontal).toBe(0);
    expect(f.reelHeld).toBe(false);
    key('keydown', 'Space'); key('keyup', 'Space');
    mgr.poll('FISH_FIGHT');
    expect(mgr.poll('FISH_FIGHT').input.castPressed).toBe(false);
  });

  it('touch buttons give the same inputs (no sensors needed)', () => {
    const { mgr, touch } = setup();
    touch.press('right'); touch.press('reel');
    let f = mgr.poll('FISH_FIGHT').input;
    expect(f.horizontal).toBe(1);
    expect(f.reelHeld).toBe(true);
    touch.releaseAll();
    touch.triggerCast();
    expect(mgr.poll('IDLE').input.castPressed).toBe(true);
    touch.triggerHook();
    expect(mgr.poll('BITE_DETECTED').input.hookPressed).toBe(true);
    touch.press('up'); touch.press('left');
    f = mgr.poll('AIMING').input;
    expect(f).toMatchObject({ horizontal: -1, vertical: 1 });
  });

  it('merges sources and clamps to ±1', () => {
    const { mgr, touch, key } = setup();
    touch.press('right'); key('keydown', 'ArrowRight');
    expect(mgr.poll('FISH_FIGHT').input.horizontal).toBe(1);
  });

  it('Escape and C are surfaced as pause / recalibrate', () => {
    const { mgr, key } = setup();
    key('keydown', 'Escape'); key('keydown', 'KeyC');
    const f = mgr.poll('IDLE');
    expect(f.pause).toBe(true);
    expect(f.recalibrate).toBe(true);
    expect(mgr.poll('IDLE').pause).toBe(false);
  });

  it('motion gestures are gated by state', () => {
    const { mgr, motion } = setup();
    // pretend the sensors are live and a cast + hook gesture are latched
    (motion as any).status = 'ACTIVE';
    const p = motion.processor;
    const latch = (cast: boolean, hook: boolean) => {
      (p as any).latchCast = cast; (p as any).latchHook = hook; (p as any).latchCastPower = 0.7;
      (p as any).latchCastAt = (p as any).now; (p as any).latchHookAt = (p as any).now;
    };
    latch(true, true);
    const idle = mgr.poll('IDLE').input;
    expect(idle.castPressed).toBe(true);
    expect(idle.gestureCastPower).toBe(0.7);
    expect(idle.hookPressed).toBe(false);
    latch(true, true);
    const waiting = mgr.poll('WAITING_FOR_BITE').input; // a stray flick must NOT reel the line in
    expect(waiting.hookPressed).toBe(false);
    expect(waiting.castPressed).toBe(false);
    latch(false, true);
    expect(mgr.poll('BITE_DETECTED').input.hookPressed).toBe(true);
  });

  it('a button-press cast ignores the gesture power', () => {
    const { mgr, touch, motion } = setup();
    (motion as any).status = 'ACTIVE';
    (motion.processor as any).latchCast = true;
    (motion.processor as any).latchCastPower = 0.9;
    (motion.processor as any).latchCastAt = (motion.processor as any).now;
    touch.triggerCast();
    expect(mgr.poll('IDLE').input.gestureCastPower).toBeUndefined();
  });

  it('works for every state without throwing', () => {
    const { mgr } = setup();
    const states: FishingState[] = ['IDLE', 'AIMING', 'CASTING', 'WAITING_FOR_BITE', 'BITE_DETECTED', 'HOOKING', 'FISH_FIGHT', 'CAUGHT', 'FISH_ESCAPED'];
    for (const s of states) expect(() => mgr.poll(s)).not.toThrow();
  });
});
