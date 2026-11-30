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
export const aberrantSpriteUrl = (key: string): string => fishingAsset(`fish/aberrant/${key}.png`);
/** 'fish-great-white' -> 'great-white' */
export const speciesIdFromSprite = (spriteKey: string): string => spriteKey.replace(/^fish-/, '');
