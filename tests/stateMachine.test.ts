import { describe, expect, it } from 'vitest';
import { FishingStateMachine, InvalidTransitionError, TRANSITIONS } from '../src/core/FishingStateMachine';
import type { FishingState } from '../src/core/fishingTypes';

const ALL = Object.keys(TRANSITIONS) as FishingState[];

describe('FishingStateMachine', () => {
  it('starts in IDLE', () => {
    expect(new FishingStateMachine().state).toBe('IDLE');
  });

  it('walks the full happy path through every state', () => {
    const m = new FishingStateMachine();
    const path: FishingState[] = ['AIMING', 'CASTING', 'WAITING_FOR_BITE', 'BITE_DETECTED', 'HOOKING', 'FISH_FIGHT', 'CAUGHT', 'IDLE'];
    for (const s of path) m.transition(s);
    expect(m.state).toBe('IDLE');
  });

  it('allows casting straight from IDLE, and every escape route', () => {
    const m = new FishingStateMachine();
    m.transition('CASTING');
    m.transition('WAITING_FOR_BITE');
    m.transition('BITE_DETECTED');
    m.transition('FISH_ESCAPED');
    m.transition('IDLE');
    expect(m.state).toBe('IDLE');
  });

  it('rejects every transition that is not in the table', () => {
    for (const from of ALL) {
      for (const to of ALL) {
        const m = new FishingStateMachine(from);
        if (TRANSITIONS[from].includes(to)) {
          expect(m.canTransition(to)).toBe(true);
          expect(() => m.transition(to)).not.toThrow();
        } else {
          expect(m.canTransition(to)).toBe(false);
          expect(() => m.transition(to)).toThrow(InvalidTransitionError);
          expect(m.state).toBe(from); // unchanged after a rejected transition
          expect(m.tryTransition(to)).toBe(false);
        }
      }
    }
  });

  it('cannot skip states (IDLE -> FISH_FIGHT, WAITING -> CAUGHT, CAUGHT -> CASTING)', () => {
    expect(() => new FishingStateMachine('IDLE').transition('FISH_FIGHT')).toThrow(InvalidTransitionError);
    expect(() => new FishingStateMachine('WAITING_FOR_BITE').transition('CAUGHT')).toThrow(InvalidTransitionError);
    expect(() => new FishingStateMachine('CAUGHT').transition('CASTING')).toThrow(/CAUGHT -> CASTING/);
  });

  it('result states can only return to IDLE', () => {
    expect(TRANSITIONS.CAUGHT).toEqual(['IDLE']);
    expect(TRANSITIONS.FISH_ESCAPED).toEqual(['IDLE']);
  });

  it('tracks time in state and resets it on transition', () => {
    const m = new FishingStateMachine();
    m.tick(0.5);
    m.tick(0.25);
    expect(m.timeInState).toBeCloseTo(0.75);
    m.transition('AIMING');
    expect(m.timeInState).toBe(0);
  });

  it('calls exit then enter listeners with (to, from)', () => {
    const m = new FishingStateMachine();
    const log: string[] = [];
    m.onExit((to, from) => log.push(`exit ${from}->${to} (now ${m.state})`));
    m.onEnter((to, from) => log.push(`enter ${from}->${to} (now ${m.state})`));
    m.transition('CASTING');
    expect(log).toEqual(['exit IDLE->CASTING (now IDLE)', 'enter IDLE->CASTING (now CASTING)']);
  });
});
