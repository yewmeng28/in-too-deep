import type { FishingState } from './fishingTypes';

/** Allowed transitions. Anything not listed here is rejected. */
export const TRANSITIONS: Readonly<Record<FishingState, readonly FishingState[]>> = {
  IDLE: ['AIMING', 'CASTING'],
  AIMING: ['CASTING', 'IDLE'],
  CASTING: ['WAITING_FOR_BITE'],
  WAITING_FOR_BITE: ['BITE_DETECTED', 'IDLE'], // IDLE = player reels the empty line back in
  BITE_DETECTED: ['HOOKING', 'FISH_ESCAPED'],
  HOOKING: ['FISH_FIGHT', 'FISH_ESCAPED'],
  FISH_FIGHT: ['CAUGHT', 'FISH_ESCAPED'],
  CAUGHT: ['IDLE'],
  FISH_ESCAPED: ['IDLE'],
};

export class InvalidTransitionError extends Error {
  constructor(
    public readonly from: FishingState,
    public readonly to: FishingState,
  ) {
    super(`Invalid fishing transition ${from} -> ${to}`);
    this.name = 'InvalidTransitionError';
  }
}

export type StateListener = (to: FishingState, from: FishingState) => void;

/**
 * Explicit fishing state machine. It owns only "which state are we in, and for how long";
 * what each state *does* lives in the systems that FishingSession drives.
 */
export class FishingStateMachine {
  private _state: FishingState;
  private _timeInState = 0;
  private readonly enterListeners: StateListener[] = [];
  private readonly exitListeners: StateListener[] = [];

  constructor(initial: FishingState = 'IDLE') {
    this._state = initial;
  }

  get state(): FishingState {
    return this._state;
  }

  /** seconds spent in the current state */
  get timeInState(): number {
    return this._timeInState;
  }

  is(...states: FishingState[]): boolean {
    return states.includes(this._state);
  }

  canTransition(to: FishingState): boolean {
    return TRANSITIONS[this._state].includes(to);
  }

  /** Throws InvalidTransitionError if the transition is not allowed. */
  transition(to: FishingState): void {
    if (!this.canTransition(to)) throw new InvalidTransitionError(this._state, to);
    const from = this._state;
    this.exitListeners.forEach((l) => l(to, from));
    this._state = to;
    this._timeInState = 0;
    this.enterListeners.forEach((l) => l(to, from));
  }

  /** Like transition() but returns false instead of throwing. */
  tryTransition(to: FishingState): boolean {
    if (!this.canTransition(to)) return false;
    this.transition(to);
    return true;
  }

  /** Force back to IDLE from any state (leaving a location, app reset). Not a gameplay transition. */
  reset(): void {
    if (this._state === 'IDLE') {
      this._timeInState = 0;
      return;
    }
    const from = this._state;
    this.exitListeners.forEach((l) => l('IDLE', from));
    this._state = 'IDLE';
    this._timeInState = 0;
    this.enterListeners.forEach((l) => l('IDLE', from));
  }

  tick(dt: number): void {
    this._timeInState += dt;
  }

  onEnter(listener: StateListener): void {
    this.enterListeners.push(listener);
  }

  onExit(listener: StateListener): void {
    this.exitListeners.push(listener);
  }
}
