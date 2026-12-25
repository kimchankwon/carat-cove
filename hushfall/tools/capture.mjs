import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const out = process.argv[2] ?? 'playtest-output/capture';
const url = process.argv[3] ?? 'http://localhost:5417/hushfall/index.html';
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/raw`, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];

async function open(options, clock = false) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(error.message));
  if (clock) await page.clock.install();
  await page.goto(url);
  await page.waitForSelector('[data-go]', { timeout: 12000 });
  await page.waitForTimeout(900);
  return page;
}

const setup = (page, stage, body = '') => page.evaluate(async ([number, code]) => {
  const { game } = window.hushfall;
  game.enterStage(number, null);
  await new Promise((resolve) => { setTimeout(resolve, 1300); });
  if (code) new Function('game', code)(game);
}, [stage, body]);

async function screens(name, options) {
  const page = await open(options);
  const press = (selector) => (options.hasTouch ? page.tap(selector) : page.click(selector));
  const shot = (label) => page.screenshot({ path: `${out}/raw/${name}-${label}.png` });
  await shot('01-title');
  await press('[data-set]');
  await page.waitForTimeout(400);
  await shot('02-settings');
  await press('.sheet .btn.main, .sheet .btn');
  await press('[data-go]');
  await page.waitForTimeout(700);
  await press('[data-hero="13"]');
  await page.waitForTimeout(1300);
  await shot('03-select');
  await press('.info .btn');
  await page.waitForTimeout(1500);
  await shot('04-stage-start');
  const immortal = 'game.player.hp = game.player.maxHp; game.player.invulnerable = 60;';
  for (const [label, stage] of [['05-lagoon', 9], ['06-diamond-stage', 15], ['07-boss', 12]]) {
    await setup(page, stage, immortal);
    await page.waitForTimeout(900);
    await shot(label);
  }
  await page.evaluate(() => { const { game } = window.hushfall; game.crystals = 70; game.enterStage(4, 'market'); });
  await page.waitForTimeout(1700);
  await shot('08-shop');
  await press('[data-leave]');
  await page.waitForTimeout(1400);
  await shot('09-portals');
  await page.evaluate(() => { const { game } = window.hushfall; void game.offer(game.drawCards(3, true), 'Pick a card.'); });
  await page.waitForTimeout(900);
  await shot('10-cards');
  await press('.card');
  await page.waitForTimeout(400);
  if (options.hasTouch) await page.tap('.pause-btn'); else await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await shot('11-pause');
  await press('[data-resume]');
  await page.evaluate(() => { const { game } = window.hushfall; game.phase = 'fight'; const p = game.player; p.hp = 1; p.invulnerable = 0; p.shieldReady = 0; game.stats.revive = 0; p.dashing = 0; p.hurt(50, 0); });
  await page.waitForTimeout(4200);
  await shot('12-run-over');
}

async function strips(hero, list) {
  const page = await open({ viewport: { width: 1280, height: 720 } }, true);
  await page.evaluate((index) => { void window.hushfall.begin(index); }, hero);
  await page.waitForTimeout(2600);
  for (const [name, stage, code, step, count] of list) {
    await setup(page, stage, `
      const p = game.player; game.input.pilot = null; p.hp = p.maxHp; p.x = 0; p.z = 2; p.aim = 0; p.skillTimer = 0; p.gauge = 0;
      window.hushfall.game.foes.slice(4).forEach((foe) => { foe.x = 8; });
      document.querySelector('.shout')?.remove();
      ${code}`);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 300));
    for (let i = 0; i < count; i++) {
      await page.clock.runFor(step);
      await page.screenshot({ path: `${out}/raw/strip-${name}-${String(i).padStart(2, '0')}.png`, clip: { x: 340, y: 130, width: 600, height: 420 } });
    }
    await page.clock.resume();
    await page.evaluate(() => { const { game } = window.hushfall; game.input.pilot = null; game.input.release(); });
  }
}

const dummy = 'game.foes.forEach((foe, i) => { foe.x = i ? 7 : 2; foe.z = 2; foe.stun = 9; });';
const hold = (body) => `const s = {}; game.input.pilot = (input) => { input.device = 'keys'; input.moveX = 0; input.moveZ = 0; ${body} };`;
await Promise.all([
  screens('desktop', { viewport: { width: 1440, height: 810 } }),
  screens('phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }),
  screens('landscape', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }),
  strips(5, [
    ['walk', 1, `game.foes.forEach((foe) => { foe.x = 9; foe.stun = 9; }); ${hold('input.moveX = 1;')}`, 60, 8],
    ['dash', 1, `game.foes.forEach((foe) => { foe.x = 9; foe.stun = 9; }); ${hold('input.moveX = 1; if (!s.done) { s.done = true; input.press("dash"); }')}`, 40, 8],
    ['attack-combo', 1, `${dummy} game.foes[0].hp = 900; ${hold('input.held.attack = true;')}`, 70, 12],
    ['player-hurt', 1, `${dummy} game.foes[0].x = 4; p.invulnerable = 0; p.shieldReady = 0; game.after(0.05, () => p.hurt(20, 0));`, 60, 8],
  ]),
  strips(13, [
    ['monster-death', 1, `${dummy} game.foes[0].hp = 1; game.after(0.05, () => game.damageFoe(game.foes[0], 40, { source: 'basic', color: 0x86aef0, force: 8, heavy: 1 }));`, 60, 12],
    ['bongbongee-skill', 3, `${dummy} game.foes[0].hp = 900; ${hold('if (!s.done) { s.done = true; input.press("skill"); }')}`, 80, 12],
    ['bongbongee-ultimate', 5, `${dummy} game.foes.forEach((foe) => { foe.hp = 900; }); p.gauge = 100; ${hold('if (!s.done) { s.done = true; input.press("ultimate"); }')}`, 200, 12],
  ]),
]);
await browser.close();
const sheet = (glob, tile, size, name) => execFileSync('sh', ['-c', `magick montage ${out}/raw/${glob} -tile ${tile} -geometry ${size}+4+4 -background '#111' -quality 88 ${out}/${name}.jpg`]);
sheet('desktop-*.png', '3x', '840x473', 'desktop');
sheet('phone-*.png', '6x', '330x714', 'phone');
sheet('landscape-*.png', '3x', '680x314', 'landscape');
for (const name of ['walk', 'dash', 'attack-combo', 'player-hurt', 'monster-death', 'bongbongee-skill', 'bongbongee-ultimate']) sheet(`strip-${name}-*.png`, '4x', '480x336', `strip-${name}`);
console.log(out, 'errors', [...new Set(errors)]);
