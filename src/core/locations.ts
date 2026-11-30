import { SPECIES, type FishSpecies } from './fishData';
import type { Rng } from './rng';

export type Rarity = 'COMMON' | 'UNCOMMON' | 'RARE';

import { ABERRATIONS_BY_SPECIES, applyAberration, pickAberration } from './aberrations';

export interface LocationDef {
  id: string;
  name: string;
  tagline: string;
  description: string;
  timeOfDay: string;
  /** seconds until a fish bites, and how many bobber hints precede it */
  biteDelay: [number, number];
  hints: [number, number];
  /** weighted species table (weights are relative) */
  species: { id: string; weight: number }[];
  /** chance that a catch whose species has aberrations is an aberrant sub-species */
  aberrantChance: number;
  /** how far into the game this is meant to be (shown on the destination card) */
  stage: 'EARLY' | 'MID' | 'LATE' | 'END';
  /** open when the player has landed this many fish OR owns a rod of at least this gear level */
  /** fish caught OR rod level, AND boat level; strict (late/end game) = fish AND boat, the rod is no shortcut */
  unlock: { fish: number; gear: number; boat: number; strict?: boolean };
  /** art/atmosphere switches read by FishingScene */
  look: {
    cloudSpeed: number;
    gulls: boolean;
    /** multiply-tint for the foreground dock (0xffffff = none) */
    dockTint: number;
    /** a scrolling translucent layer (mist, aurora, smoke, light rays); file <id>-overlay.png */
    overlay?: { y: number; speed: number; depth: number };
    /** drifting particles across the whole scene */
    particles?: { kind: 'snow' | 'petal' | 'ember' | 'bubble'; count: number };
  };
}

export const STAGE_LABEL: Record<LocationDef['stage'], string> = { EARLY: 'Early game', MID: 'Mid game', LATE: 'Late game', END: 'End game' };

export const LOCATIONS: readonly LocationDef[] = [
  {
    id: 'stillwater',
    stage: 'EARLY',
    unlock: { fish: 0, gear: 1, boat: 1 },
    aberrantChance: 0.04,
    name: 'Stillwater Lake',
    tagline: 'Calm freshwater, pine hills',
    description: 'A glassy mountain lake. Gentle, forgiving fish — the place to learn the ropes.',
    timeOfDay: 'Bright day',
    biteDelay: [4, 12],
    hints: [1, 3],
    species: [
      { id: 'tilapia', weight: 40 },
      { id: 'perch', weight: 28 },
      { id: 'catfish', weight: 16 },
      { id: 'carp', weight: 8 },
      { id: 'goldfish', weight: 8 },
    ],
    look: { cloudSpeed: 2.2, gulls: false, dockTint: 0xffffff },
  },
  {
    id: 'driftwood',
    stage: 'EARLY',
    unlock: { fish: 8, gear: 2, boat: 1 },
    aberrantChance: 0.06,
    name: 'Driftwood Bay',
    tagline: 'Open sea, sails and a lighthouse',
    description: 'Salt air and quick, strong swimmers. Mackerel run in shoals; something big lurks offshore.',
    timeOfDay: 'Sunny noon',
    biteDelay: [4, 11],
    hints: [1, 3],
    species: [
      { id: 'sardine', weight: 28 },
      { id: 'mackerel', weight: 26 },
      { id: 'flounder', weight: 14 },
      { id: 'pufferfish', weight: 12 },
      { id: 'seahorse', weight: 8 },
      { id: 'sea-turtle', weight: 7 },
      { id: 'swordfish', weight: 5 },
    ],
    look: { cloudSpeed: 3.4, gulls: true, dockTint: 0xffffff },
  },
  {
    id: 'mistveil',
    stage: 'MID',
    unlock: { fish: 25, gear: 3, boat: 1 },
    aberrantChance: 0.10,
    name: 'Mistveil Marsh',
    tagline: 'Dawn mist between the cypresses',
    description: 'Murky shallows under hanging moss. Bites are slow, and the fish are sneaky and erratic.',
    timeOfDay: 'Misty dawn',
    biteDelay: [6, 14],
    hints: [2, 4],
    species: [
      { id: 'eel', weight: 24 },
      { id: 'catfish', weight: 20 },
      { id: 'perch', weight: 14 },
      { id: 'hermit-crab', weight: 14 },
      { id: 'carp', weight: 10 },
      { id: 'flounder', weight: 8 },
      { id: 'seahorse', weight: 6 },
      { id: 'goldfish', weight: 4 },
    ],
    look: { cloudSpeed: 1.2, gulls: false, dockTint: 0xebd6db, overlay: { y: 80, speed: 3, depth: 5.5 } },
  },
  {
    id: 'frostbite',
    name: 'Frostbite Fjord',
    tagline: 'Aurora over the ice',
    description: 'Bitter cold and slow, heavy fish. Narwhals ride the dark water and something ancient moves beneath the floes.',
    timeOfDay: 'Aurora dusk',
    stage: 'MID',
    unlock: { fish: 45, gear: 4, boat: 2 },
    biteDelay: [6, 15],
    hints: [2, 4],
    aberrantChance: 0.12,
    species: [
      { id: 'arctic-char', weight: 26 },
      { id: 'cod', weight: 24 },
      { id: 'icefish', weight: 16 },
      { id: 'wolffish', weight: 12 },
      { id: 'jellyfish', weight: 6 },
      { id: 'octopus', weight: 5 },
      { id: 'narwhal', weight: 6 },
      { id: 'greenland-shark', weight: 5 },
    ],
    look: { cloudSpeed: 1.6, gulls: false, dockTint: 0xdbe8ff, overlay: { y: 6, speed: 5, depth: 1.5 }, particles: { kind: 'snow', count: 70 } },
  },
  {
    id: 'jadelotus',
    name: 'Jade Lantern Lagoon',
    tagline: 'Torii gates and cherry blossoms',
    description: 'A temple lagoon at sunset where the koi come to rest. Serene water, patient fish, and a legend of a dragon beneath the lotus.',
    timeOfDay: 'Sunset',
    stage: 'MID',
    unlock: { fish: 45, gear: 4, boat: 2 },
    biteDelay: [5, 13],
    hints: [2, 3],
    aberrantChance: 0.14,
    species: [
      { id: 'goldfish', weight: 24 },
      { id: 'carp', weight: 22 },
      { id: 'koi', weight: 18 },
      { id: 'arowana', weight: 11 },
      { id: 'pufferfish', weight: 9 },
      { id: 'catfish', weight: 8 },
      { id: 'eel', weight: 7 },
      { id: 'dragon-carp', weight: 7 },
    ],
    look: { cloudSpeed: 1.5, gulls: false, dockTint: 0xc78078, particles: { kind: 'petal', count: 45 } },
  },
  {
    id: 'trench',
    stage: 'LATE',
    unlock: { fish: 80, gear: 5, boat: 3, strict: true },
    aberrantChance: 0.22,
    name: 'The Trench',
    tagline: 'Moonlit water, deeper than it looks',
    description: 'Night over the deep. Big, heavy, patient things live here — bring steady hands.',
    timeOfDay: 'Moonlit night',
    biteDelay: [7, 16],
    hints: [2, 4],
    species: [
      { id: 'anglerfish', weight: 28 },
      { id: 'jellyfish', weight: 22 },
      { id: 'octopus', weight: 18 },
      { id: 'stingray', weight: 15 },
      { id: 'hammerhead', weight: 10 },
      { id: 'great-white', weight: 7 },
    ],
    look: { cloudSpeed: 0.8, gulls: false, dockTint: 0x8c99d9 },
  },
  {
    id: 'cinder',
    name: 'Cinder Caldera',
    tagline: 'Fishing the mouth of a volcano',
    description: 'Boiling water and fire-forged things. Strong, strange, and not remotely friendly.',
    timeOfDay: 'Eruption glow',
    stage: 'LATE',
    unlock: { fish: 120, gear: 6, boat: 3, strict: true },
    biteDelay: [7, 16],
    hints: [2, 4],
    aberrantChance: 0.2,
    species: [
      { id: 'cinder-crab', weight: 20 },
      { id: 'fire-eel', weight: 20 },
      { id: 'pyre-puffer', weight: 16 },
      { id: 'lava-salamander', weight: 16 },
      { id: 'obsidian-ray', weight: 12 },
      { id: 'magma-serpent', weight: 6 },
      { id: 'eel', weight: 5 },
      { id: 'pufferfish', weight: 5 },
    ],
    look: { cloudSpeed: 4, gulls: false, dockTint: 0xa08070, overlay: { y: 0, speed: 14, depth: 2.5 }, particles: { kind: 'ember', count: 60 } },
  },
  {
    id: 'atlantis',
    name: 'Sunken Atlantis',
    tagline: 'A drowned city, still glowing',
    description: 'The lost city glimmers beneath the waves. Its guardians, and its people, are not what the legends said.',
    timeOfDay: 'Twilight',
    stage: 'END',
    unlock: { fish: 200, gear: 7, boat: 4, strict: true },
    biteDelay: [8, 18],
    hints: [2, 4],
    aberrantChance: 0.25,
    species: [
      { id: 'royal-angelfish', weight: 18 },
      { id: 'nautilus', weight: 17 },
      { id: 'pearl-clam', weight: 15 },
      { id: 'leafy-sea-dragon', weight: 13 },
      { id: 'seahorse', weight: 8 },
      { id: 'jellyfish', weight: 7 },
      { id: 'octopus', weight: 6 },
      { id: 'sea-turtle', weight: 5 },
      { id: 'merman', weight: 6 },
      { id: 'mermaid', weight: 5 },
    ],
    look: { cloudSpeed: 1, gulls: false, dockTint: 0xdbeaff, overlay: { y: 30, speed: 2, depth: 5.3 }, particles: { kind: 'bubble', count: 40 } },
  },
];

export const DEFAULT_LOCATION = LOCATIONS[0];

export function getLocation(id: string): LocationDef {
  return LOCATIONS.find((l) => l.id === id) ?? DEFAULT_LOCATION;
}

/** Weighted random species for a location. */
export function pickSpecies(loc: LocationDef, rng: Rng): FishSpecies {
  const total = loc.species.reduce((a, s) => a + s.weight, 0);
  let r = rng.next() * total;
  for (const s of loc.species) {
    r -= s.weight;
    if (r < 0) return SPECIES[s.id];
  }
  return SPECIES[loc.species[loc.species.length - 1].id];
}

export function rarityOf(loc: LocationDef, speciesId: string): Rarity {
  const total = loc.species.reduce((a, s) => a + s.weight, 0);
  const w = loc.species.find((s) => s.id === speciesId)?.weight ?? 0;
  const share = w / total;
  return share < 0.09 ? 'RARE' : share < 0.2 ? 'UNCOMMON' : 'COMMON';
}

/**
 * Roll what is on the line: a weighted species, which may (location.aberrantChance) be one of its aberrant sub-species.
 * Returns the *effective* species (aberrations already applied).
 */
export function pickCatch(loc: LocationDef, rng: Rng, aberrantMult = 1): FishSpecies {
  const base = pickSpecies(loc, rng);
  if (ABERRATIONS_BY_SPECIES[base.id] && rng.next() < Math.min(1, loc.aberrantChance * aberrantMult)) {
    const a = pickAberration(base.id, rng);
    if (a) return applyAberration(base, a);
  }
  return base;
}

/** The locations where a species can be caught. */
export function habitatsOf(speciesId: string): LocationDef[] {
  return LOCATIONS.filter((l) => l.species.some((s) => s.id === speciesId));
}
