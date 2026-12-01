import type { CloudClient, OAuthProvider } from './cloudClient';
import { APP_ID, gameSaveAdapter, type GameSave } from './gameSave';
import { CloudSync } from './saveSync';
import { SupabaseCloud } from './supabaseClient';

export interface GameCloud {
  client: CloudClient;
  sync: CloudSync<GameSave>;
  /** the "Continue with ..." buttons to show (only providers you switched on in Supabase and listed in VITE_OAUTH_PROVIDERS) */
  providers: OAuthProvider[];
}

/** Is online saving set up in this build? (Needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY at build time.) */
export function cloudConfigured(): boolean {
  return !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}

/** "apple, google" -> ['apple', 'google'] (anything else is ignored) */
export function parseProviders(list: string | undefined): OAuthProvider[] {
  return (list ?? '')
    .split(',')
    .map((x) => x.trim().toLowerCase())
    .filter((x, i, all): x is OAuthProvider => (x === 'apple' || x === 'google') && all.indexOf(x) === i);
}

/** a random id for this browser, stored once, so cloud saves can say which device wrote them */
function deviceId(): string {
  try {
    let id = localStorage.getItem('cloud.device.v1');
    if (!id) {
      id = `d${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem('cloud.device.v1', id);
    }
    return id;
  } catch {
    return 'unknown';
  }
}

/** Build the cloud for this game, or null if the build has no Supabase settings (the game then just saves on the device). */
export function createGameCloud(onPulled: () => void): GameCloud | null {
  if (!cloudConfigured()) return null;
  const client = new SupabaseCloud({ url: import.meta.env.VITE_SUPABASE_URL as string, anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string });
  const sync = new CloudSync<GameSave>({
    cloud: client,
    appId: APP_ID,
    adapter: gameSaveAdapter(),
    storage: typeof localStorage === 'undefined' ? undefined : localStorage,
    deviceId: deviceId(),
    onPulled,
  });
  return { client, sync, providers: parseProviders(import.meta.env.VITE_OAUTH_PROVIDERS as string | undefined) };
}
