import { clamp, smoothingFactor } from '../core/math';
import {
  deviceToScreen,
  forwardPitchRate,
  tiltFromUp,
  upInDeviceFrame,
  wrapDeg,
  type Vec3,
} from './motionMath';

/** What the rest of the game sees. horizontal/vertical are continuous, the rest are one-shot latches. */
export interface MotionInput {
  /** -1 (tilted left) .. +1 (tilted right), relative to the calibrated neutral pose */
  horizontal: number;
  /** -1 (tilted back) .. +1 (tilted forward) */
  vertical: number;
  /** magnitude of rotation in deg/s */
  angularVelocity: number;
  /** 0..1 strength of the last cast gesture (only meaningful with isCasting) */
  castPower: number;
  /** true once per detected cast gesture (back-then-forward flick) */
  isCasting: boolean;
  /** true once per detected upward hook flick */
  isHooking: boolean;
}

export interface MotionConfig {
  sensitivity: number;
  /** tilt (deg) that gives full deflection at sensitivity 1 */
  maxRollDeg: number;
  maxPitchDeg: number;
  deadzoneDeg: number;
  /** smoothing time constant (s) for the tilt low-pass */
  smoothingTau: number;
  invertHorizontal: boolean;
  invertVertical: boolean;
  // --- cast gesture: pull back, then swing forward ---
  castBackRate: number; // deg/s backwards to arm the gesture
  castForwardRate: number; // deg/s forwards to fire it
  castWindow: number; // s allowed between the end of the backswing and the forward swing
  castSwingSample: number; // s over which the forward peak is measured to set power
  castCooldown: number;
  // --- hook flick: sharp upward / backward-tip movement ---
  hookAccel: number; // m/s² linear acceleration along world-up
  hookRate: number; // deg/s backward tip
  hookCooldown: number;
  /** latched one-shot flags expire if nobody polls them for this long (s) */
  latchTtl: number;
}

export const DEFAULT_MOTION: MotionConfig = {
  sensitivity: 1,
  maxRollDeg: 26,
  maxPitchDeg: 22,
  deadzoneDeg: 2.5,
  smoothingTau: 0.07,
  invertHorizontal: false,
  invertVertical: false,
  castBackRate: 70,
  castForwardRate: 130,
  castWindow: 0.8,
  castSwingSample: 0.09,
  castCooldown: 1.4,
  hookAccel: 7,
  hookRate: 170,
  hookCooldown: 0.8,
  latchTtl: 0.25,
};

type CastPhase = 'IDLE' | 'BACK' | 'SWING' | 'COOLDOWN';

/**
 * Pure sensor → input processing. No DOM access: feed it orientation/motion samples with timestamps
 * (seconds) and read the result with poll(). This is what the unit tests drive with simulated data.
 */
export class MotionProcessor {
  cfg: MotionConfig;
  screenAngle = 90;
  /** true once at least one orientation sample has arrived */
  hasData = false;
  /** true when the player ran the calibration (vs. the automatic first-sample baseline) */
  explicitlyCalibrated = false;

  private roll = 0;
  private pitch = 0;
  private lastT: number | null = null;
  private baseRoll = 0;
  private basePitch = 0;
  private needsBaseline = true;
  private angVel = 0;
  private lastUp: Vec3 = { x: 0, y: 1, z: 0 };

  private castPhase: CastPhase = 'IDLE';
  private castPhaseT = 0;
  private lastBackT = 0;
  private swingPeak = 0;
  private castCooldownUntil = 0;
  private hookCooldownUntil = 0;

  private latchCast = false;
  private latchCastPower = 0;
  private latchHook = false;
  private latchCastAt = 0;
  private latchHookAt = 0;
  private now = 0;

  constructor(cfg: Partial<MotionConfig> = {}) {
    this.cfg = { ...DEFAULT_MOTION, ...cfg };
  }

  setSensitivity(v: number): void {
    this.cfg.sensitivity = clamp(v, 0.3, 3);
  }

  setScreenAngle(angle: number): void {
    if (angle === this.screenAngle) return;
    this.screenAngle = angle;
    // axes changed meaning: take a fresh automatic baseline unless the player calibrated explicitly
    if (!this.explicitlyCalibrated) this.needsBaseline = true;
  }

  /** Store the current pose as "neutral". Safe to call any time, including mid-game. */
  calibrate(): boolean {
    if (!this.hasData) return false;
    this.baseRoll = this.roll;
    this.basePitch = this.pitch;
    this.needsBaseline = false;
    this.explicitlyCalibrated = true;
    return true;
  }

  /** Drop all transient state (app backgrounded / orientation change). The baseline is kept if calibrated. */
  reset(): void {
    this.lastT = null;
    this.angVel = 0;
    this.castPhase = 'IDLE';
    this.latchCast = this.latchHook = false;
    this.swingPeak = 0;
    if (!this.explicitlyCalibrated) this.needsBaseline = true;
    this.hasData = false;
  }

  onOrientation(betaDeg: number, gammaDeg: number, t: number): void {
    this.now = t;
    const up = upInDeviceFrame(betaDeg, gammaDeg);
    this.lastUp = up;
    const tilt = tiltFromUp(deviceToScreen(up, this.screenAngle));
    const dt = this.lastT === null ? 0 : Math.max(0, t - this.lastT);
    this.lastT = t;
    if (!this.hasData || dt === 0) {
      this.roll = tilt.rollValid ? tilt.roll : this.roll;
      this.pitch = tilt.pitch;
    } else {
      const k = smoothingFactor(dt, this.cfg.smoothingTau);
      if (tilt.rollValid) this.roll += wrapDeg(tilt.roll - this.roll) * k;
      this.pitch += (tilt.pitch - this.pitch) * k;
    }
    this.hasData = true;
    if (this.needsBaseline) {
      this.baseRoll = this.roll;
      this.basePitch = this.pitch;
      this.needsBaseline = false;
    }
  }

  /**
   * @param rate    DeviceMotionEvent.rotationRate (deg/s) if available
   * @param accel   DeviceMotionEvent.acceleration (m/s², gravity removed) if available
   * @param t       timestamp in seconds
   */
  onMotion(
    rate: { alpha: number; beta: number; gamma: number } | null,
    accel: { x: number; y: number; z: number } | null,
    t: number,
  ): void {
    this.now = t;
    let fwdRate = 0;
    if (rate) {
      this.angVel = Math.hypot(rate.alpha, rate.beta, rate.gamma);
      fwdRate = forwardPitchRate(rate, this.screenAngle);
      this.detectCast(fwdRate, t);
    }
    // hook flick: a sharp backward tip of the wrist, or a quick lift along world-up
    if (t >= this.hookCooldownUntil) {
      let hooked = rate ? -fwdRate > this.cfg.hookRate : false;
      if (!hooked && accel) {
        const up = this.lastUp;
        const aUp = accel.x * up.x + accel.y * up.y + accel.z * up.z;
        hooked = aUp > this.cfg.hookAccel;
      }
      if (hooked) {
        this.latchHook = true;
        this.latchHookAt = t;
        this.hookCooldownUntil = t + this.cfg.hookCooldown;
      }
    }
  }

  private detectCast(fwd: number, t: number): void {
    const c = this.cfg;
    switch (this.castPhase) {
      case 'IDLE':
        if (t >= this.castCooldownUntil && -fwd > c.castBackRate) {
          this.castPhase = 'BACK';
          this.lastBackT = t;
        }
        break;
      case 'BACK':
        if (t - this.lastBackT > c.castWindow) {
          // the forward swing came too late (or never): disarm and treat this sample as fresh
          this.castPhase = 'IDLE';
          if (-fwd > c.castBackRate) {
            this.castPhase = 'BACK';
            this.lastBackT = t;
          }
          break;
        }
        if (-fwd > c.castBackRate * 0.5) this.lastBackT = t; // still drawing back
        if (fwd > c.castForwardRate) {
          this.castPhase = 'SWING';
          this.castPhaseT = t;
          this.swingPeak = fwd;
        }
        break;
      case 'SWING':
        this.swingPeak = Math.max(this.swingPeak, fwd);
        if (t - this.castPhaseT >= c.castSwingSample) {
          this.latchCast = true;
          this.latchCastAt = t;
          this.latchCastPower = clamp((this.swingPeak - c.castForwardRate) / (c.castForwardRate * 1.6), 0, 1);
          this.castPhase = 'COOLDOWN';
          this.castCooldownUntil = t + c.castCooldown;
          // the follow-through must not read as a hook flick
          this.hookCooldownUntil = Math.max(this.hookCooldownUntil, t + c.castCooldown);
        }
        break;
      case 'COOLDOWN':
        if (t >= this.castCooldownUntil) this.castPhase = 'IDLE';
        break;
    }
  }

  private axis(deg: number, maxDeg: number, invert: boolean): number {
    const dz = this.cfg.deadzoneDeg;
    const a = Math.abs(deg);
    if (a <= dz) return 0;
    const v = (Math.sign(deg) * (a - dz)) / (maxDeg - dz);
    return clamp(v * this.cfg.sensitivity * (invert ? -1 : 1), -1, 1);
  }

  /** Current continuous values without consuming the one-shot latches. */
  peek(): MotionInput {
    const live = this.hasData;
    return {
      horizontal: live ? this.axis(wrapDeg(this.roll - this.baseRoll), this.cfg.maxRollDeg, this.cfg.invertHorizontal) : 0,
      vertical: live ? this.axis(this.pitch - this.basePitch, this.cfg.maxPitchDeg, this.cfg.invertVertical) : 0,
      angularVelocity: live ? this.angVel : 0,
      castPower: this.latchCastPower,
      isCasting: this.latchCast,
      isHooking: this.latchHook,
    };
  }

  /** Read the input and clear the one-shot flags (call once per frame). */
  poll(): MotionInput {
    // expire stale latches so a gesture made long ago can never fire late
    if (this.latchCast && this.now - this.latchCastAt > this.cfg.latchTtl) this.latchCast = false;
    if (this.latchHook && this.now - this.latchHookAt > this.cfg.latchTtl) this.latchHook = false;
    const out = this.peek();
    this.latchCast = false;
    this.latchHook = false;
    return out;
  }

  /** debug: raw smoothed tilt in degrees relative to the baseline */
  debug(): { roll: number; pitch: number; angle: number; calibrated: boolean } {
    return {
      roll: wrapDeg(this.roll - this.baseRoll),
      pitch: this.pitch - this.basePitch,
      angle: this.screenAngle,
      calibrated: this.explicitlyCalibrated,
    };
  }

  exportCalibration(): { roll: number; pitch: number; angle: number } | null {
    return this.explicitlyCalibrated ? { roll: this.baseRoll, pitch: this.basePitch, angle: this.screenAngle } : null;
  }
}
