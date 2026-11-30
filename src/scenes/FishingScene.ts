import Phaser from 'phaser';
import { fishingView, GAME_H, GAME_W, HORIZON_Y } from '../config';
import { clamp, DEG, lerp } from '../core/math';
import type { AimState } from '../core/fishingTypes';
import type { SessionEvent, SessionSnapshot } from '../core/FishingSession';
import type { GameApp } from '../GameApp';

import { aberrantSpriteUrl, fishingAsset, fishSpriteUrl } from '../assets';
import { ABERRATIONS_BY_SPECIES, aberrationKey, aberrationSpriteKey } from '../core/aberrations';
import { getLocation, type LocationDef } from '../core/locations';
import { reachFraction } from '../core/progression';

interface Pt {
  x: number;
  y: number;
}

const ROD_BASE: Pt = { x: 66, y: 266 };
const ROD_BASE_LEN = 84;
const ROD_TIP_LEN = 58;
const ROD_REST = 42; // degrees from vertical, leaning right
const NEAR: Pt = { x: 190, y: 194 }; // where a fish ends up when fully reeled in: near the rod tip, in clear view above the centred fight panel
const WATER_TOP = 134;
const WATER_BOTTOM = 238;
const NEAREST_CAST_Y = 198; // the shortest cast lands here, clear of both the shore and the fight panel at the bottom centre
const DOCK_H = 46;

/** Maps the aim (-1..1, 0..1) to a landing point on the lake. A better rod (reachM) lets the same full-power cast land further out. */
export function aimToWater(aim: AimState, reachM = 30): Pt & { scale: number } {
  const x = lerp(200, 440, (aim.x + 1) / 2);
  const farY = lerp(NEAREST_CAST_Y, WATER_TOP, reachFraction(reachM));
  const y = lerp(NEAREST_CAST_Y, farY, aim.power);
  return { x, y, scale: lerp(1, 0.62, (NEAREST_CAST_Y - y) / (NEAREST_CAST_Y - WATER_TOP)) };
}

/**
 * Pure rendering of FishingSession state: parallax lake, rod, line, bobber, fish and water effects.
 * No gameplay decisions are made here.
 */
export class FishingScene extends Phaser.Scene {
  private loc: LocationDef = getLocation('stillwater');
  private clouds!: Phaser.GameObjects.TileSprite;
  private overlay: Phaser.GameObjects.TileSprite | null = null;
  private particles: { img: Phaser.GameObjects.Image; x: number; y: number; vx: number; vy: number; ph: number }[] = [];
  private dockImg!: Phaser.GameObjects.Image;
  private rodBase!: Phaser.GameObjects.Image;
  private rodTip!: Phaser.GameObjects.Image;
  private bobber!: Phaser.GameObjects.Image;
  private fish!: Phaser.GameObjects.Image;
  private line!: Phaser.GameObjects.Graphics;
  private aimGfx!: Phaser.GameObjects.Graphics;
  private aura!: Phaser.GameObjects.Graphics;
  private flash!: Phaser.GameObjects.Rectangle;

  // visual state
  private tip: Pt = { x: 160, y: 160 };
  private rodAngle = ROD_REST;
  private rodBend = 0;
  private bobberPos: Pt = { x: 160, y: 200 };
  private bobberScale = 1;
  private bobberDip = 0; // 0..11 px sunk
  private target: Pt & { scale: number } = { x: 320, y: 190, scale: 0.8 };
  private fishLateral = 0;
  private fishPos: Pt = { x: 300, y: 200 };
  private fishAlpha = 0;
  private fishScale = 0.6;
  private fishFlip = 1;
  private tilt = 0;
  private hintT = -1;
  private shake = 0;
  private lineColor = 0xffffff;
  private lineSag = 6;
  private brokenLine: { a: Pt; b: Pt; t: number } | null = null;
  private lastState = 'IDLE';
  private rippleTimer = 0;
  private escapeFrom: Pt = { x: 0, y: 0 };

  constructor(private readonly app: GameApp) {
    super('FishingScene');
  }

  init(data: { locationId?: string }): void {
    this.loc = getLocation(data?.locationId ?? this.app.session.location?.id ?? 'stillwater');
    // a restarted scene must not inherit visual state from the previous visit
    this.tip = { x: 160, y: 160 };
    this.rodAngle = ROD_REST;
    this.rodBend = 0;
    this.bobberPos = { x: 160, y: 200 };
    this.bobberScale = 1;
    this.bobberDip = 0;
    this.target = { x: 320, y: 190, scale: 0.8 };
    this.fishLateral = 0;
    this.fishPos = { x: 300, y: 200 };
    this.fishAlpha = 0;
    this.fishFlip = 1;
    this.hintT = -1;
    this.shake = 0;
    this.brokenLine = null;
    this.lastState = 'IDLE';
    this.rippleTimer = 0;
    this.escapeFrom = { x: 0, y: 0 };
    this.overlay = null;
    this.particles = [];
  }

  preload(): void {
    const l = this.load;
    const id = this.loc.id;
    const sc = (name: string): string => fishingAsset(`scenes/${id}-${name}.png`);
    l.image(`${id}-sky`, sc('sky'));
    l.image(`${id}-clouds`, sc('clouds'));
    l.image(`${id}-far`, sc('far'));
    l.image(`${id}-near`, sc('near'));
    l.image(`${id}-water`, sc('water'));
    l.spritesheet(`${id}-shimmer`, sc('shimmer'), { frameWidth: 480, frameHeight: GAME_H - HORIZON_Y });
    if (this.loc.look.overlay) l.image(`${id}-overlay`, sc('overlay'));
    if (this.loc.look.particles) l.spritesheet('particles', fishingAsset('shared/particles.png'), { frameWidth: 8, frameHeight: 8 });
    l.image('dock', fishingAsset('shared/dock.png'));
    l.image('rod-base', fishingAsset('shared/rod-base.png'));
    l.image('rod-tip', fishingAsset('shared/rod-tip.png'));
    l.image('bobber', fishingAsset('shared/bobber.png'));
    l.spritesheet('ripple', fishingAsset('shared/ripple.png'), { frameWidth: 44, frameHeight: 20 });
    l.spritesheet('splash', fishingAsset('shared/splash.png'), { frameWidth: 36, frameHeight: 36 });
    l.spritesheet('gull', fishingAsset('shared/gull.png'), { frameWidth: 18, frameHeight: 12 });
    for (const sp of this.loc.species) {
      const key = this.app.speciesSprite(sp.id);
      if (!this.textures.exists(key)) l.image(key, fishSpriteUrl(sp.id));
      for (const a of ABERRATIONS_BY_SPECIES[sp.id] ?? []) {
        const ak = aberrationSpriteKey(a);
        if (!this.textures.exists(ak)) l.image(ak, aberrantSpriteUrl(aberrationKey(a)));
      }
    }
  }

  create(): void {
    const id = this.loc.id;
    const cam = this.cameras.main;
    cam.setBackgroundColor('#000000');
    const fit = (): void => {
      const v = fishingView(this.scale.width, this.scale.height);
      cam.setZoom(v.zoom);
      cam.centerOn(GAME_W / 2, v.centerY);
    };
    fit();
    this.scale.on('resize', fit);
    this.events.once('shutdown', () => this.scale.off('resize', fit));
    cam.fadeIn(300, 0, 0, 0);

    this.add.image(0, 0, `${id}-sky`).setOrigin(0).setDepth(0);
    this.clouds = this.add.tileSprite(0, 20, GAME_W, 70, `${id}-clouds`).setOrigin(0).setDepth(1);
    this.add.image(0, 0, `${id}-far`).setOrigin(0).setDepth(2);
    this.add.image(0, 0, `${id}-near`).setOrigin(0).setDepth(3);
    this.add.image(0, HORIZON_Y, `${id}-water`).setOrigin(0).setDepth(4);
    const shimKey = `shimmer-${id}`;
    if (!this.anims.exists(shimKey)) {
      this.anims.create({ key: shimKey, frames: this.anims.generateFrameNumbers(`${id}-shimmer`, { start: 0, end: 3 }), frameRate: 3, repeat: -1 });
    }
    this.add.sprite(0, HORIZON_Y, `${id}-shimmer`).setOrigin(0).setDepth(5).play(shimKey);
    const ov = this.loc.look.overlay;
    if (ov) {
      const h = (this.textures.get(`${id}-overlay`).getSourceImage() as HTMLImageElement).height;
      this.overlay = this.add.tileSprite(0, ov.y, GAME_W, h, `${id}-overlay`).setOrigin(0).setDepth(ov.depth);
    }
    if (!this.anims.exists('ripple')) this.anims.create({ key: 'ripple', frames: this.anims.generateFrameNumbers('ripple', { start: 0, end: 5 }), frameRate: 9, repeat: 0 });
    if (!this.anims.exists('splash')) this.anims.create({ key: 'splash', frames: this.anims.generateFrameNumbers('splash', { start: 0, end: 5 }), frameRate: 14, repeat: 0 });
    if (!this.anims.exists('gull-flap')) this.anims.create({ key: 'gull-flap', frames: this.anims.generateFrameNumbers('gull', { start: 0, end: 5 }), frameRate: 9, repeat: -1 });

    this.fish = this.add.image(0, 0, this.app.speciesSprite(this.loc.species[0].id)).setDepth(6).setAlpha(0);
    this.aura = this.add.graphics().setDepth(5.9);
    this.aimGfx = this.add.graphics().setDepth(7);
    this.bobber = this.add.image(0, 0, 'bobber').setOrigin(0.5, 11 / 16).setDepth(9);
    this.line = this.add.graphics().setDepth(8);
    this.dockImg = this.add.image(0, GAME_H - DOCK_H, 'dock').setOrigin(0).setDepth(10);
    if (this.loc.look.dockTint !== 0xffffff) this.dockImg.setTint(this.loc.look.dockTint);
    this.rodBase = this.add.image(ROD_BASE.x, ROD_BASE.y, 'rod-base').setOrigin(0.5, 1).setDepth(11);
    this.rodTip = this.add.image(0, 0, 'rod-tip').setOrigin(0.5, 1).setDepth(11);
    if (this.loc.look.dockTint !== 0xffffff) {
      this.rodBase.setTint(this.loc.look.dockTint);
      this.rodTip.setTint(this.loc.look.dockTint);
    }
    this.flash = this.add.rectangle(0, 0, GAME_W, GAME_H, 0xffffff, 0).setOrigin(0).setDepth(30);

    this.tip = this.computeRod(ROD_REST, 0).tip;
    this.bobberPos = { x: this.tip.x + 4, y: this.tip.y + 44 };
    if (this.loc.look.gulls) this.scheduleGull(2500);
    this.spawnParticles();
    this.app.attachScene(this);
  }

  /** drifting snow / petals / embers / bubbles over the whole scene (locations with look.particles) */
  private spawnParticles(): void {
    const cfg = this.loc.look.particles;
    if (!cfg) return;
    const frame = { snow: 0, petal: 1, ember: 2, bubble: 3 }[cfg.kind];
    for (let i = 0; i < cfg.count; i++) {
      const img = this.add.image(0, 0, 'particles', frame).setDepth(12).setAlpha(0.55 + Math.random() * 0.45);
      const p = { img, x: Math.random() * GAME_W, y: Math.random() * GAME_H, vx: 0, vy: 0, ph: Math.random() * 6.28 };
      this.resetParticle(p, cfg.kind, true);
      this.particles.push(p);
    }
  }

  private resetParticle(p: { x: number; y: number; vx: number; vy: number }, kind: 'snow' | 'petal' | 'ember' | 'bubble', initial: boolean): void {
    switch (kind) {
      case 'snow':
        p.vy = 8 + Math.random() * 16;
        p.vx = 0;
        if (!initial) {
          p.y = -4;
          p.x = Math.random() * GAME_W;
        }
        break;
      case 'petal':
        p.vy = 6 + Math.random() * 9;
        p.vx = -(2 + Math.random() * 6);
        if (!initial) {
          p.x = GAME_W * (0.4 + Math.random() * 0.7);
          p.y = -4;
        }
        break;
      case 'ember':
        p.vy = -(10 + Math.random() * 22);
        p.vx = Math.random() * 6 - 3;
        if (!initial) {
          p.y = GAME_H + 4;
          p.x = Math.random() * GAME_W;
        } else p.y = HORIZON_Y + Math.random() * (GAME_H - HORIZON_Y);
        break;
      case 'bubble':
        p.vy = -(6 + Math.random() * 10);
        p.vx = 0;
        if (!initial) {
          p.y = GAME_H + 4;
          p.x = Math.random() * GAME_W;
        } else p.y = HORIZON_Y + Math.random() * (GAME_H - HORIZON_Y);
        break;
    }
  }

  private updateParticles(dt: number): void {
    const cfg = this.loc.look.particles;
    if (!cfg) return;
    const t = this.time.now / 1000;
    for (const p of this.particles) {
      p.x += (p.vx + Math.sin(t * 1.3 + p.ph) * 6) * dt;
      p.y += p.vy * dt;
      const off = p.y > GAME_H + 6 || p.x < -6 || p.x > GAME_W + 6 || (p.vy < 0 && p.y < (cfg.kind === 'bubble' ? HORIZON_Y - 2 : -6));
      if (off) this.resetParticle(p, cfg.kind, false);
      p.img.setPosition(Math.round(p.x), Math.round(p.y));
    }
  }

  /** a seagull glides across the sky every so often (locations with look.gulls) */
  private scheduleGull(delayMs: number): void {
    this.time.delayedCall(delayMs, () => {
      if (!this.sys.isActive()) return;
      const fromLeft = Math.random() < 0.5;
      const y = 28 + Math.random() * 60;
      const g = this.add.sprite(fromLeft ? -20 : GAME_W + 20, y, 'gull').setDepth(2.5).setFlipX(!fromLeft);
      g.play('gull-flap');
      this.tweens.add({
        targets: g,
        x: fromLeft ? GAME_W + 20 : -20,
        y: y + (Math.random() * 30 - 15),
        duration: 9000 + Math.random() * 6000,
        ease: 'Linear',
        onComplete: () => g.destroy(),
      });
      this.scheduleGull(6000 + Math.random() * 9000);
    });
  }

  // ------------------------------------------------------------------ frame
  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.clouds.tilePositionX += dt * this.loc.look.cloudSpeed;
    if (this.overlay && this.loc.look.overlay) this.overlay.tilePositionX += dt * this.loc.look.overlay.speed;
    this.updateParticles(dt);
    this.shake = Math.max(0, this.shake - dt * 3);

    const snap = this.app.step(dt); // reads input, advances the session, returns the snapshot
    for (const ev of this.app.session.drainEvents()) this.onEvent(ev, snap);
    this.render(snap, dt);
    this.app.afterFrame(snap);
  }

  // ------------------------------------------------------------------ events → effects
  private onEvent(ev: SessionEvent, snap: SessionSnapshot): void {
    const a = this.app.audio;
    switch (ev.type) {
      case 'cast':
        a.play('cast');
        this.target = aimToWater(ev.aim, snap.reachM);
        this.fish.setTexture(snap.species.spriteKey);
        break;
      case 'landed':
        a.play('splash');
        this.target = aimToWater(ev.aim, snap.reachM);
        this.splash(this.target.x, this.target.y, this.target.scale);
        this.bobberPos = { x: this.target.x, y: this.target.y };
        break;
      case 'hint':
        a.play('nibble');
        this.hintT = 0;
        this.ripple(this.target.x, this.target.y + 2, this.target.scale * 0.7);
        break;
      case 'bite':
        a.play('bite');
        this.splash(this.target.x, this.target.y, this.target.scale);
        this.shake = 0.6;
        break;
      case 'hookResult':
        if (ev.quality === 'PERFECT') a.play('hookPerfect');
        else if (ev.quality === 'GOOD') a.play('hookGood');
        break;
      case 'fightStart':
        this.fish.setTexture(snap.species.spriteKey);
        if (snap.species.aberration) {
          // an aberrant fish: unsettling sting, warning toast, camera shudder
          a.play('eerie');
          this.app.ui.toast(`⚠ ${snap.species.name} — ${snap.species.aberration.trait}`, 4600);
          this.shake = 0.8;
        }
        this.fishLateral = 0;
        this.fishAlpha = 0.9;
        this.fishPos = this.fishWorldPos(snap);
        break;
      case 'telegraph':
        this.ripple(this.fishPos.x, this.fishPos.y - 6, 0.8);
        break;
      case 'burst':
        a.play('burst');
        this.splash(this.fishPos.x, this.fishPos.y - 8, 0.9);
        this.shake = 0.5;
        break;
      case 'tensionWarning':
        a.play('warning');
        break;
      case 'escaped':
        a.play('escape');
        this.escapeFrom = { ...this.fishPos };
        this.brokenLine = ev.reason === 'LINE_BROKE' ? { a: { ...this.tip }, b: { ...this.fishPos }, t: 0 } : null;
        if (ev.reason !== 'LINE_BROKE') this.splash(this.target.x, this.target.y, this.target.scale);
        break;
      case 'caught':
        this.app.onCatch(ev.result);
        a.play('caught');
        this.splash(this.fishPos.x, this.fishPos.y, 0.9);
        this.flashScreen(0.35);
        break;
      case 'reeledIn':
        a.play('click');
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------------ drawing
  private render(s: SessionSnapshot, dt: number): void {
    this.line.clear();
    this.aimGfx.clear();
    this.aura.clear();
    this.hintT = this.hintT >= 0 && this.hintT < 0.5 ? this.hintT + dt : -1;

    const t = s.timeInState;
    const now = this.time.now / 1000;
    let rodAngle = ROD_REST;
    let bend = 0;
    let bobber: Pt = this.bobberPos;
    let bobScale = this.bobberScale;
    let dip = 0;
    let sag = 5;
    let lineColor = 0xf4f8ff;
    let fishVisible = false;

    switch (s.state) {
      case 'IDLE': {
        rodAngle = ROD_REST + Math.sin(now * 1.4) * 0.8;
        bobber = { x: this.tip.x + 5 + Math.sin(now * 1.6) * 1.5, y: this.tip.y + 40 };
        bobScale = 1;
        sag = 2;
        break;
      }
      case 'AIMING': {
        const tg = aimToWater(s.aim, s.reachM);
        this.target = tg;
        rodAngle = ROD_REST - 6 + s.aim.x * 5;
        bobber = { x: this.tip.x + 5, y: this.tip.y + 40 };
        bobScale = 1;
        sag = 2;
        this.drawAim(tg, now);
        break;
      }
      case 'CASTING': {
        const p = s.castProgress;
        // rod: back-swing, forward flick, follow-through
        rodAngle = p < 0.22 ? lerp(ROD_REST, 8, p / 0.22) : p < 0.4 ? lerp(8, 82, (p - 0.22) / 0.18) : lerp(82, ROD_REST - 4, (p - 0.4) / 0.6);
        bend = p > 0.22 && p < 0.5 ? 26 * Math.sin(((p - 0.22) / 0.28) * Math.PI) : 0;
        const fly = clamp((p - 0.3) / 0.7, 0, 1);
        const e = 1 - (1 - fly) * (1 - fly);
        const from: Pt = fly <= 0 ? { x: this.tip.x + 5, y: this.tip.y + 40 } : this.tip;
        bobber = { x: lerp(from.x, this.target.x, e), y: lerp(from.y, this.target.y, e) - Math.sin(e * Math.PI) * (50 + 60 * s.aim.power) };
        bobScale = lerp(1, this.target.scale, e);
        sag = 2 + 10 * (1 - e);
        break;
      }
      case 'WAITING_FOR_BITE': {
        rodAngle = ROD_REST - 6;
        const tw = this.hintT >= 0 ? Math.sin((this.hintT / 0.5) * Math.PI * 3) * (1 - this.hintT / 0.5) * 4 : 0;
        dip = Math.max(0, tw);
        bobber = { x: this.target.x + Math.sin(now * 0.9) * 0.8, y: this.target.y + Math.sin(now * 1.7) * 0.6 };
        bobScale = this.target.scale;
        sag = 12 + Math.sin(now * 0.8) * 1.5;
        this.rippleTimer -= dt;
        if (this.rippleTimer <= 0) {
          this.rippleTimer = 2.2 + Math.random() * 1.6;
          this.ripple(this.target.x, this.target.y + 2, this.target.scale * 0.55);
        }
        break;
      }
      case 'BITE_DETECTED': {
        const q = clamp(t / 0.15, 0, 1);
        dip = 8 * q + Math.sin(t * 22) * 1.2;
        rodAngle = ROD_REST - 10 + Math.sin(t * 30) * 1.2;
        bend = 14 * q;
        bobber = { x: this.target.x + Math.sin(t * 28) * 1.2, y: this.target.y };
        bobScale = this.target.scale;
        sag = 5;
        lineColor = 0xffe27a;
        this.rippleTimer -= dt;
        if (this.rippleTimer <= 0) {
          this.rippleTimer = 0.35;
          this.ripple(this.target.x, this.target.y + 2, this.target.scale * 0.8);
        }
        break;
      }
      case 'HOOKING': {
        const q = clamp(t / 0.18, 0, 1);
        rodAngle = lerp(ROD_REST - 10, 8, q) + (t > 0.18 ? (t - 0.18) * 70 : 0);
        bend = 28 * Math.sin(clamp(t / 0.5, 0, 1) * Math.PI);
        bobber = { x: this.target.x, y: this.target.y };
        bobScale = this.target.scale;
        dip = 9;
        sag = 0;
        lineColor = 0xffffff;
        fishVisible = true;
        this.fishPos = this.fishWorldPos(s);
        this.fishAlpha = lerp(this.fishAlpha, 0.9, 0.2);
        break;
      }
      case 'FISH_FIGHT': {
        this.fishLateral = clamp(this.fishLateral + s.fishPull * 0.9 * dt - this.fishLateral * 0.35 * dt, -1, 1);
        this.fishPos = this.fishWorldPos(s);
        fishVisible = true;
        const k = s.tension / 100;
        const danger = s.tensionZone === 'DANGER' ? 1 : s.tensionZone === 'WARNING' ? 0.5 : 0;
        rodAngle = ROD_REST + s.fishPull * 14 - 4 + Math.sin(now * 40) * danger * 1.2;
        bend = 6 + k * 38 + Math.sin(now * 34) * danger * 3;
        bobber = { x: this.fishPos.x, y: this.fishPos.y - 4 };
        bobScale = clamp(lerp(0.62, 1, (this.fishPos.y - WATER_TOP) / (WATER_BOTTOM - WATER_TOP)), 0.6, 1);
        dip = 10;
        sag = lerp(26, 0, clamp((s.tension - 10) / 55, 0, 1));
        lineColor = s.tensionZone === 'DANGER' ? 0xff5a4e : s.tensionZone === 'WARNING' ? 0xffc34a : s.tensionZone === 'SLACK' ? 0xdfe8f2 : 0xffffff;
        if (s.reeling) {
          this.app.audio.play('reelTick');
          this.rippleTimer -= dt;
          if (this.rippleTimer <= 0) {
            this.rippleTimer = 0.28;
            this.ripple(this.fishPos.x, this.fishPos.y - 2, bobScale * 0.6);
          }
        }
        if (s.fishPhase === 'TELEGRAPH') this.fishPos.x += Math.sin(now * 60) * 1.2;
        break;
      }
      case 'CAUGHT': {
        const p = clamp(t / 0.7, 0, 1);
        // sway in whole pixels only (no rotation) so the sprite is never re-sampled
        const lift: Pt = { x: Math.round(this.tip.x + 14 + Math.sin(now * 2.2) * 3), y: Math.round(this.tip.y + 38) };
        const e = 1 - (1 - p) * (1 - p);
        const from = this.fishPos;
        this.fishPos = p < 1 ? { x: lerp(from.x, lift.x, 0.18 + e * 0.15), y: lerp(from.y, lift.y, 0.18 + e * 0.15) - Math.sin(p * Math.PI) * 2 } : lift;
        fishVisible = true;
        this.fishAlpha = lerp(this.fishAlpha, 1, 0.15);
        rodAngle = ROD_REST - 14 + Math.sin(p * Math.PI) * 6;
        bend = 24 * (1 - p);
        bobber = { x: this.fishPos.x, y: this.fishPos.y - 6 };
        bobScale = 1;
        dip = 16; // hidden – the fish is the thing on the line
        sag = 2;
        break;
      }
      case 'FISH_ESCAPED': {
        rodAngle = ROD_REST - 8 + Math.max(0, 1 - t * 3) * 10;
        bend = Math.max(0, 14 - t * 40);
        const away = clamp(t / 0.8, 0, 1);
        if (this.escapeFrom.x !== 0) {
          this.fishPos = { x: this.escapeFrom.x + (this.escapeFrom.x > 280 ? 1 : -1) * away * 40, y: this.escapeFrom.y - away * 10 };
          fishVisible = this.fishAlpha > 0.02 && s.escapeReason !== 'EARLY_HOOK' && s.escapeReason !== 'MISSED_HOOK';
          this.fishAlpha = Math.max(0, this.fishAlpha - dt * 1.4);
        }
        const ret = clamp(t / 0.6, 0, 1);
        const home: Pt = { x: this.tip.x + 5, y: this.tip.y + 40 };
        if (s.escapeReason === 'LINE_BROKE') {
          dip = 16;
          bobber = home;
        } else {
          bobber = { x: lerp(this.target.x, home.x, ret), y: lerp(this.target.y, home.y, ret) - Math.sin(ret * Math.PI) * 24 };
          bobScale = lerp(this.target.scale, 1, ret);
          sag = 2 + 10 * (1 - ret);
        }
        break;
      }
    }

    if (s.state === 'IDLE' || s.state === 'AIMING') this.fishAlpha = 0;

    // ---- rod ----
    const jitter = this.shake > 0 ? Math.sin(now * 80) * this.shake * 1.1 : 0;
    this.rodAngle = rodAngle;
    this.rodBend = bend;
    const rod = this.computeRod(rodAngle, bend);
    this.tip = rod.tip;
    this.rodBase.setRotation(rodAngle * DEG).setPosition(ROD_BASE.x + jitter, ROD_BASE.y);
    this.rodTip.setPosition(rod.joint.x + jitter, rod.joint.y).setRotation((rodAngle + bend) * DEG);

    // ---- bobber (cropped at the waterline when it dips) ----
    this.bobberPos = bobber;
    this.bobberScale = bobScale;
    const sunk = clamp(dip, 0, 16);
    const showBobber = !(s.state === 'CAUGHT') && !(s.state === 'FISH_ESCAPED' && s.escapeReason === 'LINE_BROKE');
    this.bobber.setVisible(showBobber && sunk < 11).setScale(bobScale);
    this.bobber.setPosition(Math.round(bobber.x), Math.round(bobber.y + sunk * bobScale));
    this.bobber.setCrop(0, 0, 11, Math.max(1, 11 - sunk));

    // ---- fish ----
    this.fish.setVisible(fishVisible && this.fishAlpha > 0.02);
    if (fishVisible) {
      const caught = s.state === 'CAUGHT';
      // quantised scale: a continuously changing scale re-samples the pixel art every frame
      const k = s.species.sizeScale / 0.75; // tilapia = 1
      const base = caught ? s.species.sizeScale : Math.round(lerp(0.42, 0.78, clamp((this.fishPos.y - WATER_TOP) / (WATER_BOTTOM - WATER_TOP), 0, 1)) * k * 20) / 20;
      this.fishScale = base;
      const heading = s.fishPull;
      if (Math.abs(heading) > 0.12) this.fishFlip = heading > 0 ? 1 : -1;
      const wiggle = caught ? 0 : Math.round(Math.sin(now * (s.fishPhase === 'BURST' ? 30 : 9)) * 1.2);
      this.fish.setPosition(Math.round(this.fishPos.x), Math.round(this.fishPos.y) + wiggle);
      this.fish.setScale(base * this.fishFlip, base);
      this.fish.setRotation(0); // never rotate pixel art: rotation resamples the sprite and looks jerky
      this.fish.setAlpha(caught ? 1 : this.fishAlpha);
      const ab = s.species.aberration;
      if (caught || ab) this.fish.clearTint();
      else this.fish.setTint(0xb9d8ff);
      if (ab) {
        // pulsing aura behind an aberrant fish (stepped alpha keeps it crisp)
        const pulse = 0.5 + 0.5 * Math.sin(now * 4);
        const w = 62 * base * 1.6;
        const h = 38 * base * 1.6;
        this.aura.fillStyle(ab.aura, 0.1 + 0.08 * pulse);
        this.aura.fillEllipse(Math.round(this.fishPos.x), Math.round(this.fishPos.y + wiggle), Math.round(w * 1.25), Math.round(h * 1.25));
        this.aura.fillStyle(ab.aura, 0.16 + 0.1 * pulse);
        this.aura.fillEllipse(Math.round(this.fishPos.x), Math.round(this.fishPos.y + wiggle), Math.round(w), Math.round(h));
      }
    }

    // ---- fishing line ----
    this.lineSag = sag;
    const showLine = !(s.state === 'FISH_ESCAPED' && s.escapeReason === 'LINE_BROKE');
    if (showLine) {
      const end: Pt = s.state === 'CAUGHT' ? { x: this.fishPos.x, y: this.fishPos.y - 14 } : { x: bobber.x, y: bobber.y - 10 * bobScale };
      this.drawLine(this.tip, end, sag, lineColor, s.tensionZone === 'DANGER' && s.state === 'FISH_FIGHT');
    }
    if (this.brokenLine && s.state === 'FISH_ESCAPED') {
      this.brokenLine.t += dt;
      const b = this.brokenLine;
      const mid: Pt = { x: lerp(b.a.x, b.b.x, 0.45), y: lerp(b.a.y, b.b.y, 0.45) };
      // two severed halves falling slack
      this.drawLine(this.tip, { x: mid.x - 6, y: mid.y + b.t * 60 }, 14, 0xff8a7a, false);
      this.drawLine({ x: mid.x + 6, y: mid.y + b.t * 40 }, { x: b.b.x + 10, y: b.b.y + b.t * 14 }, 8, 0xff8a7a, false);
    }
    if (this.lastState !== s.state) {
      this.lastState = s.state;
      if (s.state === 'IDLE') this.brokenLine = null;
    }
  }

  private drawAim(tg: Pt & { scale: number }, now: number): void {
    // subtle dotted trajectory + a pulsing target ring on the water
    const g = this.aimGfx;
    const from = { x: this.tip.x + 5, y: this.tip.y + 4 };
    const peak = 52 + (WATER_BOTTOM - tg.y) * 0.1;
    g.fillStyle(0xffffff, 0.65);
    for (let i = 1; i < 16; i++) {
      const u = i / 16;
      g.fillRect(Math.round(lerp(from.x, tg.x, u)), Math.round(lerp(from.y, tg.y, u) - Math.sin(u * Math.PI) * peak), 1, 1);
    }
    const pulse = 0.5 + 0.5 * Math.sin(now * 5);
    g.lineStyle(1, 0xffffff, 0.45 + 0.4 * pulse);
    g.strokeEllipse(Math.round(tg.x), Math.round(tg.y), 18 * tg.scale + 4 * pulse, 6 * tg.scale + 1.5 * pulse);
    g.fillStyle(0xff6a5a, 0.9);
    g.fillRect(Math.round(tg.x) - 1, Math.round(tg.y) - 1, 3, 2);
  }

  private drawLine(a: Pt, b: Pt, sag: number, color: number, vibrate: boolean): void {
    const g = this.line;
    g.lineStyle(1, color, 1);
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2 + sag;
    const n = 28;
    let px = Math.round(a.x);
    let py = Math.round(a.y);
    const now = this.time.now / 1000;
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const x = (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * cx + u * u * b.x;
      let y = (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * cy + u * u * b.y;
      if (vibrate) y += Math.sin(now * 70 + u * 20) * 0.8 * Math.sin(u * Math.PI);
      const rx = Math.round(x);
      const ry = Math.round(y);
      g.lineBetween(px, py, rx, ry);
      px = rx;
      py = ry;
    }
  }

  // ------------------------------------------------------------------ helpers
  private computeRod(angleDeg: number, bendDeg: number): { joint: Pt; tip: Pt } {
    const a = angleDeg * DEG;
    const joint = { x: ROD_BASE.x + Math.sin(a) * ROD_BASE_LEN, y: ROD_BASE.y - Math.cos(a) * ROD_BASE_LEN };
    const b = (angleDeg + bendDeg) * DEG;
    return { joint, tip: { x: joint.x + Math.sin(b) * ROD_TIP_LEN, y: joint.y - Math.cos(b) * ROD_TIP_LEN } };
  }

  /** where the fish is on the water: distance 0 = at the dock, 100 = out at the cast target */
  private fishWorldPos(s: SessionSnapshot): Pt {
    const t = clamp(s.fishDistance / 100, 0, 1);
    const p = { x: lerp(NEAR.x, this.target.x, t), y: lerp(NEAR.y, this.target.y, t) };
    const vx = this.target.x - NEAR.x;
    const vy = this.target.y - NEAR.y;
    const len = Math.hypot(vx, vy) || 1;
    const px = -vy / len;
    const py = vx / len;
    const spread = 44 * (0.35 + 0.65 * t) * this.fishLateral;
    // keep the fish on the water
    return { x: clamp(p.x + px * spread * 0.5 + spread * 0.5, 40, GAME_W - 20), y: clamp(p.y + py * spread * 0.2, WATER_TOP, WATER_BOTTOM + 8) };
  }

  private ripple(x: number, y: number, scale = 1): void {
    const r = this.add.sprite(Math.round(x), Math.round(y), 'ripple').setDepth(7).setScale(scale).setAlpha(0.95);
    r.play('ripple');
    r.once('animationcomplete', () => r.destroy());
  }

  private splash(x: number, y: number, scale = 1): void {
    const sp = this.add.sprite(Math.round(x), Math.round(y), 'splash').setOrigin(0.5, 0.9).setDepth(12).setScale(scale);
    sp.play('splash');
    sp.once('animationcomplete', () => sp.destroy());
    this.ripple(x, y + 2, scale);
  }

  private flashScreen(a: number): void {
    this.flash.setAlpha(a);
    this.tweens.add({ targets: this.flash, alpha: 0, duration: 260 });
  }

  /** debug: current visual rod tip etc. */
  debugInfo(): Record<string, unknown> {
    return { tip: this.tip, target: this.target, fishPos: this.fishPos, rodAngle: this.rodAngle, bend: this.rodBend, lateral: this.fishLateral };
  }
}
