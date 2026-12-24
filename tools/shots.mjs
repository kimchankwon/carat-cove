import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const arg = (name, fallback) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const url = arg('url', 'http://localhost:5417/');
const out = arg('out', 'playtest-output');
const only = arg('only', '').split(',').filter(Boolean);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });

const scenes = {
  title: { query: 'hour=10' },
  day: { query: 'hour=13', play: 'tamtam', at: [62, 63] },
  night: { query: 'hour=21.5', play: 'doa', at: [62, 63] },
  dusk: { query: 'hour=18.4', play: 'kimja', at: [61, 48] },
  beach: { query: 'hour=9', play: 'nonver', at: [64, 96] },
  bridge: { query: 'hour=15', play: 'jjongtoram', at: [81, 46] },
  autumn: { query: 'hour=14&days=130', play: 'ocl', at: [50, 34] },
  winter: { query: 'hour=12&days=200', play: 'thepalee', at: [55, 62] },
  spring: { query: 'hour=8.5&days=-70', play: 'chandalee', at: [40, 52] },
  house: { query: 'hour=12', play: 'ppyopuli', run: (game) => game.enterRoom('house') },
  decorate: { query: 'hour=12', play: 'bongbongee', at: [54, 62], run: (game) => { game.village.gain('swing', 2); game.act('pocket', 'swing'); } },
  talk: { query: 'hour=12', play: 'shuasumi', at: [62, 63], run: (game) => { void game.talkTo('tamtam', game.neighbours.list.find((n) => n.character.id === 'tamtam')); } },
  shop: { query: 'hour=12', play: 'tamtam', run: (game) => game.ui.open('shop') },
  craft: { query: 'hour=12', play: 'tamtam', run: (game) => game.ui.open('craft') },
  journal: { query: 'hour=12', play: 'tamtam', run: (game) => game.ui.open('journal') },
  map: { query: 'hour=12', play: 'tamtam', run: (game) => game.ui.open('journal', 'map') },
  phone: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [390, 844] },
  phonetitle: { query: 'hour=12', size: [390, 844] },
  phonetalk: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [390, 844], run: (game) => { void game.talkTo('tamtam', game.neighbours.list.find((n) => n.character.id === 'tamtam')); } },
  phonepockets: { query: 'hour=12', play: 'bboogyuli', size: [390, 844], run: (game) => game.ui.open('pockets') },
  phonedecorate: { query: 'hour=12', play: 'bboogyuli', at: [54, 62], size: [390, 844], run: (game) => { game.village.gain('swing', 2); game.act('pocket', 'swing'); } },
};

const names = Object.keys(scenes).filter((name) => !only.length || only.includes(name));
const take = async (name) => {
  const scene = scenes[name];
  const [width, height] = scene.size ?? [1440, 810];
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: Boolean(scene.size), isMobile: Boolean(scene.size), deviceScaleFactor: scene.size ? 2 : 1 });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log(name, 'ERROR', error.stack));
  page.on('console', (message) => { if (message.type() === 'error') console.log(name, message.text()); });
  await page.goto(`${url}?${scene.query}`);
  await page.waitForSelector('#title button');
  if (scene.play) {
    await page.click(`[data-act=pickplayer][data-value=${scene.play}]`);
    await page.waitForFunction(() => window.cove.game.mode === 'play');
    await page.evaluate(({ at }) => { const { game } = window.cove; if (at) Object.assign(game.player, { x: at[0], z: at[1] }); game.stage.follow(game.player.x, game.player.z, 0, false); }, { at: scene.at });
    if (scene.run) await page.evaluate(`(${scene.run.toString()})(window.cove.game)`);
  }
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name, JSON.stringify(await page.evaluate(() => ({ calls: window.cove.game.stage.calls, triangles: window.cove.game.stage.triangles, work: +window.cove.meter.work.toFixed(2), quality: window.cove.game.stage.quality }))));
  await context.close();
};
while (names.length) await Promise.all(names.splice(0, 4).map((name) => take(name).catch((error) => console.log(name, 'FAILED', error.message))));
await browser.close();
