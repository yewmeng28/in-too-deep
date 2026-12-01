import { exportSaveText, gameSaveAdapter, importSaveText } from '../cloud/gameSave';
import type { GameCloud } from '../cloud';

/**
 * The "Account & saves" screen: play as a guest (cloud saves with no sign-up), attach an email so the progress follows you to other
 * devices, sync now, resolve a "this device vs the cloud" conflict, delete your online data, and export / import a save file.
 * It works (export/import only) even when this build has no Supabase settings.
 */
export class AccountUI {
  private el: HTMLElement;
  private msg = '';

  constructor(
    private readonly cloud: GameCloud | null,
    host: HTMLElement,
    private readonly onChanged: () => void = () => {},
  ) {
    this.el = document.createElement('div');
    this.el.className = 'overlay account hidden';
    this.el.innerHTML = `
      <div class="panel wide acc-panel">
        <h2>Account &amp; saves</h2>
        <p class="acc-status" data-r="status"></p>
        <p class="small acc-sync" data-r="sync"></p>
        <div class="acc-conflict hidden" data-r="conflict">
          <b>Which progress do you want to keep?</b>
          <div class="acc-cmp"><div><em>This device</em><span data-r="cLocal"></span></div><div><em>Cloud save</em><span data-r="cCloud"></span></div></div>
          <div class="row"><button class="btn primary" data-act="keepDevice">USE THIS DEVICE</button><button class="btn" data-act="keepCloud">USE CLOUD SAVE</button></div>
        </div>
        <div class="acc-actions" data-r="actions"></div>
        <p class="acc-msg" data-r="msg"></p>
        <div class="row">
          <button class="btn" data-act="export">⬇ EXPORT SAVE</button>
          <button class="btn" data-act="import">⬆ IMPORT SAVE</button>
          <button class="btn primary" data-act="close">DONE</button>
        </div>
        <input type="file" accept="application/json,.json" class="hidden" data-r="file" />
      </div>`;
    host.appendChild(this.el);
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (b) void this.act(b.dataset.act!);
    });
    this.r<HTMLInputElement>('file').addEventListener('change', () => void this.importFile());
    cloud?.sync.onState(() => this.isOpen && this.render());
    cloud?.client.onChange(() => this.isOpen && this.render());
  }

  get isOpen(): boolean {
    return !this.el.classList.contains('hidden');
  }

  open(message = ''): void {
    this.msg = message || this.cloud?.client.lastAuthError || '';
    if (this.cloud) this.cloud.client.lastAuthError = null;
    this.el.classList.remove('hidden');
    this.render();
  }

  close(): void {
    this.el.classList.add('hidden');
  }

  private r<T extends HTMLElement = HTMLElement>(name: string): T {
    return this.el.querySelector<T>(`[data-r="${name}"]`)!;
  }

  private emailValue(): string {
    return (this.el.querySelector<HTMLInputElement>('[data-r="email"]')?.value ?? '').trim();
  }

  private redirect(): string {
    return location.origin + location.pathname;
  }

  private render(): void {
    const c = this.cloud;
    const user = c?.client.user ?? null;
    const st = c?.sync.state;
    let status: string;
    let actions: string;
    const oauth = (c?.providers ?? []).map((p) => `<button class="btn" data-act="oauth-${p}">${p === 'apple' ? '' : 'G'} CONTINUE WITH ${p.toUpperCase()}</button>`).join('');
    const emailBox = '<input class="acc-email" data-r="email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" />';
    if (!c) {
      status = 'Online saving is not set up in this build. Your progress is saved on this device.';
      actions = '';
    } else if (!user) {
      status = 'Not signed in. Your progress is saved on this device only.';
      actions = `<button class="btn primary" data-act="guest">☁ SAVE ONLINE AS GUEST</button>
        <div class="acc-or">or</div>
        ${oauth}${emailBox}<button class="btn" data-act="email">📧 EMAIL ME A SIGN-IN LINK</button>`;
    } else if (user.isAnonymous) {
      status = '☁ Playing as a guest. Your progress is backed up online.';
      actions = `<div class="acc-note">Add an email to keep this progress if you switch phones or clear your browser.</div>
        ${oauth}${emailBox}<button class="btn primary" data-act="link">ADD AN EMAIL (KEEP MY PROGRESS)</button>
        <button class="btn" data-act="sync">SYNC NOW</button><button class="btn" data-act="signout">SIGN OUT</button>`;
    } else {
      status = `☁ Signed in as ${user.email}.`;
      actions = `<button class="btn primary" data-act="sync">SYNC NOW</button><button class="btn" data-act="signout">SIGN OUT</button><button class="btn danger" data-act="delete">DELETE MY ONLINE DATA</button>`;
    }
    this.r('status').textContent = status;
    this.r('sync').textContent = c && user && st ? `${st.message}${st.lastSyncAt ? ` · last saved ${new Date(st.lastSyncAt).toLocaleTimeString()}` : ''}` : '';
    this.r('actions').innerHTML = actions;
    const conflict = st?.status === 'conflict' && st.conflict;
    this.r('conflict').classList.toggle('hidden', !conflict);
    if (conflict) {
      this.r('cLocal').textContent = conflict.local;
      this.r('cCloud').textContent = conflict.cloud;
    }
    this.r('msg').textContent = this.msg;
    this.onChanged();
  }

  private say(m: string): void {
    this.msg = m;
    this.r('msg').textContent = m;
  }

  private async act(what: string): Promise<void> {
    const c = this.cloud;
    try {
      switch (what) {
        case 'close':
          this.close();
          this.onChanged();
          break;
        case 'guest':
          this.say('Creating your guest account…');
          await c!.client.signInAnonymously();
          this.say('');
          break;
        case 'email': {
          const email = this.emailValue();
          if (!/^\S+@\S+\.\S+$/.test(email)) return this.say('Please enter a valid email address.');
          await c!.client.signInWithEmail(email, this.redirect());
          this.say(`Check ${email} for a sign-in link, then open it on this device. (Signing in to an account that already has a cloud save will ask which progress to keep.)`);
          break;
        }
        case 'link': {
          const email = this.emailValue();
          if (!/^\S+@\S+\.\S+$/.test(email)) return this.say('Please enter a valid email address.');
          await c!.client.linkEmail(email, this.redirect());
          this.say(`Check ${email} and confirm the link. Your progress stays with this account.`);
          break;
        }
        case 'oauth-apple':
        case 'oauth-google':
          await c!.client.signInWithProvider(what === 'oauth-apple' ? 'apple' : 'google', this.redirect()); // the browser leaves for the provider
          break;
        case 'sync':
          await c!.sync.syncNow();
          break;
        case 'signout':
          if (c!.client.user?.isAnonymous && !confirm('You are playing as a guest. If you sign out you cannot get this cloud save back unless you add an email first. Sign out anyway?')) return;
          await c!.client.signOut();
          c!.sync.stop();
          this.say('Signed out. Your progress is still on this device.');
          break;
        case 'delete':
          if (!confirm('Delete your online account and cloud save? Progress on this device is kept. This cannot be undone.')) return;
          await c!.client.rpc('delete_my_account');
          c!.sync.forget();
          await c!.client.signOut();
          c!.sync.stop();
          this.say('Your online data was deleted.');
          break;
        case 'keepDevice':
          await c!.sync.resolveConflict('device');
          break;
        case 'keepCloud':
          await c!.sync.resolveConflict('cloud');
          break;
        case 'export': {
          const text = exportSaveText(gameSaveAdapter().read());
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
          a.download = 'in-too-deep-save.json';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          this.say('Save file downloaded.');
          break;
        }
        case 'import':
          this.r<HTMLInputElement>('file').click();
          break;
      }
    } catch (e) {
      this.say(e instanceof Error ? e.message : 'Something went wrong.');
    }
    this.render();
  }

  private async importFile(): Promise<void> {
    const input = this.r<HTMLInputElement>('file');
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const adapter = gameSaveAdapter();
    const save = importSaveText(await file.text(), adapter);
    if (!save) return this.say('That file is not a valid In Too Deep save.');
    if (!confirm(`Replace the progress on this device with the file's (${adapter.summary(save)})?`)) return;
    adapter.write(save);
    this.say('Save imported. Reloading…');
    setTimeout(() => location.reload(), 500);
  }
}
