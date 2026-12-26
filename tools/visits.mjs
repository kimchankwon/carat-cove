import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { arg, launch } from './browser.mjs';

const url = arg('url', 'http://localhost:5417/');
const backend = arg('backend', 'http://127.0.0.1:3210');
const shots = arg('shots', '');
if (shots) mkdirSync(shots, { recursive: true });
const browser = await launch();
const errors = [];
const pages = [];
process.on('uncaughtException', async (error) => {
  console.error(error.message, error.stack?.split('\n').find((line) => line.includes('visits.mjs')), errors);
  if (shots) await Promise.all(pages.map(({ name, page }) => page.screenshot({ path: `${shots}/fail-${name}.png` }).catch(() => null)));
  await browser.close();
  process.exit(1);
});
const flat = backend.replace(/[^a-zA-Z0-9]/g, '');

const tokens = () => {
  const out = execFileSync('npx', ['convex', 'run', 'testing:logIn'], { encoding: 'utf8', env: { ...process.env, CONVEX_AGENT_MODE: 'anonymous' } });
  return JSON.parse(out.slice(out.indexOf('{')));
};

async function player(name, { login = true, query = 'hour=12', pick = 'tamtam', width = 1280, height = 720, touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  context.setDefaultTimeout(9000);
  const calls = [];
  const page = await context.newPage();
  pages.push({ name, page });
  page.on('pageerror', (error) => errors.push(`${name}: ${error.stack}`));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(`${name}: ${message.text()}`); });
  page.on('request', (request) => { if (request.url().startsWith(backend)) calls.push(request.url()); });
  page.on('websocket', (socket) => { if (socket.url().includes(new URL(backend).host)) { calls.push(socket.url()); socket.on('framesent', ({ payload }) => { if (String(payload).includes('"Mutation"')) sent.count++; }); } });
  const sent = { count: 0 };
  if (login) {
    const { accessToken, refreshToken } = tokens();
    await context.addInitScript(([flat, access, refresh]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(`__convexAuthJWT_${flat}`, access);
      localStorage.setItem(`__convexAuthRefreshToken_${flat}`, refresh);
    }, [flat, accessToken, refreshToken]);
  }
  await page.goto(`${url}?${query}`);
  await page.click(`[data-act=pickplayer][data-value=${pick}]`);
  await page.waitForFunction(() => window.cove.game.mode === 'play', null, { timeout: 60000 });
  const read = (what) => page.evaluate(`(${what.toString()})(window.cove.game)`);
  const until = (what, timeout = 20000) => page.waitForFunction(`(${what.toString()})(window.cove.game)`, null, { timeout });
  const act = (action, value) => page.locator(`[data-act="${action}"]${value === undefined ? '' : `[data-value="${value}"]`}:visible`).first().click();
  const shot = (label) => (shots ? page.screenshot({ path: `${shots}/${name}-${label}.png` }) : null);
  const visit = async () => { if (await read((g) => g.ui.panel) !== 'visit') await act('open', 'visit'); };
  const nickname = async () => { await page.fill('#nickname', name); await act('visit', 'name'); };
  return { name, page, context, calls, sent, read, until, act, shot, visit, nickname };
}

const done = (words) => console.log(`ok  ${words}`);
const near = (a, b, room) => Math.hypot(a.x - b.x, a.z - b.z) < room;

const [quiet, host, guest, second] = await Promise.all([player('Quiet', { login: false }), player('Mina'), player('Bo', { pick: 'kimja' }), player('Mina2', { login: false })]);
await quiet.page.waitForTimeout(6000);
await quiet.act('open', 'settings');
await quiet.shot('settings');
assert.deepEqual(quiet.calls, []);
await quiet.act('close');
await quiet.context.setOffline(true);
await quiet.act('open', 'settings');
await quiet.act('cloud', 'save');
await quiet.page.waitForSelector('#toast:has-text("offline")');
await quiet.act('close');
await quiet.read((g) => { g.village.save.gems = 777; g.save(); });
assert.equal(await quiet.page.evaluate(() => Object.keys(localStorage).some((key) => localStorage.getItem(key).includes('"gems":777'))), true);
await quiet.context.close();
done('playing alone never calls the backend, and offline saves stay on the device');

await host.act('open', 'settings');
await host.act('cloud', 'save');
await host.page.waitForSelector('#toast:has-text("Saved to the cloud")');
await host.act('close');
done('saved to the cloud');

await host.visit();
await host.shot('start');
await host.act('visit', 'open');
await host.page.waitForSelector('#nickname');
await host.shot('nickname');
await host.nickname();
const code = await host.page.locator('.code b').textContent();
assert.match(code, /^[A-Z0-9]{6}$/);
await host.shot('open');
await host.act('close');
done('opened the island after picking a nickname');

const before = await guest.read((g) => ({ save: JSON.stringify(g.village.save.places), gems: g.village.save.gems }));
await guest.visit();
await guest.page.fill('#visitcode', 'ZZZZZZ');
await guest.act('visit', 'join');
await guest.page.waitForSelector('#nickname');
await guest.nickname();
await guest.page.waitForSelector('#toast:has-text("isn\'t open")');
await guest.visit();
await guest.page.fill('#visitcode', code.toLowerCase());
await guest.act('visit', 'join');
await guest.until((g) => g.visiting && !g.busy);
await host.page.waitForSelector('#toast:has-text("Bo is here")');
await host.until((g) => g.online.visits.company);
done('a wrong code is refused, and the right one lets a friend in');

const island = (g) => g.village.placed('island').map(({ id, kind, x, z }) => `${id} ${kind} ${x} ${z}`).sort().join('|');
assert.equal(await guest.read(island), await host.read(island));
await guest.read((g) => { Object.assign(g.player, { x: g.player.x + 2 }); });
const spot = await guest.read((g) => ({ x: g.player.x, z: g.player.z }));
await host.read((g) => g.freePlayer?.());
await host.page.evaluate(({ x, z }) => Object.assign(window.cove.game.player, { x: x - 2, z: z + 1 }), spot);
await host.page.waitForTimeout(2500);
const seen = await host.read((g) => g.online.visits.party.paces().map(({ person, pace }) => ({ name: person.nickname, x: pace.x, z: pace.z })));
assert.equal(seen[0].name, 'Bo');
assert.ok(near(seen[0], spot, 0.3), JSON.stringify({ seen, spot }));
const other = await guest.read((g) => ({ me: g.online.visits.party.paces()[0].pace, people: g.neighbours.list.length }));
assert.ok(near(other.me, { x: spot.x - 2, z: spot.z + 1 }, 0.5), JSON.stringify(other));
await host.shot('together');
await guest.shot('together');
assert.equal(await guest.read((g) => { g.figure.update(0.016, g.player.x, g.player.z, 3, 1, 'happy'); return g.figure.shown.act; }), null);
done('both see each other in the right place');

const crowd = (g) => g.neighbours.list.map(({ character, x, z, inside }) => ({ id: character.id, x, z, inside: Boolean(inside) }));
await host.page.waitForTimeout(1500);
const [hers, his] = [await host.read(crowd), await guest.read(crowd)];
for (const one of hers) {
  const match = his.find(({ id }) => id === one.id);
  assert.ok(match && match.inside === one.inside && (one.inside || near(one, match, 4)), JSON.stringify({ one, match }));
}
done('neighbours stand in the same places for everyone');

await guest.act('emotes');
await guest.page.waitForSelector('#phrases button:visible');
await guest.shot('phrases');
await guest.page.locator('#phrases button').first().click();
await host.page.waitForSelector('.said:visible', { timeout: 5000 });
await host.shot('phrase');
await guest.act('emotes');
await guest.act('emote', 'wave');
await host.until((g) => g.online.visits.party.paces()[0].pace.act === 'wave', 5000);
done('phrases and emotes show up on the other side');

await host.read((g) => {
  const { village } = g;
  const { x, z } = g.player;
  let made = 0;
  for (let dz = 2; dz < 9 && made < 2; dz++) for (let dx = -6; dx < 7 && made < 2; dx++) {
    const kind = made ? 'weed' : 'radish-seed';
    if (!village.canPlace('island', kind, Math.round(x) + dx, Math.round(z) + dz, 0)) { village.put('island', kind, Math.round(x) + dx, Math.round(z) + dz, 0); made++; }
  }
}).catch((error) => { throw new Error(`planting: ${error.message}`); });
const plants = await host.read((g) => g.village.placed('island').slice(-2).map(({ id, kind, x, z }) => ({ id, kind, x, z })));
await guest.page.waitForFunction((id) => window.cove.game.village.placed('island').some((one) => one.id === id), plants[1].id, { timeout: 8000 });
done('something the owner puts down appears for the guest');

for (const { id, x, z } of plants) {
  await guest.page.evaluate(([x, z]) => Object.assign(window.cove.game.player, { x: x + 0.5, z: z + 1.3, dx: 0, dz: -1 }), [x, z]);
  await guest.page.waitForSelector('#prompt:has-text("Water"), #prompt:has-text("clover")');
  await guest.page.waitForTimeout(300);
  await guest.page.click('#prompt');
  await host.page.waitForFunction((id) => { const one = window.cove.game.village.placed('island').find((item) => item.id === id); return !one || one.watered; }, id, { timeout: 9000 });
}
await guest.until((g) => !g.actions.busy);
assert.equal(await guest.read((g) => g.mine.save.gems), before.gems + 10);
await host.visit();
await host.page.waitForSelector('.away li:has-text("Bo pulled")');
await host.shot('helped');
await host.act('close');
done('a guest waters and pulls clover for gems, and the owner sees who helped');

await guest.read((g) => { g.mine.gain('sofa'); });
await guest.visit();
await guest.shot('panel');
await guest.act('visit', 'gift');
await guest.page.waitForSelector('[data-panel=gift] [data-act=gift]');
await guest.page.locator('[data-panel=gift] [data-value=sofa]').click();
await guest.page.waitForSelector('#toast:has-text("You gave")');
await host.page.waitForSelector('#toast:has-text("gave you")');
assert.equal(await host.read((g) => g.village.count('sofa')) > 0, true);
assert.equal(await guest.read((g) => g.mine.count('sofa')), 0);
const received = (g) => ({ sofas: g.village.count('sofa'), ids: g.village.save.received, kept: JSON.parse(localStorage.getItem('carat-cove-village-v1')).received });
const got = await host.read(received);
assert.ok(got.ids.length >= 3 && got.kept.join() === got.ids.join(), JSON.stringify(got));
await host.read((g) => g.online.visits.takeGifts());
assert.equal((await host.read(received)).sofas, got.sofas);
done('a gift leaves one pocket and lands in the other');

const [third, fourth] = await Promise.all([player('Kit', { query: `hour=12&visit=${code}`, width: 844, height: 390, touch: true }), player('Lee', { query: `hour=12&visit=${code}`, width: 390, height: 844, touch: true })]);
await third.page.waitForSelector('#nickname');
await third.shot('nickname');
await third.nickname();
await third.until((g) => g.visiting && !g.busy);
await fourth.page.waitForSelector('#nickname');
await fourth.nickname();
await fourth.until((g) => g.visiting && !g.busy);
await host.until((g) => g.online.visits.state.people.length === 4);
await third.page.waitForTimeout(3000);
await third.shot('four');
await fourth.shot('four');
await third.visit();
await third.shot('panel');
await third.act('close');
await fourth.visit();
await fourth.shot('panel');
await fourth.act('close');
await host.visit();
await host.shot('four');
await host.act('close');
done('a link brings in a phone player, and four people fit');

const rate = host.sent.count;
await Promise.all([guest, third, fourth, host].map(({ page }) => page.keyboard.down('ArrowRight')));
await host.page.waitForTimeout(3000);
await Promise.all([guest, third, fourth, host].map(({ page }) => page.keyboard.up('ArrowRight')));
console.log(`    the owner sent ${host.sent.count - rate} messages in 3 s of walking`);
const idle = host.sent.count;
await host.page.waitForTimeout(6000);
console.log(`    and ${host.sent.count - idle} in 6 s of standing still`);

await host.visit();
await host.page.locator('.party article', { hasText: 'Lee' }).locator('button').click();
await fourth.until((g) => !g.visiting && !g.busy);
await host.act('close');
done('the owner can send someone home');

await third.context.close();
await host.until((g) => g.online.visits.state.people.length === 2, 15000);
done('closing the page leaves the island');

await host.visit();
await host.act('visit', 'close');
await guest.until((g) => !g.visiting && !g.busy);
await guest.page.waitForSelector('#toast:has-text("back home")');
const after = await guest.read((g) => ({ save: JSON.stringify(g.village.save.places), shift: g.clock.shift }));
assert.equal(after.save, before.save);
assert.equal(after.shift, 0);
await guest.shot('home');
done('closing the island takes guests home to an unchanged island');

const session = await host.page.evaluate((flat) => [localStorage.getItem(`__convexAuthJWT_${flat}`), localStorage.getItem(`__convexAuthRefreshToken_${flat}`)], flat);
await second.page.evaluate(([flat, [access, refresh]]) => { localStorage.setItem(`__convexAuthJWT_${flat}`, access); localStorage.setItem(`__convexAuthRefreshToken_${flat}`, refresh); }, [flat, session]);
await second.read((g) => { g.village.save.gems = 31337; });
await second.act('open', 'settings');
await second.act('cloud', 'save');
await second.page.waitForSelector('[data-panel=cloud]');
await second.shot('clash');
await second.act('cloud', 'take');
await second.page.waitForSelector('#toast:has-text("Loaded your island")');
assert.notEqual(await second.read((g) => g.village.save.gems), 31337);
await second.act('open', 'settings');
await second.shot('cloud');
await second.act('cloud', 'save');
await second.page.waitForSelector('#toast:has-text("Saved to the cloud")');
await host.act('open', 'settings');
await host.act('cloud', 'save');
await host.page.waitForSelector('[data-panel=cloud]');
await host.act('cloud', 'replace');
await host.page.waitForSelector('#toast:has-text("Saved to the cloud")');
done('two different islands always ask before one replaces the other');

const edition = (g) => JSON.parse(localStorage.getItem('carat-cove-cloud') ?? '{}').edition ?? 0;
const saveAgain = async (one) => {
  const old = await one.read(edition);
  if (await one.read((g) => g.ui.panel) !== 'settings') await one.act('open', 'settings');
  await one.act('cloud', 'save');
  await one.page.waitForFunction((old) => JSON.parse(localStorage.getItem('carat-cove-cloud')).edition > old, old);
};
await second.read((g) => { g.village.save.gems = 4242; g.save(); });
if (await second.read((g) => g.ui.panel) !== 'settings') await second.act('open', 'settings');
await second.act('cloud', 'load');
await second.page.waitForSelector('[data-panel=cloud]');
await saveAgain(host);
const link = await second.read(edition);
await second.act('cloud', 'take');
await second.page.waitForSelector('#toast:has-text("has changed")');
await second.page.waitForSelector('[data-panel=cloud]');
assert.equal(await second.read((g) => g.village.save.gems), 4242);
assert.equal(await second.read(edition), link);
done('a cloud island that changed while choosing is shown again before it replaces anything');

await second.page.evaluate(() => {
  const real = Storage.prototype.setItem;
  window.allow = () => { Storage.prototype.setItem = real; };
  Storage.prototype.setItem = function setItem(key, value) { if (key === 'carat-cove-village-v1') throw new Error('full'); real.call(this, key, value); };
});
await second.act('cloud', 'take');
await second.page.waitForSelector('#toast:has-text("couldn\'t save it")');
assert.equal(await second.read(edition), link);
assert.equal(await second.page.evaluate(() => JSON.parse(localStorage.getItem('carat-cove-village-v1')).gems), 4242);
await second.page.evaluate(() => window.allow());
done('a device that cannot save never claims to hold the cloud island');

assert.deepEqual(errors.filter((line) => !/ERR_INTERNET_DISCONNECTED/.test(line)), []);
await browser.close();
console.log('Visits and cloud saves all work');
