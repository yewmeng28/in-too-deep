import Phaser from 'phaser';
import { harbourAsset } from '../assets';
import { fitZoom, HARBOUR_BG, HARBOUR_H, HARBOUR_PAD, HARBOUR_SHEET_W, HARBOUR_W } from '../config';
import type { GameApp } from '../GameApp';

export type HarbourSpot = 'fishMarket' | 'gearShop' | 'boatWorkshop' | 'research' | 'boat' | 'sign';

/** Hotspots in harbour-art pixels (320x180). The art is the pixel harbour from tools/harbour. */
const SPOTS: { id: HarbourSpot; x: number; y: number; w: number; h: number }[] = [
  { id: 'fishMarket', x: 2, y: 46, w: 74, h: 84 },
  { id: 'gearShop', x: 77, y: 76, w: 40, h: 54 },
  { id: 'boatWorkshop', x: 118, y: 64, w: 76, h: 66 },
  { id: 'research', x: 172, y: 86, w: 32, h: 44 },
  { id: 'boat', x: 232, y: 56, w: 84, h: 80 },
  { id: 'sign', x: 286, y: 146, w: 34, h: 34 },
];

/** Signs over the buildings: real buttons (see FishingUI.setHarbourLabels) that open the shop, like tapping the building itself. x / y are harbour-art pixels (the top-centre of the sign). */
const INTRO_ZOOM = 1.14;
const LABELS: { spot: HarbourSpot; x: number; y: number; icon: string; name: string; sub: string }[] = [
  { spot: 'fishMarket', x: 39, y: 24, icon: '🐟', name: 'FISH MARKET', sub: 'Sell fish for coins' },
  { spot: 'gearShop', x: 97, y: 58, icon: '🎣', name: 'GEAR SHOP', sub: 'Buy better rods' },
  { spot: 'boatWorkshop', x: 143, y: 34, icon: '⛵', name: 'BOAT WORKSHOP', sub: 'Boats & fish hold' },
  { spot: 'research', x: 188, y: 70, icon: '🔬', name: 'RESEARCH', sub: 'Learn new skills' },
  { spot: 'boat', x: 274, y: 30, icon: '⚓', name: 'SET SAIL', sub: 'Pick a fishing spot' },
];

/**
 * Home base: the animated pixel harbour. Tap the boat / the signpost to choose where to fish; the
 * four shop buildings are placeholders for later phases ("coming soon").
 */
export class HarbourScene extends Phaser.Scene {
  private hover!: Phaser.GameObjects.Graphics;
  private hoverSpot: HarbourSpot | null = null;
  /** extra zoom while the title screen is up; 1 = the normal fit */
  private intro = 1;
  private refit: () => void = () => {};
  private cloudsFar!: Phaser.GameObjects.TileSprite;
  private cloudsNear!: Phaser.GameObjects.TileSprite;
  private flashSpot: { id: HarbourSpot; t: number } | null = null;

  constructor(private readonly app: GameApp) {
    super('HarbourScene');
  }

  preload(): void {
    for (const k of ['sky', 'clouds-far', 'clouds-near']) {
      if (!this.textures.exists(`harbour-${k}`)) this.load.image(`harbour-${k}`, harbourAsset(`harbour-${k}.png`));
    }
    if (!this.textures.exists('harbour')) {
      this.load.spritesheet('harbour', harbourAsset('harbour-anim.png'), { frameWidth: HARBOUR_SHEET_W, frameHeight: HARBOUR_H });
    }
  }

  create(): void {
    const cam = this.cameras.main;
    cam.setBackgroundColor(HARBOUR_BG);
    this.intro = this.app.started ? 1 : INTRO_ZOOM; // behind the title screen the harbour waits slightly zoomed in
    const fit = (): void => {
      // full-bleed canvas: the core 320x180 area always fits, and a wider screen reveals the extra art on both sides
      cam.setZoom(fitZoom(this.scale.width, this.scale.height, HARBOUR_W, HARBOUR_H) * this.intro);
      cam.centerOn(HARBOUR_W / 2, HARBOUR_H / 2);
      this.placeLabels(cam.zoom / this.intro);
    };
    this.refit = fit;
    fit();
    this.scale.on('resize', fit);
    this.events.once('shutdown', () => this.scale.off('resize', fit));
    cam.fadeIn(300, 0, 0, 0);

    if (!this.anims.exists('harbour-loop')) {
      this.anims.create({ key: 'harbour-loop', frames: this.anims.generateFrameNumbers('harbour', { start: 0, end: 15 }), frameRate: 8, repeat: -1 });
    }
    // sky and two cloud layers sit behind the (sky-keyed) harbour frames; the clouds drift endlessly across the sky
    const skyH = this.textures.get('harbour-sky').getSourceImage().height;
    this.add.image(-HARBOUR_PAD, 0, 'harbour-sky').setOrigin(0).setDepth(-3);
    this.cloudsFar = this.add.tileSprite(-HARBOUR_PAD, 0, HARBOUR_SHEET_W, skyH, 'harbour-clouds-far').setOrigin(0).setDepth(-2);
    this.cloudsNear = this.add.tileSprite(-HARBOUR_PAD, 0, HARBOUR_SHEET_W, skyH, 'harbour-clouds-near').setOrigin(0).setDepth(-1);
    this.add.sprite(-HARBOUR_PAD, 0, 'harbour').setOrigin(0).setDepth(0).play('harbour-loop');
    this.hover = this.add.graphics().setDepth(5);

    for (const s of SPOTS) {
      const z = this.add.zone(s.x, s.y, s.w, s.h).setOrigin(0).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => (this.hoverSpot = s.id));
      z.on('pointerout', () => this.hoverSpot === s.id && (this.hoverSpot = null));
      z.on('pointerdown', () => {
        this.flashSpot = { id: s.id, t: 0 };
        this.app.audio.unlock();
        this.app.audio.play('click');
        this.app.ui.harbourTap(s.id);
      });
    }
    this.app.attachScene(this);
  }

  /** Called when the player presses play: ease the camera out to the normal view as the title screen fades away. */
  playIntro(): void {
    this.tweens.addCounter({
      from: this.intro,
      to: 1,
      duration: 1100,
      ease: 'Cubic.easeOut',
      onUpdate: (t) => {
        this.intro = t.getValue() ?? 1;
        this.refit();
      },
      onComplete: () => {
        this.intro = 1;
        this.refit();
      },
    });
  }

  /** Project the signs to screen pixels (the camera is centred on the middle of the art) and let the page draw them crisply. */
  private placeLabels(zoom: number): void {
    const cx = this.scale.width / 2;
    const cy = this.scale.height / 2;
    this.app.ui.setHarbourLabels(
      LABELS.map((l) => ({ ...l, x: cx + (l.x - HARBOUR_W / 2) * zoom, y: cy + (l.y - HARBOUR_H / 2) * zoom })),
      zoom,
    );
  }

  update(time: number, deltaMs: number): void {
    this.app.idleFrame();
    // whole-pixel scroll (a full 400 px loop every ~2 min / ~1 min) so the pixels never shimmer
    this.cloudsFar.tilePositionX = -Math.floor(time / 1000 * 3);
    this.cloudsNear.tilePositionX = -Math.floor(time / 1000 * 6);
    const h = this.hover;
    h.clear();
    const show = this.flashSpot?.id ?? this.hoverSpot;
    if (show && !this.app.ui.blocking) {
      const s = SPOTS.find((x) => x.id === show)!;
      const interactive = show === 'boat' || show === 'sign';
      h.fillStyle(interactive ? 0xffe27a : 0xffffff, this.flashSpot ? 0.28 : 0.14);
      h.fillRect(s.x, s.y, s.w, s.h);
      h.lineStyle(1, interactive ? 0xffe27a : 0xffffff, 0.6);
      h.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
    }
    if (this.flashSpot) {
      this.flashSpot.t += deltaMs / 1000;
      if (this.flashSpot.t > 0.18) this.flashSpot = null;
    }
  }
}
