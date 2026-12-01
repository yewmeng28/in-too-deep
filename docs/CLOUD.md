# Online accounts and cloud saves (Supabase)

Players can play as a **guest** (a real account with no sign-up, so cloud saving works at once), add an **email** so their progress follows them to another phone, and **sync** automatically. Without any setup the game still works and saves on the device; online saving switches on when the build has your Supabase settings.

The backend is **one Supabase project shared by all your apps and games**: one set of user accounts, and a generic per-app save table. Adding a new game is one row in the database plus copying a small client module (see [Adding another app](#adding-another-app-or-game)).

## One-time setup

You have already run `supabase login` and `supabase link --project-ref stlkufqtsvezqcolkboq`. From the repo root:

```bash
supabase init        # only if supabase/config.toml does not exist yet; creates the CLI config (keep the migrations folder as it is)
supabase link --project-ref stlkufqtsvezqcolkboq
supabase db push     # applies supabase/migrations/*_cloud_core.sql to your project (asks for the database password)
```

Then, in the Supabase dashboard of that project:

1. **Authentication → Sign In / Providers**
   - turn on **Allow anonymous sign-ins** (needed for "save online as guest");
   - make sure **Email** is enabled (magic links; "Confirm email" can stay on).
2. **Authentication → URL Configuration**
   - **Site URL:** `https://yewmeng28.github.io/in-too-deep/`
   - **Redirect URLs:** add the same URL plus `http://localhost:5173/` (and `https://localhost:5173/` for `npm run dev:https`). Magic links only work for listed URLs.
3. **Project Settings → API:** copy the **Project URL** and the public **anon / publishable** key. (Never use the `service_role` / secret key in the game: it bypasses all security.)

Give the game those two values:

- **Local development:** copy `docs/cloud.env.example` to `.env.local` in the repo root (it is git-ignored) and paste the anon key.
- **The deployed game (GitHub Pages):** repo **Settings → Secrets and variables → Actions → Variables** → add `SUPABASE_URL` and `SUPABASE_ANON_KEY` (as *variables*; the anon key is public by design), and optionally `OAUTH_PROVIDERS` (see below). The deploy job in `.github/workflows/ci.yml` passes them to the build.

Check it works: run `npm run dev`, open the title screen, tap **☁ ACCOUNT & SAVES → SAVE ONLINE AS GUEST**, play a little, and look in the dashboard's **Table Editor → app_saves** for your row (`app_id = in-too-deep`).

## Sign in with Apple / Google (optional)

The account screen can also show **Continue with Apple** and **Continue with Google**. A guest who taps one keeps their progress: the Apple/Google identity is *linked* to the same account (a new player just signs in). To switch them on:

1. **Authentication → Sign In / Providers →** turn on **Allow manual linking** (lets a guest attach an identity), then enable **Google** and/or **Apple** and fill in their credentials:
   - **Google:** create an OAuth client (type *Web application*) in the Google Cloud console; add `https://stlkufqtsvezqcolkboq.supabase.co/auth/v1/callback` as an authorised redirect URI; paste the client id and secret into Supabase.
   - **Apple:** needs a paid Apple Developer account (a Services ID, a key and a team id; Supabase's docs walk through it). For a web game Apple sign-in is optional; Apple's App Store rules only require it if you ship a native app that offers other social logins.
2. Make sure the redirect URLs from the setup step above are listed (they are also used after OAuth).
3. Tell the game which buttons to show: `VITE_OAUTH_PROVIDERS=apple,google` in `.env.local`, and an `OAUTH_PROVIDERS` repository variable (`apple,google`) for the deployed build. Providers you leave out are not shown, so players never see a button that cannot work.

## What is stored

| Table | One row per | Holds |
|---|---|---|
| `apps` | app/game id | the registry of your apps (`in-too-deep`, ...) |
| `profiles` | user | a display name (unused so far); created automatically |
| `app_saves` | user × app × slot | the save as JSON, a revision number, the writing device's random id, timestamps |

A player's data: their game progress (coins, gear, fish, collection), a random device id, and their account (an anonymous id, or their email). Motion settings and calibration stay on the device. Players can delete their online data from the account screen (`delete_my_account()` removes the account and its saves). It is worth saying this in a privacy note if you publish the game.

## How syncing works

- The save is the game's localStorage progress keys bundled into one JSON object (`src/cloud/gameSave.ts`).
- The cloud row has a **revision**. The game remembers the revision it last synced and a fingerprint of the local data.
  - only this device changed → it saves to the cloud (automatically every ~15 s when something changed, and when the player leaves the page);
  - only the cloud changed (you played on another phone) → it loads the cloud save and reloads;
  - **both** changed, or the first sign-in on a device that already has progress → it asks the player *"This device (142 fish · 5,230 coins) or the cloud?"* and never overwrites silently.
- The write is a compare-and-swap in the database (`save_put`): if another device saved in between, nothing is written and the player is asked.
- Offline is fine: progress stays local, the account screen says so, and it syncs when the connection returns.
- **Export / Import** a save file on the same screen is the manual backup.

Row level security means a signed-in player (guests included) can only read and write their own rows; nobody can read anyone else's save, and anonymous (not signed-in) requests can touch nothing.

## Adding another app or game

Same Supabase project, same accounts:

1. **Register it:** add a migration, e.g. `supabase migration new add_my_next_game`, containing
   `insert into public.apps (id, name) values ('my-next-game', 'My Next Game');` and `supabase db push`.
   (The id is lowercase letters, digits and dashes.)
2. **Copy the client:** `src/cloud/cloudClient.ts` (the interface), `src/cloud/supabaseClient.ts` (the `@supabase/supabase-js` implementation) and `src/cloud/saveSync.ts` have **no game code in them**. Copy them into the other project (or later move them into a shared package) and `npm install @supabase/supabase-js` there.
3. **Describe its save:** write a `SaveAdapter` like `src/cloud/gameSave.ts` (read, write, isEmpty, fingerprint, summary, parse), then
   `new CloudSync({ cloud: new SupabaseCloud({ url, anonKey }), appId: 'my-next-game', adapter, deviceId, storage, onPulled })`.
4. Reuse `src/ui/AccountUI.ts` as a starting point for the sign-in screen.

The same email signs in to every app, because accounts live in the shared project. (Each site stores its own session, so a player signs in once per app.) Extra slots per app (`slot: 'profile'`, `'settings'`...) need no database change.

If the apps grow, the clean split is: this schema in its own small "backend" repo (so `supabase db push` has one owner), and the cloud client published as a package. Until then keeping it here is simplest.

## Not done yet (ideas)

- **CAPTCHA** on sign-ups. The game does not send a CAPTCHA token yet, so do not enable CAPTCHA protection in the dashboard until it does. The default per-IP rate limits already apply.
- **Custom email sender.** Supabase's built-in email is heavily rate-limited (a few emails per hour); set up your own SMTP in **Authentication → SMTP** before real players use magic links.
- **Leaderboards / shared data:** add tables with RLS and validate scores in a `security definer` function; never trust a client-supplied score.
- **Realtime / storage:** available through the same `@supabase/supabase-js` client when a game needs them.

## Status

The database migration and the client were written and unit-tested here (a faked Supabase client, 60+ tests across the client, the sync engine and the save adapter) but **not run against your live project**: the environment I worked in has no network access. Expect to spend a few minutes on the first real sign-in, and tell me what the account screen or the browser console shows if something is off.
