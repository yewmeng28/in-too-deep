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

/**
 * Home base: the animated pixel harbour. Tap the boat / the signpost to choose where to fish; the
 * four shop buildings are placeholders for later phases ("coming soon").
 */
export class HarbourScene extends Phaser.Scene {
  private hover!: Phaser.GameObjects.Graphics;
  private arrow!: Phaser.GameObjects.Graphics;
  private hoverSpot: HarbourSpot | null = null;
  private flashSpot: { id: HarbourSpot; t: number } | null = null;

  constructor(private readonly app: GameApp) {
    super('HarbourScene');
  }

  preload(): void {
    if (!this.textures.exists('harbour')) {
      this.load.spritesheet('harbour', harbourAsset('harbour-anim.png'), { frameWidth: HARBOUR_SHEET_W, frameHeight: HARBOUR_H });
    }
  }

  create(): void {
    const cam = this.cameras.main;
    cam.setBackgroundColor(HARBOUR_BG);
    const fit = (): void => {
      // full-bleed canvas: the core 320x180 area always fits, and a wider screen reveals the extra art on both sides
      cam.setZoom(fitZoom(this.scale.width, this.scale.height, HARBOUR_W, HARBOUR_H));
      cam.centerOn(HARBOUR_W / 2, HARBOUR_H / 2);
    };
    fit();
    this.scale.on('resize', fit);
    this.events.once('shutdown', () => this.scale.off('resize', fit));
    cam.fadeIn(300, 0, 0, 0);

    if (!this.anims.exists('harbour-loop')) {
      this.anims.create({ key: 'harbour-loop', frames: this.anims.generateFrameNumbers('harbour', { start: 0, end: 15 }), frameRate: 8, repeat: -1 });
    }
    this.add.sprite(-HARBOUR_PAD, 0, 'harbour').setOrigin(0).setDepth(0).play('harbour-loop');
    this.hover = this.add.graphics().setDepth(5);
    this.arrow = this.add.graphics().setDepth(6);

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

  update(time: number, deltaMs: number): void {
    this.app.idleFrame();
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

    // bobbing "go here" arrow above the boat (pixel shape, 2px bob)
    const a = this.arrow;
    a.clear();
    if (!this.app.ui.blocking) {
      const bob = Math.round(Math.sin(time / 260) * 2);
      const cx = 275;
      const y = 38 + bob;
      a.fillStyle(0x3c2220, 1);
      for (let i = 0; i < 5; i++) a.fillRect(cx - 5 + i, y + i, 11 - i * 2, 1);
      a.fillStyle(0xffd24a, 1);
      for (let i = 0; i < 4; i++) a.fillRect(cx - 4 + i, y + i, 9 - i * 2, 1);
    }
  }
}
