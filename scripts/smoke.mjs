#!/usr/bin/env node
/**
 * Browser smoke test: drives the real game in headless Chrome through a whole fishing loop using
 * touch (pointer) events on the on-screen buttons, and saves screenshots to ./smoke-out/.
 *
 *   VITE_DEV_FLAGS=1 npm run build && npm run preview &   (or npm run dev) - the flag enables ?unlockall, which is off in deployed builds
 *   SMOKE_URL=http://localhost:4173 npm run smoke   (the test adds ?debug&quiet itself: window.__fishing without the sensor HUD in the screenshots)
 *
 * Needs `playwright-core` and a local Google Chrome (channel: 'chrome') – no browser download.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.env.SMOKE_URL ?? 'http://localhost:5173';
const OUT = new URL('../smoke-out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// Browsers log a bare "Failed to load resource" for every 404 without saying which file, so report failed requests by URL instead.
page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errors.push(m.text()));
page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));

const state = () => page.evaluate(() => window.__fishing.session.state);
const snap = () => page.evaluate(() => window.__fishing.session.getSnapshot());
const shot = (n) => page.screenshot({ path: `${OUT}${n}.png` });
const until = async (pred, ms, what) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (await pred()) return;
    await page.waitForTimeout(40);
  }
  throw new Error(`timeout waiting for ${what} (state=${await state()})`);
};
const check = (cond, msg) => {
  if (!cond) throw new Error('ASSERT: ' + msg);
  console.log('  ✔', msg);
};

try {
  const mode = () => page.evaluate(() => window.__fishing.app.mode);
  const app = (fn, arg) => page.evaluate(fn, arg);
  const startGame = async () => {
    await page.waitForSelector('[data-id="startTouch"]');
    await page.waitForTimeout(500);
    await page.tap('[data-id="startTouch"]');
    await until(async () => (await page.evaluate(() => window.__fishing.app.started)) === true, 5000, 'game start');
    await until(async () => (await mode()) === 'harbour', 5000, 'harbour scene');
  };

  // ---- phase 0: progression WITHOUT the unlockall cheat - locks, selling, buying a rod, the unlock that follows ----
  await page.goto(BASE + '/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/?fast=1&debug=1&quiet=1&seed=7&coins=250`); // 250 coins = exactly the Fiberglass Rod
  await startGame();
  await page.waitForTimeout(1500); // the signs fade in after the title -> harbour transition
  await page.locator('.hlabel[data-spot="gearShop"]').tap({ force: true });
  await page.waitForSelector('[data-id="gearBuy"]', { state: 'visible' });
  check(true, 'tapping a shop sign opens that shop');
  await page.tap('[data-id="gearClose"]');
  await page.tap('[data-id="sail"]');
  await page.waitForSelector('.dest-card', { state: 'visible' });
  check((await page.locator('.dest-card.locked').count()) === 7, 'a fresh player sees 7 of the 8 locations locked');
  check(await page.locator('[data-sail="atlantis"]').isDisabled(), 'the locked location\'s button is disabled');
  await shot('02c-locked-destinations');
  await app(() => window.__fishing.app.travelToLocation('atlantis')); // even bypassing the button, sailing is refused
  await page.waitForTimeout(700);
  check((await mode()) === 'harbour', 'sailing to a locked location is refused');
  check(/locked/i.test(await page.locator('[data-id="toast"]').textContent()), 'the refusal says why');
  await page.tap('[data-id="destClose"]');

  await app(() => window.__fishing.app.progress.recordCatch({ speciesId: 'tilapia', speciesName: 'Tilapia', weightKg: 1.2, hookQuality: 'GOOD', spriteKey: 'fish-tilapia', tier: 1, rarity: 'COMMON' }));
  await app(() => window.__fishing.app.ui.openMarket());
  await page.waitForSelector('[data-id="sellAll"]', { state: 'visible' });
  await shot('02h-fish-market');
  const coinsBefore = await app(() => window.__fishing.app.progress.coins);
  await page.locator('[data-id="sellAll"]').tap({ force: true });
  check((await app(() => window.__fishing.app.progress.coins)) > coinsBefore, 'selling the hold pays coins');
  await page.tap('[data-id="marketClose"]');

  await app(() => window.__fishing.app.ui.openGear());
  await page.waitForSelector('[data-id="gearBuy"]', { state: 'visible' });
  await shot('02d-gear-shop');
  await page.locator('[data-id="gearBuy"]').tap({ force: true });
  check((await app(() => window.__fishing.app.progress.gearLevel)) === 2, 'buying the Fiberglass Rod works');
  await page.tap('[data-id="gearClose"]');

  // boat workshop: the Skiff is out of reach with no coins; the hold tab lists the upgrades
  await app(() => window.__fishing.app.ui.openWorkshop());
  await page.waitForSelector('[data-id="boatBuy"]', { state: 'visible' });
  check(await page.locator('[data-id="boatBuy"]').isDisabled(), 'the Skiff cannot be bought without the coins');
  await shot('02f-boat-workshop');
  await page.locator('[data-wtab="hold"]').tap({ force: true });
  check((await page.locator('#ui .gear-card').count()) >= 4, 'the workshop lists the fish hold upgrades');
  await page.tap('[data-id="boatClose"]');

  // research journal: points buy a technique
  await app(() => window.__fishing.app.progress.addResearch(30));
  await app(() => window.__fishing.app.ui.openResearch());
  await page.waitForSelector('.tech-card', { state: 'visible' });
  check((await page.locator('.tech-card').count()) === 8, 'the research journal lists 8 techniques');
  await shot('02g-research');
  await page.locator('[data-tech="quickEyes"]').tap({ force: true });
  check((await app(() => window.__fishing.app.progress.techniqueLevel('quickEyes'))) === 1, 'spending research points learns a technique');
  await page.tap('[data-id="researchClose"]');

  // hull storage: a catch occupies slots in a grid, and a heavy hull makes the sail home take time
  await app(() => {
    const p = window.__fishing.app.progress;
    for (const [id, name, kg, tier] of [['carp', 'Carp', 6, 3], ['perch', 'Perch', 0.9, 1], ['catfish', 'Catfish', 5, 3], ['eel', 'Eel', 2, 3], ['sardine', 'Sardine', 0.1, 1], ['cod', 'Cod', 18, 3]]) {
      p.recordCatch({ speciesId: id, speciesName: name, weightKg: kg, hookQuality: 'GOOD', spriteKey: 'fish-' + id, tier, rarity: 'COMMON' });
    }
  });
  await app(() => window.__fishing.app.ui.openHull());
  await page.waitForSelector('.hf', { state: 'visible' });
  check((await page.locator('.hf').count()) === (await app(() => window.__fishing.app.progress.hold.length)), 'every fish in the hull is drawn on the grid');
  await page.locator('.hf').first().tap({ force: true }); // pick a fish up
  await page.waitForTimeout(300);
  await shot('02l-hull-storage');
  check((await app(() => window.__fishing.app.progress.voyageSeconds)) > 0, 'a loaded hull makes the sail home take time');
  await page.locator('[data-id="hullClose"]').tap({ force: true });
  await app(() => window.__fishing.app.progress.sellAll());
  check((await app(() => window.__fishing.app.progress.voyageSeconds)) === 0, 'an empty hull sails home at once');

  // aquarium: a full-screen tank; keep a fish in it from the management panel and watch it swim
  await app(() => window.__fishing.app.progress.recordCatch({ speciesId: 'perch', speciesName: 'Perch', weightKg: 0.8, hookQuality: 'GOOD', spriteKey: 'fish-perch', tier: 1, rarity: 'COMMON' }));
  await app(() => window.__fishing.app.ui.openTank());
  await page.waitForSelector('[data-id="tankScr"]', { state: 'visible' });
  check(await page.locator('[data-id="tankEmpty"]').isVisible(), 'an empty aquarium says so');
  await page.locator('[data-id="tankManage"]').tap({ force: true });
  await page.waitForSelector('[data-add]', { state: 'visible' });
  await page.locator('[data-add]').first().tap({ force: true });
  check((await app(() => window.__fishing.app.progress.tank.length)) === 1, 'a fish can be moved from the hold into the aquarium');
  await page.locator('[data-id="tankClose"]').tap({ force: true });
  await page.waitForSelector('.tf', { state: 'attached' });
  await page.waitForTimeout(600);
  check((await page.locator('.tf').count()) === 1, 'the aquarium screen shows the fish swimming');
  check((await app(() => window.__fishing.app.progress.pendingTips(Date.now() + 3 * 3600 * 1000))) > 0, 'the aquarium earns visitor tips over time');
  await page.locator('[data-id="tankBack"]').tap({ force: true });

  // a well-stocked Reef Tank for the screenshots: upgrade twice, then keep a varied collection (two aberrant forms among them)
  await app(() => {
    const p = window.__fishing.app.progress;
    p.grant(3000);
    p.buyNextTank();
    p.buyNextTank();
    const common = [['koi', 'Koi', 3.2, 2], ['goldfish', 'Goldfish', 0.3, 2], ['tilapia', 'Tilapia', 1.4, 1], ['seahorse', 'Seahorse', 0.05, 2], ['sea-turtle', 'Sea Turtle', 60, 3], ['jellyfish', 'Jellyfish', 2.5, 3], ['arowana', 'Arowana', 4.5, 4], ['royal-angelfish', 'Royal Angelfish', 2, 4], ['catfish', 'Catfish', 5, 3]];
    for (const [id, name, kg, tier] of common) {
      const r = p.recordCatch({ speciesId: id, speciesName: name, weightKg: kg, hookQuality: 'GOOD', spriteKey: 'fish-' + id, tier, rarity: 'COMMON' });
      p.keepInTank(r.id, r);
    }
    for (const [key, name, base, tier] of [['koi-ember', 'Ember Koi', 'koi', 2], ['sardine-hollow', 'Hollow Sardine', 'sardine', 1]]) {
      const r = p.recordCatch({ speciesId: key, speciesName: name, weightKg: 1, hookQuality: 'PERFECT', spriteKey: 'fish-ab-' + key, tier, rarity: 'ABERRANT', aberration: { key, name, trait: '', baseSpeciesId: base } });
      p.keepInTank(r.id, r);
    }
  });
  await app(() => window.__fishing.app.ui.openTank());
  await page.waitForSelector('.tf', { state: 'attached' });
  await page.waitForTimeout(2600); // let the fish spread out and a few gill bubbles rise
  await shot('02i-aquarium');
  check((await page.locator('.tf').count()) === (await app(() => window.__fishing.app.progress.tank.length)), 'every kept fish is swimming in the tank');
  await page.locator('[data-id="tankManage"]').tap({ force: true });
  await page.waitForSelector('[data-add],[data-ret]', { state: 'attached' });
  await page.waitForTimeout(400);
  await shot('02k-aquarium-manage');
  await page.locator('[data-id="tankClose"]').tap({ force: true });
  await page.locator('[data-id="tankBack"]').tap({ force: true });
  await page.tap('[data-id="sail"]');
  await page.waitForSelector('.dest-card', { state: 'visible' });
  check((await page.locator('.dest-card.locked').count()) === 6, 'the new rod unlocked Driftwood Bay');
  check(await page.locator('[data-sail="driftwood"]').isEnabled(), 'its FISH HERE button is now enabled');
  await page.tap('[data-id="destClose"]');

  // ---- main playthrough, with every location open ----
  await page.evaluate(() => localStorage.clear());
  await page.goto(`${BASE}/?fast=1&debug=1&quiet=1&seed=7&unlockall=1`); // unlockall: the rest of the test visits every location
  await page.waitForSelector('[data-id="startTouch"]');
  await page.waitForTimeout(800);
  await shot('01-start');
  await startGame();
  check(true, 'game starts in the harbour');
  await page.waitForTimeout(1500); // let the title -> harbour transition finish
  await shot('02-harbour');

  // the aberration log lists every aberrant sub-species (locked silhouettes until caught)
  await page.tap('[data-id="openLog"]');
  await page.waitForSelector('.fish-card', { state: 'visible' });
  const fishCards = await page.locator('.fish-card').count();
  await shot('02e-collection');
  check(fishCards === 41, `collection lists 41 species (${fishCards})`);
  await page.tap('[data-tab="aberr"]');
  await page.waitForSelector('.log-card', { state: 'visible' });
  const logCards = await page.locator('.log-card').count();
  await shot('02b-aberration-log');
  check(logCards === 101, `aberration log lists 101 entries (${logCards})`);
  await page.tap('[data-id="logClose"]');

  // tapping a shop is a "coming soon" stub; the SET SAIL button opens the destination picker
  await page.tap('[data-id="sail"]');
  await page.waitForSelector('[data-sail="stillwater"]', { state: 'visible' });
  await shot('03-destinations');
  const cards = await page.locator('.dest-card').count();
  check(cards === 8, `destination picker lists 8 locations (${cards})`);

  // visit every location (screenshots), then fish at Stillwater for the real playthrough
  for (const id of ['driftwood', 'mistveil', 'frostbite', 'jadelotus', 'trench', 'cinder', 'atlantis', 'stillwater']) {
    if (!(await page.locator('[data-sail="' + id + '"]').isVisible())) {
      await page.evaluate(() => window.__fishing.app.travelToHarbour());
      await until(async () => (await mode()) === 'harbour', 5000, 'back in harbour');
      await page.tap('[data-id="sail"]');
      await page.waitForSelector('[data-sail="' + id + '"]', { state: 'visible' });
    }
    await page.tap('[data-sail="' + id + '"]');
    await until(async () => (await mode()) === 'fishing', 6000, `fishing scene ${id}`);
    await until(async () => (await page.evaluate(() => window.__fishing.app.location.id)) === id, 3000, `location ${id}`);
    await page.waitForTimeout(700);
    await shot(`04-${id}`);
    check(true, `can sail to ${id}`);
  }
  check((await state()) === 'IDLE', 'enters IDLE at the fishing spot');
  await shot('05-idle');

  // aim with the touch pads, then cast
  const hold = async (sel, ms) => {
    const b = await page.locator(sel).boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); // tap is enough to register a press
    await page.waitForTimeout(ms);
  };
  await page.evaluate(() => { const t = window.__fishing.app.touch; t.press('right'); t.press('up'); });
  await page.waitForTimeout(500);
  await page.evaluate(() => { const t = window.__fishing.app.touch; t.release('right'); t.release('up'); });
  check((await state()) === 'AIMING', 'tilt/pad input starts AIMING');
  await shot('06-aiming');
  await page.tap('[data-id="main"]');
  await until(async () => (await state()) === 'CASTING', 2000, 'CASTING');
  await shot('07-casting');
  await until(async () => (await state()) === 'WAITING_FOR_BITE', 3000, 'WAITING_FOR_BITE');
  check(true, 'cast lands → WAITING_FOR_BITE');
  await shot('08-waiting');
  await until(async () => (await state()) === 'BITE_DETECTED', 8000, 'BITE_DETECTED');
  await page.waitForTimeout(350);
  await shot('09-bite');
  // The HOOK button pulses (a CSS animation), and Playwright's tap waits for an element to stop moving - which it never does
  // within the 1.5 s bite window. The game handles the press itself, so skip the stability wait.
  await page.locator('[data-id="main"]').tap({ force: true }); // HOOK
  await until(async () => (await state()) === 'HOOKING', 1500, 'HOOKING');
  await shot('10-hooking');
  await until(async () => (await state()) === 'FISH_FIGHT', 3000, 'FISH_FIGHT');
  check(true, 'hook → FISH_FIGHT');

  // play the fight like a human: counter the pull, pulse the reel
  const t0 = Date.now();
  let shotFight = false;
  while ((await state()) === 'FISH_FIGHT' && Date.now() - t0 < 70000) {
    const s = await snap();
    await page.evaluate(({ pull, tension }) => {
      const t = window.__fishing.app.touch;
      t.release('left'); t.release('right');
      if (pull > 0.12) t.press('left'); else if (pull < -0.12) t.press('right');
      if (tension < 62) t.press('reel'); else t.release('reel');
    }, { pull: s.fishPull, tension: s.tension });
    if (!shotFight && s.fishDistance < 45) { await shot('11-fight'); shotFight = true; }
    await page.waitForTimeout(30);
  }
  await page.evaluate(() => window.__fishing.app.touch.releaseAll());
  const end = await state();
  await page.waitForTimeout(900);
  await shot('12-result');
  check(end === 'CAUGHT' || end === 'FISH_ESCAPED', `fight ended in a result state (${end})`);
  if (end === 'CAUGHT') {
    const c = await page.evaluate(() => window.__fishing.session.lastCatch);
    check(c.speciesName.length > 0 && c.weightKg > 0, `caught ${c.speciesName} ${c.weightKg}kg`);
  }
  await page.waitForTimeout(700);
  check(await page.locator('[data-id="resHarbour"]').isVisible(), 'the result card offers BACK TO HARBOUR');
  if (end === 'CAUGHT') {
    await page.locator('[data-id="resInfo"]').tap({ force: true });
    await page.waitForSelector('.fish-detail', { state: 'visible' });
    await shot('12b-fish-info');
    check(/kg/.test(await page.locator('.fish-detail').textContent()), 'FISH INFO opens the caught fish in the collection');
    await page.tap('[data-id="logClose"]');
  }
  await page.locator('[data-id="again"]').tap({ force: true });
  await until(async () => (await state()) === 'IDLE', 2000, 'FISH AGAIN → IDLE');
  check(true, 'FISH AGAIN returns to IDLE and a new cast can begin');
  await page.keyboard.press('Space');
  await until(async () => (await state()) === 'CASTING', 2000, 'keyboard cast');
  check(true, 'keyboard Space casts');

  // portrait → rotate overlay
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const rotateVisible = await page.evaluate(() => !document.querySelector('[data-id="rotate"]').classList.contains('hidden'));
  await shot('13-portrait');
  check(rotateVisible, 'portrait shows the rotate-to-landscape overlay');

  check(errors.length === 0, `no page errors (${errors.join(' | ') || 'none'})`);
  console.log('SMOKE PASSED');
} catch (e) {
  console.error('SMOKE FAILED:', e.message, errors);
  await shot('failure').catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
}
