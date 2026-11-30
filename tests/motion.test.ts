import { describe, expect, it } from 'vitest';
import { MotionProcessor } from '../src/input/MotionProcessor';
import { deviceToScreen, normaliseAngle, tiltFromUp, upInDeviceFrame, wrapDeg } from '../src/input/motionMath';
import { DEG } from '../src/core/math';

/**
 * Build the (beta, gamma) a phone would report when the player holds it with the given roll
 * (+ = clockwise / right side down) and pitch (+ = top tipped away) on a screen at `angle`.
 */
function pose(angle: number, rollDeg: number, pitchDeg: number): { beta: number; gamma: number } {
  const r = rollDeg * DEG;
  const p = pitchDeg * DEG;
  // up vector in screen axes
  const s = { x: -Math.sin(r) * Math.cos(p), y: Math.cos(r) * Math.cos(p), z: Math.sin(p) };
  // screen -> device (inverse of deviceToScreen)
  let v: { x: number; y: number; z: number };
  switch (normaliseAngle(angle)) {
    case 90: v = { x: s.y, y: -s.x, z: s.z }; break;
    case 180: v = { x: -s.x, y: -s.y, z: s.z }; break;
    case 270: v = { x: -s.y, y: s.x, z: s.z }; break;
    default: v = { ...s };
  }
  return { beta: Math.asin(v.y) / DEG, gamma: Math.atan2(-v.x, v.z) / DEG };
}

/** device-frame rotationRate that yields a given FORWARD pitch rate on a screen at `angle` */
function rateFor(angle: number, forward: number) {
  switch (normaliseAngle(angle)) {
    case 90: return { alpha: 0, beta: 0, gamma: forward };
    case 270: return { alpha: 0, beta: 0, gamma: -forward };
    case 180: return { alpha: 0, beta: forward, gamma: 0 };
    default: return { alpha: 0, beta: -forward, gamma: 0 };
  }
}

/** feed the same pose for `secs` at 60 Hz so the low-pass settles */
function hold(m: MotionProcessor, angle: number, roll: number, pitch: number, secs: number, t0: number): number {
  const { beta, gamma } = pose(angle, roll, pitch);
  let t = t0;
  for (let i = 0; i < Math.round(secs * 60); i++) {
    m.onOrientation(beta, gamma, t);
    t += 1 / 60;
  }
  return t;
}

describe('motion maths', () => {
  it('round-trips roll/pitch through the device frame for every screen angle', () => {
    for (const angle of [0, 90, 180, 270]) {
      for (const [roll, pitch] of [[0, 0], [15, 0], [-20, 5], [10, 25], [-12, -18]]) {
        const { beta, gamma } = pose(angle, roll, pitch);
        const tilt = tiltFromUp(deviceToScreen(upInDeviceFrame(beta, gamma), angle));
        expect(tilt.roll).toBeCloseTo(roll, 3);
        expect(tilt.pitch).toBeCloseTo(pitch, 3);
      }
    }
  });

  it('does not suffer gimbal lock with an upright landscape phone (gamma ≈ ±90°)', () => {
    const { gamma } = pose(90, 0, 0);
    expect(Math.abs(Math.abs(gamma) - 90)).toBeLessThan(0.001); // the troublesome pose
    const a = tiltFromUp(deviceToScreen(upInDeviceFrame(0, gamma), 90));
    expect(a.roll).toBeCloseTo(0, 3);
  });

  it('wraps degree differences', () => {
    expect(wrapDeg(190)).toBeCloseTo(-170);
    expect(wrapDeg(-190)).toBeCloseTo(170);
  });
});

describe('MotionProcessor tilt → input (landscape)', () => {
  for (const angle of [90, 270]) {
    describe(`screen angle ${angle}`, () => {
      it('is neutral at the baseline, positive when tilted right / forward, negative left / back', () => {
        const m = new MotionProcessor();
        m.setScreenAngle(angle);
        let t = hold(m, angle, 3, -15, 0.5, 0); // comfortable pose = automatic baseline
        expect(m.peek().horizontal).toBe(0);
        expect(m.peek().vertical).toBe(0);
        t = hold(m, angle, 3 + 14, -15, 0.6, t);
        expect(m.peek().horizontal).toBeGreaterThan(0.3);
        t = hold(m, angle, 3 - 14, -15, 0.6, t);
        expect(m.peek().horizontal).toBeLessThan(-0.3);
        t = hold(m, angle, 3, -15 + 12, 0.6, t);
        expect(m.peek().vertical).toBeGreaterThan(0.3);
        t = hold(m, angle, 3, -15 - 12, 0.6, t);
        expect(m.peek().vertical).toBeLessThan(-0.3);
      });

      it('roll and pitch are independent', () => {
        const m = new MotionProcessor();
        m.setScreenAngle(angle);
        let t = hold(m, angle, 0, 0, 0.4, 0);
        t = hold(m, angle, 15, 0, 0.6, t);
        expect(Math.abs(m.peek().vertical)).toBeLessThan(0.05);
        t = hold(m, angle, 0, 15, 0.6, t);
        expect(Math.abs(m.peek().horizontal)).toBeLessThan(0.05);
      });
    });
  }

  it('portrait and landscape use different sensor axes but give the same player-facing result', () => {
    for (const angle of [0, 90, 180, 270]) {
      const m = new MotionProcessor();
      m.setScreenAngle(angle);
      let t = hold(m, angle, 0, 0, 0.4, 0);
      hold(m, angle, 15, 0, 0.6, t);
      expect(m.peek().horizontal).toBeGreaterThan(0.3);
    }
  });

  it('applies a dead-zone and clamps to ±1', () => {
    const m = new MotionProcessor();
    let t = hold(m, 90, 0, 0, 0.4, 0);
    t = hold(m, 90, 1.5, 0, 0.5, t);
    expect(m.peek().horizontal).toBe(0);
    t = hold(m, 90, 60, 0, 0.6, t);
    expect(m.peek().horizontal).toBe(1);
  });

  it('sensitivity scales the output and can be inverted per axis', () => {
    const lo = new MotionProcessor({ sensitivity: 0.5 });
    const hi = new MotionProcessor({ sensitivity: 1.5 });
    for (const m of [lo, hi]) {
      const t = hold(m, 90, 0, 0, 0.4, 0);
      hold(m, 90, 10, 0, 0.6, t);
    }
    expect(hi.peek().horizontal).toBeGreaterThan(lo.peek().horizontal);
    const inv = new MotionProcessor({ invertHorizontal: true });
    const t = hold(inv, 90, 0, 0, 0.4, 0);
    hold(inv, 90, 12, 0, 0.6, t);
    expect(inv.peek().horizontal).toBeLessThan(0);
    const clamp = new MotionProcessor();
    clamp.setSensitivity(99);
    expect(clamp.cfg.sensitivity).toBe(3);
  });

  it('smooths noisy readings', () => {
    const m = new MotionProcessor();
    let t = hold(m, 90, 0, 0, 0.5, 0);
    let maxStep = 0;
    let prev = m.peek().horizontal;
    for (let i = 0; i < 120; i++) {
      const noise = i % 2 === 0 ? 6 : -6; // ±6° jitter
      const { beta, gamma } = pose(90, 12 + noise, 0);
      m.onOrientation(beta, gamma, t);
      t += 1 / 60;
      const h = m.peek().horizontal;
      maxStep = Math.max(maxStep, Math.abs(h - prev));
      prev = h;
    }
    expect(maxStep).toBeLessThan(0.35);
  });

  it('calibration makes the current pose neutral, and recalibrating mid-game moves it', () => {
    const m = new MotionProcessor();
    expect(m.calibrate()).toBe(false); // nothing to calibrate without data
    let t = hold(m, 90, 0, 0, 0.4, 0);
    t = hold(m, 90, 20, -30, 0.6, t);
    expect(m.peek().horizontal).toBeGreaterThan(0.5);
    expect(m.calibrate()).toBe(true);
    expect(m.explicitlyCalibrated).toBe(true);
    expect(m.peek().horizontal).toBe(0);
    expect(m.peek().vertical).toBe(0);
    t = hold(m, 90, 20 - 14, -30, 0.6, t);
    expect(m.peek().horizontal).toBeLessThan(-0.3);
    t = hold(m, 90, 0, -10, 0.6, t);
    m.calibrate();
    expect(m.peek().horizontal).toBe(0);
  });

  it('keeps an explicit calibration across a background/foreground reset, but re-baselines an automatic one', () => {
    const cal = new MotionProcessor();
    let t = hold(cal, 90, 5, 5, 0.4, 0);
    cal.calibrate();
    cal.reset();
    expect(cal.peek()).toMatchObject({ horizontal: 0, vertical: 0, isCasting: false, isHooking: false }); // no stale values
    t = hold(cal, 90, 5 + 14, 5, 0.6, t);
    expect(cal.peek().horizontal).toBeGreaterThan(0.3); // baseline kept

    const auto = new MotionProcessor();
    t = hold(auto, 90, 5, 5, 0.4, 0);
    auto.reset();
    t = hold(auto, 90, -30, 20, 0.4, t); // phone picked up in a different pose
    expect(auto.peek().horizontal).toBe(0); // new automatic baseline
  });

  it('reset() clears one-shot gestures so nothing fires late', () => {
    const m = new MotionProcessor();
    hold(m, 90, 0, 0, 0.3, 0);
    m.onMotion(rateFor(90, -150), null, 1);
    m.onMotion(rateFor(90, 300), null, 1.05);
    m.onMotion(rateFor(90, 300), null, 1.16);
    m.reset();
    expect(m.poll().isCasting).toBe(false);
  });
});

describe('cast gesture (pull back, then swing forward)', () => {
  const swing = (m: MotionProcessor, angle: number, t0: number, back = -140, fwd = 320, gap = 0.1) => {
    let t = t0;
    for (let i = 0; i < 9; i++) { m.onMotion(rateFor(angle, back), null, t); t += 1 / 60; } // backswing 150 ms
    t += gap;
    for (let i = 0; i < 10; i++) { m.onMotion(rateFor(angle, fwd), null, t); t += 1 / 60; } // forward swing
    return t;
  };

  for (const angle of [90, 270]) {
    it(`fires once for back-then-forward (screen ${angle}) with a power`, () => {
      const m = new MotionProcessor();
      m.setScreenAngle(angle);
      hold(m, angle, 0, 0, 0.2, 0);
      swing(m, angle, 1);
      const out = m.poll();
      expect(out.isCasting).toBe(true);
      expect(out.castPower).toBeGreaterThan(0);
      expect(out.castPower).toBeLessThanOrEqual(1);
      expect(m.poll().isCasting).toBe(false); // one-shot
    });
  }

  it('a harder flick gives more power', () => {
    const soft = new MotionProcessor();
    const hard = new MotionProcessor();
    swing(soft, 90, 1, -100, 180);
    swing(hard, 90, 1, -100, 480);
    expect(hard.poll().castPower).toBeGreaterThan(soft.poll().castPower);
  });

  it('does not fire for a forward swing without a backswing', () => {
    const m = new MotionProcessor();
    for (let i = 0; i < 20; i++) m.onMotion(rateFor(90, 400), null, 1 + i / 60);
    expect(m.poll().isCasting).toBe(false);
  });

  it('does not fire when the forward swing comes too long after the backswing', () => {
    const m = new MotionProcessor();
    swing(m, 90, 1, -140, 320, 1.5);
    expect(m.poll().isCasting).toBe(false);
  });

  it('ignores small movements (walking, fidgeting)', () => {
    const m = new MotionProcessor();
    for (let i = 0; i < 120; i++) m.onMotion(rateFor(90, i % 20 < 10 ? -40 : 60), null, 1 + i / 60);
    expect(m.poll().isCasting).toBe(false);
  });

  it('has a cooldown so one cast cannot repeat immediately', () => {
    const m = new MotionProcessor();
    let t = swing(m, 90, 1);
    expect(m.poll().isCasting).toBe(true);
    t = swing(m, 90, t + 0.2); // second gesture inside the cooldown
    expect(m.poll().isCasting).toBe(false);
    t = swing(m, 90, t + 2); // after the cooldown
    expect(m.poll().isCasting).toBe(true);
  });

  it('a stale latch expires if the game never polled it', () => {
    const m = new MotionProcessor();
    const t = swing(m, 90, 1);
    m.onMotion(rateFor(90, 0), null, t + 1); // time moves on, nobody polled
    expect(m.poll().isCasting).toBe(false);
  });

  it('the cast follow-through does not register as a hook flick', () => {
    const m = new MotionProcessor();
    let t = swing(m, 90, 1);
    m.poll();
    for (let i = 0; i < 12; i++) { m.onMotion(rateFor(90, -300), null, t); t += 1 / 60; } // wrist snaps back
    expect(m.poll().isHooking).toBe(false);
  });
});

describe('hook flick', () => {
  it('fires on a sharp backward tip of the wrist, with a cooldown', () => {
    const m = new MotionProcessor();
    m.onMotion(rateFor(90, -260), null, 1);
    expect(m.poll().isHooking).toBe(true);
    m.onMotion(rateFor(90, -260), null, 1.2);
    expect(m.poll().isHooking).toBe(false);
    m.onMotion(rateFor(90, -260), null, 2.5);
    expect(m.poll().isHooking).toBe(true);
  });

  it('fires on a quick lift along world-up when no gyro rate is available', () => {
    const m = new MotionProcessor();
    m.setScreenAngle(90);
    const { beta, gamma } = pose(90, 0, 0);
    m.onOrientation(beta, gamma, 0.9);
    const up = upInDeviceFrame(beta, gamma);
    m.onMotion(null, { x: up.x * 10, y: up.y * 10, z: up.z * 10 }, 1);
    expect(m.poll().isHooking).toBe(true);
  });

  it('ignores gentle movement and downward jolts', () => {
    const m = new MotionProcessor();
    const { beta, gamma } = pose(90, 0, 0);
    m.onOrientation(beta, gamma, 0.9);
    const up = upInDeviceFrame(beta, gamma);
    m.onMotion(rateFor(90, -50), { x: up.x * 3, y: up.y * 3, z: up.z * 3 }, 1);
    m.onMotion(null, { x: -up.x * 12, y: -up.y * 12, z: -up.z * 12 }, 1.1);
    expect(m.poll().isHooking).toBe(false);
  });

  it('reports angular velocity magnitude', () => {
    const m = new MotionProcessor();
    hold(m, 90, 0, 0, 0.2, 0);
    m.onMotion({ alpha: 3, beta: 4, gamma: 0 }, null, 1);
    expect(m.peek().angularVelocity).toBeCloseTo(5);
  });
});
