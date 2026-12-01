import type { EscapeReason, FishingState } from '../core/fishingTypes';
import type { SessionSnapshot } from '../core/FishingSession';
import type { GameApp } from '../GameApp';
import type { MotionStatus } from '../input/MotionController';
import type { TouchButton } from '../input/TouchController';
import { AccountUI } from './AccountUI';
import { CalibrationUI } from './CalibrationUI';

import { aberrantSpriteUrl, fishAnimUrl, gillAnchor, harbourAsset, scenePreviewUrl, spriteUrlFromKey } from '../assets';
import { ABERRATIONS, aberrationKey } from '../core/aberrations';
import { describeFish, swimLane, tipsBreakdown, tipsPerMinute, TIPS_CAP_MIN } from '../core/aquarium';
import { courierPayout } from '../core/research';
import { bounds, fits, occupied, rotate } from '../core/hull';
import { BOATS, GEAR, HOLDS, requirementText, type HoldItem } from '../core/progression';
import { effectText, nextCost, TECHNIQUES } from '../core/research';
import { habitatsOf, LOCATIONS, rarityOf, STAGE_LABEL, type LocationDef } from '../core/locations';
import { ALL_SPECIES, SPECIES } from '../core/fishData';
import type { HarbourSpot } from '../scenes/HarbourScene';

/** The pixel-art coin shown wherever money is (the coin emoji renders like a pale moon on some phones). */
const COIN = `<img class="coin" src="${harbourAsset('coin.png')}" alt="coins" />`;

const SPOT_NAMES: Partial<Record<HarbourSpot, string>> = {
  fishMarket: 'Fish Market',
  gearShop: 'Gear Shop',
  boatWorkshop: 'Boat Workshop',
  research: 'Research Journal',
};

const STATUS: Record<FishingState, [string, string]> = {
  IDLE: ['Ready to fish', 'Tilt to aim · flick back-then-forward or press CAST'],
  AIMING: ['Aiming', 'Tilt left/right to aim, forward/back for distance, then CAST'],
  CASTING: ['Casting…', ''],
  WAITING_FOR_BITE: ['Waiting for a bite…', 'Watch the bobber'],
  BITE_DETECTED: ['BITE!', 'Hook it now!'],
  HOOKING: ['Setting the hook…', ''],
  FISH_FIGHT: ['Fish on!', 'Tilt AGAINST the pull · hold REEL · let go when the line glows red'],
  CAUGHT: ['Caught!', ''],
  FISH_ESCAPED: ['It got away', ''],
};

const ESCAPE_TEXT: Record<EscapeReason, string> = {
  EARLY_HOOK: 'Too early — you yanked before the fish had taken the bait.',
  MISSED_HOOK: 'Too slow — the fish spat the bait. Hook when the bobber dives!',
  LINE_BROKE: 'The line snapped! Release REEL when tension turns red.',
  FISH_GOT_AWAY: 'The fish ran off with the line. Reel steadily and counter its pulls.',
  TOO_SLOW: 'The fish shook the hook while you took your time.',
};

const $ = <T extends HTMLElement>(root: ParentNode, id: string): T => {
  const el = root.querySelector(`[data-id="${id}"]`);
  if (!el) throw new Error(`UI element ${id} missing`);
  return el as T;
};

/** DOM overlay: HUD, touch controls, prompts, result card, menus. Reads snapshots, never mutates game logic. */
export class FishingUI {
  private el!: HTMLElement;
  private cal: CalibrationUI;
  readonly account: AccountUI;
  private last: Record<string, string> = {};
  private modal = 0;
  private toastTimer = 0;
  private portraitMq = window.matchMedia('(orientation: portrait)');
  private snap: SessionSnapshot | null = null;

  constructor(
    private readonly app: GameApp,
    private readonly root: HTMLElement,
  ) {
    this.build();
    this.cal = new CalibrationUI(app, this.el);
    this.account = new AccountUI(app.cloud, this.el, () => this.refreshCloudChip());
    this.bind();
  }

  /** true while a full-screen overlay should pause the game */
  get blocking(): boolean {
    return this.modal > 0 || this.cal.open || this.account.isOpen;
  }

  isPortrait(): boolean {
    return window.innerHeight > window.innerWidth;
  }

  // ------------------------------------------------------------------ build
  private build(): void {
    const el = document.createElement('div');
    el.id = 'ui';
    el.innerHTML = `
      <div class="top-bar">
        <div class="status"><b data-id="status">Ready</b><span data-id="hint"></span></div>
        <div class="top-right">
          <span class="chip coins hidden" data-id="coinChip"></span>
          <span class="chip gear hidden" data-id="gearChip"></span>
          <span class="chip rp hidden" data-id="rpChip"></span>
          <span class="chip loc hidden" data-id="locChip"></span>
          <span class="chip" data-id="motionChip">TOUCH</span>
          <button class="icon hidden" data-id="btnHull" aria-label="Hull storage">🎒</button>
          <button class="icon hidden" data-id="btnHarbour" aria-label="Back to harbour">⚓</button>
          <button class="icon" data-id="btnSettings" aria-label="Settings">⚙</button>
          <button class="icon" data-id="btnPause" aria-label="Pause">❚❚</button>
        </div>
      </div>

      <div class="pull hidden" data-id="pull">
        <div class="hud" data-id="hud">
          <div class="gauge"><label>TENSION</label><div class="bar tension"><i class="fill" data-id="gTension"></i><i class="needle" data-id="nTension"></i></div></div>
          <div class="gauge"><label>STAMINA</label><div class="bar stamina"><i class="fill" data-id="gStamina"></i></div></div>
          <div class="gauge"><label data-id="lDistance">DISTANCE</label><div class="bar distance"><i class="fill" data-id="gDistance"></i></div></div>
        </div>
        <div class="pull-track"><i class="pull-fish" data-id="pullFish"></i><i class="pull-you" data-id="pullYou"></i></div>
        <div class="pull-tip" data-id="pullTip">Tilt AGAINST the fish</div>
      </div>

      <div class="prompt hidden" data-id="prompt"><div class="big" data-id="promptText">HOOK!</div><div class="window"><i data-id="promptBar"></i></div></div>
      <div class="banner hidden" data-id="banner"></div>

      <div class="controls left" data-id="cl">
        <button class="pad up hidden" data-hold="up" aria-label="Farther">▲</button>
        <div class="row">
          <button class="pad" data-hold="left" aria-label="Left">◀</button>
          <button class="pad" data-hold="right" aria-label="Right">▶</button>
        </div>
        <button class="pad down hidden" data-hold="down" aria-label="Nearer">▼</button>
      </div>

      <div class="controls right" data-id="cr">
        <button class="main" data-id="main">CAST</button>
      </div>

      <div class="result hidden" data-id="result">
        <div class="card" data-id="card">
          <h2 data-id="resTitle"></h2>
          <img data-id="resImg" class="fish-img hidden" alt="" />
          <div class="badge hidden" data-id="resNew">★ NEW DISCOVERY</div>
          <div class="res-name" data-id="resName"></div>
          <div class="res-trait hidden" data-id="resTrait"></div>
          <div class="res-line" data-id="resLine"></div>
          <div class="res-small" data-id="resSmall"></div>
          <button class="btn primary big" data-id="again">FISH AGAIN</button>
          <div class="row tight res-actions">
            <button class="btn" data-id="resInfo">📖 INFO</button>
            <button class="btn" data-id="resKeep">📦 TO AQUARIUM</button>
            <button class="btn" data-id="resSell">📦 SELL</button>
            <button class="btn" data-id="resHull">🎒 HULL</button>
            <button class="btn" data-id="resHarbour">⚓ HARBOUR</button>
          </div>
          <div class="res-note" data-id="resNote"></div>
        </div>
      </div>

      <div class="hlabels hidden" data-id="hlabels"></div>

      <div class="harbour-bar hidden" data-id="harbourBar">
        <button class="hold" data-id="hold" aria-label="Open the hull storage"></button>
        <div class="row tight">
          <button class="btn primary big" data-id="sail">⚓ SET SAIL</button>
          <button class="btn big" data-id="openLog">📖 COLLECTION <b data-id="logCount"></b></button>
          <button class="btn big" data-id="openTank">🐠 AQUARIUM <b data-id="tankCount"></b></button>
        </div>
      </div>

      <div class="overlay hidden bg-collection" data-id="logOv">
        <div class="panel wide"><h2>Collection <span class="small" data-id="logSummary"></span></h2>
          <div class="row tight tabs">
            <button class="btn tab on" data-tab="fish">🐟 FISH</button>
            <button class="btn tab" data-tab="aberr">☠ ABERRATIONS</button>
          </div>
          <div class="fish-detail hidden" data-id="fishDetail"></div>
          <div class="log-grid fish-grid" data-id="fishGrid"></div>
          <p class="small hidden" data-id="abHint">Catch each strange sub-species to fill in its entry. They turn up more often in dark, deep water.</p>
          <div class="log-grid hidden" data-id="logGrid"></div>
          <button class="btn" data-id="logClose">BACK</button>
        </div>
      </div>

      <div class="overlay hidden bg-market" data-id="marketOv">
        <div class="panel wide"><h2>Fish Market <span class="small" data-id="marketCoins"></span></h2>
          <p class="small">Sell your catch for coins, then spend them at the Gear Shop.</p>
          <div class="hold-list" data-id="holdList"></div>
          <div class="row"><b data-id="marketTotal"></b></div>
          <div class="row">
            <button class="btn primary big" data-id="sellAll">SELL ALL</button>
            <button class="btn big" data-id="marketClose">BACK</button>
          </div>
        </div>
      </div>

      <div class="overlay hidden bg-gear" data-id="gearOv">
        <div class="panel wide"><h2>Gear Shop <span class="small" data-id="gearCoins"></span></h2>
          <p class="small">A better rod reels faster and strains the line less. Higher-level rods also open up harder fishing spots.</p>
          <div class="gear-list" data-id="gearList"></div>
          <div class="row">
            <button class="btn primary big" data-id="gearBuy">BUY</button>
            <button class="btn big" data-id="gearClose">BACK</button>
          </div>
        </div>
      </div>

      <div class="overlay hidden bg-boat" data-id="boatOv">
        <div class="panel wide"><h2>Boat Workshop <span class="small" data-id="boatCoins"></span></h2>
          <p class="small">A better boat reaches farther waters (the late game needs the right boat and the fish) and sails home faster with a heavy catch. A bigger hull gives you more storage slots to fit your catch into.</p>
          <div class="row tight tabs">
            <button class="btn tab on" data-wtab="boat">⛵ BOAT</button>
            <button class="btn tab" data-wtab="hold">🎒 HULL STORAGE</button>
          </div>
          <div class="gear-list" data-id="boatList"></div>
          <div class="row">
            <button class="btn primary big" data-id="boatBuy">BUY</button>
            <button class="btn big" data-id="boatClose">BACK</button>
          </div>
        </div>
      </div>

      <div class="overlay hidden bg-research" data-id="researchOv">
        <div class="panel wide"><h2>Research Journal <span class="small" data-id="rpBalance"></span></h2>
          <p class="small">Landing fish earns research points – more for harder fish, a first-ever species and new aberrations. Spend them on permanent techniques.</p>
          <div class="tech-list" data-id="techList"></div>
          <button class="btn big" data-id="researchClose">BACK</button>
        </div>
      </div>

      <div class="tankscr hidden lvl-1" data-id="tankScr">
        <div class="tank-light"></div>
        <div class="tank-bubbles" data-id="tankBubbles"></div>
        <div class="tank-fishes" data-id="tankFishes"></div>
        <div class="tank-gbubs" data-id="tankGBubs"></div>
        <div class="tankbar">
          <button class="btn" data-id="tankBack">◀ HARBOUR</button>
          <div class="tank-title" data-id="tankTitle"></div>
          <div class="tankbar-r">
            <button class="btn good hidden" data-id="tankCollect"></button>
            <button class="btn primary" data-id="tankManage">🐠 MANAGE &amp; UPGRADE</button>
          </div>
        </div>
        <div class="tankinfo hidden" data-id="tankInfo"></div>
        <div class="tank-empty-full hidden" data-id="tankEmpty"><b>Your aquarium is empty</b><span>Tap 🐠 KEEP IN TANK after a catch, or add fish from your hold.</span></div>
      </div>

      <div class="overlay hidden bg-boat" data-id="hullOv">
        <div class="panel wide"><h2>Hull storage <span class="small" data-id="hullSummary"></span></h2>
          <div class="hull-layout">
            <div class="hull-board"><div class="hull-grid" data-id="hullGrid"></div></div>
            <div class="hull-side">
              <div class="hull-deck" data-id="hullDeck"></div>
              <div class="hull-info" data-id="hullInfo"></div>
              <div class="hull-actions">
                <button class="btn" data-id="hullRotate">⟳ TURN</button>
                <button class="btn" data-id="hullPack">✨ AUTO-PACK</button>
                <button class="btn" data-id="hullSell">SELL</button>
                <button class="btn" data-id="hullKeep">🐠 TANK</button>
                <button class="btn" data-id="hullDrop">LET GO</button>
              </div>
            </div>
          </div>
          <div class="row"><button class="btn primary big" data-id="hullClose">DONE</button></div>
        </div>
      </div>

      <div class="voyage hidden" data-id="voyageOv">
        <div class="v-sky"></div>
        <div class="v-clouds far"></div>
        <div class="v-clouds near"></div>
        <img class="v-shore" src="${harbourAsset('voyage-shore.png')}" alt="" />
        <div class="v-wave w1"></div>
        <div class="v-wave w2"></div>
        <div class="v-boatwrap" data-id="voyageBoat"><img class="v-boat" src="${harbourAsset('voyage-boat.png')}" alt="" /><div class="v-wake"></div></div>
        <div class="v-wave w3"></div>
        <div class="voyage-panel">
          <h2>Sailing home…</h2>
          <p data-id="voyageText"></p>
          <div class="vbar"><i data-id="voyageBar"></i></div>
          <p class="small">A lighter hull, a faster boat or the Tailwind research shortens the trip.</p>
          <button class="btn" data-id="voyageBack">TURN BACK</button>
        </div>
      </div>

      <div class="overlay hidden bg-aquarium" data-id="tankOv">
        <div class="panel wide"><h2>Manage the aquarium <span class="small" data-id="tankSummary"></span></h2>
          <p class="small" data-id="tankHint"></p>
          <div class="row tight tabs">
            <button class="btn tab on" data-ttab="hold">➕ FROM YOUR HOLD</button>
            <button class="btn tab" data-ttab="tank">🐠 IN THE TANK</button>
          </div>
          <div class="tank-list" data-id="tankList"></div>
          <div class="row">
            <button class="btn primary big" data-id="tankBuy">UPGRADE</button>
            <button class="btn big" data-id="tankClose">DONE</button>
          </div>
        </div>
      </div>

      <div class="overlay hidden bg-chart" data-id="destOv">
        <div class="panel wide"><h2>Where to?</h2>
          <div class="dest-grid" data-id="destGrid"></div>
          <button class="btn" data-id="destClose">BACK TO HARBOUR</button>
        </div>
      </div>

      <div class="overlay title" data-id="start">
        <div class="title-clouds"></div>
        <div class="title-wrap">
          <img class="title-logo" src="${harbourAsset('title-logo.png')}" alt="In Too Deep" />
          <p class="title-tag">a gyroscope fishing game</p>
          <div class="title-btns">
            <button class="btn primary big" data-id="startMotion">▶ PLAY WITH MOTION</button>
            <button class="btn big" data-id="startTouch">PLAY WITH TOUCH</button>
          </div>
          <p class="title-stats" data-id="titleStats"></p>
          <button class="btn title-account" data-id="titleAccount">☁ ACCOUNT &amp; SAVES <span data-id="titleCloud"></span></button>
          <p class="small title-keys">Keyboard: ←/→ (↑/↓) aim &amp; counter · Space cast / hook · hold E reel · C recalibrate · Esc pause</p>
        </div>
      </div>

      <div class="overlay hidden" data-id="pauseOv">
        <div class="panel"><h2>Paused</h2>
          <div class="col">
            <button class="btn primary big" data-id="resume">RESUME</button>
            <button class="btn" data-id="pauseCal">RECALIBRATE MOTION</button>
            <button class="btn" data-id="pauseSet">SETTINGS</button>
          </div></div>
      </div>

      <div class="overlay hidden" data-id="settingsOv">
        <div class="panel"><h2>Settings</h2>
          <label class="field">Motion sensitivity <b data-id="sensVal"></b>
            <input type="range" min="0.5" max="2" step="0.1" data-id="sens" /></label>
          <label class="check"><input type="checkbox" data-id="invH" /> Flip left / right</label>
          <label class="check"><input type="checkbox" data-id="invV" /> Flip forward / back</label>
          <label class="check"><input type="checkbox" data-id="sound" /> Sound</label>
          <div class="row">
            <button class="btn" data-id="setRecal">RECALIBRATE</button>
            <button class="btn" data-id="setMotion">ENABLE MOTION</button>
          </div>
          <button class="btn" data-id="setAccount">☁ ACCOUNT &amp; SAVES</button>
          <p class="small" data-id="setDbg"></p>
          <button class="btn primary" data-id="setClose">DONE</button>
        </div>
      </div>

      <div class="overlay rotate hidden" data-id="rotate"><div class="panel"><div class="phone">📱</div><h2>Rotate your phone</h2><p>In Too Deep is played in landscape only.<br>Turn off rotation lock if it will not turn.</p></div></div>
      <div class="toast hidden" data-id="toast"></div>
      <pre class="debug hidden" data-id="debug"></pre>`;
    this.root.appendChild(el);
    this.el = el;
  }

  private bind(): void {
    const app = this.app;
    const click = (id: string, fn: () => void): void => {
      $(this.el, id).addEventListener('click', (e) => {
        e.preventDefault();
        app.audio.unlock();
        fn();
      });
    };

    click('startMotion', () => {
      this.show('start', false);
      void app.startGame(true);
    });
    click('startTouch', () => {
      this.show('start', false);
      void app.startGame(false);
    });
    click('btnPause', () => (app.paused ? app.resume() : app.started && app.mode === 'fishing' && app.pause()));
    click('sail', () => this.openDestinations());
    click('destClose', () => this.closeDestinations());
    click('openLog', () => this.openLog());
    click('resInfo', () => {
      const c = app.session.lastCatch;
      if (c) this.openLog(c.aberration?.baseSpeciesId ?? c.speciesId);
    });
    click('resHarbour', () => app.returnToHarbour());
    click('resHull', () => this.openHull());
    click('btnHull', () => this.openHull());
    click('hold', () => this.openHull());
    click('hullClose', () => this.closeOv('hullOv'));
    click('voyageBack', () => this.closeOv('voyageOv'));
    click('hullRotate', () => this.hullTurn());
    click('hullPack', () => {
      if (app.progress.repackHull()) this.toast('Packed the hull as tightly as it goes.', 2000);
      else this.toast('Even a perfect packing would not fit everything.', 3000);
      this.afterHullChange();
    });
    click('hullSell', () => {
      const sel = this.hullSelected();
      if (!sel) return;
      if (app.mode === 'harbour') {
        const v = app.progress.sellItem(sel.id);
        app.audio.play('hookPerfect');
        this.toast(`Sold the ${sel.name} for ${v} coins.`, 2200);
      } else {
        const r = app.courierSend(sel.id, 'market');
        if (!r.ok) return void this.toast(r.reason, 3000);
        this.toast(`The courier sold the ${sel.name} for ${r.coins} coins.`, 2600);
        this.courierFly();
      }
      this.hullSel = null;
      this.afterHullChange();
    });
    click('hullKeep', () => {
      const sel = this.hullSelected();
      if (!sel) return;
      const r = app.mode === 'harbour' ? app.moveToTank(sel.id) : app.courierSend(sel.id, 'tank');
      if (r.ok) {
        this.toast(app.mode === 'harbour' ? `The ${sel.name} joins your aquarium! 🐠` : `The courier takes the ${sel.name} to your aquarium! 🐠`, 2400);
        if (app.mode !== 'harbour') this.courierFly();
        this.hullSel = null;
      } else this.toast(r.reason, 3200);
      this.afterHullChange();
    });
    click('hullDrop', () => {
      if (this.hullSel === 'deck' && app.progress.dropPending()) this.toast('You let it go.', 1800);
      this.hullSel = null;
      this.afterHullChange();
    });
    const grid = $(this.el, 'hullGrid');
    grid.addEventListener('pointerdown', (e) => this.hullPointer(e, false));
    grid.addEventListener('pointermove', (e) => this.hullPointer(e, false));
    grid.addEventListener('pointerleave', () => {
      if (this.hullPrev) {
        this.hullPrev = null;
        this.renderHull();
      }
    });
    grid.addEventListener('click', (e) => this.hullPointer(e, true));
    $(this.el, 'hullDeck').addEventListener('click', () => this.hullSelect('deck'));
    this.el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.addEventListener('click', () => this.setTab(b.dataset.tab === 'aberr' ? 'aberr' : 'fish')));
    $(this.el, 'fishGrid').addEventListener('click', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('[data-species]');
      if (card && !card.classList.contains('locked')) this.showDetail(card.dataset.species!);
    });
    $(this.el, 'fishDetail').addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-id="fdBack"]')) this.showDetail(null);
    });
    click('marketClose', () => this.closeOv('marketOv'));
    click('gearClose', () => this.closeOv('gearOv'));
    click('sellAll', () => {
      const earned = app.sellAll();
      if (earned > 0) this.toast(`Sold your catch for ${earned} coins!`, 2600);
      this.renderMarket();
      this.refreshHold();
    });
    click('gearBuy', () => {
      if (app.buyGear()) this.toast(`Bought the ${app.progress.gear.name}!`, 2800);
      this.renderGear();
      this.refreshHold();
    });
    click('openTank', () => this.openTank());
    click('titleAccount', () => this.account.open());
    click('setAccount', () => {
      this.show('settingsOv', false);
      this.account.open();
    });
    click('tankBack', () => this.closeOv('tankScr'));
    click('tankCollect', () => {
      const n = app.collectTips();
      if (n > 0) {
        this.toast(`Visitors tipped ${n} coins! 🎉`, 2600);
        this.burstCoins($(this.el, 'tankCollect'));
      }
      this.refreshTips();
      this.refreshHold();
    });
    click('tankManage', () => {
      this.renderTank();
      this.openOv('tankOv');
    });
    click('tankClose', () => {
      this.closeOv('tankOv');
      this.renderTankScreen();
    });
    $(this.el, 'tankFishes').addEventListener('click', (e) => {
      const f = (e.target as HTMLElement).closest<HTMLElement>('.tf');
      this.selectTankFish(f?.dataset.fid ?? null);
    });
    $(this.el, 'tankScr').addEventListener('click', (e) => {
      if (!(e.target as HTMLElement).closest('.tf, button')) this.selectTankFish(null);
    });
    click('resKeep', () => {
      const r = app.keepLastCatch();
      if (r.ok) {
        this.toast('The courier takes it to your aquarium! 🐠', 2400);
        this.courierFly();
      } else this.toast(r.reason, 3200);
      this.last = {};
    });
    click('resSell', () => {
      const item = app.lastCatchItem;
      if (!item) return;
      const r = app.courierSend(item.id, 'market');
      if (r.ok) {
        app.lastCatchSold = true;
        this.toast(`The courier sold it at the market for ${r.coins} coins.`, 2600);
        this.courierFly();
      } else this.toast(r.reason, 3200);
      this.afterHullChange();
    });
    click('tankBuy', () => {
      if (app.buyTank()) this.toast(`Bought the ${app.progress.tankSpec.name}!`, 2800);
      this.renderTank();
      this.renderTankScreen();
      this.refreshHold();
    });
    this.el.querySelectorAll<HTMLElement>('[data-ttab]').forEach((b) =>
      b.addEventListener('click', () => {
        this.ttab = b.dataset.ttab === 'tank' ? 'tank' : 'hold';
        this.renderTank();
      }),
    );
    $(this.el, 'tankList').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-add],[data-ret]');
      if (!b || b.disabled) return;
      const r = b.dataset.add ? app.moveToTank(b.dataset.add) : app.moveToHold(b.dataset.ret!);
      if (!r.ok) this.toast(r.reason, 3200);
      this.renderTank();
      this.renderTankScreen();
      this.refreshHold();
    });
    click('boatClose', () => this.closeOv('boatOv'));
    click('researchClose', () => this.closeOv('researchOv'));
    this.el.querySelectorAll<HTMLElement>('[data-wtab]').forEach((b) =>
      b.addEventListener('click', () => {
        this.wtab = b.dataset.wtab === 'hold' ? 'hold' : 'boat';
        this.renderWorkshop();
      }),
    );
    click('boatBuy', () => {
      if (this.wtab === 'boat') {
        if (app.buyBoat()) this.toast(`Bought the ${app.progress.boat.name}!`, 2800);
      } else if (app.buyHold()) this.toast(`Bought the ${app.progress.holdSpec.name}!`, 2800);
      this.renderWorkshop();
      this.refreshHold();
    });
    $(this.el, 'techList').addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-tech]');
      if (!b || b.disabled) return;
      const t = TECHNIQUES.find((x) => x.id === b.dataset.tech);
      if (t && app.buyTechnique(t.id)) this.toast(`Learned ${t.name} ${app.progress.techniqueLevel(t.id)}!`, 2400);
      this.renderResearch();
      this.refreshHold();
    });
    click('logClose', () => this.closeLog());
    click('btnHarbour', () => {
      if (app.session.state === 'IDLE' || app.session.state === 'AIMING' || app.session.state === 'WAITING_FOR_BITE') app.returnToHarbour();
    });
    click('resume', () => app.resume());
    click('pauseCal', () => {
      app.resume();
      app.recalibrate();
    });
    click('pauseSet', () => this.openSettings());
    click('btnSettings', () => {
      if (app.started && !app.paused && app.mode === 'fishing') app.pause();
      this.openSettings();
    });
    click('setClose', () => this.closeSettings());
    click('setRecal', () => app.recalibrate());
    click('setMotion', () => {
      if (app.motion.active || app.motion.status === 'WAITING_FOR_DATA') {
        app.disableMotion();
        app.updateSettings({ motionEnabled: false });
      } else {
        app.updateSettings({ motionEnabled: true });
        void app.enableMotion().then((s) => {
          if (s === 'ACTIVE' || s === 'WAITING_FOR_DATA') this.openCalibration(() => this.show('settingsOv', true), true);
        });
      }
      this.refreshSettings();
    });
    click('again', () => {
      if (app.progress.dropPending()) this.toast('You let the fish go – there was no room for it in the hull.', 2600);
      app.session.fishAgain();
    });

    const sens = $<HTMLInputElement>(this.el, 'sens');
    sens.addEventListener('input', () => {
      app.updateSettings({ sensitivity: Number(sens.value) });
      this.refreshSettings();
    });
    $<HTMLInputElement>(this.el, 'invH').addEventListener('change', (e) => app.updateSettings({ invertHorizontal: (e.target as HTMLInputElement).checked }));
    $<HTMLInputElement>(this.el, 'invV').addEventListener('change', (e) => app.updateSettings({ invertVertical: (e.target as HTMLInputElement).checked }));
    $<HTMLInputElement>(this.el, 'sound').addEventListener('change', (e) => {
      app.updateSettings({ soundOn: (e.target as HTMLInputElement).checked });
    });

    // main action button – behaviour depends on the state
    const main = $(this.el, 'main');
    const tap = (e: Event): void => {
      e.preventDefault();
      app.audio.unlock();
      const st = app.session.state;
      if (st === 'IDLE' || st === 'AIMING') app.touch.triggerCast();
      else if (st === 'BITE_DETECTED') app.touch.triggerHook();
      else if (st === 'WAITING_FOR_BITE') app.session.cancel();
    };
    main.addEventListener('pointerdown', (e) => {
      if (app.session.state === 'FISH_FIGHT') {
        e.preventDefault();
        main.setPointerCapture(e.pointerId);
        main.classList.add('held');
        app.touch.press('reel');
      } else tap(e);
    });
    const releaseReel = (): void => {
      main.classList.remove('held');
      app.touch.release('reel');
    };
    main.addEventListener('pointerup', releaseReel);
    main.addEventListener('pointercancel', releaseReel);
    main.addEventListener('lostpointercapture', releaseReel);

    // hold-to-steer pads
    this.el.querySelectorAll<HTMLButtonElement>('[data-hold]').forEach((b) => {
      const name = b.dataset.hold as TouchButton;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        app.audio.unlock();
        b.setPointerCapture(e.pointerId);
        b.classList.add('held');
        app.touch.press(name);
      });
      const up = (): void => {
        b.classList.remove('held');
        app.touch.release(name);
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('lostpointercapture', up);
    });

    // keep the page from scrolling / zooming / long-press menus
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
    this.el.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
    this.portraitMq.addEventListener?.('change', () => this.app.touch.releaseAll());

    if (this.app.flags.debug && !this.app.flags.quiet) $(this.el, 'debug').classList.remove('hidden');
  }

  // ------------------------------------------------------------------ menus
  private show(id: string, on: boolean): void {
    const e = $(this.el, id);
    const was = !e.classList.contains('hidden');
    e.classList.toggle('hidden', !on);
    if (on && !was) this.modal++;
    if (!on && was) this.modal = Math.max(0, this.modal - 1);
  }

  showPause(on: boolean): void {
    this.show('pauseOv', on);
    if (!on) this.show('settingsOv', false);
  }

  openSettings(): void {
    this.show('pauseOv', false);
    this.refreshSettings();
    this.show('settingsOv', true);
  }

  private closeSettings(): void {
    this.show('settingsOv', false);
    if (this.app.paused) this.show('pauseOv', true);
  }

  private refreshSettings(): void {
    const s = this.app.settings;
    $<HTMLInputElement>(this.el, 'sens').value = String(s.sensitivity);
    $(this.el, 'sensVal').textContent = s.sensitivity.toFixed(1) + '×';
    $<HTMLInputElement>(this.el, 'invH').checked = s.invertHorizontal;
    $<HTMLInputElement>(this.el, 'invV').checked = s.invertVertical;
    $<HTMLInputElement>(this.el, 'sound').checked = s.soundOn;
    const m = this.app.motion;
    $(this.el, 'setMotion').textContent = m.active || m.status === 'WAITING_FOR_DATA' ? 'DISABLE MOTION' : 'ENABLE MOTION';
    const d = m.processor.debug();
    $(this.el, 'setDbg').textContent = `sensors: ${m.status} · screen ${d.angle}° · calibrated: ${d.calibrated ? 'yes' : 'auto'}`;
  }

  openCalibration(done: () => void, fromSettings = false): void {
    if (fromSettings) this.show('settingsOv', false);
    this.cal.show(() => {
      done();
    });
  }

  private harbourLabelsOn = false;

  /** Signs over the harbour buildings: real page text (crisp at any zoom), sized with the camera zoom, ignoring taps. */
  setHarbourLabels(items: { spot: HarbourSpot; x: number; y: number; icon: string; name: string; sub: string }[], zoom: number): void {
    const box = $(this.el, 'hlabels');
    box.style.setProperty('--hz', String(zoom));
    if (!box.dataset.wired) {
      box.dataset.wired = '1';
      box.addEventListener('click', (e) => {
        const spot = (e.target as HTMLElement).closest<HTMLElement>('.hlabel')?.dataset.spot as HarbourSpot | undefined;
        if (!spot) return;
        this.app.audio.unlock();
        this.app.audio.play('click');
        this.harbourTap(spot);
      });
    }
    box.innerHTML = items.map((l) => `<button class="hlabel" data-spot="${l.spot}" style="left:${Math.round(l.x)}px;top:${Math.round(l.y)}px" aria-label="${l.name}: ${l.sub}"><b>${l.icon} ${l.name} <i>›</i></b><span>${l.sub}</span></button>`).join('');
  }

  private refreshLabels(): void {
    $(this.el, 'hlabels').classList.toggle('hidden', !this.harbourLabelsOn);
  }

  onReady(): void {
    $(this.el, 'start').classList.remove('hidden');
    const p = this.app.progress;
    $(this.el, 'titleStats').textContent = p.totalCaught > 0 ? `Welcome back, angler · ${p.totalCaught} fish caught · ${p.coins} coins` : 'Cast · wait · hook · fight · reel';
    this.modal = 1; // start screen blocks until play begins
  }

  onStarted(): void {
    this.harbourLabelsOn = this.app.mode === 'harbour';
    this.refreshLabels();
    this.modal = 0;
    // not an instant cut: the title lifts away and fades over the harbour, then is removed
    const title = $(this.el, 'start');
    title.classList.add('leaving');
    window.setTimeout(() => {
      this.show('start', false);
      title.classList.remove('leaving');
    }, 850);
    this.modal = 0;
  }

  onMotionStatus(s: MotionStatus): void {
    const chip = $(this.el, 'motionChip');
    chip.textContent = s === 'ACTIVE' ? 'MOTION' : s === 'WAITING_FOR_DATA' ? 'MOTION…' : s === 'DENIED' ? 'MOTION DENIED' : 'TOUCH';
    chip.classList.toggle('on', s === 'ACTIVE');
    if (!this.cal.open && this.modal === 0) this.refreshSettings();
  }

  toast(msg: string, ms = 3200): void {
    const t = $(this.el, 'toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.add('hidden'), ms);
  }

  // ------------------------------------------------------------------ per-frame
  private set(key: string, val: string, apply: () => void): void {
    if (this.last[key] === val) return;
    this.last[key] = val;
    apply();
  }

  private cls(id: string, name: string, on: boolean): void {
    const e = $(this.el, id);
    if (e.classList.contains(name) !== on) e.classList.toggle(name, on);
  }

  update(s: SessionSnapshot): void {
    this.snap = s;
    const st = s.state;
    const portrait = this.isPortrait();
    this.cls('rotate', 'hidden', !portrait);
    if (portrait && this.app.started && !this.app.paused && this.app.mode === 'fishing') this.app.pause(); // landscape only: never play in portrait

    // status line
    let [title, hint] = STATUS[st];
    if (st === 'AIMING') title = `Aiming · ${s.castDistanceM} m (rod reaches ${s.reachM} m)`;
    if (st === 'HOOKING') title = s.hookQuality === 'PERFECT' ? 'PERFECT HOOK!' : 'Good hook!';
    if (st === 'FISH_ESCAPED' && s.escapeReason) {
      title = 'It got away';
      hint = '';
    }
    this.set('status', title + hint, () => {
      $(this.el, 'status').textContent = title;
      $(this.el, 'hint').textContent = hint;
    });

    // HUD gauges (fight + hook-set beat)
    const fight = st === 'FISH_FIGHT';
    this.cls('hud', 'hidden', !fight);
    this.cls('pull', 'hidden', !fight);
    if (fight) {
      const pct = (v: number): string => `${Math.max(0, Math.min(100, v)).toFixed(1)}%`;
      const t = $(this.el, 'gTension');
      t.style.width = pct(s.tension);
      t.dataset.zone = s.tensionZone;
      $(this.el, 'nTension').style.left = pct(s.tension);
      $(this.el, 'gStamina').style.width = pct(s.fishStamina);
      $(this.el, 'gDistance').style.width = pct(100 - s.fishDistance);
      const left = `DISTANCE ${Math.round((s.fishDistance / 100) * s.castDistanceM)} m`;
      const lab = $(this.el, 'lDistance');
      if (lab.textContent !== left) lab.textContent = left;
      this.cls('hud', 'danger', s.tensionZone === 'DANGER');
      // pull meter: red = where the fish pulls, white = where you are tilting
      $(this.el, 'pullFish').style.left = `${50 + s.fishPull * 48}%`;
      $(this.el, 'pullYou').style.left = `${50 + this.lastInput * 48}%`;
      const good = s.counterQuality > 0.5 && Math.abs(s.fishPull) > 0.12;
      this.cls('pull', 'good', good);
      const tip = Math.abs(s.fishPull) < 0.12 ? 'Calm — reel!' : s.fishPull > 0 ? 'Fish pulls RIGHT → tilt LEFT' : 'Fish pulls LEFT → tilt RIGHT';
      this.set('pullTip', tip, () => ($(this.el, 'pullTip').textContent = tip));
    }

    this.cls('btnHarbour', 'hidden', !(st === 'IDLE' || st === 'AIMING' || st === 'WAITING_FOR_BITE'));
    this.cls('btnHull', 'hidden', !(st === 'IDLE' || st === 'AIMING'));

    // bite prompt
    const bite = st === 'BITE_DETECTED';
    this.cls('prompt', 'hidden', !bite);
    if (bite) $(this.el, 'promptBar').style.width = `${(s.biteWindowLeft * 100).toFixed(1)}%`;

    // hook quality banner
    const showBanner = st === 'HOOKING' && !!s.hookQuality;
    this.cls('banner', 'hidden', !showBanner);
    if (showBanner) {
      const txt = s.hookQuality === 'PERFECT' ? 'PERFECT!' : 'GOOD!';
      this.set('banner', txt, () => {
        const b = $(this.el, 'banner');
        b.textContent = txt;
        b.dataset.q = s.hookQuality ?? '';
      });
    }

    // controls: which pads + what the main button does
    const aiming = st === 'IDLE' || st === 'AIMING';
    this.el.querySelector('[data-hold="up"]')!.classList.toggle('hidden', !aiming);
    this.el.querySelector('[data-hold="down"]')!.classList.toggle('hidden', !aiming);
    const padsVisible = aiming || fight;
    $(this.el, 'cl').classList.toggle('hidden', !padsVisible);
    this.el.querySelectorAll('[data-hold="left"],[data-hold="right"]').forEach((b) => b.classList.toggle('counter', fight));
    const main = $<HTMLButtonElement>(this.el, 'main');
    const label =
      aiming ? 'CAST' : st === 'WAITING_FOR_BITE' ? 'REEL IN' : st === 'BITE_DETECTED' || st === 'HOOKING' ? 'HOOK!' : fight ? 'HOLD TO REEL' : st === 'CASTING' ? '…' : '';
    this.set('main', label, () => {
      main.textContent = label;
      main.classList.toggle('hook', label === 'HOOK!');
      main.classList.toggle('reel', label === 'HOLD TO REEL');
      main.classList.toggle('small', label === 'REEL IN');
    });
    const showMain = label !== '' && st !== 'CAUGHT' && st !== 'FISH_ESCAPED';
    $(this.el, 'cr').classList.toggle('hidden', !showMain);
    main.disabled = st === 'CASTING' || st === 'HOOKING';

    // result card
    const done = st === 'CAUGHT' || st === 'FISH_ESCAPED';
    this.cls('result', 'hidden', !done);
    if (done) {
      const key = st + (s.lastCatch?.weightKg ?? '') + (s.lastCatch?.speciesId ?? '') + (s.escapeReason ?? '') + this.app.lastCatchIsNew + this.app.lastCatchOnDeck() + this.app.lastResearchGain;
      this.set('result', key, () => this.renderResult(s));
      ($(this.el, 'again') as HTMLButtonElement).disabled = !s.resultReady;
      ($(this.el, 'resHarbour') as HTMLButtonElement).disabled = !s.resultReady;
      ($(this.el, 'resInfo') as HTMLButtonElement).disabled = !s.resultReady;
      this.cls('resHull', 'hidden', st !== 'CAUGHT');
      $(this.el, 'resHull').classList.toggle('good', st === 'CAUGHT' && this.app.lastCatchOnDeck());
      this.cls('resInfo', 'hidden', st !== 'CAUGHT');
      // the courier (research) sends fish home from the sea; without it, fish stay in the hull until you sail home
      const courier = this.app.progress.courierLevel;
      this.cls('resKeep', 'hidden', st !== 'CAUGHT' || courier < 1);
      this.cls('resSell', 'hidden', st !== 'CAUGHT' || courier < 2);
      if (st === 'CAUGHT') {
        const k = this.app.canKeepLastCatch();
        const gone = this.app.lastCatchTanked || this.app.lastCatchSold;
        ($(this.el, 'resKeep') as HTMLButtonElement).disabled = !s.resultReady || !k.ok;
        ($(this.el, 'resSell') as HTMLButtonElement).disabled = !s.resultReady || gone || !this.app.lastCatchItem;
        $(this.el, 'resKeep').textContent = this.app.lastCatchTanked ? '🐠 IN YOUR TANK ✓' : '📦 TO AQUARIUM';
        const pay = Math.round((this.app.lastCatchItem?.value ?? 0) * courierPayout(courier));
        $(this.el, 'resSell').innerHTML = this.app.lastCatchSold ? '💰 SOLD ✓' : `📦 SELL · ${pay} ${COIN}`;
        const note = $(this.el, 'resNote');
        const text = this.app.lastCatchOnDeck() ? 'No room in the hull! Open HULL to make space.' : '';
        if (note.textContent !== text) note.textContent = text;
      }
    }

    // debug HUD
    if (this.app.flags.debug && !this.app.flags.quiet) {
      const d = this.app.motion.processor.debug();
      const m = this.app.motion.peek();
      $(this.el, 'debug').textContent =
        `state ${st}  t=${s.timeInState.toFixed(1)}\nsensors ${this.app.motion.status}  angle ${d.angle}\nroll ${d.roll.toFixed(1)}  pitch ${d.pitch.toFixed(1)}\nH ${m.horizontal.toFixed(2)} V ${m.vertical.toFixed(2)} w ${m.angularVelocity.toFixed(0)}\n` +
        `tension ${s.tension.toFixed(0)} stam ${s.fishStamina.toFixed(0)} dist ${s.fishDistance.toFixed(0)} pull ${s.fishPull.toFixed(2)}`;
    }
  }

  /** latest merged horizontal input, recorded by the app for the pull meter */
  lastInput = 0;

  private renderResult(s: SessionSnapshot): void {
    const img = $<HTMLImageElement>(this.el, 'resImg');
    if (s.state === 'CAUGHT' && s.lastCatch) {
      const c = s.lastCatch;
      const aberrant = !!c.aberration;
      $(this.el, 'resTitle').textContent = aberrant ? 'ABERRANT CATCH!' : 'CAUGHT!';
      $(this.el, 'resTitle').className = aberrant ? 'abr' : 'win';
      $(this.el, 'resNew').classList.toggle('hidden', !(aberrant && this.app.lastCatchIsNew));
      const tr = $(this.el, 'resTrait');
      tr.textContent = c.aberration?.trait ?? '';
      tr.classList.toggle('hidden', !aberrant);
      $(this.el, 'card').classList.toggle('aberrant', aberrant);
      img.src = spriteUrlFromKey(c.spriteKey);
      img.classList.remove('hidden');
      $(this.el, 'resName').textContent = c.speciesName;
      $(this.el, 'resLine').textContent = this.app.lastCatchOnDeck() ? `${c.weightKg.toFixed(2)} kg · worth ${this.app.lastCatchValue} coins · on deck, no room yet` : `${c.weightKg.toFixed(2)} kg · worth ${this.app.lastCatchValue} coins`;
      const n = this.app.session.caughtThisSession.length;
      const stars = c.tier ? '★'.repeat(c.tier) + '☆'.repeat(5 - c.tier) : '';
      const bits = [c.hookQuality === 'PERFECT' ? 'Perfect hook' : '', c.rarity && c.rarity !== 'ABERRANT' ? c.rarity[0] + c.rarity.slice(1).toLowerCase() : '', stars ? `Difficulty ${stars}` : '', `${n} caught this session`, this.app.lastResearchGain > 0 ? `+${this.app.lastResearchGain} research` : ''];
      $(this.el, 'resSmall').textContent = bits.filter(Boolean).join(' · ');
    } else {
      $(this.el, 'resTitle').textContent = 'IT GOT AWAY';
      $(this.el, 'resTitle').className = 'lose';
      $(this.el, 'resNew').classList.add('hidden');
      $(this.el, 'resTrait').classList.add('hidden');
      $(this.el, 'card').classList.remove('aberrant');
      img.classList.add('hidden');
      $(this.el, 'resName').textContent = '';
      $(this.el, 'resLine').textContent = s.escapeReason ? ESCAPE_TEXT[s.escapeReason] : '';
      $(this.el, 'resSmall').textContent = 'No harm done — try again!';
    }
  }

  // ------------------------------------------------------------------ harbour / destinations
  private hideFishingChrome(): void {
    for (const id of ['hud', 'pull', 'prompt', 'banner', 'cl', 'cr', 'result']) $(this.el, id).classList.add('hidden');
  }

  onEnterHarbour(): void {
    this.harbourLabelsOn = this.app.started;
    this.refreshLabels();
    this.hideFishingChrome();
    for (const id of ['btnHarbour', 'btnHull', 'btnPause', 'locChip']) $(this.el, id).classList.add('hidden');
    for (const id of ['coinChip', 'gearChip', 'rpChip']) $(this.el, id).classList.remove('hidden');
    $(this.el, 'harbourBar').classList.remove('hidden');
    this.last = {};
    $(this.el, 'status').textContent = 'Harbour';
    $(this.el, 'hint').textContent = 'Tap the boat or SET SAIL to pick a fishing spot';
    this.refreshHold();
  }

  onEnterFishing(loc: LocationDef): void {
    this.harbourLabelsOn = false;
    this.refreshLabels();
    $(this.el, 'harbourBar').classList.add('hidden');
    for (const id of ['coinChip', 'gearChip', 'rpChip']) $(this.el, id).classList.add('hidden');
    if (this.app.progress.freeCells <= 2) this.toast('Your hull is almost full – sell at the Fish Market, or new catches may not fit.', 4200);
    $(this.el, 'btnPause').classList.remove('hidden');
    const chip = $(this.el, 'locChip');
    chip.textContent = loc.name;
    chip.classList.remove('hidden');
    this.last = {};
    this.modal = Math.max(0, this.modal - (this.dest ? 1 : 0));
    this.dest = false;
    $(this.el, 'destOv').classList.add('hidden');
  }

  /** the little status text on the title screen's account button */
  private refreshCloudChip(): void {
    const c = this.app.cloud;
    const chip = this.el.querySelector<HTMLElement>('[data-id="titleCloud"]');
    if (!chip) return;
    const user = c?.client.user;
    const st = c?.sync.state.status;
    chip.textContent = !c ? '' : !user ? '· save online' : st === 'conflict' ? '· choose a save!' : st === 'syncing' ? '· syncing…' : st === 'error' ? '· offline' : user.isAnonymous ? '· guest, saved' : '· saved';
  }

  private refreshHold(): void {
    const p = this.app.progress;
    const weird = p.hold.filter((h) => h.aberrant).length;
    $(this.el, 'hold').textContent = p.hold.length === 0 ? `🎒 Hull: empty (${p.holdCols}×${p.holdRows} slots)` : `🎒 Hull ${p.usedCells}/${p.holdCapacity} slots · ${p.holdWeight.toFixed(1)} kg · worth ${p.holdValue} coins${weird ? ` · ${weird} aberrant` : ''} ›`;
    $(this.el, 'logCount').textContent = `${this.app.codex.speciesCount}/${ALL_SPECIES.length}`;
    const waiting = p.pendingTips();
    $(this.el, 'tankCount').innerHTML = `${p.tank.length}/${p.tankSpec.capacity}${waiting >= 1 ? ` · +${waiting} ${COIN}` : ''}`;
    $(this.el, 'coinChip').innerHTML = `${COIN} ${p.coins}`;
    $(this.el, 'gearChip').textContent = `🎣 ${p.gear.name}`;
    $(this.el, 'rpChip').textContent = `🔬 ${p.researchPoints} RP`;
  }

  /** a tap on a harbour hotspot */
  harbourTap(spot: HarbourSpot): void {
    if (!this.app.started || this.blocking) return;
    if (spot === 'boat' || spot === 'sign') this.openDestinations();
    else if (spot === 'fishMarket') this.openMarket();
    else if (spot === 'gearShop') this.openGear();
    else if (spot === 'boatWorkshop') this.openWorkshop();
    else if (spot === 'research') this.openResearch();
    else this.toast(`${SPOT_NAMES[spot] ?? 'This building'} — coming soon!`, 2200);
  }

  private dest = false;
  private destBuilt = false;

  openDestinations(): void {
    if (this.dest || !this.app.started) return;
    this.buildDestinations(); // rebuilt each time: lock states change as you fish and shop
    this.dest = true;
    $(this.el, 'destOv').classList.remove('hidden');
    this.modal++;
  }

  private closeDestinations(): void {
    if (!this.dest) return;
    this.dest = false;
    $(this.el, 'destOv').classList.add('hidden');
    this.modal = Math.max(0, this.modal - 1);
  }

  private buildDestinations(): void {
    this.destBuilt = true;
    const grid = $(this.el, 'destGrid');
    grid.innerHTML = '';
    for (const loc of LOCATIONS) {
      const card = document.createElement('div');
      card.className = 'dest-card';
      const chips = loc.species
        .map((s) => {
          const r = rarityOf(loc, s.id);
          return `<span class="sp ${r.toLowerCase()}" title="${r.toLowerCase()}">${SPECIES[s.id].name}</span>`;
        })
        .join('');
      const st = this.app.progress.unlockStatus(loc);
      const req = st.unlocked ? '' : `<span class="req">🔒 ${requirementText(loc, st)}</span>`;
      card.classList.toggle('locked', !st.unlocked);
      card.innerHTML = `
        <div class="thumbwrap"><img class="thumb" src="${scenePreviewUrl(loc.id)}" alt="" />${st.unlocked ? '' : '<div class="lock">🔒</div>'}</div>
        <div class="dest-body">
          <b>${loc.name} <span class="stage ${loc.stage.toLowerCase()}">${STAGE_LABEL[loc.stage]}</span></b><span class="tag">${loc.tagline}</span>
          <span class="meta">${loc.timeOfDay} · bite wait ${loc.biteDelay[0]}–${loc.biteDelay[1]} s · ☠ aberrations ${Math.round(loc.aberrantChance * 100)}%</span>
          <div class="chips">${chips}</div>
          ${req}
          <button class="btn primary" data-sail="${loc.id}" ${st.unlocked ? '' : 'disabled'}>${st.unlocked ? 'FISH HERE' : 'LOCKED'}</button>
        </div>`;
      grid.appendChild(card);
    }
    grid.querySelectorAll<HTMLButtonElement>('[data-sail]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.preventDefault();
        this.app.audio.unlock();
        const id = b.dataset.sail as string;
        this.closeDestinations();
        this.app.travelToLocation(id);
      }),
    );
  }

  // ------------------------------------------------------------------ fish market + gear shop
  private openSet = new Set<string>();

  private openOv(id: string): void {
    if (this.openSet.has(id) || !this.app.started) return;
    this.openSet.add(id);
    $(this.el, id).classList.remove('hidden');
    this.modal++;
  }

  private closeOv(id: string): void {
    if (!this.openSet.delete(id)) return;
    if (id === 'tankScr') this.stopGillBubbles();
    $(this.el, id).classList.add('hidden');
    this.modal = Math.max(0, this.modal - 1);
    this.refreshHold();
  }

  openMarket(): void {
    this.renderMarket();
    this.openOv('marketOv');
  }

  private renderMarket(): void {
    const p = this.app.progress;
    $(this.el, 'marketCoins').textContent = `— you have ${p.coins} coins · ${p.hold.length} fish in the hull`;
    const list = $(this.el, 'holdList');
    list.innerHTML = '';
    if (p.hold.length === 0) list.innerHTML = '<p class="small">Your hold is empty. Go catch something!</p>';
    for (const h of p.hold) {
      const row = document.createElement('div');
      row.className = `hold-row${h.aberrant ? ' weird' : ''}`;
      row.innerHTML = `<img src="${spriteUrlFromKey(h.spriteKey)}" alt="" /><b>${h.name}</b><span>${h.weightKg.toFixed(2)} kg</span><span class="val">${h.value} ${COIN}</span>`;
      list.appendChild(row);
    }
    $(this.el, 'marketTotal').textContent = p.hold.length ? `Total: ${p.holdValue} coins` : '';
    ($(this.el, 'sellAll') as HTMLButtonElement).disabled = p.hold.length === 0;
  }

  openGear(): void {
    this.renderGear();
    this.openOv('gearOv');
  }

  private renderGear(): void {
    const p = this.app.progress;
    $(this.el, 'gearCoins').textContent = `— you have ${p.coins} coins`;
    const list = $(this.el, 'gearList');
    list.innerHTML = '';
    for (const g of GEAR) {
      const owned = g.level <= p.gearLevel;
      const next = g.level === p.gearLevel + 1;
      const opens = LOCATIONS.filter((l) => l.unlock.gear === g.level).map((l) => l.name);
      const card = document.createElement('div');
      card.className = `gear-card${owned ? ' owned' : ''}${next ? ' next' : ''}`;
      card.innerHTML = `<b>${g.name}</b><span class="tag">Level ${g.level}${g.level === p.gearLevel ? ' · EQUIPPED' : owned ? ' · owned' : ` · ${g.cost} ${COIN}`}</span>
        <span class="meta">Casts up to ${g.reachM} m · reels ${Math.round((g.reelSpeed - 1) * 100)}% faster · ${Math.round((1 - g.tension) * 100)}% less line strain</span>
        <span class="meta">${g.blurb}</span>
        ${opens.length ? `<span class="unlocks">Opens: ${opens.join(', ')}</span>` : ''}`;
      list.appendChild(card);
    }
    const buy = $<HTMLButtonElement>(this.el, 'gearBuy');
    const n = p.nextGear;
    buy.innerHTML = n ? `BUY ${n.name.toUpperCase()} · ${n.cost} ${COIN}` : 'FULLY UPGRADED';
    buy.disabled = !n || !p.canBuyNext();
  }

  // ------------------------------------------------------------------ hull storage: fit the catch into the grid (select a fish, tap a free spot)
  /** a fish id in the hull, or 'deck' for the catch waiting on deck */
  private hullSel: string | null = null;
  private hullRot = 0;
  private hullPrev: { x: number; y: number; ok: boolean } | null = null;
  private hullCell = 36;

  openHull(): void {
    if (!this.app.started) return;
    this.hullSel = this.app.progress.pending ? 'deck' : null;
    this.hullRot = 0;
    this.hullPrev = null;
    this.renderHull();
    this.openOv('hullOv');
  }

  private hullSelected(): HoldItem | null {
    const p = this.app.progress;
    if (!this.hullSel) return null;
    return this.hullSel === 'deck' ? p.pending : (p.hold.find((h) => h.id === this.hullSel) ?? null);
  }

  private hullSelect(id: string | null): void {
    this.hullSel = this.hullSel === id ? null : id;
    const sel = this.hullSelected();
    if (!sel) this.hullSel = null;
    this.hullRot = sel && this.hullSel !== 'deck' ? sel.rot : 0;
    this.hullPrev = null;
    this.renderHull();
  }

  /** after anything changed the hull: redraw, refresh the hold line, and make the catch card re-read its state */
  private afterHullChange(): void {
    this.hullPrev = null;
    this.last = {};
    this.renderHull();
    this.refreshHold();
  }

  private hullTurn(): void {
    const sel = this.hullSelected();
    if (!sel) return;
    const next = (this.hullRot + 1) % 4;
    if (this.hullSel !== 'deck') {
      const r = this.app.progress.moveInHull(sel.id, sel.x, sel.y, next);
      if (!r.ok) this.toast('No room to turn it there – tap a free spot to put it down turned.', 2600);
    }
    this.hullRot = next;
    this.hullPrev = null;
    this.renderHull();
  }

  /** which grid cell a pointer event is over, or null if outside the grid */
  private hullCellAt(e: PointerEvent | MouseEvent): { x: number; y: number } | null {
    const p = this.app.progress;
    const r = $(this.el, 'hullGrid').getBoundingClientRect();
    const step = this.hullCell + 2;
    const x = Math.floor((e.clientX - r.left) / step);
    const y = Math.floor((e.clientY - r.top) / step);
    return x >= 0 && y >= 0 && x < p.holdCols && y < p.holdRows ? { x, y } : null;
  }

  private hullPointer(e: PointerEvent | MouseEvent, commit: boolean): void {
    const p = this.app.progress;
    const at = this.hullCellAt(e);
    if (!at) return;
    const sel = this.hullSelected();
    const occ = p.hold.find((h) => rotate(h.cells, h.rot).some(([cx, cy]) => cx + h.x === at.x && cy + h.y === at.y));
    if (commit) {
      if (occ && occ.id !== this.hullSel) return this.hullSelect(occ.id); // tap another fish: pick it up instead
      if (occ && occ.id === this.hullSel) return this.hullSelect(null); // tap the picked fish again: put it down
      if (!sel) return;
      const { w, h } = bounds(rotate(sel.cells, this.hullRot));
      const x = at.x - Math.floor(w / 2);
      const y = at.y - Math.floor(h / 2);
      const r = this.hullSel === 'deck' ? p.placePending(x, y, this.hullRot) : p.moveInHull(sel.id, x, y, this.hullRot);
      if (!r.ok) {
        this.toast(r.reason, 1800);
        return;
      }
      this.app.audio.play('click');
      this.hullSel = null;
      this.afterHullChange();
      return;
    }
    if (!sel || occ) {
      if (this.hullPrev) {
        this.hullPrev = null;
        this.renderHull();
      }
      return;
    }
    const { w, h } = bounds(rotate(sel.cells, this.hullRot));
    const x = at.x - Math.floor(w / 2);
    const y = at.y - Math.floor(h / 2);
    const ok = fits(p.holdCols, p.holdRows, occupied(p.hold, sel.id), sel.cells, x, y, this.hullRot);
    if (!this.hullPrev || this.hullPrev.x !== x || this.hullPrev.y !== y || this.hullPrev.ok !== ok) {
      this.hullPrev = { x, y, ok };
      this.renderHull();
    }
  }

  /** one fish as colourful tiles, with its sprite clipped to exactly its footprint (so it never spills into a neighbour's cell) */
  private hullFishHtml(it: HoldItem, x: number, y: number, rot: number, extra = ''): string {
    const c = this.hullCell;
    const step = c + 2;
    const cells = rotate(it.cells, rot);
    const { w, h } = bounds(cells);
    const set = new Set(cells.map(([cx, cy]) => `${cx},${cy}`));
    const bw = w * step - 2;
    const bh = h * step - 2;
    const tier = describeFish(it.spriteKey)?.tier ?? 1;
    const tiles = cells
      .map(([cx, cy]) => {
        const edge = [!set.has(`${cx},${cy - 1}`) ? ' et' : '', !set.has(`${cx + 1},${cy}`) ? ' er' : '', !set.has(`${cx},${cy + 1}`) ? ' eb' : '', !set.has(`${cx - 1},${cy}`) ? ' el' : ''].join('');
        return `<i class="hfc${edge}" style="left:${cx * step}px;top:${cy * step}px;width:${set.has(`${cx + 1},${cy}`) ? step : c}px;height:${set.has(`${cx},${cy + 1}`) ? step : c}px"></i>`;
      })
      .join('');
    const clip = cells.map(([cx, cy]) => `M${cx * step} ${cy * step}h${set.has(`${cx + 1},${cy}`) ? step : c}v${set.has(`${cx},${cy + 1}`) ? step : c}h-${set.has(`${cx + 1},${cy}`) ? step : c}z`).join('');
    const iw = (rot % 2 ? h : w) * step - 2;
    const ih = (rot % 2 ? w : h) * step - 2;
    const tf = rot === 1 ? 'rotate(90deg)' : rot === 3 ? 'rotate(-90deg)' : rot === 2 ? 'scaleX(-1)' : 'none';
    const sel = this.hullSel === it.id || extra === 'deck' ? ' sel' : '';
    return `<div class="hf t${tier}${it.aberrant ? ' ab' : ''}${sel}" data-id="${it.id}" style="left:${x * step}px;top:${y * step}px;width:${bw}px;height:${bh}px">${tiles}<div class="hs" style="clip-path:path('${clip}')"><img src="${spriteUrlFromKey(it.spriteKey)}" alt="${it.name}" style="width:${iw}px;height:${ih}px;left:${(bw - iw) / 2}px;top:${(bh - ih) / 2}px;transform:${tf}" /></div></div>`;
  }

  private renderHull(): void {
    const p = this.app.progress;
    const cols = p.holdCols;
    const rows = p.holdRows;
    const gap = 2;
    const availW = Math.min(window.innerWidth * 0.5, 520);
    const availH = Math.min(window.innerHeight * 0.52, 330);
    this.hullCell = Math.max(20, Math.min(46, Math.floor(Math.min((availW - (cols - 1) * gap) / cols, (availH - (rows - 1) * gap) / rows))));
    const step = this.hullCell + gap;
    $(this.el, 'hullSummary').textContent = `— ${p.holdSpec.name} · ${p.usedCells}/${p.holdCapacity} slots · ${p.holdWeight.toFixed(1)} kg`;
    const grid = $(this.el, 'hullGrid');
    grid.style.cssText = `width:${cols * step - gap}px;height:${rows * step - gap}px;--c:${this.hullCell}px`;
    let html = '';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) html += `<i class="hc" style="left:${x * step}px;top:${y * step}px;width:${this.hullCell}px;height:${this.hullCell}px"></i>`;
    for (const it of p.hold) html += this.hullFishHtml(it, it.x, it.y, it.rot);
    const sel = this.hullSelected();
    if (sel && this.hullPrev) {
      for (const [cx, cy] of rotate(sel.cells, this.hullRot)) {
        const gx = cx + this.hullPrev.x;
        const gy = cy + this.hullPrev.y;
        if (gx >= 0 && gy >= 0 && gx < cols && gy < rows) html += `<i class="hp ${this.hullPrev.ok ? 'ok' : 'bad'}" style="left:${gx * step}px;top:${gy * step}px;width:${this.hullCell}px;height:${this.hullCell}px"></i>`;
      }
    }
    grid.innerHTML = html;

    // the catch waiting on deck, and the details of whatever is picked up
    const deck = $(this.el, 'hullDeck');
    const pend = p.pending;
    deck.classList.toggle('hidden', !pend);
    deck.innerHTML = pend
      ? `<button class="deckfish${this.hullSel === 'deck' ? ' sel' : ''}" data-id="deck"><img src="${spriteUrlFromKey(pend.spriteKey)}" alt="" /><span><em>ON DECK – no room!</em><b>${pend.name}</b> ${pend.weightKg.toFixed(2)} kg · ${pend.cells.length} slots</span></button>`
      : '';
    const info = $(this.el, 'hullInfo');
    info.innerHTML = sel
      ? `<b>${sel.name}</b>${sel.aberrant ? ' <em>aberrant</em>' : ''}<span>${sel.weightKg.toFixed(2)} kg · ${sel.cells.length} slot${sel.cells.length === 1 ? '' : 's'} · worth ${sel.value} ${COIN}</span><span class="small">${this.hullSel === 'deck' ? 'Tap a free spot to stow it.' : 'Tap a free spot to move it, or the fish again to put it down.'}</span>`
      : `<span>Tap a fish to pick it up, then tap a free spot to put it down. TURN rotates it. Heavy cargo makes the sail home slower (${p.voyageSeconds > 0 ? `${p.voyageSeconds.toFixed(1)} s now` : 'no wait now'}).${this.app.mode !== 'harbour' && p.courierLevel < 1 ? ' Sail home to sell fish or add them to your aquarium – or research the Courier to do it from the sea.' : ''}</span>`;
    ($(this.el, 'hullRotate') as HTMLButtonElement).disabled = !sel;
    // at the harbour you sell and keep directly; at sea only the courier (research) can do it, so the buttons are hidden until you have it
    const atSea = this.app.mode !== 'harbour';
    const cl = p.courierLevel;
    this.cls('hullSell', 'hidden', atSea && cl < 2);
    this.cls('hullKeep', 'hidden', atSea && cl < 1);
    $(this.el, 'hullSell').innerHTML = atSea ? `📦 SELL${sel ? ` · ${Math.round(sel.value * courierPayout(cl))} ${COIN}` : ''}` : `SELL${sel ? ` · ${sel.value} ${COIN}` : ''}`;
    $(this.el, 'hullKeep').textContent = atSea ? '📦 TO AQUARIUM' : '🐠 TANK';
    ($(this.el, 'hullSell') as HTMLButtonElement).disabled = !sel;
    ($(this.el, 'hullKeep') as HTMLButtonElement).disabled = !sel || !p.tankAccepts(sel).ok;
    ($(this.el, 'hullDrop') as HTMLButtonElement).disabled = this.hullSel !== 'deck';
    ($(this.el, 'hullPack') as HTMLButtonElement).disabled = p.hold.length === 0 && !pend;
  }

  /** A small boat crossing the top of the screen: the courier setting off with a fish. */
  private courierFly(): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const img = document.createElement('img');
    img.className = 'courier-fly';
    img.src = harbourAsset('voyage-boat.png');
    img.alt = '';
    img.addEventListener('animationend', () => img.remove());
    this.el.appendChild(img);
  }

  /** The sail home: a short voyage whose length depends on the cargo. TURN BACK stays at the fishing spot. */
  startVoyage(secs: number, kg: number, done: () => void): void {
    const ov = $(this.el, 'voyageOv');
    // a heavy load: the boat sits lower, the waves slide past more slowly
    const load = Math.min(1, kg / 300);
    ov.style.setProperty('--p', '0');
    ov.style.setProperty('--sink', `${(load * 2.2).toFixed(2)}vh`);
    ov.style.setProperty('--wk', `${(1 + load * 0.9).toFixed(2)}`);
    const text = $(this.el, 'voyageText');
    const label = (left: number): string => `Cargo ${kg.toFixed(1)} kg · ${left.toFixed(1)} s left`;
    text.textContent = label(secs);
    this.openOv('voyageOv');
    const t0 = performance.now();
    const bar = $(this.el, 'voyageBar');
    const tick = (): void => {
      if (!this.openSet.has('voyageOv')) return; // turned back
      const f = Math.min(1, (performance.now() - t0) / (secs * 1000));
      bar.style.width = `${(f * 100).toFixed(1)}%`;
      ov.style.setProperty('--p', f.toFixed(3));
      text.textContent = label(Math.max(0, secs * (1 - f)));
      if (f >= 1) {
        this.closeOv('voyageOv');
        done();
        return;
      }
      requestAnimationFrame(tick);
    };
    bar.style.width = '0%';
    requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------------ aquarium
  private ttab: 'hold' | 'tank' = 'hold';

  /** The aquarium screen: the whole screen is the tank, with the fish swimming in it. */
  openTank(): void {
    this.ttab = this.app.progress.hold.length === 0 && this.app.progress.tank.length > 0 ? 'tank' : 'hold';
    this.renderTankScreen();
    this.openOv('tankScr');
    this.startGillBubbles();
  }

  // ---- gill bubbles: spawned by the page in TANK space (not inside the fish), so each puff stays where it was blown and rises on its own
  private bubbleTimer: number | null = null;
  private nextPuff = new Map<string, number>();
  private reducedMotion = false;

  private startGillBubbles(): void {
    if (this.bubbleTimer !== null) return;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.bubbleTimer = window.setInterval(() => this.gillTick(), 400);
  }

  private stopGillBubbles(): void {
    if (this.bubbleTimer !== null) window.clearInterval(this.bubbleTimer);
    this.bubbleTimer = null;
    this.nextPuff.clear();
    $(this.el, 'tankGBubs').innerHTML = '';
  }

  /** Keep the COLLECT button and the earning rate on the aquarium screen current. */
  private refreshTips(): void {
    const p = this.app.progress;
    const n = p.pendingTips();
    const btn = $<HTMLButtonElement>(this.el, 'tankCollect');
    btn.classList.toggle('hidden', n < 1);
    const html = `COLLECT TIPS · ${n} ${COIN}`;
    if (btn.dataset.n !== String(n)) {
      btn.dataset.n = String(n);
      btn.innerHTML = html;
    }
  }

  /** A little shower of coins from the button, for the collecting. */
  private burstCoins(from: HTMLElement): void {
    if (this.reducedMotion) return;
    const box = $(this.el, 'tankScr').getBoundingClientRect();
    const r = from.getBoundingClientRect();
    for (let i = 0; i < 9; i++) {
      const c = document.createElement('img');
      c.className = 'coinfly';
      c.src = harbourAsset('coin.png');
      c.alt = '';
      c.style.cssText = `left:${r.left - box.left + r.width / 2}px;top:${r.top - box.top + r.height / 2}px;--dx:${Math.round((Math.random() - 0.5) * 120)}px;--dy:${Math.round(60 + Math.random() * 80)}px;animation-delay:${i * 40}ms`;
      c.addEventListener('animationend', () => c.remove());
      $(this.el, 'tankScr').appendChild(c);
    }
  }

  /** Every so often a fish with gills blows a few bubbles from where its gills are RIGHT NOW (the facing direction is read from its flip). */
  private gillTick(): void {
    if (!this.openSet.has('tankScr')) {
      this.stopGillBubbles();
      return;
    }
    this.refreshTips();
    if (this.reducedMotion) return;
    const box = $(this.el, 'tankScr').getBoundingClientRect();
    const layer = $(this.el, 'tankGBubs');
    const now = performance.now();
    this.el.querySelectorAll<HTMLElement>('.tf[data-gill]').forEach((tf) => {
      const id = tf.dataset.fid ?? '';
      const due = this.nextPuff.get(id) ?? now + Math.random() * 4000;
      this.nextPuff.set(id, due);
      if (now < due) return;
      this.nextPuff.set(id, now + 5000 + Math.random() * 5000);
      const fr = tf.querySelector<HTMLElement>('.fr');
      if (!fr) return;
      const r = fr.getBoundingClientRect();
      if (r.width < 4) return;
      const flipped = parseFloat(/matrix\(([-\d.e]+)/.exec(getComputedStyle(fr).transform)?.[1] ?? '1') < 0;
      const [gx, gy] = (tf.dataset.gill ?? '0.7,0.45').split(',').map(Number);
      const x = r.left - box.left + (flipped ? 1 - gx : gx) * r.width;
      const y = r.top - box.top + gy * r.height;
      const n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) window.setTimeout(() => this.spawnBubble(layer, x + (Math.random() - 0.5) * 5, y - i * 3, box.width), i * 190);
    });
  }

  private spawnBubble(layer: HTMLElement, x: number, y: number, screenW: number): void {
    if (layer.childElementCount > 90) return;
    const b = document.createElement('i');
    b.className = 'gbub';
    const size = Math.max(4, Math.round(screenW * (0.006 + Math.random() * 0.006)));
    b.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;--rise:${Math.round(40 + Math.random() * 60)}px;--dx:${Math.round((Math.random() - 0.5) * 16)}px`;
    b.addEventListener('animationend', () => b.remove());
    layer.appendChild(b);
  }

  private tankSel: string | null = null;

  private selectTankFish(id: string | null): void {
    this.tankSel = this.tankSel === id ? null : id;
    this.el.querySelectorAll<HTMLElement>('.tf').forEach((e) => e.classList.toggle('sel', e.dataset.fid === this.tankSel));
    const info = $(this.el, 'tankInfo');
    const f = this.tankSel ? this.app.progress.tank.find((x) => x.id === this.tankSel) : undefined;
    info.classList.toggle('hidden', !f);
    if (f) info.innerHTML = `<b>${f.name}</b>${f.aberrant ? ' <em>aberrant</em>' : ''} · ${f.weightKg.toFixed(2)} kg · worth ${f.value} ${COIN}`;
  }

  /** A fish for the tank: its 6-frame swim strip (tail wave, pulse, scuttle...), or the plain sprite if there is no strip. */
  private fishFrames(spriteKey: string, name: string): string {
    const strip = fishAnimUrl(spriteKey);
    return strip
      ? `<div class="fr"><img class="strip" src="${strip}" alt="${name}" /></div>`
      : `<div class="fr still"><img src="${spriteUrlFromKey(spriteKey)}" alt="${name}" /></div>`;
  }

  private renderTankScreen(): void {
    const p = this.app.progress;
    const t = p.tankSpec;
    const weird = p.tank.filter((f) => f.aberrant).length;
    const scr = $(this.el, 'tankScr');
    scr.className = `tankscr lvl-${p.tankLevel}${this.openSet.has('tankScr') ? '' : ' hidden'}`;
    const rate = p.tipsPerMinute;
    $(this.el, 'tankTitle').innerHTML = `<b>${t.name}</b><span>${p.tank.length}/${t.capacity} fish${weird ? ` · ${weird} aberrant` : ''}</span><span>${rate > 0 ? `tips ≈ ${rate.toFixed(rate < 10 ? 1 : 0)}/min ${COIN}` : 'no tips yet – add fish'}</span>`;
    this.refreshTips();
    $(this.el, 'tankEmpty').classList.toggle('hidden', p.tank.length > 0);
    // bubbles drifting up (a fixed set: pure decoration)
    const bubbles = $(this.el, 'tankBubbles');
    if (!bubbles.firstChild) {
      bubbles.innerHTML = Array.from({ length: 16 }, (_, i) => {
        const x = (i * 37 + 11) % 97;
        const size = 6 + ((i * 5) % 9);
        return `<i class="bub" style="--x:${x}%;--b:${size}px;--d:${9 + ((i * 7) % 11)}s;--dl:-${(i * 3) % 14}s"></i>`;
      }).join('');
    }
    // the swimming fish: each gets its own lane, speed and size (stable per fish, so adding one does not reshuffle the rest)
    $(this.el, 'tankFishes').innerHTML = p.tank
      .map((f) => {
        const kind = describeFish(f.spriteKey);
        const lane = swimLane(f.id, kind?.sizeScale ?? 0.75, kind?.habitat ?? 'open', kind?.motion ?? 'swim');
        const place = lane.bottom !== null ? `--b:${lane.bottom.toFixed(1)}%;` : `--y:${lane.top}%;`;
        const habitat = kind?.habitat ?? 'open';
        return `<div class="tf ${habitat}${lane.still ? ' still' : ''}${f.aberrant ? ' ab' : ''}${f.id === this.tankSel ? ' sel' : ''}" data-fid="${f.id}"${kind?.gills ? ` data-gill="${gillAnchor(f.spriteKey).join(',')}"` : ''} title="${f.name}" style="${place}--x:${lane.x}%;--dur:${lane.dur}s;--delay:${lane.delay}s;--w:${lane.width.toFixed(1)}%;--fd:${lane.frameDelay}s;--cyc:${lane.cycle}s;--dy:${lane.drift}vh;--vdur:${lane.driftDur}s;--vdelay:${lane.driftDelay}s"><div class="drift"><div class="bob">${this.fishFrames(f.spriteKey, f.name)}</div></div></div>`;
      })
      .join('');
    if (this.tankSel && !p.tank.some((x) => x.id === this.tankSel)) this.selectTankFish(null);
  }

  private renderTank(): void {
    const p = this.app.progress;
    const t = p.tankSpec;
    const weird = p.tank.filter((f) => f.aberrant).length;
    $(this.el, 'tankSummary').textContent = `— ${t.name} · ${p.tank.length}/${t.capacity} fish${weird ? ` · ${weird} aberrant` : ''}`;
    const br = tipsBreakdown(p.tank, t);
    const n = p.nextTank;
    const earn = `Visitors tip <b>${br.total.toFixed(1)}</b> ${COIN}/min (ticket ×${t.ticket}, variety +${Math.round((br.variety - 1) * 100)}%; aberrant fish draw ×1.5); up to ${TIPS_CAP_MIN / 60} hours of tips wait for you.`;
    $(this.el, 'tankHint').innerHTML = `${earn}<br>` + (n
      ? `Next: <b>${n.name}</b> – room for ${n.capacity} fish, species up to difficulty ${'★'.repeat(n.maxTier)}${n.aberrant && !t.aberrant ? ', and aberrant forms' : ''}, ticket ×${n.ticket}. This tank takes difficulty ${'★'.repeat(t.maxTier)}${t.aberrant ? ' and aberrant forms' : ', no aberrant forms'}.`
      : `The ${t.name} holds anything the sea can offer.`);
    const buy = $<HTMLButtonElement>(this.el, 'tankBuy');
    buy.innerHTML = n ? `UPGRADE: ${n.name.toUpperCase()} · ${n.cost} ${COIN}` : 'BEST AQUARIUM OWNED';
    buy.disabled = !n || !p.canBuyTank();
    this.el.querySelectorAll<HTMLElement>('[data-ttab]').forEach((b) => b.classList.toggle('on', b.dataset.ttab === this.ttab));

    const list = $(this.el, 'tankList');
    list.innerHTML = '';
    if (this.ttab === 'hold') {
      if (p.hold.length === 0) list.innerHTML = '<p class="small">Your fish hold is empty. Catch something first!</p>';
      for (const f of p.hold) {
        const ok = p.tankAccepts(f);
        const row = document.createElement('div');
        row.className = `trow${f.aberrant ? ' weird' : ''}${ok.ok ? '' : ' no'}`;
        row.innerHTML = `<img src="${spriteUrlFromKey(f.spriteKey)}" alt="" /><div class="tinfo"><b>${f.name}</b><span>${f.weightKg.toFixed(2)} kg · ${f.value} ${COIN}</span>${ok.ok ? `<em class="gain">+${Math.max(0, tipsPerMinute([...p.tank, f], t) - br.total).toFixed(2)}/min tips</em>` : `<em>${ok.reason}</em>`}</div><button class="btn" data-add="${f.id}" ${ok.ok ? '' : 'disabled'}>ADD</button>`;
        list.appendChild(row);
      }
    } else {
      if (p.tank.length === 0) list.innerHTML = '<p class="small">Nothing in the tank yet.</p>';
      for (const f of p.tank) {
        const row = document.createElement('div');
        row.className = `trow${f.aberrant ? ' weird' : ''}`;
        row.innerHTML = `<img src="${spriteUrlFromKey(f.spriteKey)}" alt="" /><div class="tinfo"><b>${f.name}</b><span>${f.weightKg.toFixed(2)} kg · earns ${(br.per[p.tank.indexOf(f)] ?? 0).toFixed(2)}/min</span></div><button class="btn" data-ret="${f.id}">TO HOLD</button>`;
        list.appendChild(row);
      }
    }
  }

  // ------------------------------------------------------------------ boat workshop + research journal
  private wtab: 'boat' | 'hold' = 'boat';

  openWorkshop(): void {
    this.renderWorkshop();
    this.openOv('boatOv');
  }

  private renderWorkshop(): void {
    const p = this.app.progress;
    $(this.el, 'boatCoins').textContent = `— you have ${p.coins} coins`;
    this.el.querySelectorAll<HTMLElement>('[data-wtab]').forEach((b) => b.classList.toggle('on', b.dataset.wtab === this.wtab));
    const list = $(this.el, 'boatList');
    list.innerHTML = '';
    const buy = $<HTMLButtonElement>(this.el, 'boatBuy');
    if (this.wtab === 'boat') {
      for (const b of BOATS) {
        const owned = b.level <= p.boatLevel;
        const next = b.level === p.boatLevel + 1;
        const opens = LOCATIONS.filter((l) => l.unlock.boat === b.level && b.level > 1).map((l) => l.name);
        const card = document.createElement('div');
        card.className = `gear-card${owned ? ' owned' : ''}${next ? ' next' : ''}`;
        card.innerHTML = `<b>${b.name}</b><span class="tag">Level ${b.level}${b.level === p.boatLevel ? ' · YOUR BOAT' : owned ? ' · owned' : ` · ${b.cost} ${COIN}`}</span>
          <span class="meta">${b.blurb}</span>
          <span class="meta">${b.speed > 1 ? `Sails home ${Math.round((1 - 1 / b.speed) * 100)}% faster` : 'Standard speed home'}</span>
          ${opens.length ? `<span class="unlocks">Needed for: ${opens.join(', ')}</span>` : ''}`;
        list.appendChild(card);
      }
      const n = p.nextBoat;
      buy.innerHTML = n ? `BUY ${n.name.toUpperCase()} · ${n.cost} ${COIN}` : 'BEST BOAT OWNED';
      buy.disabled = !n || !p.canBuyBoat();
    } else {
      for (const h of HOLDS) {
        const owned = h.level <= p.holdLevel;
        const next = h.level === p.holdLevel + 1;
        const card = document.createElement('div');
        card.className = `gear-card${owned ? ' owned' : ''}${next ? ' next' : ''}`;
        card.innerHTML = `<b>${h.name}</b><span class="tag">Level ${h.level}${h.level === p.holdLevel ? ' · IN USE' : owned ? ' · owned' : ` · ${h.cost} ${COIN}`}</span>
          <span class="meta">${h.cols} × ${h.rows} = ${h.capacity} storage slots. Fish are fitted in like pieces: big fish take more room.</span>`;
        list.appendChild(card);
      }
      const n = p.nextHold;
      buy.innerHTML = n ? `BUY ${n.name.toUpperCase()} · ${n.cost} ${COIN}` : 'BIGGEST HULL OWNED';
      buy.disabled = !n || !p.canBuyHold();
    }
  }

  openResearch(): void {
    this.renderResearch();
    this.openOv('researchOv');
  }

  private renderResearch(): void {
    const p = this.app.progress;
    $(this.el, 'rpBalance').textContent = `— ${p.researchPoints} research points`;
    const list = $(this.el, 'techList');
    list.innerHTML = '';
    for (const t of TECHNIQUES) {
      const lv = p.techniqueLevel(t.id);
      const cost = nextCost(t, lv);
      const pips = Array.from({ length: t.costs.length }, (_, i) => (i < lv ? '●' : '○')).join(' ');
      const card = document.createElement('div');
      card.className = `tech-card${cost === null ? ' maxed' : ''}`;
      card.innerHTML = `<b>${t.icon} ${t.name}</b><span class="pips">${pips}</span>
        <span class="meta">${t.blurb}</span>
        <span class="unlocks">${effectText(t, lv)}${cost !== null ? ` → ${effectText(t, lv + 1)}` : ' (max)'}</span>
        <button class="btn" data-tech="${t.id}" ${cost !== null && p.researchPoints >= cost ? '' : 'disabled'}>${cost === null ? 'MASTERED' : `RESEARCH · ${cost} RP`}</button>`;
      list.appendChild(card);
    }
  }

  // ------------------------------------------------------------------ aberration log
  private log = false;

  /** Open the collection. With a species id it opens that fish's info page. */
  openLog(speciesId?: string): void {
    if (this.log || !this.app.started) return;
    this.buildLog();
    this.log = true;
    $(this.el, 'logOv').classList.remove('hidden');
    this.modal++;
    this.setTab('fish');
    if (speciesId && SPECIES[speciesId]) this.showDetail(speciesId);
  }

  private closeLog(): void {
    if (!this.log) return;
    this.log = false;
    $(this.el, 'logOv').classList.add('hidden');
    this.modal = Math.max(0, this.modal - 1);
    this.refreshHold();
  }

  private setTab(tab: 'fish' | 'aberr'): void {
    const codex = this.app.codex;
    this.el.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    this.showDetail(null);
    $(this.el, 'fishGrid').classList.toggle('hidden', tab !== 'fish');
    $(this.el, 'logGrid').classList.toggle('hidden', tab !== 'aberr');
    $(this.el, 'abHint').classList.toggle('hidden', tab !== 'aberr');
    $(this.el, 'logSummary').textContent = tab === 'fish' ? `— ${codex.speciesCount} / ${ALL_SPECIES.length} species` : `— ${codex.count} / ${codex.total} aberrations`;
  }

  /** The info page for one species (null returns to the grid). */
  private showDetail(id: string | null): void {
    const det = $(this.el, 'fishDetail');
    const grid = $(this.el, 'fishGrid');
    if (!id) {
      det.classList.add('hidden');
      grid.classList.remove('hidden');
      return;
    }
    const sp = SPECIES[id];
    const codex = this.app.codex;
    const rec = codex.speciesRecord(id);
    const homes = habitatsOf(id).map((l) => l.name).join(', ');
    const abs = ABERRATIONS.filter((a) => a.speciesId === id);
    const absHtml = abs
      .map((a) => {
        const key = aberrationKey(a);
        const known = codex.has(key);
        const r = codex.aberrationRecord(key);
        return `<div class="fd-ab ${known ? 'found' : 'locked'}"><img src="${aberrantSpriteUrl(key)}" alt="" /><span>${known ? a.name : '???'}</span>${r ? `<span class="w">${r.minKg.toFixed(2)}–${r.maxKg.toFixed(2)} kg</span>` : ''}</div>`;
      })
      .join('');
    det.innerHTML = `<div class="fd-art"><img src="${spriteUrlFromKey(sp.spriteKey)}" alt="" /></div>
      <div class="fd-info">
        <h3>${sp.name}</h3>
        <div class="stars">${'★'.repeat(sp.tier)}${'☆'.repeat(5 - sp.tier)} <span class="small">difficulty</span></div>
        <dl>
          <dt>Size</dt><dd>${sp.weightRangeKg[0]}–${sp.weightRangeKg[1]} kg</dd>
          <dt>Heaviest</dt><dd>${rec ? `${rec.maxKg.toFixed(2)} kg` : '—'}</dd>
          <dt>Lightest</dt><dd>${rec ? `${rec.minKg.toFixed(2)} kg` : '—'}</dd>
          <dt>Caught</dt><dd>${rec ? `${rec.count}×` : '—'}</dd>
          <dt>Found in</dt><dd>${homes || '—'}</dd>
        </dl>
        ${abs.length ? `<div class="fd-abs"><span class="small">Aberrant forms ${abs.filter((a) => codex.has(aberrationKey(a))).length}/${abs.length}</span><div class="fd-ab-row">${absHtml}</div></div>` : ''}
        <button class="btn" data-id="fdBack">‹ ALL FISH</button>
      </div>`;
    det.classList.remove('hidden');
    grid.classList.add('hidden');
  }

  private buildLog(): void {
    const codex = this.app.codex;
    const fish = $(this.el, 'fishGrid');
    fish.innerHTML = '';
    for (const sp of ALL_SPECIES) {
      const known = !!codex.speciesRecord(sp.id);
      const card = document.createElement('div');
      card.className = `fish-card ${known ? 'found' : 'locked'}`;
      card.dataset.species = sp.id;
      card.innerHTML = `<img src="${spriteUrlFromKey(sp.spriteKey)}" alt="" /><b>${known ? sp.name : '???'}</b><span class="tag">${known ? '★'.repeat(sp.tier) : 'Not yet caught'}</span>`;
      fish.appendChild(card);
    }
    const grid = $(this.el, 'logGrid');
    grid.innerHTML = '';
    for (const a of ABERRATIONS) {
      const key = aberrationKey(a);
      const known = codex.has(key);
      const base = SPECIES[a.speciesId];
      const card = document.createElement('div');
      card.className = `log-card ${known ? 'found' : 'locked'}`;
      card.innerHTML = `<img src="${aberrantSpriteUrl(key)}" alt="" />
        <b>${known ? a.name : '???'}</b>
        <span class="tag">${base.name} aberration</span>
        <span class="trait">${known ? a.trait : 'Not yet caught'}</span>
        ${known && codex.aberrationRecord(key) ? `<span class="w">Lightest ${codex.aberrationRecord(key)!.minKg.toFixed(2)} · heaviest ${codex.aberrationRecord(key)!.maxKg.toFixed(2)} kg</span>` : ''}`;
      grid.appendChild(card);
    }
  }

  get currentSnapshot(): SessionSnapshot | null {
    return this.snap;
  }
}
