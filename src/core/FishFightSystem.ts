import { clamp } from './math';
import type { EscapeReason, HookQuality } from './fishingTypes';
import { FishBehaviour, type BehaviourPhase } from './FishBehaviour';
import type { FishSpecies } from './fishData';
import { NO_GEAR, type GearStats } from './progression';
import type { Rng } from './rng';

export interface FishFightState {
  /** 0..100. 100 (held briefly) snaps the line. */
  tension: number;
  /** 0..100. 0 = exhausted: the fish stops pulling and is easy to reel. */
  fishStamina: number;
  /** 0..100. 0 = at the rod (caught). 100 = line fully out (fish gets away). */
  fishDistance: number;
}

export interface FightConfig {
  startDistance: Record<'GOOD' | 'PERFECT', number>;
  startTension: Record<'GOOD' | 'PERFECT', number>;
  /** perfect hook: the fish starts a little tired */
  perfectStaminaPenalty: number;
  safeMin: number;
  safeMax: number;
  warnAt: number;
  relaxRate: number; // tension/s lost when the reel is released
  baseDamping: number; // tension/s always bleeding off
  reelLoadBase: number; // tension/s added while reeling
  reelLoadResist: number; // extra load scaled by fish resistance * stamina
  overReelRate: number; // extra tension/s when reeling above safeMax
  reelSpeed: number; // distance units/s at zero resistance
  exhaustedReelBonus: number;
  staminaDrainGoodReel: number;
  staminaDrainBadReel: number;
  staminaDrainIdle: number;
  staminaDrainCounter: number;
  pullDistanceDrift: number; // distance units/s the fish gains per unit pull when not countered
  breakGrace: number; // seconds at 100 before the line snaps
  maxFightTime: number;
}

export const DEFAULT_FIGHT: FightConfig = {
  startDistance: { GOOD: 62, PERFECT: 52 },
  startTension: { GOOD: 24, PERFECT: 14 },
  perfectStaminaPenalty: 12,
  safeMin: 25,
  safeMax: 70,
  warnAt: 78,
  relaxRate: 22,
  baseDamping: 6,
  reelLoadBase: 10,
  reelLoadResist: 30,
  overReelRate: 28,
  reelSpeed: 10,
  exhaustedReelBonus: 1.25,
  staminaDrainGoodReel: 8,
  staminaDrainBadReel: 2.5,
  staminaDrainIdle: 1.5,
  staminaDrainCounter: 3,
  pullDistanceDrift: 3.2,
  breakGrace: 0.3,
  maxFightTime: 60,
};

export type TensionZone = 'SLACK' | 'SAFE' | 'WARNING' | 'DANGER';

export interface FightInput {
  /** -1..+1: player tilt / counter-steer. Negative = left. */
  counter: number;
  reel: boolean;
}

export interface FightUpdate {
  outcome: 'CAUGHT' | 'ESCAPED' | null;
  reason?: EscapeReason;
  phase: BehaviourPhase;
  /** true on the frame a burst starts / its telegraph starts (for audio + visuals) */
  burstStarted: boolean;
  telegraphStarted: boolean;
  /** true on the frame tension first crosses into the warning zone */
  warningStarted: boolean;
}

export class FishFightSystem {
  state: FishFightState = { tension: 0, fishStamina: 100, fishDistance: 60 };
  /** signed lateral pull this frame (-1 left, +1 right) – used by scene + counter UI */
  pull = 0;
  /** how well the player is currently countering the pull, -1 (wrong way) .. 1 (perfect) */
  counterQuality = 0;
  phase: BehaviourPhase = 'CALM';
  elapsed = 0;
  /** equipped rod: scales line strain and reeling speed (default = beginner rod, i.e. no change) */
  gear: GearStats = NO_GEAR;
  private behaviour!: FishBehaviour;
  private species!: FishSpecies;
  private breakTimer = 0;
  private prevPhase: BehaviourPhase = 'CALM';
  private prevZone: TensionZone = 'SAFE';

  constructor(
    private readonly rng: Rng,
    public cfg: FightConfig = DEFAULT_FIGHT,
  ) {}

  start(species: FishSpecies, quality: Exclude<HookQuality, 'EARLY' | 'LATE'>): void {
    this.species = species;
    this.behaviour = new FishBehaviour(species.behaviour, this.rng);
    const perfect = quality === 'PERFECT';
    this.state = {
      tension: this.cfg.startTension[quality],
      fishStamina: clamp(species.stamina - (perfect ? this.cfg.perfectStaminaPenalty : 0), 1, 100),
      fishDistance: this.cfg.startDistance[quality],
    };
    this.pull = 0;
    this.counterQuality = 0;
    this.phase = 'CALM';
    this.prevPhase = 'CALM';
    this.prevZone = 'SAFE';
    this.elapsed = 0;
    this.breakTimer = 0;
  }

  zone(): TensionZone {
    const t = this.state.tension;
    if (t >= 90) return 'DANGER';
    if (t >= this.cfg.warnAt) return 'WARNING';
    if (t < this.cfg.safeMin) return 'SLACK';
    return 'SAFE';
  }

  update(dt: number, input: FightInput): FightUpdate {
    const c = this.cfg;
    const s = this.state;
    this.elapsed += dt;

    const out = this.behaviour.update(dt, s.fishStamina / 100);
    this.pull = out.pull;
    this.phase = out.phase;
    const absPull = Math.abs(out.pull);

    // How well does the player's tilt oppose the pull? 1 = matched, 0 = no counter, -1 = wrong way.
    const counter = clamp(input.counter, -1, 1);
    this.counterQuality =
      absPull < 0.05 ? 1 : clamp((-counter * Math.sign(out.pull)) / Math.max(0.3, absPull), -1, 1);

    const exhausted = s.fishStamina <= 0;
    const resistFactor = exhausted ? 0 : this.species.reelResistance * (s.fishStamina / 100);

    // ---- tension ----
    const gt = this.gear.tension;
    const stress = this.species.pullStrength * absPull * (1 - this.counterQuality) * gt;
    let dTension = stress - c.baseDamping;
    if (input.reel) {
      dTension += (c.reelLoadBase + c.reelLoadResist * resistFactor) * gt;
      if (s.tension > c.safeMax) dTension += c.overReelRate * gt * ((s.tension - c.safeMax) / (100 - c.safeMax));
    } else {
      dTension -= c.relaxRate;
    }
    s.tension = clamp(s.tension + dTension * dt, 0, 100);

    // ---- distance ----
    let dDistance = 0;
    if (input.reel) {
      const rate = c.reelSpeed * this.gear.reelSpeed * (1 - 0.8 * resistFactor) * (exhausted ? c.exhaustedReelBonus : 1);
      // slack line reels slowly; a taut one pulls the fish in
      dDistance -= rate * (s.tension < 8 ? 0.6 : 1);
    }
    dDistance += out.push + c.pullDistanceDrift * absPull * (1 - Math.max(0, this.counterQuality) * 0.7);
    s.fishDistance = clamp(s.fishDistance + dDistance * dt, 0, 100);

    // ---- stamina ----
    if (!exhausted) {
      let drain = c.staminaDrainIdle;
      if (input.reel) drain = s.tension >= c.safeMin && s.tension <= c.safeMax ? c.staminaDrainGoodReel : c.staminaDrainBadReel;
      if (this.counterQuality > 0.5) drain += c.staminaDrainCounter * absPull;
      s.fishStamina = clamp(s.fishStamina - drain * (this.species.staminaDrainMult ?? 1) * (this.gear.staminaDrain ?? 1) * dt, 0, 100);
    }

    // ---- events ----
    const burstStarted = out.phase === 'BURST' && this.prevPhase !== 'BURST';
    const telegraphStarted = out.phase === 'TELEGRAPH' && this.prevPhase !== 'TELEGRAPH';
    this.prevPhase = out.phase;
    const zone = this.zone();
    const warningStarted = (zone === 'WARNING' || zone === 'DANGER') && this.prevZone !== 'WARNING' && this.prevZone !== 'DANGER';
    this.prevZone = zone;

    const result: FightUpdate = { outcome: null, phase: out.phase, burstStarted, telegraphStarted, warningStarted };

    // ---- outcomes (caught is checked before escapes so a final reel always counts) ----
    if (s.fishDistance <= 0) {
      result.outcome = 'CAUGHT';
      return result;
    }
    if (s.tension >= 100) this.breakTimer += dt;
    else this.breakTimer = Math.max(0, this.breakTimer - dt * 2);
    if (this.breakTimer >= c.breakGrace) {
      result.outcome = 'ESCAPED';
      result.reason = 'LINE_BROKE';
    } else if (s.fishDistance >= 100) {
      result.outcome = 'ESCAPED';
      result.reason = 'FISH_GOT_AWAY';
    } else if (this.elapsed >= (this.species.maxFightTime ?? c.maxFightTime)) {
      result.outcome = 'ESCAPED';
      result.reason = 'TOO_SLOW';
    }
    return result;
  }
}
