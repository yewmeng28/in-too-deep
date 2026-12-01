/**
 * In Too Deep's save data, as a SaveAdapter for the generic cloud sync (and for export/import of a save file).
 * The game keeps its progress in a few localStorage keys; the "save" is those raw JSON strings bundled together. Settings
 * (motion sensitivity, calibration) are NOT included: they belong to the device, not the player.
 */
import type { SaveAdapter } from './saveSync';

export const APP_ID = 'in-too-deep' as const;
export const SAVE_KEYS = ['itd.progress.v1', 'itd.codex.v1', 'itd.species.v1', 'itd.aberr.v1'] as const;
const MAX_KEY_CHARS = 400_000;

export interface GameSave {
  v: 1;
  app: typeof APP_ID;
  keys: Record<string, string>;
}

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function progressOf(g: GameSave): { totalCaught?: number; coins?: number; researchPoints?: number; gearLevel?: number; boatLevel?: number } | null {
  try {
    return JSON.parse(g.keys['itd.progress.v1'] ?? 'null');
  } catch {
    return null;
  }
}

export function gameSaveAdapter(storage: KV | undefined = typeof localStorage === 'undefined' ? undefined : localStorage): SaveAdapter<GameSave> {
  return {
    read(): GameSave {
      const keys: Record<string, string> = {};
      for (const k of SAVE_KEYS) {
        const v = storage?.getItem(k);
        if (typeof v === 'string') keys[k] = v;
      }
      return { v: 1, app: APP_ID, keys };
    },
    write(g: GameSave): void {
      for (const k of SAVE_KEYS) {
        if (typeof g.keys[k] === 'string') storage?.setItem(k, g.keys[k]);
        else storage?.removeItem(k);
      }
    },
    isEmpty(g: GameSave): boolean {
      const p = progressOf(g);
      return !p || ((p.totalCaught ?? 0) === 0 && (p.coins ?? 0) === 0 && (p.researchPoints ?? 0) === 0);
    },
    fingerprint(g: GameSave): string {
      return SAVE_KEYS.map((k) => `${k}=${g.keys[k] ?? ''}`).join('\u0001');
    },
    summary(g: GameSave): string {
      const p = progressOf(g);
      if (!p) return 'no progress yet';
      return `${p.totalCaught ?? 0} fish caught · ${p.coins ?? 0} coins · rod ${p.gearLevel ?? 1} · boat ${p.boatLevel ?? 1}`;
    },
    parse(raw: unknown): GameSave | null {
      const o = raw as { v?: unknown; app?: unknown; keys?: unknown } | null;
      if (!o || typeof o !== 'object' || o.v !== 1 || o.app !== APP_ID || !o.keys || typeof o.keys !== 'object') return null;
      const keys: Record<string, string> = {};
      for (const [k, v] of Object.entries(o.keys as Record<string, unknown>)) {
        if (!(SAVE_KEYS as readonly string[]).includes(k)) continue; // only our own keys, never anything else in localStorage
        if (typeof v !== 'string' || v.length > MAX_KEY_CHARS) return null;
        try {
          JSON.parse(v);
        } catch {
          return null;
        }
        keys[k] = v;
      }
      return { v: 1, app: APP_ID, keys };
    },
  };
}

/** the save as a downloadable JSON file's text */
export const exportSaveText = (g: GameSave): string => JSON.stringify(g, null, 1);

/** read a save file's text back (null if it is not a valid In Too Deep save) */
export function importSaveText(text: string, adapter: SaveAdapter<GameSave> = gameSaveAdapter()): GameSave | null {
  try {
    return adapter.parse(JSON.parse(text));
  } catch {
    return null;
  }
}
