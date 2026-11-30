import { BitingSystem, DEFAULT_BITE, type BiteConfig } from './BitingSystem';
import { CastingSystem, DEFAULT_CAST, defaultAim, type CastConfig } from './CastingSystem';
import { DEFAULT_SPECIES, type FishSpecies } from './fishData';
import { castDistanceM, NO_GEAR, type GearStats } from './progression';
import { pickCatch, rarityOf, type LocationDef } from './locations';
import { FishFightSystem, DEFAULT_FIGHT, type FightConfig, type TensionZone } from './FishFightSystem';
import type { BehaviourPhase } from './FishBehaviour';
import { FishingStateMachine } from './FishingStateMachine';
import {
  EMPTY_INPUT,
  type AimState,
  type CatchResult,
  type EscapeReason,
  type FishingInput,
  type FishingState,
  type HookQuality,
} from './fishingTypes';
import { DEFAULT_HOOK, HookingSystem, type HookConfig } from './HookingSystem';
import { mathRng, randRange, type Rng } from './rng';

export interface SessionConfig {
  cast: CastConfig;
  bite: BiteConfig;
  hook: HookConfig;
  fight: FightConfig;
  /** minimum time the result is on screen before a button press can dismiss it */
  resultLockout: number;
}

export const DEFAULT_SESSION_CONFIG: SessionConfig = {
  cast: DEFAULT_CAST,
  bite: DEFAULT_BITE,
  hook: DEFAULT_HOOK,
  fight: DEFAULT_FIGHT,
  resultLockout: 0.6,
};

export type SessionEvent =
  | { type: 'stateChanged'; from: FishingState; to: FishingState }
  | { type: 'cast'; aim: AimState }
  | { type: 'landed'; aim: AimState }
  | { type: 'hint' }
  | { type: 'bite' }
  | { type: 'hookResult'; quality: HookQuality }
  | { type: 'fightStart' }
  | { type: 'telegraph' }
  | { type: 'burst' }
  | { type: 'tensionWarning' }
  | { type: 'reeledIn' }
  | { type: 'escaped'; reason: EscapeReason }
  | { type: 'caught'; result: CatchResult };

export interface SessionSnapshot {
  state: FishingState;
  timeInState: number;
  aim: AimState;
  castProgress: number;
  /** 0..1 how much of the bite-reaction window is left (BITE_DETECTED only) */
  biteWindowLeft: number;
  hookQuality: HookQuality | null;
  tension: number;
  fishStamina: number;
  fishDistance: number;
  /** metres from the rod to where the cast landed (fishDistance 100 = this far out) */
  castDistanceM: number;
  /** metres a full-power cast reaches with the equipped rod */
  reachM: number;
  tensionZone: TensionZone;
  fishPull: number;
  counterQuality: number;
  fishPhase: BehaviourPhase;
  reeling: boolean;
  escapeReason: EscapeReason | null;
  lastCatch: CatchResult | null;
  species: FishSpecies;
  /** can the result screen be dismissed yet */
  resultReady: boolean;
}

/**
 * Pure, renderer-agnostic fishing game logic. Feed it dt + FishingInput each frame; read
 * getSnapshot() to draw and drainEvents() for one-shot feedback (sound, splashes, toasts).
 */
export class FishingSession {
  readonly machine = new FishingStateMachine('IDLE');
  readonly casting: CastingSystem;
  readonly biting: BitingSystem;
  readonly hooking: HookingSystem;
  readonly fight: FishFightSystem;
  species: FishSpecies;
  /** where we are fishing; null = legacy single-species mode (unit tests) */
  location: LocationDef | null = null;
  /** the equipped rod (set by the app from the player's progress) */
  gear: GearStats = NO_GEAR;
  /** dev override of the bite timing (?fast=1) – wins over the location's own timing */
  biteOverride: BiteConfig | null = null;
  /** research: multiplies the wait for a bite (<1 = sooner) and the chance of an aberrant catch (set by the app) */
  biteDelayMult = 1;
  aberrantMult = 1;
  aim: AimState = defaultAim();
  castProgress = 0;
  hookQuality: HookQuality | null = null;
  escapeReason: EscapeReason | null = null;
  lastCatch: CatchResult | null = null;
  /** fish caught this session (temporary – no storage system yet) */
  readonly caughtThisSession: CatchResult[] = [];
  private events: SessionEvent[] = [];
  private reeling = false;

  constructor(
    private readonly rng: Rng = mathRng,
    private readonly cfg: SessionConfig = DEFAULT_SESSION_CONFIG,
    species: FishSpecies = DEFAULT_SPECIES,
  ) {
    this.species = species;
    this.casting = new CastingSystem(cfg.cast);
    this.biting = new BitingSystem(cfg.bite, rng);
    this.hooking = new HookingSystem(cfg.hook);
    this.fight = new FishFightSystem(rng, cfg.fight);
    this.machine.onEnter((to, from) => this.events.push({ type: 'stateChanged', from, to }));
  }

  get state(): FishingState {
    return this.machine.state;
  }

  drainEvents(): SessionEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** Switch fishing location: back to IDLE, location's bite timing and species table take effect. */
  setLocation(loc: LocationDef): void {
    this.resetToIdle();
    this.location = loc;
    this.biting.configure(this.biteOverride ?? { minDelay: loc.biteDelay[0] * this.biteDelayMult, maxDelay: loc.biteDelay[1] * this.biteDelayMult, hints: loc.hints });
    this.species = pickCatch(loc, this.rng, this.aberrantMult);
  }

  /** Abandon whatever is happening (leaving for the harbour, switching location). */
  resetToIdle(): void {
    this.biting.cancel();
    this.reeling = false;
    this.resetForNextCast();
    this.machine.reset();
  }

  /** Dismiss a CAUGHT / FISH_ESCAPED result and go back to IDLE. */
  fishAgain(): boolean {
    if (!this.machine.is('CAUGHT', 'FISH_ESCAPED')) return false;
    if (this.machine.timeInState < this.cfg.resultLockout) return false;
    this.resetForNextCast();
    this.machine.transition('IDLE');
    return true;
  }

  /** Back out of aiming / pull the empty line in. */
  cancel(): boolean {
    if (this.machine.is('AIMING')) {
      this.machine.transition('IDLE');
      return true;
    }
    if (this.machine.is('WAITING_FOR_BITE')) {
      this.biting.cancel();
      this.events.push({ type: 'reeledIn' });
      this.machine.transition('IDLE');
      return true;
    }
    return false;
  }

  update(dt: number, input: FishingInput = EMPTY_INPUT): void {
    const m = this.machine;
    m.tick(dt);
    this.reeling = false;

    switch (m.state) {
      case 'IDLE':
        if (input.castPressed) this.beginCast(input.gestureCastPower);
        else if (input.aimToggle || this.casting.isAimInput(input.horizontal, input.vertical)) {
          m.transition('AIMING');
          this.aim = this.casting.updateAim(this.aim, input.horizontal, input.vertical, dt);
        }
        break;

      case 'AIMING':
        this.aim = this.casting.updateAim(this.aim, input.horizontal, input.vertical, dt);
        if (input.castPressed) this.beginCast(input.gestureCastPower);
        else if (input.aimToggle) m.transition('IDLE');
        break;

      case 'CASTING':
        this.castProgress = Math.min(1, m.timeInState / this.casting.duration);
        if (this.castProgress >= 1) {
          this.events.push({ type: 'landed', aim: { ...this.aim } });
          this.biting.begin();
          m.transition('WAITING_FOR_BITE');
        }
        break;

      case 'WAITING_FOR_BITE': {
        // A HOOK press with nothing on the line simply reels the empty line back in.
        if (input.hookPressed) {
          this.cancel();
          break;
        }
        const ev = this.biting.update(dt);
        if (ev.hint) this.events.push({ type: 'hint' });
        if (ev.bite) {
          this.events.push({ type: 'bite' });
          m.transition('BITE_DETECTED');
        }
        break;
      }

      case 'BITE_DETECTED': {
        const t = m.timeInState;
        if (input.hookPressed) {
          const q = this.hooking.evaluate(t);
          this.events.push({ type: 'hookResult', quality: q });
          this.hookQuality = q;
          if (q === 'EARLY' || q === 'LATE') this.escape(q === 'EARLY' ? 'EARLY_HOOK' : 'MISSED_HOOK');
          else m.transition('HOOKING');
        } else if (this.hooking.isExpired(t)) {
          this.hookQuality = 'LATE';
          this.events.push({ type: 'hookResult', quality: 'LATE' });
          this.escape('MISSED_HOOK');
        }
        break;
      }

      case 'HOOKING':
        if (m.timeInState >= this.hooking.cfg.setDuration) {
          this.fight.gear = this.gear;
          this.fight.start(this.species, this.hookQuality === 'PERFECT' ? 'PERFECT' : 'GOOD');
          this.events.push({ type: 'fightStart' });
          m.transition('FISH_FIGHT');
        }
        break;

      case 'FISH_FIGHT': {
        this.reeling = input.reelHeld;
        const r = this.fight.update(dt, { counter: input.horizontal, reel: input.reelHeld });
        if (r.telegraphStarted) this.events.push({ type: 'telegraph' });
        if (r.burstStarted) this.events.push({ type: 'burst' });
        if (r.warningStarted) this.events.push({ type: 'tensionWarning' });
        if (r.outcome === 'CAUGHT') this.land();
        else if (r.outcome === 'ESCAPED') this.escape(r.reason ?? 'FISH_GOT_AWAY');
        break;
      }

      case 'CAUGHT':
      case 'FISH_ESCAPED':
        if (input.castPressed || input.hookPressed) this.fishAgain();
        break;
    }
  }

  private beginCast(gesturePower?: number): void {
    // decide what is down there before the line even lands (deterministic per cast under a seeded RNG)
    if (this.location) this.species = pickCatch(this.location, this.rng, this.aberrantMult);
    this.aim = this.casting.resolveCast(this.aim, gesturePower);
    this.castProgress = 0;
    this.hookQuality = null;
    this.escapeReason = null;
    this.events.push({ type: 'cast', aim: { ...this.aim } });
    this.machine.transition('CASTING');
  }

  private escape(reason: EscapeReason): void {
    this.escapeReason = reason;
    this.events.push({ type: 'escaped', reason });
    this.machine.transition('FISH_ESCAPED');
  }

  private land(): void {
    const [lo, hi] = this.species.weightRangeKg;
    const weight = Math.round(randRange(this.rng, lo, hi) * 100) / 100;
    const result: CatchResult = {
      speciesId: this.species.id,
      speciesName: this.species.name,
      weightKg: weight,
      hookQuality: this.hookQuality ?? 'GOOD',
      spriteKey: this.species.spriteKey,
      tier: this.species.tier,
      rarity: this.species.aberration ? 'ABERRANT' : this.location ? rarityOf(this.location, this.species.id) : undefined,
      aberration: this.species.aberration
        ? { key: this.species.id, name: this.species.name, trait: this.species.aberration.trait, baseSpeciesId: this.species.aberration.baseSpeciesId }
        : undefined,
      locationId: this.location?.id,
    };
    this.lastCatch = result;
    this.caughtThisSession.push(result);
    this.events.push({ type: 'caught', result });
    this.machine.transition('CAUGHT');
  }

  private resetForNextCast(): void {
    this.castProgress = 0;
    this.hookQuality = null;
    this.escapeReason = null;
  }

  getSnapshot(): SessionSnapshot {
    const f = this.fight;
    return {
      state: this.machine.state,
      timeInState: this.machine.timeInState,
      aim: this.aim,
      castProgress: this.castProgress,
      biteWindowLeft: this.machine.is('BITE_DETECTED') ? this.hooking.remaining(this.machine.timeInState) : 0,
      hookQuality: this.hookQuality,
      tension: f.state.tension,
      fishStamina: f.state.fishStamina,
      fishDistance: f.state.fishDistance,
      castDistanceM: castDistanceM(this.aim.power, this.gear.reachM),
      reachM: this.gear.reachM,
      tensionZone: f.zone(),
      fishPull: f.pull,
      counterQuality: f.counterQuality,
      fishPhase: f.phase,
      reeling: this.reeling,
      escapeReason: this.escapeReason,
      lastCatch: this.lastCatch,
      species: this.species,
      resultReady: this.machine.is('CAUGHT', 'FISH_ESCAPED') && this.machine.timeInState >= this.cfg.resultLockout,
    };
  }
}
