import type { FishBehaviourConfig } from './FishBehaviour';
import type { FishSpecies } from './fishData';
import { SPECIES } from './fishData';
import type { Rng } from './rng';

/**
 * Aberrant sub-species (Dredge-style): a mutated version of an ordinary fish with its own look, name, trait and a
 * different fight. A species can have several (2–5). They turn up as rare catches, much more often in the dark, deep places.
 */
export interface AberrationMods {
  /** multiply the species' pull strength */
  pull?: number;
  /** add to reel resistance (0..0.9 after clamping) */
  resist?: number;
  /** multiply the stamina drain multiplier (<1 = tires slower) */
  drain?: number;
  /** override starting stamina (brittle fish start tired) */
  stamina?: number;
  size?: number;
  /** multiply the weight range */
  weight?: number;
  // behaviour tweaks
  burst?: number; // add to burst chance
  push?: number; // multiply burst push distance
  dart?: number; // add to dart chance
  telegraph?: number; // set burst warning time (s) – shorter = harder to read
  calm?: number; // multiply calm durations
}

export interface Aberration {
  /** unique within the species, e.g. 'hollow' */
  id: string;
  speciesId: string;
  name: string;
  /** one-line description shown on the catch card and in the log */
  trait: string;
  /** relative chance among this species' aberrations */
  weight: number;
  /** glow colour behind the fish while it is on the line */
  aura: number;
  mods: AberrationMods;
}

const ab = (speciesId: string, id: string, name: string, trait: string, aura: number, mods: AberrationMods, weight = 1): Aberration => ({
  speciesId,
  id,
  name,
  trait,
  aura,
  mods,
  weight,
});

export const ABERRATIONS: readonly Aberration[] = [
  // Two flavours live side by side: "classic" ones (a mutated look: X-rays, glows, spikes, extra eyes) and "concept" ones
  // (the fish becomes, wears or carries something else: a tin can, a kite, a teapot…). Species may have up to five.
  // ---- sardine
  ab('sardine', 'hollow', 'Hollow Sardine', 'Brittle and hollow — tires fast but yanks hard.', 0xaaa0ff, { pull: 1.5, drain: 1.3, stamina: 70, burst: 0.14, push: 1.6 }),
  ab('sardine', 'lanternjaw', 'Lanternjaw Sardine', 'Its lantern eye hypnotises — it runs in sudden sprints.', 0x78fff0, { burst: 0.2, push: 1.4 }),
  ab('sardine', 'gilded', 'Gilded Sardine', 'A golden hide that never seems to tire.', 0xffd24a, { resist: 0.2, drain: 0.8 }),
  ab('sardine', 'canned', 'Canned Sardine', 'Packed in oil and still swimming. The tin hide shrugs off the strain.', 0xc8d4e8, { resist: 0.2, drain: 0.8 }),
  ab('sardine', 'shoal', 'Shoal Sardine', 'Not one fish but hundreds. It scatters and regroups, never pulling the same way twice.', 0x78b4ff, { dart: 0.25, calm: 0.6 }),
  // ---- perch
  ab('perch', 'manyeyed', 'Many-Eyed Perch', 'It sees you coming — bursts with almost no warning.', 0xff5060, { telegraph: 0.2, burst: 0.1 }),
  ab('perch', 'thornback', 'Thornback Perch', 'Spiny armour: strong and hard to reel.', 0xff4050, { pull: 1.2, resist: 0.15 }),
  ab('perch', 'drowned', 'Drowned Perch', 'Bloated and stubborn; refuses to come in.', 0x70c080, { weight: 2, drain: 0.8, calm: 1.6, pull: 0.9 }),
  ab('perch', 'bottled', 'Bottled Perch', 'Corked in a glass bottle. Brittle, but the bottle makes every thrash unpredictable.', 0xb0f0d0, { pull: 1.3, stamina: 80, dart: 0.15 }),
  // ---- catfish
  ab('catfish', 'wraith', 'Whisker Wraith', 'Pale and slippery — it never pulls the same way twice.', 0x90f0ff, { dart: 0.25, calm: 0.6 }),
  ab('catfish', 'bloodmoon', 'Bloodmoon Catfish', 'Heavy, furious and fast to anger.', 0xff4040, { burst: 0.15, pull: 1.25, weight: 2 }),
  ab('catfish', 'mudhide', 'Mudhide Catfish', 'Armoured in mud and moss. Exhausting to wear down.', 0x9aa050, { resist: 0.2, drain: 0.75 }),
  ab('catfish', 'tabby', 'Tabby Catfish', 'Purrs. Scratches. Then gets the zoomies: short, mad sprints.', 0xffa040, { burst: 0.25, push: 1.3, telegraph: 0.3 }),
  // ---- pufferfish
  ab('pufferfish', 'maw', 'Maw Puffer', 'Mostly mouth. Pulls like a barge.', 0xff7090, { pull: 1.3, burst: 0.1 }),
  ab('pufferfish', 'toxic', 'Toxic Puffer', 'Neon and venomous; twitchy darts.', 0x78ff60, { pull: 1.15, dart: 0.2 }),
  ab('pufferfish', 'lantern', 'Lantern Puffer', 'Glows from within. Fragile, but bursts hard.', 0x80f0ff, { stamina: 70, drain: 1.2, burst: 0.16, push: 1.6 }),
  ab('pufferfish', 'balloon', 'Balloon Puffer', 'Tied to a string and ever-inflating. It drifts and bobs erratically.', 0xff6070, { dart: 0.25, pull: 0.9, calm: 0.6 }),
  // ---- eel
  ab('eel', 'twoheaded', 'Two-Headed Eel', 'Pulls from two directions at once.', 0xc070ff, { dart: 0.15, burst: 0.15, pull: 1.2 }),
  ab('eel', 'stormcoil', 'Stormcoil Eel', 'Crackling surges of power.', 0xfff070, { pull: 1.35, burst: 0.2, push: 1.3 }),
  ab('eel', 'bone', 'Boneworm Eel', 'Little but bone; hard to tire out.', 0xe8e0d0, { resist: 0.1, drain: 0.8 }),
  ab('eel', 'ouroboros', 'Ouroboros Eel', 'Bites its own tail, forever. Pulls in endless circles.', 0xb8c880, { dart: 0.2, calm: 0.6, pull: 1.2, resist: 0.05 }),
  // ---- anglerfish
  ab('anglerfish', 'lantern', 'Lantern Mother', 'Heavy with parasites; slow to tire.', 0xc070ff, { resist: 0.1, drain: 0.8, weight: 1.5 }),
  ab('anglerfish', 'grinmaw', 'Grinmaw Angler', 'A second ring of teeth and a hungry pull.', 0xff4040, { pull: 1.3, burst: 0.15 }),
  ab('anglerfish', 'mirror', 'Mirror Angler', 'A chrome shard of a fish. Unpredictable.', 0xe0f0ff, { dart: 0.2, telegraph: 0.22 }),
  ab('anglerfish', 'lamppost', 'Lamppost Angler', 'Its lure is a streetlamp. Strikes come with a sudden flare of light.', 0xffec96, { telegraph: 0.22, burst: 0.12, pull: 1.2 }),
  // ---- mackerel
  ab('mackerel', 'twintail', 'Twin-Tail Mackerel', 'Two tails, two bursts: it runs, rests, and runs again.', 0xffa040, { burst: 0.25, push: 1.2, telegraph: 0.3 }),
  ab('mackerel', 'voidstripe', 'Voidstripe Mackerel', 'Its stripes drink the light. Erratic and strong.', 0xb878ff, { dart: 0.2, pull: 1.25 }),
  ab('mackerel', 'glitch', 'Glitch Mackerel', 'A corrupted render: it stutters, skips and lurches without warning.', 0xff40c0, { dart: 0.25, telegraph: 0.2, burst: 0.1 }),
  // ---- koi
  ab('koi', 'fleshbloom', 'Fleshbloom Koi', 'Petals of living flesh; thick and heavy.', 0xff70b0, { resist: 0.15, drain: 0.8, weight: 1.6 }),
  ab('koi', 'ember', 'Ember Koi', 'Cracked and glowing. Hot-tempered.', 0xff9030, { pull: 1.3, burst: 0.18 }),
  ab('koi', 'origami', 'Origami Koi', 'Folded from paper. Light as air, with a paper-cut tug.', 0xffa060, { pull: 1.3, stamina: 70, burst: 0.14, push: 1.4 }),
  // ---- seahorse
  ab('seahorse', 'thorn', 'Thorn Horse', 'A thorny little devil with a vicious tug.', 0x80a0ff, { pull: 1.5, stamina: 70, burst: 0.14, push: 1.5 }),
  ab('seahorse', 'coral', 'Coralhorse', 'Coral armour makes it surprisingly stubborn.', 0xff8090, { resist: 0.2, drain: 0.8 }),
  ab('seahorse', 'knight', 'Knight Seahorse', 'A marble chess knight. It only ever moves in L-shapes.', 0xe0e4f0, { dart: 0.25, calm: 0.6, pull: 1.2 }),
  // ---- stingray
  ab('stingray', 'reaper', 'Reaper Ray', 'A skull on its back and a temper to match.', 0x90ff70, { pull: 1.25, burst: 0.15, weight: 1.5 }),
  ab('stingray', 'starfield', 'Starfield Ray', 'A drifting night sky; darts without warning.', 0x80b0ff, { dart: 0.2, telegraph: 0.25 }),
  ab('stingray', 'kite', 'Kite Ray', 'Rides the current like a kite on a string, and surges when the wind catches it.', 0xff6070, { burst: 0.2, push: 1.3, dart: 0.1 }),
  // ---- great white
  ab('great-white', 'maw', 'Maw Shark', 'All jaw. Immense and relentless.', 0xff5050, { pull: 1.05, burst: 0.08, weight: 1.4 }),
  ab('great-white', 'ghost', 'Ghost White', 'Barely there — it strikes before you can read it.', 0x80fff0, { telegraph: 0.2, dart: 0.2, resist: 0.05 }),
  ab('great-white', 'submarine', 'Submarine Shark', 'Riveted steel hull and a periscope. Practically unsinkable.', 0x9ab0cc, { resist: 0.05, drain: 0.85, pull: 1.05 }),
  // ---- hammerhead
  ab('hammerhead', 'crown', 'Crown Hammerhead', 'A hundred eyes on a crowned head.', 0xffe060, { pull: 1.15, drain: 0.85 }),
  ab('hammerhead', 'clawhammer', 'Claw-Hammer Shark', 'Its head is a carpenter\'s hammer. It drives your line into the deck.', 0xc0c8d8, { pull: 1.1, burst: 0.08, drain: 0.9 }),
  // ---- swordfish
  ab('swordfish', 'impaler', 'Impaler Swordfish', 'A saw for a bill and no manners at all.', 0xff8040, { pull: 1.1, burst: 0.1, push: 1.15 }),
  ab('swordfish', 'cutlass', 'Cutlass Swordfish', 'A pirate\'s cutlass for a bill, hilt and all.', 0xe0d090, { pull: 1.1, burst: 0.1, push: 1.15 }),
  // ---- octopus
  ab('octopus', 'eyestalk', 'Eyestalk Octopus', 'Every arm ends in an eye. It watches your every move.', 0xffe060, { dart: 0.2, telegraph: 0.25 }),
  ab('octopus', 'voidbloom', 'Voidbloom Octopus', 'Ink-dark with magenta suckers; crushingly strong.', 0xff60d0, { pull: 1.3, resist: 0.1 }),
  ab('octopus', 'teapot', 'Teapot Octopus', 'Lives in a teapot and boils over when angry.', 0x80a8ff, { pull: 1.3, resist: 0.1, burst: 0.12 }),
  // ---- sea turtle
  ab('sea-turtle', 'barnacle', 'Barnacle Elder', 'Centuries old and encrusted. Immovable.', 0xff7050, { resist: 0.15, drain: 0.75, weight: 1.5 }),
  ab('sea-turtle', 'island', 'Island Turtle', 'Carries a whole island: a palm, a hut, and centuries of patience.', 0x70d080, { resist: 0.15, drain: 0.75, weight: 1.5 }),
  // ---- jellyfish
  ab('jellyfish', 'skulljelly', 'Skull Jelly', 'A drowned skull drifts inside. Fragile, vicious.', 0x70ff80, { pull: 1.3, stamina: 70, burst: 0.14, push: 1.5 }),
  ab('jellyfish', 'umbrella', 'Umbrella Jelly', 'It snaps open and bolts with no warning, then folds shut again.', 0x8090ff, { burst: 0.2, telegraph: 0.22, push: 1.3 }),
  // ---- hermit crab
  ab('hermit-crab', 'hollow', 'Hollow Crab', 'Wears a skull for a shell and pinches hard.', 0x80ff80, { pull: 1.4, burst: 0.12 }),
  ab('hermit-crab', 'boot', 'Boot Crab', 'Lives in a rubber boot. Stomps sideways with a hard pinch.', 0xe8c040, { pull: 1.3, resist: 0.1, dart: 0.1 }),
  // ---- flounder
  ab('flounder', 'argus', 'Argus Flounder', 'A hundred eyes: it senses every tug before you make it.', 0xffd24a, { telegraph: 0.2, dart: 0.2 }),
  ab('flounder', 'rug', 'Rug Flounder', 'A threadbare carpet flapping along the bottom. Sprawling and heavy to lift.', 0xc83c3c, { resist: 0.15, drain: 0.85, weight: 1.5 }),
  // ---- tilapia
  ab('tilapia', 'crystalback', 'Crystalback Tilapia', 'Crystal shards for a spine; tugs sharply but tires quickly.', 0x80e8ff, { pull: 1.4, stamina: 75, burst: 0.14, push: 1.5 }),
  ab('tilapia', 'fishbowl', 'Fishbowl Tilapia', 'Wears a goldfish bowl for a helmet. Sloshes, panics and tugs hard.', 0x9fe0ff, { pull: 1.4, stamina: 75, burst: 0.14, push: 1.5 }),
  // ===== the newer species (cold, oriental, volcanic, Atlantis): two each =====
  // ---- arctic char
  ab('arctic-char', 'frozen', 'Frozen Char', 'Frozen mid-swim in a block of ice. Slow to wake, then explosive.', 0xbfe8ff, { resist: 0.15, drain: 0.8, burst: 0.16, push: 1.4 }),
  ab('arctic-char', 'aurora', 'Aurora Char', 'Its body is living aurora, flickering from place to place.', 0x70ffc0, { dart: 0.25, telegraph: 0.22, calm: 0.6 }),
  // ---- cod
  ab('cod', 'bellyful', 'Bellyful Cod', 'Full of everything it ever swallowed. Heavy, and it never seems to tire.', 0xc0d8d0, { weight: 2, resist: 0.1, drain: 0.75 }),
  ab('cod', 'salt', 'Salt Cod', 'Salted and stiff as a board. Brittle, but it yanks like a rope.', 0xe8dcb0, { pull: 1.35, stamina: 75, burst: 0.12, push: 1.4 }),
  // ---- icefish
  ab('icefish', 'shatter', 'Shattered Icefish', 'Brittle glass that breaks into darting shards.', 0xd0f0ff, { dart: 0.25, stamina: 70, pull: 1.3 }),
  ab('icefish', 'snowglobe', 'Snowglobe Icefish', 'A tiny blizzard in a globe: the weather turns on you without warning.', 0xe0f4ff, { telegraph: 0.22, burst: 0.15, push: 1.3 }),
  // ---- wolffish
  ab('wolffish', 'wolfhead', 'Wolf-Head Wolffish', 'Half wolf. It circles, then lunges.', 0xa0a8c0, { dart: 0.2, burst: 0.15, pull: 1.15 }),
  ab('wolffish', 'frostjaw', 'Frostjaw Wolffish', 'Jaws of ice that clamp down and do not let go.', 0x90e0ff, { resist: 0.12, pull: 1.2, drain: 0.85 }),
  // ---- narwhal
  ab('narwhal', 'candycane', 'Candy-Cane Narwhal', 'The tusk is a candy cane: sweet, brittle, and surprisingly sharp.', 0xff5070, { dart: 0.15, telegraph: 0.25 }),
  ab('narwhal', 'tuskhydra', 'Tusk-Hydra Narwhal', 'Five tusks, five directions of pull.', 0xfff0d0, { dart: 0.25, pull: 1.1 }),
  // ---- greenland shark
  ab('greenland-shark', 'berg', 'Berg Shark', 'An iceberg for a fin, and a penguin passenger. Immovable.', 0xc0e8ff, { resist: 0.08, drain: 0.85, weight: 1.5 }),
  ab('greenland-shark', 'leviathan', 'Barnacle Leviathan', 'Ancient, encrusted and endlessly patient.', 0x80b0ff, { drain: 0.8, resist: 0.05, weight: 1.6 }),
  // ---- goldfish
  ab('goldfish', 'coin', 'Coin Goldfish', 'Scales of gold coins; thrashing makes a lucky jingle.', 0xffd24a, { resist: 0.15, drain: 0.85 }),
  ab('goldfish', 'bubbleeye', 'Bubble-Eye Goldfish', 'Great bubbles under its eyes: squeeze one and it bolts.', 0xbfe8ff, { burst: 0.16, push: 1.4, dart: 0.1 }),
  // ---- carp
  ab('carp', 'koinobori', 'Koinobori Carp', 'A windsock streamer that fills with the current and billows against the line.', 0xff6040, { resist: 0.12, drain: 0.8, calm: 1.3 }),
  ab('carp', 'woodblock', 'Woodblock Carp', 'Printed in indigo with crashing waves: it surges in long swells.', 0x4060c0, { burst: 0.18, push: 1.3 }),
  // ---- arowana
  ab('arowana', 'jade', 'Jade Arowana', 'Carved jade, unbreakable and unbending.', 0x60d090, { resist: 0.15, drain: 0.75 }),
  ab('arowana', 'phoenix', 'Phoenix Arowana', 'Feathers of flame: it rises again after every run.', 0xff9040, { burst: 0.2, push: 1.35, drain: 0.9 }),
  // ---- dragon carp
  ab('dragon-carp', 'thunder', 'Thunder Dragon Carp', 'It brings its own thunderstorm. The line crackles.', 0x80b0ff, { pull: 1.1, burst: 0.1, push: 1.2 }),
  ab('dragon-carp', 'parade', 'Parade Dragon', 'A festival dragon: slow, ornate, and carried by many hands.', 0xe84040, { resist: 0.1, drain: 0.8, dart: 0.15 }),
  // ---- cinder crab
  ab('cinder-crab', 'forge', 'Forge Crab', 'It hammers its anvil shell: every blow a spark.', 0xff9a40, { burst: 0.12, resist: 0.1 }),
  ab('cinder-crab', 'ashen', 'Ashen Crab', 'Petrified in ash; crumbles under strain but never stops.', 0x909090, { drain: 0.8, pull: 1.1 }),
  // ---- fire eel
  ab('fire-eel', 'fuse', 'Fuse Eel', 'A stick of dynamite with a lit fuse. Handle with care.', 0xff5030, { burst: 0.25, push: 1.5, telegraph: 0.22 }),
  ab('fire-eel', 'candle', 'Candle Eel', 'Burns slow and steady, dripping wax.', 0xffd070, { drain: 0.8, resist: 0.1, calm: 1.3 }),
  // ---- lava salamander
  ab('lava-salamander', 'lavalamp', 'Lava-Lamp Salamander', 'A glowing, wobbling blob that drifts, then rockets upward.', 0xff8040, { burst: 0.2, push: 1.4, dart: 0.1 }),
  ab('lava-salamander', 'charcoal', 'Charcoal Salamander', 'A smouldering lump that flares when stirred.', 0xff6020, { pull: 1.2, burst: 0.15 }),
  // ---- pyre puffer
  ab('pyre-puffer', 'firework', 'Firework Puffer', 'It bursts in every direction at once.', 0xff80c0, { dart: 0.25, burst: 0.15, telegraph: 0.22 }),
  ab('pyre-puffer', 'marshmallow', 'Marshmallow Puffer', 'Toasted golden and impossible to pull off the stick.', 0xfff0c0, { resist: 0.15, drain: 0.8, weight: 1.4 }),
  // ---- obsidian ray
  ab('obsidian-ray', 'arrowhead', 'Arrowhead Ray', 'A knapped flint arrowhead on a shaft, razor-edged.', 0x8080c0, { pull: 1.15, burst: 0.12 }),
  ab('obsidian-ray', 'shadow', 'Shadow Ray', 'A hole in the water the shape of a ray.', 0xd0d0ff, { telegraph: 0.2, dart: 0.2 }),
  // ---- magma serpent
  ab('magma-serpent', 'chain', 'Chain Serpent', 'Links of glowing iron; you can hear it rattle.', 0xe0e0f0, { resist: 0.05, drain: 0.9 }),
  ab('magma-serpent', 'basalt', 'Basalt Serpent', 'A column of stone and magma that cracks and re-forms.', 0xff8030, { resist: 0.05, drain: 0.85, weight: 1.3 }),
  // ---- royal angelfish
  ab('royal-angelfish', 'stainedglass', 'Stained-Glass Angelfish', 'Leaded glass that scatters the light, and your reel.', 0xff8080, { dart: 0.2, telegraph: 0.22 }),
  ab('royal-angelfish', 'goldmask', 'Gilded-Mask Angelfish', 'A golden funeral mask for a face. It judges you.', 0xffe060, { resist: 0.1, pull: 1.1 }),
  // ---- nautilus
  ab('nautilus', 'clockwork', 'Clockwork Nautilus', 'Wound tight: it runs in slow, precise, heavy bursts.', 0xe0b040, { burst: 0.22, telegraph: 0.5, push: 1.4 }),
  ab('nautilus', 'galaxy', 'Galaxy Nautilus', 'A spiral galaxy in a shell: slow and endless.', 0x8080ff, { resist: 0.1, drain: 0.8, calm: 1.4 }),
  // ---- pearl clam
  ab('pearl-clam', 'treasure', 'Treasure Clam', 'Not a clam. A treasure chest, heavy with greed.', 0xffd24a, { weight: 2, resist: 0.05, drain: 0.85 }),
  ab('pearl-clam', 'mimic', 'Mimic Clam', 'Teeth, a tongue, and an eye where the pearl should be.', 0xff4070, { pull: 1.2, burst: 0.15, dart: 0.1 }),
  // ---- leafy sea dragon
  ab('leafy-sea-dragon', 'maple', 'Maple Dragon', 'Autumn leaves for fins; it scatters in the current.', 0xff7030, { dart: 0.2, calm: 0.7 }),
  ab('leafy-sea-dragon', 'ghostkelp', 'Ghost-Kelp Dragon', 'The drifting skeleton of a kelp bed. Barely there, then gone.', 0x80ffe8, { telegraph: 0.2, dart: 0.2 }),
  // ---- merman
  ab('merman', 'statue', 'Statue Merman', 'A mossy marble statue that someone forgot to stop moving.', 0xc0c8d8, { resist: 0.08, drain: 0.85, weight: 1.4 }),
  ab('merman', 'drowned', 'Drowned King', 'His court still obeys him, even now.', 0x40ffd0, { pull: 1.05, burst: 0.08 }),
  // ---- mermaid
  ab('mermaid', 'siren', 'Siren Mermaid', 'A face that calls, and hair that writhes.', 0x80c0ff, { dart: 0.15, burst: 0.1 }),
  ab('mermaid', 'figurehead', 'Figurehead Mermaid', 'A carved figurehead pulled from a wreck, still pointing the way.', 0xc08040, { resist: 0.1, drain: 0.85 }),
];

export const ABERRATIONS_BY_SPECIES: Readonly<Record<string, readonly Aberration[]>> = ABERRATIONS.reduce<Record<string, Aberration[]>>((m, a) => {
  (m[a.speciesId] ??= []).push(a);
  return m;
}, {});

/** unique key, also the sprite file name: 'sardine-hollow' */
export const aberrationKey = (a: Pick<Aberration, 'speciesId' | 'id'>): string => `${a.speciesId}-${a.id}`;
export const aberrationSpriteKey = (a: Pick<Aberration, 'speciesId' | 'id'>): string => `fish-ab-${aberrationKey(a)}`;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The effective species definition for an aberrant fish: base stats modified by the aberration. */
export function applyAberration(base: FishSpecies, a: Aberration): FishSpecies {
  const m = a.mods;
  const b = base.behaviour;
  const behaviour: FishBehaviourConfig = {
    ...b,
    burstChance: clamp(b.burstChance + (m.burst ?? 0), 0, 0.6),
    burstPush: b.burstPush * (m.push ?? 1),
    dartChance: clamp(b.dartChance + (m.dart ?? 0), 0, 0.95),
    burstTelegraph: m.telegraph ?? b.burstTelegraph,
    calmDuration: [b.calmDuration[0] * (m.calm ?? 1), b.calmDuration[1] * (m.calm ?? 1)],
  };
  const w = m.weight ?? 1.25;
  return {
    ...base,
    id: aberrationKey(a),
    name: a.name,
    spriteKey: aberrationSpriteKey(a),
    tier: Math.min(5, base.tier + 1) as FishSpecies['tier'],
    stamina: m.stamina ?? base.stamina,
    pullStrength: base.pullStrength * (m.pull ?? 1),
    reelResistance: clamp(base.reelResistance + (m.resist ?? 0), 0.05, 0.9),
    staminaDrainMult: base.staminaDrainMult * (m.drain ?? 1),
    maxFightTime: (base.maxFightTime ?? 60) + 15,
    sizeScale: base.sizeScale * (m.size ?? 1.05),
    weightRangeKg: [base.weightRangeKg[0] * w, base.weightRangeKg[1] * w],
    behaviour,
    aberration: { id: a.id, baseSpeciesId: base.id, trait: a.trait, aura: a.aura, name: a.name },
  };
}

/** Pick one of a species' aberrations (weighted), or null if it has none. */
export function pickAberration(speciesId: string, rng: Rng): Aberration | null {
  const list = ABERRATIONS_BY_SPECIES[speciesId];
  if (!list || list.length === 0) return null;
  const total = list.reduce((s, a) => s + a.weight, 0);
  let r = rng.next() * total;
  for (const a of list) {
    r -= a.weight;
    if (r < 0) return a;
  }
  return list[list.length - 1];
}

export const aberrationEffective = (a: Aberration): FishSpecies => applyAberration(SPECIES[a.speciesId], a);
