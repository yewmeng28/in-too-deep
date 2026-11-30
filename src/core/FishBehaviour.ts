import { clamp, lerp, sign } from './math';
import { randRange, randSign, type Rng } from './rng';

export interface FishBehaviourConfig {
  /** seconds spent drifting between moves */
  calmDuration: [number, number];
  /** |pull| while calm (0..1) */
  calmPull: [number, number];
  dartDuration: [number, number];
  dartPull: [number, number];
  /** chance, when a calm spell ends, of a lateral dart */
  dartChance: number;
  /** chance, when a calm spell ends, of a telegraphed burst (checked first) */
  burstChance: number;
  /** warning time before a burst, in seconds */
  burstTelegraph: number;
  burstDuration: number;
  burstPull: number;
  /** distance units per second the fish drags the line out while bursting */
  burstPush: number;
}

export type BehaviourPhase = 'CALM' | 'DART' | 'TELEGRAPH' | 'BURST' | 'EXHAUSTED';

export interface BehaviourOutput {
  /** signed lateral pull: -1 = fish pulls left, +1 = fish pulls right */
  pull: number;
  phase: BehaviourPhase;
  /** distance units per second the fish is currently taking */
  push: number;
}

/**
 * Purposeful movement for a fish: calm drifting, short lateral darts and rare telegraphed bursts.
 * Everything is driven by config so other species only need different numbers (or new phases).
 */
export class FishBehaviour {
  phase: BehaviourPhase = 'CALM';
  private phaseTime = 0;
  private phaseDuration: number;
  private direction: -1 | 1;
  private targetPull = 0;
  private _pull = 0;

  constructor(
    private readonly cfg: FishBehaviourConfig,
    private readonly rng: Rng,
  ) {
    this.direction = randSign(rng);
    this.phaseDuration = randRange(rng, ...cfg.calmDuration);
    this.targetPull = this.direction * randRange(rng, ...cfg.calmPull);
  }

  get pull(): number {
    return this._pull;
  }

  update(dt: number, staminaFrac: number): BehaviourOutput {
    if (staminaFrac <= 0) {
      this.phase = 'EXHAUSTED';
      this.targetPull = 0;
      this._pull = lerp(this._pull, 0, clamp(dt * 8, 0, 1));
      return { pull: this._pull, phase: this.phase, push: 0 };
    }

    this.phaseTime += dt;
    if (this.phaseTime >= this.phaseDuration) this.nextPhase(staminaFrac);

    // tired fish pull less hard
    const vigour = 0.35 + 0.65 * clamp(staminaFrac, 0, 1);
    const target = this.targetPull * vigour;
    this._pull = lerp(this._pull, target, clamp(dt * 7, 0, 1));
    const push = this.phase === 'BURST' ? this.cfg.burstPush * vigour : 0;
    return { pull: this._pull, phase: this.phase, push };
  }

  private nextPhase(staminaFrac: number): void {
    const cfg = this.cfg;
    this.phaseTime = 0;
    if (this.phase === 'TELEGRAPH') {
      this.phase = 'BURST';
      this.phaseDuration = cfg.burstDuration;
      this.targetPull = this.direction * cfg.burstPull;
      return;
    }
    if (this.phase === 'CALM') {
      const burst = cfg.burstChance * staminaFrac;
      const roll = this.rng.next();
      if (roll < burst) {
        this.phase = 'TELEGRAPH';
        this.phaseDuration = cfg.burstTelegraph;
        this.direction = randSign(this.rng);
        this.targetPull = this.direction * 0.08; // the fish shudders before it runs
        return;
      }
      if (roll < burst + cfg.dartChance) {
        this.phase = 'DART';
        this.phaseDuration = randRange(this.rng, ...cfg.dartDuration);
        // fish like to zig-zag: usually reverse direction
        this.direction = this.rng.next() < 0.7 ? (-this.direction as -1 | 1) : randSign(this.rng);
        this.targetPull = this.direction * randRange(this.rng, ...cfg.dartPull);
        return;
      }
    }
    // back to (or stay in) calm
    this.phase = 'CALM';
    this.phaseDuration = randRange(this.rng, ...cfg.calmDuration);
    this.direction = this.rng.next() < 0.5 ? (-this.direction as -1 | 1) : this.direction;
    this.targetPull = this.direction * randRange(this.rng, ...cfg.calmPull);
  }

  /** direction the fish is currently heading, for rendering */
  get heading(): -1 | 0 | 1 {
    return sign(this._pull);
  }
}
