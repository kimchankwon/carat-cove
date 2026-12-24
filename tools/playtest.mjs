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

const settled = (page) => until(page, (g) => !g.actions.busy);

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
    await page.waitForTimeout(600);
    const rest = await state(page, (g) => ({ z: g.player.z, speed: g.player.speed }));
    assert.ok(rest.speed === 0 && rest.z - after.z < 0.6, `glided ${rest.z - after.z}`);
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
    await settled(page);
    assert.equal(await state(page, (g) => g.village.count('peach')), 3);
    const shell = await state(page, (g) => { const s = g.village.placed('island').find((i) => i.kind === 'scallop'); return { x: s.x, z: s.z }; });
    await stand(page, shell.x + 0.5, shell.z + 0.5, 0, 0);
    await page.waitForSelector('#prompt:has-text("pink scallop")');
    await page.keyboard.press('KeyE');
    await settled(page);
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
    await until(page, (g) => g.mode === 'play');
    assert.equal(await state(page, (g) => Object.keys(g.village.save.collection).length), 1);
    return errors;
  },
  async planting() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { for (let z = 60; z < 90; z++) for (let x = 40; x < 80; x++) if ([0, 1, 2].every((d) => !g.village.itemAt('island', x + d, z) && !g.village.save.paths[`${x + d},${z}`] && !g.village.blocked('island', x + d, z))) { Object.assign(g.player, { x: x + 0.5, z: z + 0.5, dx: 1, dz: 0 }); return; } });
    await page.keyboard.press('KeyI');
    await page.click('.slot[data-value=radish-seed]');
    assert.ok(await state(page, (g) => g.village.save.steps.includes('plant')));
    await page.waitForSelector('#prompt:has-text("Water the sprout")');
    await page.keyboard.press('KeyE');
    await settled(page);
    await state(page, (g) => { g.clock.offset += 3600000; });
    await page.waitForSelector('#prompt:has-text("Harvest")');
    await page.keyboard.press('KeyE');
    await settled(page);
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
    assert.equal(await state(page, (g) => g.village.save.gems), 146);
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
    await page.waitForSelector('#prompt:has-text("Play as someone else")');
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
  async resuming() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { g.save(); g.ui.open('journal'); g.village.clock.offset += 4 * 24 * 3600e3; g.saveIn = 0; });
    await page.waitForTimeout(400);
    assert.equal(await state(page, (g) => g.village.save.today.away), undefined, 'waits while a panel is open');
    await state(page, (g) => { g.save(); g.ui.close(); });
    await until(page, (g) => g.village.save.today.away === 4);
    assert.equal(await state(page, (g) => g.village.missed()), false);
    return errors;
  },
  async pacing() {
    const { page, errors } = await open({ url });
    const slowest = await page.evaluate(async () => {
      const { game } = window.cove;
      const { player } = game;
      game.update = () => undefined;
      const speeds = [];
      game.walkTo(player.x + 7, player.z + 2, null);
      for (let i = 0; i < 40; i++) { game.movePlayer(1 / 30, true); speeds.push(player.speed); }
      return Math.min(...speeds.slice(10, 30));
    });
    assert.ok(slowest > 3.9, `slowest ${slowest}`);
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
    await answer(page, 'Start the show');
    await until(page, (g) => g.mode === 'concert');
    const drawn = (g) => { const blocking = g.village.placed('island').filter((item) => g.inTheWay(item, window.staged)); return [blocking.length, blocking.filter((item) => g.outdoors.drawn.has(item)).length]; };
    await state(page, (g) => { window.staged = { stage: g.show.stage, middle: g.show.middle }; });
    await page.waitForTimeout(2500);
    const during = await state(page, drawn);
    assert.ok(during[0] > 0, 'something tall stands before the stage');
    assert.equal(during[1], 0, 'nothing tall hides the stage');
    await page.screenshot({ path: 'playtest-output/concert.png' });
    await state(page, (g) => { g.show.began -= 60; });
    await until(page, (g) => g.mode === 'play' && g.village.save.concerts === 1);
    await page.waitForSelector('#poster');
    assert.ok((await state(page, drawn))[1] > 0, 'it all comes back');
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'playtest-output/poster.png' });
    assert.equal(await state(page, (g) => g.village.count('trophy')), 1);
    const [picture] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=poster]')]);
    assert.match(picture.suggestedFilename(), /concert.*png/);
    return errors;
  },
  async resting() {
    const { page, errors } = await open({ url });
    await stand(page, 58, 51.6, 0, -1);
    await page.waitForSelector('#prompt:has-text("Sit down")');
    await page.keyboard.press('KeyE');
    await page.waitForSelector('#prompt:has-text("Stand up")');
    await page.waitForTimeout(400);
    assert.ok(await state(page, (g) => g.figure.pose.startsWith('sit')));
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(500);
    await page.keyboard.up('KeyS');
    assert.equal(await state(page, (g) => g.seat), null);
    assert.equal(await state(page, (g) => g.village.blocked('island', g.player.x, g.player.z)), false);
    await state(page, (g) => g.enterRoom('house'));
    await until(page, (g) => g.place === 'house' && !g.busy);
    await stand(page, 3.6, 2.6, -1, 0);
    await page.waitForSelector('#prompt:has-text("Lie down")');
    await page.keyboard.press('KeyE');
    await until(page, (g) => g.figure.pose === 'sleep');
    await page.keyboard.press('KeyE');
    await until(page, (g) => g.seat === null);
    return errors;
  },
  async emotes() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { const n = g.neighbours.list.find((one) => one.free); n.halt(); Object.assign(g.player, { x: n.x + 1.5, z: n.z + 1 }); });
    await page.keyboard.press('KeyQ');
    await page.click('[data-act=emote][data-value=dance]');
    await until(page, (g) => g.emote?.act === 'dance' && g.emote.joined);
    assert.ok(await state(page, (g) => g.village.save.today.did.dance === 1));
    await page.keyboard.press('KeyQ');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#emotes').isHidden(), true);
    return errors;
  },
  async cards() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { g.village.befriend(g.village.save.player, 'bboogyuli', 50); void g.talkTo('bboogyuli'); });
    await page.waitForSelector('#find.show:has-text("BBOOGYULI")');
    await answer(page, 'Bye for now');
    await page.keyboard.press('KeyJ');
    await page.click('[data-act=tab][data-value=cards]');
    assert.equal(await page.locator('.cards figure:not(.blank)').count(), 1);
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
    await page.waitForSelector('#toast.show:has-text("a Carat Cove village")');
    assert.equal(await state(page, (g) => g.village.save.gems), 777);
    return errors;
  },
  async calling() {
    const { page, errors } = await open({ url });
    await state(page, (g) => {
      const n = g.neighbours.list.find((one) => !one.inside);
      n.halt();
      Object.assign(n, { x: 58.5, z: 61.5, path: Array.from({ length: 24 }, (_, i) => ({ x: 58.5 + (i % 2), z: 61.5 })), greeted: g.time });
      Object.assign(g.player, { x: 64.5, z: 63.5 });
    });
    await page.waitForTimeout(700);
    const at = await state(page, (g) => { const n = g.neighbours.list.find((one) => one.path.length > 4); window.friend = n; const spot = g.stage.toScreen(n.x, 1.1, n.z, {}); g.tap(spot.x, spot.y); return [n.called, n.x]; });
    assert.equal(at[0], true, 'they noticed');
    await page.waitForSelector('#talk:not([hidden])');
    assert.equal(await page.evaluate(() => window.friend.x), at[1], 'they waited');
    assert.ok(await page.evaluate(() => Math.abs(window.friend.x - window.cove.game.player.x) > 0.7), 'side by side');
    await answer(page, 'Bye');
    await until(page, () => !window.friend.called && !window.friend.held);
    await state(page, (g) => { Object.assign(g.player, { x: window.friend.x + 7, z: window.friend.z }); });
    await page.waitForTimeout(600);
    assert.equal(await state(page, (g) => { const n = window.friend; n.halt(); const spot = g.stage.toScreen(n.x, 1.1, n.z, {}); g.tap(spot.x, spot.y); return n.called; }), true);
    await state(page, (g) => g.express('rest'));
    await until(page, () => !window.friend.called);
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
    await page.waitForSelector('#panel:not([hidden]) .plans');
    await page.tap('[data-act=tab][data-value=friends]');
    await page.waitForSelector('#panel:not([hidden]) .friends');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    return errors;
  },
  async tabs() {
    const { page, errors, context } = await open({ url });
    await state(page, (g) => { g.village.save.gems = 555; g.save(); });
    const other = await context.newPage();
    await other.goto(url);
    await other.click('[data-act=continue]');
    await other.waitForFunction(() => window.cove.game.mode === 'play');
    await page.waitForSelector('#title:has-text("open in another tab")');
    assert.equal(await state(page, (g) => g.jukebox.playing), null);
    await state(page, (g) => { g.village.save.gems = 1; g.save(); });
    assert.equal(await other.evaluate(() => JSON.parse(localStorage.getItem('carat-cove-village-v1')).gems), 555);
    await page.click('[data-act=reload]');
    await page.waitForSelector('[data-act=continue]');
    return errors;
  },
  async damaged() {
    const { page, errors } = await open({ url });
    await page.evaluate(() => { window.cove.game.mode = 'title'; localStorage.removeItem('carat-cove-village-v1-backup'); localStorage.setItem('carat-cove-village-v1', '{"version":1,"player":"doa"}'); });
    await page.reload();
    await page.waitForSelector('#title:has-text("damaged")');
    const [copy] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=keepbroken]')]);
    assert.match(copy.suggestedFilename(), /damaged/);
    await page.click('[data-act=startover]');
    await page.click('[data-act=pickplayer][data-value=doa]');
    await until(page, (g) => g.mode === 'play');
    return errors;
  },
  async gamepad() {
    const { page, errors } = await open({ url });
    await page.evaluate(() => {
      const pad = { connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      window.pad = pad;
      navigator.getGamepads = () => [pad];
    });
    const press = async (index) => { await page.evaluate((i) => { window.pad.buttons[i].pressed = true; }, index); await page.waitForTimeout(90); await page.evaluate((i) => { window.pad.buttons[i].pressed = false; }, index); await page.waitForTimeout(90); };
    const focused = () => page.evaluate(() => ({ ...document.activeElement.dataset }));
    const z = await state(page, (g) => g.player.z);
    await page.evaluate(() => { window.pad.axes[1] = 1; });
    await page.waitForTimeout(500);
    await page.evaluate(() => { window.pad.axes[1] = 0; });
    assert.ok(await state(page, (g) => g.player.z) > z + 1, 'stick walks');
    await press(3);
    await page.waitForSelector('#panel .plans');
    await press(13);
    assert.equal((await focused()).act, 'tab');
    await press(15);
    assert.equal((await focused()).value, 'friends');
    await press(0);
    await page.waitForSelector('#panel .friends');
    assert.equal((await focused()).value, 'friends');
    await press(1);
    assert.equal(await state(page, (g) => g.ui.panel), null);
    await state(page, (g) => { g.village.gain('fence', 2); g.player.x = 54.5; g.player.z = 62.5; });
    await press(8);
    await until(page, (g) => g.mode === 'decorate');
    for (let i = 0; i < 12 && (await focused()).value !== 'fence'; i++) await press(i % 3 === 2 ? 14 : 13);
    assert.equal((await focused()).value, 'fence');
    await press(0);
    assert.equal(await state(page, (g) => g.decor.item), 'fence');
    const x = await state(page, (g) => g.decor.x);
    await press(15);
    assert.equal(await state(page, (g) => g.decor.x), x + 1);
    for (let i = 0; i < 8 && !(await state(page, (g) => g.decor.ok)); i++) await press(13);
    await press(0);
    assert.equal(await state(page, (g) => g.village.count('fence')), 1);
    await press(1);
    await press(1);
    await until(page, (g) => g.mode === 'play');
    await state(page, (g) => { void g.talkTo(g.village.save.residents[0]); });
    await page.waitForSelector('#talk.ready:not([hidden])', { timeout: 15000 });
    for (let i = 0; i < 6 && !(await page.evaluate(() => document.activeElement.textContent.startsWith('Bye'))); i++) await press(15);
    await press(0);
    await until(page, (g) => !g.ui.talking);
    return errors;
  },
  async painting() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { g.village.gain('bench'); g.player.x = 54.5; g.player.z = 62.5; });
    await page.keyboard.press('KeyB');
    await page.click('[data-act=hold][data-value=bench]');
    await page.click('[data-act=paint][data-value="9611473"]');
    for (let i = 0; i < 8 && !(await state(page, (g) => g.decor.ok)); i++) await page.keyboard.press('ArrowDown');
    const gems = await state(page, (g) => g.village.save.gems);
    await page.keyboard.press('KeyE');
    assert.equal(await state(page, (g) => g.village.placed('island').some((i) => i.kind === 'bench' && i.color === 9611473)), true);
    assert.equal(await state(page, (g) => g.village.save.gems), gems - 20 + 40);
    await page.click('[data-act=brush][data-value="3"]');
    const before = await state(page, (g) => Object.keys(g.village.save.paths).length);
    await page.mouse.move(480, 580);
    await page.mouse.down();
    await page.mouse.move(760, 580, { steps: 14 });
    await page.mouse.up();
    assert.ok(await state(page, (g) => Object.keys(g.village.save.paths).length) > before + 3, 'dragging paints');
    return errors;
  },
  async arriving() {
    const { page, errors } = await open({ url });
    await state(page, (g) => { const house = g.village.placed('island').find((i) => i.kind === 'house'); g.player.x = house.x + 2; g.player.z = house.z + 11; g.stage.follow(g.player.x, g.player.z, 0, false); });
    const start = await state(page, (g) => { const house = g.village.placed('island').find((i) => i.kind === 'house'); const at = g.stage.toScreen(house.x + 2, 0, house.z + 2, {}); g.tap(at.x, at.y); return { steps: g.path.length, then: Boolean(g.then) }; });
    assert.ok(start.steps > 0 && start.then, 'the walk home has begun');
    await page.keyboard.press('KeyB');
    await state(page, (g) => { g.village.gain('bench'); g.hold('bench'); });
    await page.waitForTimeout(4000);
    assert.deepEqual(await state(page, (g) => [g.place, g.mode, g.path.length]), ['island', 'decorate', 0]);
    const box = await page.locator('#decorbar').boundingBox();
    const middle = { x: box.x + box.width / 2, y: box.y + 20 };
    await page.mouse.move(middle.x, box.y - 120);
    const aimed = await state(page, (g) => [g.decor.x, g.decor.z]);
    await page.mouse.move(middle.x, middle.y, { steps: 1 });
    assert.deepEqual(await state(page, (g) => [g.decor.x, g.decor.z]), aimed);
    return errors;
  },
  async acting() {
    const { page, errors } = await open({ url });
    const tree = await state(page, (g) => { const t = g.village.placed('island').find((i) => i.kind === 'tree-peach' && !g.village.blocked('island', i.x + 0.5, i.z + 1.5)); return { x: t.x, z: t.z }; });
    await stand(page, tree.x + 0.5, tree.z + 1.6, 0, -1);
    await page.waitForSelector('#prompt:has-text("Shake the peach tree")');
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyB');
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(300);
    assert.deepEqual(await state(page, (g) => [g.actions.busy, g.mode, g.village.count('peach')]), [true, 'play', 0]);
    assert.ok(Math.abs(await state(page, (g) => g.player.z) - tree.z - 1.6) < 0.05, 'stands still while shaking');
    await page.keyboard.up('KeyS');
    await settled(page);
    assert.equal(await state(page, (g) => g.village.count('peach')), 3);
    await state(page, (g) => { const bench = g.village.placed('island').find((i) => i.kind === 'workbench'); Object.assign(g.player, { x: bench.x + 1, z: bench.z + 1.8, dx: 0, dz: -1 }); g.village.gain('wood', 20); g.village.gain('stone', 20); g.act('craft', 'bench'); });
    assert.equal(await state(page, (g) => g.village.count('bench')), 1);
    await settled(page);
    await state(page, (g) => { for (let z = 96; z < 111; z++) if (g.village.blocked('island', 62.5, z + 1)) { Object.assign(g.player, { x: 62.5, z: z + 0.4, dx: 0, dz: 1 }); break; } });
    await page.waitForSelector('#prompt:has-text("Fish here")');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(200);
    await page.keyboard.press('KeyE');
    assert.equal(await state(page, (g) => g.mode), 'fishing');
    await page.waitForTimeout(1100);
    await page.keyboard.press('KeyE');
    await until(page, (g) => g.mode === 'play' && !g.cast);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(300);
    await page.keyboard.down('KeyW');
    await until(page, (g) => g.mode === 'play' && !g.cast);
    await page.keyboard.up('KeyW');
    return errors;
  },
  async calmly() {
    const { page, errors } = await open({ url });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await page.locator('#title button').first().click();
    await until(page, (g) => g.mode === 'play');
    const rock = await state(page, (g) => { const t = g.village.placed('island').find((i) => i.kind === 'rock' && !g.village.blocked('island', i.x + 0.5, i.z + 1.5)); return { x: t.x, z: t.z }; });
    await stand(page, rock.x + 0.7, rock.z + 1.5, 0, -1);
    await page.waitForSelector('#prompt:has-text("Tap the rock")');
    const before = await state(page, (g) => g.village.count('stone'));
    await page.keyboard.press('KeyE');
    assert.deepEqual(await state(page, (g) => [g.actions.busy, g.village.count('stone')]), [false, before + 3]);
    return errors;
  },
  async presents() {
    const { page, errors } = await open({ url });
    await stand(page, 62, 63, 0, 1);
    await state(page, (g) => g.drifters.soon('balloon'));
    await until(page, (g) => Boolean(g.drifters.balloon));
    await state(page, (g) => Object.assign(g.drifters.balloon, { x: g.player.x - 1, z: g.player.z }));
    const before = await state(page, (g) => JSON.stringify([g.village.save.gems, g.village.save.pockets]));
    await page.waitForSelector('#prompt:has-text("Pop the balloons")');
    await page.keyboard.press('KeyE');
    await settled(page);
    await until(page, (g) => !g.drifters.balloon);
    assert.notEqual(await state(page, (g) => JSON.stringify([g.village.save.gems, g.village.save.pockets])), before);
    await page.reload();
    assert.ok(await page.waitForSelector('#title button'));
    return errors;
  },
  async treasure() {
    const { page, errors } = await open({ url });
    const spot = await state(page, (g) => { for (const i of [...g.village.placed('island')]) if (['spark', 'bottle'].includes(i.kind)) g.village.remove('island', i); for (let z = 62; z < 72; z++) for (let x = 56; x < 68; x++) if (!g.village.canPlace('island', 'bench', x, z, 0)) { g.village.put('island', 'spark', x, z, 0); return { x, z }; } });
    await stand(page, spot.x + 0.5, spot.z + 1.3, 0, -1);
    await page.waitForSelector('#prompt:has-text("Dig")');
    await page.keyboard.press('KeyE');
    await settled(page);
    assert.equal(await state(page, (g) => g.village.placed('island').some((i) => i.kind === 'spark')), false);
    await page.evaluate(({ x, z }) => window.cove.game.village.put('island', 'bottle', x, z, 0), spot);
    await page.waitForSelector('#prompt:has-text("bottle")');
    await page.keyboard.press('KeyE');
    await settled(page);
    await page.waitForSelector('#panel .letter p');
    await page.keyboard.press('Escape');
    assert.equal(await state(page, (g) => g.village.save.letters), 1);
    return errors;
  },
  async wishing() {
    const { page, errors } = await open({ url, query: 'hour=22' });
    await stand(page, 62, 66, 0, 1);
    await state(page, (g) => { g.village.save.days = 9; g.clock.weather = () => 'clear'; g.drifters.soon('star'); });
    await page.waitForSelector('#prompt:has-text("Make a wish")');
    await page.keyboard.press('KeyE');
    await settled(page);
    assert.equal(await state(page, (g) => g.village.count('stardrop')), 1);
    return errors;
  },
  async copying() {
    const { page, errors } = await open({ url });
    await page.evaluate(() => { const { game } = window.cove; window.shown = []; const real = game.ui.demonstrate.bind(game.ui); game.ui.demonstrate = (who, poses) => { window.shown = poses; return real(who, poses); }; game.ui.talking = true; window.result = 'going'; void game.copyMoves(game.neighbours.list[0].character).then((won) => { window.result = won; game.ui.hush(); }); });
    const names = { jump: 0, happy: 1, sad: 2, rest: 3 };
    for (const length of [3, 4, 5]) for (let i = 0; i < length; i++) {
      await page.waitForSelector(`#talk.ready:has-text("Move ${i + 1} of ${length}")`, { timeout: 20000 });
      const pose = await page.evaluate((i) => window.shown[i], i);
      await page.locator('#talk .answers button').nth(names[pose]).click();
    }
    await page.waitForFunction(() => window.result !== 'going');
    assert.equal(await page.evaluate(() => window.result), true);
    return errors;
  },
  async seeking() {
    const { page, errors } = await open({ url });
    await fillVillage(page);
    await stand(page, 62, 45, 0, 1);
    await state(page, (g) => { for (const n of g.neighbours.list) Object.assign(n, { inside: false, asleep: false }); const before = g.village.save.gems; window.before = before; void g.startSeek(g.neighbours.list[0]); });
    await until(page, (g) => Boolean(g.seek) && !g.busy);
    assert.equal(await state(page, (g) => g.neighbours.list.filter((n) => n.hiding).length), 3);
    for (let i = 0; i < 3; i++) {
      await state(page, (g) => { const n = g.neighbours.list.find((one) => one.hiding); Object.assign(g.player, { x: n.x, z: n.z + 0.1, dx: 0, dz: -1 }); });
      await page.waitForSelector('#prompt:has-text("Found")');
      await page.keyboard.press('KeyE');
      await page.waitForTimeout(150);
    }
    await until(page, (g) => !g.seek);
    assert.ok(await state(page, (g) => g.village.save.gems > window.before && g.village.save.today.gamed.length === 1));
    assert.equal(await page.locator('#task').isVisible(), false);
    return errors;
  },
  async dreaming() {
    const { page, errors } = await open({ url });
    const id = await state(page, (g) => g.village.save.residents[0]);
    for (const [round, how] of ['watch', 'wake'].entries()) {
      const who = round ? await state(page, (g) => g.village.save.residents[1]) : id;
      await page.evaluate((who) => void window.cove.game.offerDream(who), who);
      await answer(page, 'Peek at the dream');
      await until(page, (g) => g.mode === 'dream' && !g.busy);
      if (how === 'wake') await page.click('#skip');
      else await page.waitForSelector('#lyric.told');
      await until(page, (g) => g.mode === 'play' && !g.busy, 30000);
      assert.equal(await state(page, (g) => g.village.save.dreams.length), round + 1);
      assert.ok(await page.locator('#hud').isVisible());
      assert.equal((await page.locator('#lyric').textContent()), '');
    }
    assert.equal(await page.locator('#skip').textContent(), 'Skip to the end');
    return errors;
  },
  async news() {
    const { page, errors, context } = await open({ url });
    await state(page, (g) => g.save());
    const text = await page.evaluate(() => {
      const old = JSON.parse(localStorage['carat-cove-village-v1']);
      const save = old.save ?? old;
      for (const key of ['days', 'dreams', 'letters']) delete save[key];
      for (const key of ['dreamt', 'gamed', 'wishes', 'won', 'caked', 'read']) delete save.today[key];
      return JSON.stringify(old);
    });
    const later = await context.newPage();
    later.on('pageerror', (error) => errors.push(error.message));
    await page.close();
    await later.addInitScript((text) => { if (!sessionStorage.once) { sessionStorage.once = '1'; localStorage.setItem('carat-cove-village-v1', text); } }, text);
    await later.goto(`${url}?hour=12&days=3`);
    await later.locator('#title button', { hasText: /continue|back|play/i }).first().click();
    await later.waitForFunction(() => window.cove.game.mode === 'play');
    await later.waitForSelector('#panel .news p', { timeout: 15000 });
    assert.ok(await later.evaluate(() => window.cove.game.village.save.days >= 1 && Array.isArray(window.cove.game.village.save.dreams)));
    await later.locator('#panel button', { hasText: 'Start the day' }).click();
    assert.equal(await later.locator('#panel').isVisible(), false);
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
