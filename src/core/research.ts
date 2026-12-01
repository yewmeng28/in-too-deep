/**
 * Research Journal: catching fish earns research points (RP), which are spent on permanent techniques. Every technique nudges
 * something the fishing loop already has (hook window, line strain, bite delay, reel speed, sale price, aberration chance, stamina).
 * Pure data + maths; Progress stores the levels, the app turns them into Perks for the fishing session.
 */
export type TechniqueId = 'quickEyes' | 'calmLine' | 'patience' | 'strongArms' | 'fishmonger' | 'oddity' | 'tireless' | 'tailwind';

export interface Technique {
  id: TechniqueId;
  name: string;
  icon: string;
  /** what it does, as one short line for the card */
  blurb: string;
  /** RP to buy level 1, 2, 3 … (its length is the max level) */
  costs: readonly number[];
  /** per-level change, as a fraction (0.1 = 10 %) */
  step: number;
}

export const TECHNIQUES: readonly Technique[] = [
  { id: 'quickEyes', name: 'Quick Eyes', icon: '👁', blurb: 'A longer hook window when a fish bites.', costs: [30, 80, 160], step: 0.1 },
  { id: 'calmLine', name: 'Calm Line', icon: '🧵', blurb: 'The line takes less strain from pulling and reeling.', costs: [30, 80, 160], step: 0.05 },
  { id: 'patience', name: 'Patient Angler', icon: '⏳', blurb: 'Fish bite sooner after you cast.', costs: [30, 80, 160], step: 0.08 },
  { id: 'strongArms', name: 'Strong Arms', icon: '💪', blurb: 'You reel the fish in faster.', costs: [30, 80, 160], step: 0.05 },
  { id: 'tireless', name: 'Tired Fish', icon: '🐟', blurb: 'Fish run out of stamina sooner.', costs: [30, 80, 160], step: 0.08 },
  { id: 'fishmonger', name: 'Fishmonger', icon: '⚖️', blurb: 'Every fish sells for more.', costs: [30, 80, 160], step: 0.05 },
  { id: 'tailwind', name: 'Tailwind', icon: '💨', blurb: 'The sail home with a heavy catch takes less time.', costs: [30, 80, 160], step: 0.1 },
  { id: 'oddity', name: 'Oddity Lure', icon: '☠', blurb: 'Aberrant sub-species turn up more often.', costs: [30, 80, 160], step: 0.2 },
];
export const MAX_TECHNIQUE_LEVEL = 3;

export type TechniqueLevels = Partial<Record<TechniqueId, number>>;

/** Multipliers the fishing session and the market apply (all 1 = no research). */
export interface Perks {
  hookWindow: number;
  lineStrain: number;
  biteDelay: number;
  reelSpeed: number;
  staminaDrain: number;
  sellValue: number;
  aberrantChance: number;
  /** multiplier on the time it takes to sail home with a catch */
  voyage: number;
}
export const NO_PERKS: Perks = { hookWindow: 1, lineStrain: 1, biteDelay: 1, reelSpeed: 1, staminaDrain: 1, sellValue: 1, aberrantChance: 1, voyage: 1 };

export const techniqueById = (id: string): Technique | undefined => TECHNIQUES.find((t) => t.id === id);

/** Clamp a (possibly hand-edited) level to what the technique allows. */
export function clampLevel(t: Technique, level: unknown): number {
  return Math.min(t.costs.length, Math.max(0, Math.floor(Number(level) || 0)));
}

/** The multipliers for a set of technique levels. */
export function perksFor(levels: TechniqueLevels): Perks {
  const L = (id: TechniqueId): number => clampLevel(techniqueById(id)!, levels[id]);
  const step = (id: TechniqueId): number => techniqueById(id)!.step;
  return {
    hookWindow: 1 + step('quickEyes') * L('quickEyes'),
    lineStrain: 1 - step('calmLine') * L('calmLine'),
    biteDelay: 1 - step('patience') * L('patience'),
    reelSpeed: 1 + step('strongArms') * L('strongArms'),
    staminaDrain: 1 + step('tireless') * L('tireless'),
    sellValue: 1 + step('fishmonger') * L('fishmonger'),
    aberrantChance: 1 + step('oddity') * L('oddity'),
    voyage: 1 - step('tailwind') * L('tailwind'),
  };
}

/** RP cost of the next level of a technique, or null when it is maxed out. */
export function nextCost(t: Technique, level: number): number | null {
  return level >= t.costs.length ? null : t.costs[level];
}

/** The effect of a technique at a level, for the card ("+20% hook window"). */
export function effectText(t: Technique, level: number): string {
  const pct = Math.round(t.step * level * 100);
  if (level <= 0) return 'No effect yet';
  switch (t.id) {
    case 'quickEyes': return `+${pct}% hook window`;
    case 'calmLine': return `−${pct}% line strain`;
    case 'patience': return `−${pct}% wait for a bite`;
    case 'strongArms': return `+${pct}% reeling speed`;
    case 'tireless': return `+${pct}% faster stamina drain`;
    case 'fishmonger': return `+${pct}% sale price`;
    case 'oddity': return `+${pct}% aberration chance`;
    case 'tailwind': return `−${pct}% sailing time home`;
  }
}

/**
 * Research points for landing a fish: its difficulty tier, a big bonus the first time you land that species, a small one for an
 * aberrant catch and a big one for an aberrant form you have never caught.
 */
export function researchPointsFor(c: { tier?: number; aberrant?: boolean }, firstOfSpecies: boolean, newAberration: boolean): number {
  const tier = Math.min(5, Math.max(1, c.tier ?? 1));
  return tier + (firstOfSpecies ? tier * 5 : 0) + (c.aberrant ? 3 : 0) + (newAberration ? 15 : 0);
}
