import { randRange, type Rng } from './rng';

export interface BiteConfig {
  minDelay: number;
  maxDelay: number;
  /** how many subtle "something is nibbling" hints to show before the real bite */
  hints: [number, number];
}

export const DEFAULT_BITE: BiteConfig = { minDelay: 4, maxDelay: 12, hints: [1, 3] };

export interface BiteEvents {
  hint: boolean;
  bite: boolean;
}

export class BitingSystem {
  private delay = 0;
  private elapsed = 0;
  private hintTimes: number[] = [];
  private nextHint = 0;
  private active = false;

  constructor(
    private cfg: BiteConfig,
    private readonly rng: Rng,
  ) {}

  configure(cfg: BiteConfig): void {
    this.cfg = cfg;
  }

  /** Begin waiting. Returns the sampled bite delay in seconds. */
  begin(): number {
    this.delay = randRange(this.rng, this.cfg.minDelay, this.cfg.maxDelay);
    this.elapsed = 0;
    const n = Math.floor(randRange(this.rng, this.cfg.hints[0], this.cfg.hints[1] + 1));
    this.hintTimes = Array.from({ length: n }, () => randRange(this.rng, 0.2, 0.85) * this.delay).sort((a, b) => a - b);
    this.nextHint = 0;
    this.active = true;
    return this.delay;
  }

  cancel(): void {
    this.active = false;
  }

  get biteDelay(): number {
    return this.delay;
  }

  get progress(): number {
    return this.delay > 0 ? Math.min(1, this.elapsed / this.delay) : 0;
  }

  update(dt: number): BiteEvents {
    const ev: BiteEvents = { hint: false, bite: false };
    if (!this.active) return ev;
    this.elapsed += dt;
    while (this.nextHint < this.hintTimes.length && this.elapsed >= this.hintTimes[this.nextHint]) {
      ev.hint = true;
      this.nextHint++;
    }
    if (this.elapsed >= this.delay) {
      ev.bite = true;
      this.active = false;
    }
    return ev;
  }
}
