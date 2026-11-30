import { DEFAULT_SESSION_CONFIG, FishingSession, type SessionConfig } from '../src/core/FishingSession';
import { EMPTY_INPUT, type FishingInput } from '../src/core/fishingTypes';
import { seededRng } from '../src/core/rng';
import type { FishSpecies } from '../src/core/fishData';
import { TILAPIA } from '../src/core/fishData';

export const input = (p: Partial<FishingInput> = {}): FishingInput => ({ ...EMPTY_INPUT, ...p });

/** advance the session in fixed steps */
export function run(session: FishingSession, seconds: number, inp: Partial<FishingInput> | (() => Partial<FishingInput>) = {}, step = 1 / 60): void {
  const n = Math.round(seconds / step);
  for (let i = 0; i < n; i++) session.update(step, input(typeof inp === 'function' ? inp() : inp));
}

export function makeSession(seed = 1, cfg: Partial<SessionConfig> = {}, species: FishSpecies = TILAPIA): FishingSession {
  return new FishingSession(seededRng(seed), { ...DEFAULT_SESSION_CONFIG, ...cfg }, species);
}

/** drive a fresh session to BITE_DETECTED and return the seconds spent in that state so far */
export function toBite(s: FishingSession): void {
  s.update(1 / 60, input({ castPressed: true }));
  run(s, 1.2); // cast flight
  let guard = 0;
  while (s.state === 'WAITING_FOR_BITE' && guard++ < 60 * 30) s.update(1 / 60, input());
  if (s.state !== 'BITE_DETECTED') throw new Error('did not reach BITE_DETECTED, got ' + s.state);
}

/** drive to FISH_FIGHT with a GOOD (late-ish) or PERFECT hook */
export function toFight(s: FishingSession, perfect = true): void {
  toBite(s);
  run(s, perfect ? 0.3 : 1.0);
  s.update(1 / 60, input({ hookPressed: true }));
  run(s, 0.6);
  if (s.state !== 'FISH_FIGHT') throw new Error('did not reach FISH_FIGHT, got ' + s.state);
}
