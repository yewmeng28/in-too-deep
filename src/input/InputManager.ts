import { clamp } from '../core/math';
import type { FishingInput, FishingState } from '../core/fishingTypes';
import type { KeyboardController } from './KeyboardController';
import type { MotionController } from './MotionController';
import type { TouchController } from './TouchController';

export interface InputSources {
  motion: MotionController;
  touch: TouchController;
  keyboard: KeyboardController;
}

export interface FrameInput {
  input: FishingInput;
  pause: boolean;
  recalibrate: boolean;
  /** which source is currently supplying the tilt axes, for the HUD */
  motionActive: boolean;
}

/**
 * Merges motion, touch and keyboard into the single FishingInput the game logic consumes.
 * Motion gestures are gated by state so a stray wrist movement can never do the wrong thing
 * (e.g. a hook flick must not reel the line in while waiting for a bite).
 */
export class InputManager {
  constructor(private readonly src: InputSources) {}

  poll(state: FishingState): FrameInput {
    const { motion, touch, keyboard } = this.src;
    const m = motion.active ? motion.poll() : null;
    if (!m) motion.processor.poll(); // keep latches draining even when inactive
    const k = keyboard.pollTriggers();
    const t = touch.pollTriggers();

    const gestureCast = !!m?.isCasting && (state === 'IDLE' || state === 'AIMING');
    const gestureHook = !!m?.isHooking && state === 'BITE_DETECTED';
    const action = k.action;

    const castPressed = t.cast || (action && (state === 'IDLE' || state === 'AIMING' || state === 'CAUGHT' || state === 'FISH_ESCAPED')) || gestureCast;
    const hookPressed = t.hook || (action && (state === 'BITE_DETECTED' || state === 'WAITING_FOR_BITE')) || gestureHook;

    const input: FishingInput = {
      horizontal: clamp((m?.horizontal ?? 0) + touch.horizontal + keyboard.horizontal, -1, 1),
      vertical: clamp((m?.vertical ?? 0) + touch.vertical + keyboard.vertical, -1, 1),
      castPressed,
      hookPressed,
      reelHeld: touch.reel || keyboard.reel,
      aimToggle: t.aim,
      gestureCastPower: gestureCast && !t.cast && !action ? m?.castPower : undefined,
    };
    return { input, pause: k.pause, recalibrate: k.recalibrate, motionActive: !!motion.active };
  }
}
