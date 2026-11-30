import { DEG } from '../core/math';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * World "up" expressed in the device frame, from W3C deviceorientation angles (degrees).
 * R = Rz(alpha) Rx(beta) Ry(gamma);  up_device = R^T * (0,0,1) = (-sinγ·cosβ, sinβ, cosγ·cosβ).
 * Using this vector instead of raw beta/gamma avoids the gimbal-lock region that an upright
 * landscape phone sits in (gamma ≈ ±90°).
 */
export function upInDeviceFrame(betaDeg: number, gammaDeg: number): Vec3 {
  const b = betaDeg * DEG;
  const g = gammaDeg * DEG;
  return { x: -Math.sin(g) * Math.cos(b), y: Math.sin(b), z: Math.cos(g) * Math.cos(b) };
}

/**
 * Re-express a device-frame vector in screen axes (x = screen right, y = screen up, z = out of screen
 * towards the viewer). `angle` is screen.orientation.angle / window.orientation:
 *   0   portrait
 *   90  landscape, device rotated counter-clockwise (device top points LEFT)
 *   180 portrait upside down
 *   270 landscape, device rotated clockwise (device top points RIGHT)
 */
export function deviceToScreen(v: Vec3, angle: number): Vec3 {
  switch (normaliseAngle(angle)) {
    case 90:
      return { x: -v.y, y: v.x, z: v.z };
    case 180:
      return { x: -v.x, y: -v.y, z: v.z };
    case 270:
      return { x: v.y, y: -v.x, z: v.z };
    default:
      return { x: v.x, y: v.y, z: v.z };
  }
}

export function normaliseAngle(angle: number): 0 | 90 | 180 | 270 {
  const a = ((Math.round(angle / 90) * 90) % 360 + 360) % 360;
  return a as 0 | 90 | 180 | 270;
}

export interface Tilt {
  /** degrees; + = phone rotated clockwise as seen by the player (right side down) */
  roll: number;
  /** degrees; + = top of the phone tipped away from the player (forward) */
  pitch: number;
  /** false when the phone is lying (almost) flat and roll is undefined */
  rollValid: boolean;
}

/** Roll/pitch of the phone relative to gravity, in screen terms (valid for any screen orientation). */
export function tiltFromUp(upScreen: Vec3): Tilt {
  const planar = Math.hypot(upScreen.x, upScreen.y);
  return {
    roll: Math.atan2(-upScreen.x, upScreen.y) / DEG,
    pitch: Math.atan2(upScreen.z, planar) / DEG,
    rollValid: planar > 0.2,
  };
}

/** Wrap a degree difference into [-180, 180]. */
export function wrapDeg(d: number): number {
  return ((((d + 180) % 360) + 360) % 360) - 180;
}

/**
 * Angular velocity (deg/s, device frame: x = beta, y = gamma, z = alpha) → rate of FORWARD pitch in
 * screen terms. Forward (top edge away) = positive; a backswing is negative.
 */
export function forwardPitchRate(rate: { alpha: number; beta: number; gamma: number }, angle: number): number {
  // rotation about the screen-right axis; positive about +x_screen = top toward the player (backward)
  const w = deviceToScreen({ x: rate.beta, y: rate.gamma, z: rate.alpha }, angle);
  return -w.x;
}
