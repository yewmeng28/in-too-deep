import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { parseProviders } from '../src/cloud';
import { CloudError } from '../src/cloud/cloudClient';
import { keepaliveFetch, readUrlAuthError, SupabaseCloud, toCloudError } from '../src/cloud/supabaseClient';

const user = (id = 'u1', email: string | null = null, anon = true) => ({ id, email, is_anonymous: anon });
type AuthCb = (event: string, session: { user: ReturnType<typeof user> } | null) => void;

/** a fake supabase-js client that records what it is asked to do */
function fakeClient(over: { session?: ReturnType<typeof user> | null; fail?: { message: string; status?: number; name?: string } | null; row?: unknown } = {}) {
  const calls: { fn: string; args: unknown[] }[] = [];
  let authCb: AuthCb | null = null;
  const err = over.fail ?? null;
  const rec = (fn: string, ...args: unknown[]) => {
    calls.push({ fn, args });
  };
  const client = {
    auth: {
      onAuthStateChange(cb: AuthCb) {
        authCb = cb;
        return { data: { subscription: { unsubscribe() {} } } };
      },
      async getSession() {
        return { data: { session: over.session ? { user: over.session } : null }, error: null };
      },
      async signInAnonymously() {
        rec('signInAnonymously');
        return err ? { data: { user: null }, error: err } : { data: { user: user() }, error: null };
      },
      async signInWithOtp(a: unknown) {
        rec('signInWithOtp', a);
        return { error: err };
      },
      async updateUser(a: unknown, b: unknown) {
        rec('updateUser', a, b);
        return { error: err };
      },
      async linkIdentity(a: unknown) {
        rec('linkIdentity', a);
        return { error: err };
      },
      async signInWithOAuth(a: unknown) {
        rec('signInWithOAuth', a);
        return { error: err };
      },
      async signOut(a: unknown) {
        rec('signOut', a);
        return { error: err };
      },
    },
    async rpc(fn: string, args: unknown) {
      rec('rpc', fn, args);
      return err ? { data: null, error: err } : { data: { ok: true }, error: null };
    },
    from(table: string) {
      const chain = {
        select: (cols: string) => (rec('select', table, cols), chain),
        eq: (k: string, v: string) => (rec('eq', k, v), chain),
        async maybeSingle() {
          return err ? { data: null, error: err } : { data: over.row ?? null, error: null };
        },
      };
      return chain;
    },
  };
  return { client: client as unknown as SupabaseClient, calls, fire: (e: string, s: { user: ReturnType<typeof user> } | null) => authCb?.(e, s) };
}

const make = (over = {}) => {
  const f = fakeClient(over);
  return { ...f, cloud: new SupabaseCloud({ url: 'https://x.supabase.co', anonKey: 'k', client: f.client }) };
};
const tick = () => new Promise((r) => setTimeout(r, 5));

describe('signing in', () => {
  it('restores the stored session at startup', async () => {
    const { cloud } = make({ session: user('u9', 'me@example.com', false) });
    expect(await cloud.init()).toEqual({ id: 'u9', email: 'me@example.com', isAnonymous: false });
    expect(cloud.user?.email).toBe('me@example.com');
  });

  it('is signed out when there is no session', async () => {
    const { cloud } = make();
    expect(await cloud.init()).toBeNull();
  });

  it('guest sign-in returns a guest, and an account with an email is no longer a guest', async () => {
    const { cloud } = make();
    expect(await cloud.signInAnonymously()).toEqual({ id: 'u1', email: null, isAnonymous: true });
    expect(cloud.user?.isAnonymous).toBe(true);
    const { cloud: c2 } = make({ session: user('u2', 'a@b.co', true) });
    expect((await c2.init())?.isAnonymous).toBe(false); // a guest who attached an email
  });

  it('asks for a magic link, creating the account if new, with the redirect', async () => {
    const { cloud, calls } = make();
    await cloud.signInWithEmail('me@example.com', 'https://x.github.io/game/');
    expect(calls[0]).toEqual({ fn: 'signInWithOtp', args: [{ email: 'me@example.com', options: { emailRedirectTo: 'https://x.github.io/game/', shouldCreateUser: true } }] });
  });

  it('attaches an email to the current account', async () => {
    const { cloud, calls } = make();
    await cloud.linkEmail('me@example.com', 'https://x/');
    expect(calls[0]).toEqual({ fn: 'updateUser', args: [{ email: 'me@example.com' }, { emailRedirectTo: 'https://x/' }] });
  });

  it('a guest LINKS an Apple/Google identity to the same account; anyone else just signs in', async () => {
    const guest = make({ session: user('g1', null, true) });
    await guest.cloud.init();
    await guest.cloud.signInWithProvider('google', 'https://x/');
    expect(guest.calls.map((c) => c.fn)).toEqual(['linkIdentity']);
    expect(guest.calls[0].args[0]).toEqual({ provider: 'google', options: { redirectTo: 'https://x/' } });

    const fresh = make();
    await fresh.cloud.init();
    await fresh.cloud.signInWithProvider('apple', 'https://x/');
    expect(fresh.calls.map((c) => c.fn)).toEqual(['signInWithOAuth']);
  });

  it('signs out of this device only', async () => {
    const { cloud, calls } = make({ session: user() });
    await cloud.init();
    await cloud.signOut();
    expect(calls[0]).toEqual({ fn: 'signOut', args: [{ scope: 'local' }] });
    expect(cloud.user).toBeNull();
  });

  it('turns failures into CloudErrors, and a dead network into status 0', async () => {
    const bad = make({ fail: { message: 'Anonymous sign-ins are disabled', status: 422 } });
    await expect(bad.cloud.signInAnonymously()).rejects.toMatchObject({ name: 'CloudError', status: 422, message: 'Anonymous sign-ins are disabled' });
    const offline = make({ fail: { message: 'Failed to fetch' } });
    await expect(offline.cloud.signInWithEmail('a@b.co')).rejects.toMatchObject({ status: 0 });
  });
});

describe('telling the game about changes', () => {
  it('notifies on sign-in and sign-out, but not on a token refresh for the same person', async () => {
    const { cloud, fire } = make();
    const seen: (string | null)[] = [];
    cloud.onChange((u) => seen.push(u?.id ?? null));
    fire('SIGNED_IN', { user: user('u1') });
    await tick();
    fire('TOKEN_REFRESHED', { user: user('u1') });
    await tick();
    fire('SIGNED_OUT', null);
    await tick();
    expect(seen).toEqual(['u1', null]);
  });

  it('notifies when a guest becomes an emailed account (same id)', async () => {
    const { cloud, fire } = make();
    const seen: string[] = [];
    cloud.onChange((u) => seen.push(`${u?.id}:${u?.isAnonymous}`));
    fire('SIGNED_IN', { user: user('u1', null, true) });
    await tick();
    fire('USER_UPDATED', { user: user('u1', 'me@example.com', false) });
    await tick();
    expect(seen).toEqual(['u1:true', 'u1:false']);
  });

  it('can unsubscribe', async () => {
    const { cloud, fire } = make();
    const seen: unknown[] = [];
    const off = cloud.onChange((u) => seen.push(u));
    off();
    fire('SIGNED_IN', { user: user() });
    await tick();
    expect(seen).toEqual([]);
  });
});

describe('the database', () => {
  it('calls an RPC and returns its result', async () => {
    const { cloud, calls } = make();
    expect(await cloud.rpc('save_put', { p_app: 'a' })).toEqual({ ok: true });
    expect(calls[0]).toEqual({ fn: 'rpc', args: ['save_put', { p_app: 'a' }] });
  });

  it('surfaces an RPC failure as a CloudError', async () => {
    const { cloud } = make({ fail: { message: 'not signed in', status: 401 } });
    await expect(cloud.rpc('x')).rejects.toBeInstanceOf(CloudError);
  });

  it('loads the player\'s save for an app and slot, or null', async () => {
    const row = { rev: 3, data: { a: 1 }, updated_at: 't', schema_version: 1 };
    const { cloud, calls } = make({ row });
    expect(await cloud.loadSave('in-too-deep', 'main')).toEqual(row);
    expect(calls.map((c) => c.fn)).toEqual(['select', 'eq', 'eq']);
    expect(calls[0].args).toEqual(['app_saves', 'rev,data,updated_at,schema_version']);
    expect(calls[1].args).toEqual(['app_id', 'in-too-deep']);
    expect(calls[2].args).toEqual(['slot', 'main']);
    expect(await make().cloud.loadSave('a', 'b')).toBeNull();
  });
});

describe('helpers', () => {
  it('maps errors: offline vs server', () => {
    expect(toCloudError({ message: 'Failed to fetch' }).status).toBe(0);
    expect(toCloudError({ message: 'x', name: 'AuthRetryableFetchError' }).status).toBe(0);
    expect(toCloudError({ message: 'Load failed' }).status).toBe(0);
    const e = toCloudError({ message: 'duplicate key', status: 409, code: '23505' });
    expect([e.status, e.message, e.code]).toEqual([409, 'duplicate key', '23505']);
    expect(toCloudError(null).message).toMatch(/wrong/i);
  });

  it('reads a failed sign-in redirect from the URL', () => {
    expect(readUrlAuthError('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired')).toBe('Email link is invalid or has expired');
    expect(readUrlAuthError('', '?error=server_error')).toBe('server_error');
    expect(readUrlAuthError('#access_token=a&refresh_token=b')).toBeNull();
    expect(readUrlAuthError('')).toBeNull();
  });

  it('sends one request with keepalive when asked, falling back if the browser refuses it', async () => {
    const seen: (boolean | undefined)[] = [];
    let want = true;
    let refuse = false;
    const base = (async (_u: unknown, init?: RequestInit) => {
      seen.push(init?.keepalive);
      if (init?.keepalive && refuse) throw new TypeError('too big');
      return {} as Response;
    }) as unknown as typeof fetch;
    const f = keepaliveFetch(() => want, base);
    await f('/a');
    expect(seen).toEqual([true]);
    want = false;
    await f('/b');
    expect(seen).toEqual([true, undefined]);
    want = true;
    refuse = true;
    await f('/c'); // keepalive refused -> a normal request
    expect(seen).toEqual([true, undefined, true, undefined]);
  });

  it('parses the list of providers to show', () => {
    expect(parseProviders('apple, Google')).toEqual(['apple', 'google']);
    expect(parseProviders('github,apple,apple')).toEqual(['apple']);
    expect(parseProviders(undefined)).toEqual([]);
    expect(parseProviders('')).toEqual([]);
  });
});
