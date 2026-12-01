import Phaser from 'phaser';
import { CANVAS_H, CANVAS_W, type DevFlags } from './config';
import { DEFAULT_SESSION_CONFIG, FishingSession, type SessionSnapshot } from './core/FishingSession';
import { DEFAULT_LOCATION, getLocation, LOCATIONS, type LocationDef } from './core/locations';
import type { HookConfig } from './core/HookingSystem';
import type { TankCheck } from './core/aquarium';
import { createGameCloud, type GameCloud } from './cloud';
import { effectiveGear, Progress, sailCheck, type CatchRecord } from './core/progression';
import { researchPointsFor, type TechniqueId } from './core/research';
import { Codex } from './core/codex';
import type { CatchResult } from './core/fishingTypes';
import { mathRng, seededRng } from './core/rng';
import { AudioFx } from './audio/AudioFx';
import { InputManager } from './input/InputManager';
import { KeyboardController } from './input/KeyboardController';
import { MotionController, type MotionStatus } from './input/MotionController';
import { TouchController } from './input/TouchController';
import { loadSettings, saveSettings, type InputSettings } from './input/settings';
import { FishingScene } from './scenes/FishingScene';
import { HarbourScene } from './scenes/HarbourScene';
import { FishingUI } from './ui/FishingUI';

/**
 * Composition root: owns the session, input sources, audio, UI and the Phaser game, and runs one
 * "frame" (poll input → advance session → render → update HUD) per Phaser update.
 */
export class GameApp {
  /** online saving (Supabase), or null when this build has no Supabase settings */
  readonly cloud: GameCloud | null = createGameCloud(() => location.reload());
  readonly session: FishingSession;
  readonly audio = new AudioFx();
  readonly codex = new Codex();
  readonly progress = new Progress();
  /** coins the most recent catch is worth (for the catch card) */
  lastCatchValue = 0;
  /** false when the hold was full and the most recent catch had to be let go */
  lastCatchKept = true;
  /** the most recent catch as stored (so it can be moved into the aquarium) and whether it already was */
  lastCatchItem: CatchRecord | null = null;
  lastCatchTanked = false;
  /** the most recent catch was sold by the courier */
  lastCatchSold = false;
  /** research points the most recent catch earned */
  lastResearchGain = 0;
  /** true when the most recent catch was the first of its aberration (drives the NEW DISCOVERY badge) */
  lastCatchIsNew = false;
  readonly motion = new MotionController();
  readonly touch = new TouchController();
  readonly keyboard = new KeyboardController();
  readonly input = new InputManager({ motion: this.motion, touch: this.touch, keyboard: this.keyboard });
  readonly ui: FishingUI;
  settings: InputSettings;
  game!: Phaser.Game;
  /** the scene currently on screen */
  scene: Phaser.Scene | null = null;
  mode: 'harbour' | 'fishing' = 'harbour';
  location: LocationDef = DEFAULT_LOCATION;
  started = false;
  paused = false;
  private travelling = false;

  constructor(
    readonly root: HTMLElement,
    readonly flags: DevFlags,
  ) {
    this.session = new FishingSession(flags.seed !== null ? seededRng(flags.seed) : mathRng, DEFAULT_SESSION_CONFIG);
    if (flags.fast) this.session.biteOverride = { minDelay: 1, maxDelay: 2, hints: [1, 1] };
    if (flags.unlockAll) this.progress.unlockAll = true;
    if (flags.coins > 0) this.progress.grant(flags.coins);
    this.baseHook = this.session.hooking.cfg;
    this.applyLoadout();
    this.session.setLocation(this.location);
    this.settings = loadSettings();
    this.applySettings();
    this.ui = new FishingUI(this, root);
    void this.initCloud();
    this.motion.onStatus((s) => this.ui.onMotionStatus(s));

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.onBackgrounded();
    });
    window.addEventListener('blur', () => this.touch.releaseAll());
  }

  mountGame(parent: HTMLElement): void {
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent,
      width: CANVAS_W,
      height: CANVAS_H,
      pixelArt: true,
      roundPixels: true,
      backgroundColor: '#000000',
      scale: { mode: Phaser.Scale.RESIZE }, // full-bleed: the canvas matches the screen, each scene zooms its own camera to fit
      input: { activePointers: 1 },
      scene: [new HarbourScene(this), new FishingScene(this)],
    });
  }

  /** Restore the online session (or finish a magic-link sign-in) and keep the save in step with the cloud. */
  private async initCloud(): Promise<void> {
    const c = this.cloud;
    if (!c) return;
    c.client.onChange((u) => {
      if (u) void c.sync.start();
      else c.sync.stop();
    });
    const user = await c.client.init();
    if (user) void c.sync.start();
    if (c.client.lastAuthError) this.ui.account.open();
  }

  /** Re-measure the Phaser canvas (after a rotation or other viewport change). */
  refreshScale(): void {
    this.game?.scale.refresh();
  }

  /** Called by each scene at the end of create(). */
  attachScene(scene: Phaser.Scene): void {
    this.scene = scene;
    this.travelling = false;
    if (scene instanceof FishingScene) {
      this.mode = 'fishing';
      this.ui.onEnterFishing(this.location);
    } else {
      this.mode = 'harbour';
      this.session.resetToIdle();
      this.touch.releaseAll();
      this.ui.onEnterHarbour();
      if (!this.started) this.ui.onReady();
    }
  }

  private baseHook!: HookConfig;

  /** Turn the player's rod and research into what the fishing session uses. Call after any purchase. */
  applyLoadout(): void {
    const perks = this.progress.perks;
    this.session.gear = effectiveGear(this.progress.gearLevel, perks);
    this.session.hooking.cfg = { ...this.baseHook, perfectEnd: this.baseHook.perfectEnd * perks.hookWindow, windowEnd: this.baseHook.windowEnd * perks.hookWindow };
    this.session.biteDelayMult = perks.biteDelay;
    this.session.aberrantMult = perks.aberrantChance;
  }

  /** Called by the scene when a fish is landed. */
  onCatch(result: CatchResult): void {
    const firstOfSpecies = !this.codex.speciesRecord(result.aberration?.baseSpeciesId ?? result.speciesId);
    this.lastCatchIsNew = this.codex.record(result);
    if (this.lastCatchIsNew) window.setTimeout(() => this.audio.play('discovery'), 650);
    const before = this.progress.unlockedIds(LOCATIONS);
    const rec = this.progress.recordCatch(result);
    this.lastCatchValue = rec.value;
    this.lastCatchKept = rec.kept;
    this.lastCatchItem = rec;
    this.lastCatchTanked = false;
    this.lastCatchSold = false;
    this.lastResearchGain = researchPointsFor({ tier: result.tier, aberrant: !!result.aberration }, firstOfSpecies, this.lastCatchIsNew);
    this.progress.addResearch(this.lastResearchGain);
    this.announceUnlocks(before);
  }

  /** Toast any locations that just opened (after a catch or a gear purchase). */
  private announceUnlocks(before: Set<string>): void {
    const fresh = LOCATIONS.filter((l) => this.progress.isUnlocked(l) && !before.has(l.id));
    if (fresh.length > 0) {
      this.ui.toast(`🔓 New location unlocked: ${fresh.map((l) => l.name).join(', ')}!`, 5200);
      window.setTimeout(() => this.audio.play('discovery'), 400);
    }
  }

  /** Fish Market: sell the whole hold. */
  sellAll(): number {
    const earned = this.progress.sellAll();
    if (earned > 0) this.audio.play('hookPerfect');
    return earned;
  }

  /** Gear Shop: buy the next rod. */
  buyGear(): boolean {
    const before = this.progress.unlockedIds(LOCATIONS);
    const ok = this.progress.buyNextGear();
    if (ok) {
      this.applyLoadout();
      this.audio.play('caught');
      this.announceUnlocks(before);
    }
    return ok;
  }

  /** Boat Workshop: buy the next boat (it can open far locations). */
  buyBoat(): boolean {
    const before = this.progress.unlockedIds(LOCATIONS);
    const ok = this.progress.buyNextBoat();
    if (ok) {
      this.audio.play('caught');
      this.announceUnlocks(before);
    }
    return ok;
  }

  /** Boat Workshop: buy the next, bigger fish hold. */
  buyHold(): boolean {
    const ok = this.progress.buyNextHold();
    if (ok) this.audio.play('caught');
    return ok;
  }

  /** Research Journal: spend research points on a technique. */
  buyTechnique(id: TechniqueId): boolean {
    const ok = this.progress.buyTechnique(id);
    if (ok) {
      this.applyLoadout();
      this.audio.play('discovery');
    }
    return ok;
  }

  /** Is the fish just caught still waiting on deck because the hull had no room? */
  lastCatchOnDeck(): boolean {
    return !!this.lastCatchItem && this.progress.pending?.id === this.lastCatchItem.id;
  }

  /**
   * Sail home. A heavy hull makes the trip take time (see core/voyage.ts), shortened by a faster boat and the Tailwind research;
   * an empty hull is instant. Whatever is still waiting on deck is let go on arrival.
   */
  returnToHarbour(): void {
    if (this.travelling) return;
    const arrive = (): void => {
      this.progress.dropPending();
      this.travelToHarbour();
    };
    let secs = this.progress.voyageSeconds;
    if (this.flags.fast) secs = Math.min(secs, 0.4); // ?fast: keep tests quick
    if (secs <= 0) arrive();
    else this.ui.startVoyage(secs, this.progress.holdWeight, arrive);
  }

  /** Can the fish just caught go into the aquarium? (the catch card's KEEP button) */
  canKeepLastCatch(): TankCheck {
    if (!this.lastCatchItem) return { ok: false, reason: 'Nothing to keep.' };
    if (this.progress.courierLevel < 1) return { ok: false, reason: 'Sail home to add it to your aquarium, or research the Courier.' };
    if (this.lastCatchTanked) return { ok: false, reason: 'Already in your aquarium.' };
    if (this.lastCatchSold) return { ok: false, reason: 'Already sold.' };
    return this.progress.tankAccepts(this.lastCatchItem);
  }

  /** Keep the fish just caught in the aquarium instead of selling it. */
  keepLastCatch(): TankCheck {
    const item = this.lastCatchItem;
    if (!item) return { ok: false, reason: 'Nothing to keep.' };
    const r = this.progress.courierSend(item.id, 'tank');
    if (r.ok) {
      this.lastCatchTanked = true;
      this.audio.play('discovery');
    }
    return r.ok ? { ok: true } : r;
  }

  /** Send a fish home by courier from the sea (needs the Courier research). */
  courierSend(id: string, dest: 'tank' | 'market') {
    const r = this.progress.courierSend(id, dest);
    if (r.ok) this.audio.play(dest === 'market' ? 'hookPerfect' : 'discovery');
    return r;
  }

  /** Aquarium: move a fish from the hold into the tank. */
  moveToTank(id: string): TankCheck {
    const r = this.progress.keepInTank(id);
    if (r.ok) this.audio.play('click');
    return r;
  }

  /** Aquarium: take a fish out of the tank, back into the hold. */
  moveToHold(id: string): TankCheck {
    const r = this.progress.returnToHold(id);
    if (r.ok) this.audio.play('click');
    return r;
  }

  /** Aquarium: take the visitor tips that have built up. Returns the coins collected. */
  collectTips(): number {
    const n = this.progress.collectTips();
    if (n > 0) this.audio.play('hookPerfect');
    return n;
  }

  /** Aquarium: buy the next, bigger tank. */
  buyTank(): boolean {
    const ok = this.progress.buyNextTank();
    if (ok) this.audio.play('caught');
    return ok;
  }

  /** Phaser texture key for a species sprite. */
  speciesSprite(id: string): string {
    return `fish-${id}`;
  }

  // ---------------------------------------------------------------- travel between scenes
  /** Sail out to a fishing location (fade, switch scene). */
  travelToLocation(id: string): void {
    const loc = getLocation(id);
    const check = sailCheck(loc, this.progress);
    if (!check.ok) {
      this.ui.toast(check.message, 5200);
      return;
    }
    this.transition(() => {
      this.location = getLocation(id);
      this.session.setLocation(this.location); // resets to IDLE, swaps species table + bite timing
      this.scene?.scene.start('FishingScene', { locationId: this.location.id });
    });
  }

  travelToHarbour(): void {
    this.transition(() => {
      this.session.resetToIdle();
      this.scene?.scene.start('HarbourScene');
    });
  }

  private transition(go: () => void): void {
    const sc = this.scene;
    if (this.travelling || !sc) return;
    this.travelling = true;
    this.touch.releaseAll();
    this.audio.play('click');
    let done = false;
    const once = (): void => {
      if (done) return;
      done = true;
      go();
    };
    sc.cameras.main.fadeOut(280, 0, 0, 0);
    sc.cameras.main.once('camerafadeoutcomplete', once);
    // never get stuck if the fade callback is missed (e.g. tab hidden)
    window.setTimeout(once, 900);
  }

  /** Harbour frames: keep input latches drained (so a Space press there can't auto-cast later). */
  idleFrame(): void {
    const f = this.input.poll('IDLE');
    if (f.pause && this.paused) this.resume();
    if (this.started && !this.ui.blocking && f.input.castPressed) this.ui.openDestinations();
  }

  // ---------------------------------------------------------------- per-frame
  step(dt: number): SessionSnapshot {
    const f = this.input.poll(this.session.state);
    if (f.pause) this.paused ? this.resume() : this.started && this.pause();
    if (f.recalibrate && this.started) this.recalibrate();
    this.ui.lastInput = f.input.horizontal;
    const live = this.started && !this.paused && !this.ui.blocking && !this.ui.isPortrait();
    if (live) this.session.update(dt, f.input);
    return this.session.getSnapshot();
  }

  afterFrame(snap: SessionSnapshot): void {
    this.ui.update(snap);
  }

  // ---------------------------------------------------------------- lifecycle
  async startGame(useMotion: boolean): Promise<void> {
    this.audio.unlock();
    this.audio.play('click');
    try {
      await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> })?.lock?.('landscape');
    } catch {
      /* not supported on iOS Safari / desktop – the rotate overlay covers it */
    }
    if (useMotion) {
      this.settings = { ...this.settings, motionEnabled: true };
      const status = await this.motion.enable();
      if (status === 'DENIED') this.ui.toast('Motion access denied – touch controls are active. You can enable it later in ⚙.');
      if (status === 'UNSUPPORTED') this.ui.toast('No motion sensors found – use touch or keyboard.');
      if (status === 'WAITING_FOR_DATA' || status === 'ACTIVE') {
        this.ui.openCalibration(() => this.beginPlay());
        return;
      }
    }
    this.beginPlay();
  }

  private beginPlay(): void {
    this.started = true;
    this.paused = false;
    this.ui.onStarted();
    const sold = this.progress.legacySold;
    if (sold) {
      this.progress.legacySold = null;
      this.ui.toast(`Your old fish hold did not all fit the new hull grid: ${sold.count} fish were sold for ${sold.coins} coins.`, 6000);
    }
    (this.scene as { playIntro?: () => void } | null)?.playIntro?.();
  }

  pause(): void {
    this.paused = true;
    this.touch.releaseAll();
    this.ui.showPause(true);
  }

  resume(): void {
    this.paused = false;
    this.ui.showPause(false);
  }

  /** Re-baseline the motion neutral pose from the current pose (works mid-game). */
  recalibrate(): void {
    if (this.motion.calibrate()) this.ui.toast('Motion recalibrated – this is your new neutral pose.');
    else this.ui.toast('No motion data to calibrate.');
  }

  private onBackgrounded(): void {
    this.touch.releaseAll();
    this.motion.processor.reset();
    if (this.started && !this.paused) this.pause();
  }

  async enableMotion(): Promise<MotionStatus> {
    this.audio.unlock();
    const s = await this.motion.enable();
    this.ui.onMotionStatus(s);
    return s;
  }

  disableMotion(): void {
    this.motion.stop();
  }

  // ---------------------------------------------------------------- settings
  applySettings(): void {
    const p = this.motion.processor;
    p.cfg.invertHorizontal = this.settings.invertHorizontal;
    p.cfg.invertVertical = this.settings.invertVertical;
    p.setSensitivity(this.settings.sensitivity);
    this.audio.setMuted(!this.settings.soundOn);
  }

  updateSettings(patch: Partial<InputSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.applySettings();
    saveSettings(this.settings);
  }
}
