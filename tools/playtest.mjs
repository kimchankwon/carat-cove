import assert from 'node:assert/strict';
import { arg, fillVillage, launch, start } from './browser.mjs';

const url = arg('url', 'http://localhost:5417/');
const browser = await launch();
const state = (page, read) => page.evaluate(`(${read.toString()})(window.cove.game)`);
const until = (page, test, timeout = 20000) => page.waitForFunction(`(${test.toString()})(window.cove.game)`, null, { timeout });
const stand = (page, x, z, dx, dz) => page.evaluate(([x, z, dx, dz]) => Object.assign(window.cove.game.player, { x, z, dx, dz }), [x, z, dx, dz]);
const answer = async (page, text) => {
  await page.waitForSelector('#talk.ready:not([hidden])', { timeout: 15000 });
  await page.locator('#talk .answers button', { hasText: text }).click();
};

let opened = [];
const open = async (options) => {
  const session = await start(browser, options);
  opened.push(session.context);
  return session;
};

const checks = {
  async walking() {
    const { page, errors } = await open({ url });
    const before = await state(page, (g) => ({ x: g.player.x, z: g.player.z }));
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(700);
    await page.keyboard.up('KeyS');
    const after = await state(page, (g) => ({ x: g.player.x, z: g.player.z }));
    assert.ok(after.z - before.z > 1.5, `moved ${after.z - before.z}`);
    await page.mouse.click(980, 560);
    await page.waitForTimeout(1500);
    assert.ok((await state(page, (g) => g.player.x)) > after.x + 1, 'click to walk');
    return errors;
  },
  async gathering() {
    const { page, errors } = await open({ url });
    const tree = await state(page, (g) => { const t = g.village.placed('island').find((i) => i.kind === 'tree-peach' && !g.village.blocked('island', i.x + 0.5, i.z + 1.5)); return { x: t.x, z: t.z }; });
    await stand(page, tree.x + 0.5, tree.z + 1.6, 0, -1);
    await page.waitForSelector('#prompt:has-text("Shake the peach tree")');
    await page.keyboard.press('KeyE');
    assert.equal(await state(page, (g) => g.village.count('peach')), 3);
    const shell = await state(page, (g) => { const s = g.village.placed('island').find((i) => i.kind === 'scallop'); return { x: s.x, z: s.z }; });
    await stand(page, shell.x + 0.5, shell.z + 0.5, 0, 0);
    await page.waitForSelector('#prompt:has-text("pink scallop")');
    await page.keyboard.press('KeyE');
    assert.equal(await state(page, (g) => g.village.count('scallop')), 1);
    return errors;
  },
  async fishing() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { for (let z = 96; z < 111; z++) if (g.village.blocked('island', 62.5, z + 1)) { Object.assign(g.player, { x: 62.5, z: z + 0.4, dx: 0, dz: 1 }); break; } });
    await page.waitForSelector('#prompt:has-text("Fish here")');
    await page.keyboard.press('KeyE');
    await until(page, (g) => g.mode === 'fishing');
    await until(page, (g) => g.cast?.now === 1);
    await page.keyboard.press('KeyE');
    await until(page, (g) => Object.keys(g.village.save.collection).length === 1);
    assert.equal(await state(page, (g) => g.mode), 'play');
    return errors;
  },
  async planting() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { for (let z = 60; z < 90; z++) for (let x = 40; x < 80; x++) if ([0, 1, 2].every((d) => !g.village.itemAt('island', x + d, z) && !g.village.save.paths[`${x + d},${z}`] && !g.village.blocked('island', x + d, z))) { Object.assign(g.player, { x: x + 0.5, z: z + 0.5, dx: 1, dz: 0 }); return; } });
    await page.keyboard.press('KeyI');
    await page.click('.slot[data-value=radish-seed]');
    await page.waitForSelector('#prompt:has-text("Water the sprout")');
    await page.keyboard.press('KeyE');
    await state(page, (g) => { g.clock.offset += 3600000; });
    await page.waitForSelector('#prompt:has-text("Harvest")');
    await page.keyboard.press('KeyE');
    assert.equal(await state(page, (g) => g.village.count('radish')), 3);
    return errors;
  },
  async shopping() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { const shop = g.village.placed('island').find((i) => i.kind === 'shop'); Object.assign(g.player, { x: shop.x + 3.5, z: shop.z + 4.8, dx: 0, dz: -1 }); });
    await page.waitForSelector('#prompt:has-text("Open the shop")');
    await page.keyboard.press('KeyE');
    await page.click('.slot[data-value=strawberry-seed]');
    assert.equal(await state(page, (g) => g.village.save.gems), 102);
    await page.click('[data-act=tab][data-value=sell]');
    await page.click('.slot[data-value=wood]');
    assert.equal(await state(page, (g) => g.village.save.gems), 106);
    await page.click('.close');
    await stand(page, 68, 48.6, 0, -1);
    await page.waitForSelector('#prompt:has-text("Craft something")');
    await page.keyboard.press('KeyE');
    await page.click('[data-act=craft][data-value=fence]');
    assert.equal(await state(page, (g) => g.village.count('fence')), 1);
    return errors;
  },
  async friendship() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { const n = g.neighbours.list.find((one) => !one.inside); n.halt(); n.think = 60; Object.assign(g.player, { x: n.x, z: n.z + 1, dx: 0, dz: -1 }); });
    await page.waitForSelector('#prompt:has-text("Talk to")');
    await page.keyboard.press('KeyE');
    await answer(page, 'Need any help?');
    await answer(page, 'Of course');
    await page.waitForFunction(() => Object.values(window.cove.game.village.save.requests)[0]?.accepted);
    const id = await state(page, (g) => Object.keys(g.village.save.requests)[0]);
    await state(page, (g) => g.village.gain('peach', 2));
    await answer(page, 'Give a gift');
    await page.click('.slot[data-value=peach]');
    await answer(page, 'Bye');
    assert.ok((await state(page, (g) => Object.values(g.village.save.friendship).reduce((a, b) => a + b, 0))) >= 9);
    const kind = await state(page, (g) => { const r = Object.values(g.village.save.requests)[0]; if (r.kind === 'bring') g.village.gain(r.item, r.count); return r.kind; });
    await page.evaluate(([id, kind]) => { const { game } = window.cove; const target = kind === 'bring' ? id : Object.values(game.village.save.requests)[0].to; void game.talkTo(target); }, [id, kind]);
    if (kind === 'bring') await answer(page, 'Hand over');
    await answer(page, 'Bye');
    assert.equal(await state(page, (g) => g.village.save.requestsDone), 1);
    return errors;
  },
  async decorating() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { g.village.gain('bench', 1); Object.assign(g.player, { x: 62.5, z: 62 }); });
    await page.keyboard.press('KeyI');
    await page.click('.slot[data-value=bench]');
    await until(page, (g) => g.mode === 'decorate');
    await page.waitForTimeout(900);
    const before = await state(page, (g) => g.village.placed('island').filter((i) => i.kind === 'bench').length);
    const spot = await state(page, (g) => { for (let z = 63; z < 68; z++) for (let x = 56; x < 68; x++) if (!g.village.canPlace('island', 'bench', x, z, 0)) return g.stage.toScreen(x + 1, 0, z + 0.5, {}); });
    await page.mouse.move(spot.x, spot.y);
    await page.mouse.click(spot.x, spot.y);
    assert.equal(await state(page, (g) => g.village.placed('island').filter((i) => i.kind === 'bench').length), before + 1);
    await page.mouse.click(spot.x, spot.y);
    await page.waitForSelector('[data-act=stow]');
    await page.click('[data-act=stow]');
    assert.equal(await state(page, (g) => g.village.count('bench')), 1);
    await page.click('[data-act=brush][data-value="3"]');
    await page.mouse.click(spot.x, spot.y);
    assert.ok(await state(page, (g) => Object.values(g.village.save.paths).filter((k) => k === 3).length) > 0);
    await page.keyboard.press('KeyB');
    assert.equal(await state(page, (g) => g.mode), 'play');
    return errors;
  },
  async homes() {
    const { page, errors } = await open({ url });
    await state(page, (g) => void g.enterRoom('house'));
    await until(page, (g) => g.place === 'house' && !g.busy);
    await stand(page, 9.5, 2.6, 0, -1);
    await page.waitForSelector('#prompt:has-text("Change who you are")');
    await page.keyboard.press('KeyE');
    const next = await state(page, (g) => g.village.save.residents[0]);
    await page.click(`[data-act=switch][data-value=${next}]`);
    await page.waitForFunction((id) => window.cove.game.village.save.player === id && !window.cove.game.busy, next);
    assert.ok(await state(page, (g) => g.village.save.residents.includes('tamtam')));
    await stand(page, 6, 8, 0, 1);
    await page.keyboard.down('KeyS');
    await until(page, (g) => g.place === 'island');
    await page.keyboard.up('KeyS');
    await page.reload();
    await page.click('[data-act=continue]');
    await until(page, (g) => g.mode === 'play');
    assert.equal(await state(page, (g) => g.village.save.player), next);
    return errors;
  },
  async growing() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { g.village.save.requestsDone = 4; });
    await until(page, (g) => g.village.count('homekit') === 1);
    await page.evaluate(() => { const { game } = window.cove; game.act('pocket', 'homekit'); for (let z = 60; z < 90; z++) for (let x = 40; x < 90; x++) if (!game.village.canPlace('island', 'homekit', x, z, 0)) { game.decor.x = x; game.decor.z = z; game.confirmPlace(); return; } });
    await page.click('[data-act=movein][data-value=kimja]');
    await page.waitForFunction(() => window.cove.game.neighbours.list.some((n) => n.character.id === 'kimja'));
    await until(page, (g) => g.mode === 'play');
    await fillVillage(page);
    await page.evaluate(() => { const { game } = window.cove; for (let z = 30; z < 95; z++) for (let x = 14; x < 110; x++) if (!game.village.canPlace('island', 'stage', x, z, 0)) { void game.startConcert(game.village.put('island', 'stage', x, z, 0)); return; } });
    assert.equal(await state(page, (g) => g.mode), 'concert');
    await page.waitForTimeout(2500);
    await page.screenshot({ path: 'playtest-output/concert.png' });
    await state(page, (g) => { g.concertEnds = 0; });
    await until(page, (g) => g.mode === 'play' && g.village.save.concerts === 1);
    return errors;
  },
  async songs() {
    const { page, errors } = await open({ url });
    const rate = 8000;
    const wave = Buffer.alloc(44 + rate * 4);
    wave.write('RIFF', 0); wave.writeUInt32LE(36 + rate * 4, 4); wave.write('WAVEfmt ', 8); wave.writeUInt32LE(16, 16); wave.writeUInt16LE(1, 20); wave.writeUInt16LE(1, 22); wave.writeUInt32LE(rate, 24); wave.writeUInt32LE(rate * 2, 28); wave.writeUInt16LE(2, 32); wave.writeUInt16LE(16, 34); wave.write('data', 36); wave.writeUInt32LE(rate * 4, 40);
    await page.keyboard.press('KeyM');
    await page.setInputFiles('#songfiles', [{ name: 'Tester - Quiet File.wav', mimeType: 'audio/wav', buffer: wave }, { name: 'Tester - Quiet File.lrc', mimeType: 'text/plain', buffer: Buffer.from('[00:00.10]first test line\n[00:01.00]second test line') }]);
    await page.click('[data-act=song]');
    await page.waitForFunction(() => document.getElementById('lyric').textContent === 'first test line');
    await page.waitForFunction(() => document.getElementById('lyric').textContent === 'second test line');
    await page.click('[data-act=songstop]');
    return errors;
  },
  async saves() {
    const { page, errors } = await open({ url, player: 'nonver' });
    await state(page, (g) => { g.village.save.gems = 777; g.ui.open('settings'); });
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=export]')]);
    const file = await download.path();
    await state(page, (g) => { g.village.save.gems = 1; });
    await page.setInputFiles('#importfile', { name: 'island.json', mimeType: 'application/json', buffer: (await import('node:fs')).readFileSync(file) });
    await until(page, (g) => g.village.save.gems === 777);
    await state(page, (g) => g.ui.open('settings'));
    await page.setInputFiles('#importfile', { name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
    await page.waitForSelector('#toast.show:has-text("not a Carat Cove village")');
    assert.equal(await state(page, (g) => g.village.save.gems), 777);
    return errors;
  },
  async touch() {
    const { page, errors, context } = await open({ url, width: 390, height: 844, scale: 2, touch: true });
    const before = await state(page, (g) => ({ x: g.player.x, z: g.player.z }));
    const client = await context.newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: 640 }] });
    for (let i = 1; i < 8; i++) { await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 90, y: 640 + i * 8 }] }); await page.waitForTimeout(80); }
    await page.waitForTimeout(500);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const after = await state(page, (g) => g.player.z);
    assert.ok(after - before.z > 1.5, `stick moved ${after - before.z}`);
    await page.tap('[data-act=open][data-value=journal]');
    await page.waitForSelector('#panel:not([hidden]) .friends');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    return errors;
  },
};

const wanted = arg('only', '').split(',').filter(Boolean);
const names = Object.keys(checks).filter((name) => !wanted.length || wanted.includes(name));
let failed = 0;
while (names.length) {
  await Promise.all(names.splice(0, 6).map(async (name) => {
  try {
    const errors = await checks[name]();
    assert.deepEqual(errors, []);
    console.log(`ok    ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL  ${name}: ${error.message.split('\n').slice(0, 4).join(' | ')}`);
  }
  }));
  await Promise.all(opened.map((context) => context.close()));
  opened = [];
}
await browser.close();
process.exitCode = failed ? 1 : 0;
