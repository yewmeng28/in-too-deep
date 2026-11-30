import type { HookQuality } from './fishingTypes';

export interface HookConfig {
  /** hooking sooner than this after the bite is "anticipating" – fish escapes */
  earlyEnd: number;
  /** PERFECT up to here, GOOD afterwards */
  perfectEnd: number;
  /** total reaction window; after this the fish has spat the bait */
  windowEnd: number;
  /** length of the hook-set beat before the fight begins */
  setDuration: number;
}

export const DEFAULT_HOOK: HookConfig = { earlyEnd: 0.12, perfectEnd: 0.65, windowEnd: 1.5, setDuration: 0.5 };

export class HookingSystem {
  constructor(public cfg: HookConfig = DEFAULT_HOOK) {}

  /** @param sinceBite seconds elapsed since the bobber went under */
  evaluate(sinceBite: number): HookQuality {
    if (sinceBite < this.cfg.earlyEnd) return 'EARLY';
    if (sinceBite <= this.cfg.perfectEnd) return 'PERFECT';
    if (sinceBite <= this.cfg.windowEnd) return 'GOOD';
    return 'LATE';
  }

  isExpired(sinceBite: number): boolean {
    return sinceBite > this.cfg.windowEnd;
  }

  /** 0..1 fraction of the reaction window that is left (for the UI countdown) */
  remaining(sinceBite: number): number {
    return Math.max(0, 1 - sinceBite / this.cfg.windowEnd);
  }
}
