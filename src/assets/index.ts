/** Central asset lookup: files are discovered with Vite globs so adding a location/species = adding PNGs. */
const fishing = import.meta.glob('./fishing/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const harbour = import.meta.glob('./harbour/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export function fishingAsset(rel: string): string {
  const u = fishing[`./fishing/${rel}`];
  if (!u) throw new Error(`Missing fishing asset: ${rel}`);
  return u;
}

export function harbourAsset(name: string): string {
  const u = harbour[`./harbour/${name}`];
  if (!u) throw new Error(`Missing harbour asset: ${name}`);
  return u;
}

export const fishSpriteUrl = (speciesId: string): string => fishingAsset(`fish/${speciesId}.png`);
export const scenePreviewUrl = (locationId: string): string => fishingAsset(`scenes/${locationId}-preview.png`);
/** Url for any fish sprite key: 'fish-tilapia' or aberrant 'fish-ab-sardine-hollow'. */
export const spriteUrlFromKey = (spriteKey: string): string =>
  spriteKey.startsWith('fish-ab-') ? fishingAsset(`fish/aberrant/${spriteKey.slice('fish-ab-'.length)}.png`) : fishSpriteUrl(speciesIdFromSprite(spriteKey));
/** The 6-frame swim strip for a sprite key (see tools/fish/animate_fish.py), or null if there is none. */
export const fishAnimUrl = (spriteKey: string): string | null => {
  const rel = spriteKey.startsWith('fish-ab-') ? `fish/aberrant/anim/${spriteKey.slice('fish-ab-'.length)}.png` : `fish/anim/${speciesIdFromSprite(spriteKey)}.png`;
  return fishing[`./fishing/${rel}`] ?? null;
};
import gillAnchors from './fishing/fish/anim/gills.json';
/** Where a creature's gills are, as [x, y] fractions of its animation frame (sprites face right). Written by tools/fish/animate_fish.py. */
export const gillAnchor = (spriteKey: string): [number, number] => {
  const key = spriteKey.startsWith('fish-ab-') ? `ab:${spriteKey.slice('fish-ab-'.length)}` : speciesIdFromSprite(spriteKey);
  return (gillAnchors as unknown as Record<string, [number, number]>)[key] ?? [0.7, 0.45];
};
export const aberrantSpriteUrl = (key: string): string => fishingAsset(`fish/aberrant/${key}.png`);
/** 'fish-great-white' -> 'great-white' */
export const speciesIdFromSprite = (spriteKey: string): string => spriteKey.replace(/^fish-/, '');
