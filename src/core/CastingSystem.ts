import { clamp } from './math';
import type { AimState } from './fishingTypes';

export interface CastConfig {
  /** seconds for the line to fly out and the bobber to land */
  duration: number;
  /** aim speed in units/second at full input deflection */
  aimSpeedX: number;
  aimSpeedPower: number;
  deadzone: number;
}

export const DEFAULT_CAST: CastConfig = { duration: 0.9, aimSpeedX: 1.1, aimSpeedPower: 0.7, deadzone: 0.12 };

export const defaultAim = (): AimState => ({ x: 0, power: 0.5 });

const applyDeadzone = (v: number, dz: number): number => {
  const a = Math.abs(v);
  if (a <= dz) return 0;
  return Math.sign(v) * ((a - dz) / (1 - dz));
};

export class CastingSystem {
  constructor(private readonly cfg: CastConfig = DEFAULT_CAST) {}

  get duration(): number {
    return this.cfg.duration;
  }

  isAimInput(horizontal: number, vertical: number): boolean {
    return Math.abs(horizontal) > this.cfg.deadzone || Math.abs(vertical) > this.cfg.deadzone;
  }

  /** Rate control: tilting right/forward moves the aim right/farther; neutral holds it. */
  updateAim(aim: AimState, horizontal: number, vertical: number, dt: number): AimState {
    const h = applyDeadzone(horizontal, this.cfg.deadzone);
    const v = applyDeadzone(vertical, this.cfg.deadzone);
    return {
      x: clamp(aim.x + h * this.cfg.aimSpeedX * dt, -1, 1),
      power: clamp(aim.power + v * this.cfg.aimSpeedPower * dt, 0, 1),
    };
  }

  /** A flick gesture can supply its own power (0..1); otherwise the aimed power is used. */
  resolveCast(aim: AimState, gesturePower?: number): AimState {
    if (gesturePower === undefined) return { ...aim };
    return { x: aim.x, power: clamp(0.3 + 0.7 * gesturePower, 0, 1) };
  }
}
