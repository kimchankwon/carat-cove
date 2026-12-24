import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const arg = (name, fallback) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const url = arg('url', 'http://localhost:5417/');
const out = arg('out', 'playtest-output');
const only = arg('only', '').split(',').filter(Boolean);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });

const everyone = async (game) => { const { village } = game; village.save.requestsDone = 200; village.save.days = 9; village.gain('homekit', village.kitsOwed()); for (const { id } of village.waiting()) { let done = false; for (let z = 20; z < 92 && !done; z += 2) for (let x = 14; x < 118 && !done; x += 2) if (!village.canPlace('island', 'homekit', x, z, 0)) done = village.moveIn(id, x, z); } await game.neighbours.sync(village); village.save.days = 9; for (const n of game.neighbours.list) n.arrive(village); };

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
  housenight: { query: 'hour=21', play: 'ppyopuli', run: (game) => game.enterRoom('house') },
  noon: { query: 'hour=12', play: 'tamtam', at: [62, 63] },
  evening: { query: 'hour=17.4', play: 'kimja', at: [54, 58] },
  nightbeach: { query: 'hour=22', play: 'nonver', at: [64, 96] },
  dawn: { query: 'hour=6.6', play: 'nonver', at: [81, 46] },
  house: { query: 'hour=12', play: 'ppyopuli', run: (game) => game.enterRoom('house') },
  decorate: { query: 'hour=12', play: 'bongbongee', at: [54, 62], run: (game) => { game.village.gain('swing', 2); game.act('pocket', 'swing'); } },
  talk: { query: 'hour=12', play: 'shuasumi', at: [62, 63], run: (game) => { void game.talkTo('tamtam', game.neighbours.list.find((n) => n.character.id === 'tamtam')); } },
  shop: { query: 'hour=12', play: 'tamtam', run: (game) => game.ui.open('shop') },
  craft: { query: 'hour=12', play: 'tamtam', run: (game) => game.ui.open('craft') },
  journal: { query: 'hour=12', play: 'tamtam', run: (game) => game.ui.open('journal') },
  map: { query: 'hour=12', play: 'tamtam', run: (game) => game.ui.open('journal', 'map') },
  sit: { query: 'hour=13', play: 'tamtam', at: [58, 51.6], run: (game) => { game.player.dz = -1; setTimeout(() => game.target?.run(), 1200); } },
  chairs: { query: 'hour=16', play: 'ocl', at: [70, 56], run: (game) => { const chair = game.village.placed('island').find((item) => item.kind === 'chair'); Object.assign(game.player, { x: chair.x + 0.4, z: chair.z + 1.5, dz: -1 }); setTimeout(() => game.target?.run(), 1500); } },
  bed: { query: 'hour=23', play: 'chandalee', run: (game) => game.enterRoom('house').then(() => { Object.assign(game.player, { x: 3.6, z: 2.6, dx: -1, dz: 0 }); setTimeout(() => game.target?.run(), 1200); }) },
  bedpoms: { query: 'hour=12', play: 'bongbongee', run: (game) => game.enterRoom('house').then(() => { Object.assign(game.player, { x: 3.6, z: 2.6, dx: -1, dz: 0 }); setTimeout(() => game.target?.run(), 1200); }) },
  bedturned: { query: 'hour=12', play: 'kimja', run: (game) => game.enterRoom('house').then(() => { const bed = game.village.placed('house').find((item) => item.kind === 'bed'); Object.assign(bed, { x: 7, z: 3, turn: 1 }); game.village.changed('house'); Object.assign(game.player, { x: 8.5, z: 5.6, dz: -1, dx: 0 }); setTimeout(() => game.target?.run(), 1200); }) },
  fishing: { query: 'hour=10', play: 'nonver', at: [62.5, 97], run: (game) => { for (let z = 96; z < 111; z++) if (game.village.blocked('island', 62.5, z + 1)) { Object.assign(game.player, { x: 62.5, z: z + 0.4, dx: 0.5, dz: 0.8 }); break; } setTimeout(() => { game.startFishing('sea'); game.cast.bite = game.time + 3; }, 1500); } },
  catch: { query: 'hour=10', play: 'nonver', at: [62.5, 97], run: (game) => { setTimeout(() => { game.village.gain('clownfish'); game.got([{ item: 'clownfish', amount: 1 }], 'catch'); }, 2300); } },
  emote: { query: 'hour=12', play: 'thepalee', at: [62, 62], run: (game) => { game.ui.emotes(true); setTimeout(() => game.express('hold'), 2200); } },
  gift: { query: 'hour=12', play: 'bongbongee', at: [62, 63], run: (game) => { game.drifters.soon('balloon'); setTimeout(() => { game.drifters.balloon.x = game.player.x - 1.5; game.drifters.balloon.z = game.player.z; }, 2600); } },
  digging: { query: 'hour=12', play: 'doa', at: [62, 63], run: (game) => { game.village.put('island', 'spark', 63, 63, 0); game.village.put('island', 'bottle', 60, 64, 0); let x = 56; for (const kind of ['starlamp', 'telescope', 'cake', 'startree', 'moonseat']) { game.village.remove('island', { id: -1 }); game.village.put('island', kind, x, 60, 0); x += 3; } } },
  wishing: { query: 'hour=21', play: 'nonver', at: [62, 63], run: (game) => { game.village.save.days = 9; setTimeout(() => game.drifters.soon('star'), 1800); } },
  concert: { query: 'hour=12', play: 'tamtam', wait: 15000, run: async (game) => { await everyone(game); for (let z = 30; z < 95; z++) for (let x = 14; x < 110; x++) if (!game.village.canPlace('island', 'stage', x, z, 0)) { void game.startConcert(game.village.put('island', 'stage', x, z, 0)); setTimeout(() => document.querySelector('#talk.ready .answers button').click(), 5000); return; } } },
  fireworks: { query: 'hour=21', play: 'tamtam', at: [62, 63], run: (game) => { game.village.happenings = () => ['fireworks', 'party']; } },
  news: { query: 'hour=9', play: 'tamtam', run: (game) => { game.village.save.days = 3; game.village.happenings = () => ['derby', 'fireworks']; game.village.news = ['One of your crops is ready to pick.']; game.showNews(); } },
  phonenews: { query: 'hour=9', play: 'tamtam', size: [390, 844], run: (game) => { game.village.save.days = 6; game.village.happenings = () => ['derby', 'fireworks']; game.showNews(); } },
  letter: { query: 'hour=9', play: 'tamtam', run: (game) => game.openBottle(game.village.put('island', 'bottle', 60, 64, 0)) },
  relics: { query: 'hour=9', play: 'tamtam', run: (game) => { for (const id of ['teacup', 'marble', 'whistle', 'oldkey', 'compass', 'locket', 'musicbox', 'clockhand', 'idol', 'crownbit', 'stardrop', 'starlamp', 'moonseat', 'telescope', 'startree', 'cake']) game.village.gain(id); game.ui.open('pockets'); } },
  dreams: { query: 'hour=9', play: 'tamtam', run: (game) => { game.village.save.dreams = ['doa', 'kimja', 'nonver']; game.ui.open('journal', 'dreams'); } },
  seek: { query: 'hour=12', play: 'kimja', at: [62, 45], run: (game) => { for (const n of game.neighbours.list) Object.assign(n, { inside: false, asleep: false }); void game.startSeek(game.neighbours.list[0]); } },
  copy: { query: 'hour=12', play: 'kimja', at: [62, 63], run: (game) => { const n = game.neighbours.list[0]; game.ui.talking = true; void game.ui.say(n.character, 'Watch', ['Go']).then(() => game.copyMoves(n.character)); setTimeout(() => game.ui.choose(0), 900); } },
  ...Object.fromEntries(['choitcherry', 'jjongtoram', 'shuasumi', 'ocl', 'tamtam', 'foxdungee', 'ppyopuli', 'doa', 'kimja', 'thepalee', 'bboogyuli', 'nonver', 'chandalee', 'bongbongee'].map((id) => [`dream-${id}`, { query: 'hour=12', play: id === 'doa' ? 'tamtam' : 'doa', dream: id }])),
  party: { query: 'hour=16', play: 'chandalee', at: [62, 62], wait: 14000, run: everyone },
  birthday: { query: 'hour=16&days=22', play: 'chandalee', at: [62, 62], wait: 14000, run: everyone },
  lastnight: { query: 'hour=20&days=6', play: 'chandalee', at: [62, 62], wait: 9000, run: everyone },
  seekphone: { query: 'hour=12', play: 'kimja', at: [62, 45], size: [390, 844], run: (game) => { for (const n of game.neighbours.list) Object.assign(n, { inside: false, asleep: false }); void game.startSeek(game.neighbours.list[0]); } },
  widedream: { query: 'hour=12', play: 'doa', size: [844, 340], dream: 'nonver' },
  widenews: { query: 'hour=9', play: 'tamtam', size: [844, 340], run: (game) => { game.village.save.days = 6; game.showNews(); } },
  bite: { query: 'hour=10', play: 'nonver', size: [390, 844], at: [62.5, 97], wait: 3000, run: (game) => { for (let z = 96; z < 111; z++) if (game.village.blocked('island', 62.5, z + 1)) { Object.assign(game.player, { x: 62.5, z: z + 0.4, dx: 0.5, dz: 0.8 }); break; } setTimeout(() => { game.startFishing('sea'); game.cast.bite = game.time + 1.4; }, 1000); } },
  settling: { query: 'hour=12', play: 'doa', at: [62, 66], wait: 1100, run: (game) => { setTimeout(() => { game.village.gain('swing'); game.act('pocket', 'swing'); game.act('place', ''); }, 700); } },
  hobbies: { query: 'hour=16', play: 'chandalee', at: [62, 63], wait: 2600, run: async (game) => { await everyone(game); game.neighbours.list.forEach((n, i) => { n.halt(); Object.assign(n, { inside: false, asleep: false, x: 55 + (i % 7) * 2.4, z: 60 + Math.floor(i / 7) * 3.4 + (i % 2) * 0.5, sideways: i % 2 ? 1 : -1, stop: { spot: 'plaza', doing: 'hobby' }, goal: 'plazahobby', think: 99, greeted: 1e9 }); }); Object.assign(game.player, { x: 62, z: 66.5 }); } },
  phonedream: { query: 'hour=12', play: 'doa', size: [390, 844], dream: 'nonver' },
  furniture: { query: 'hour=20', play: 'bongbongee', at: [44, 54], run: (game) => { for (const item of [...game.village.placed('island')]) if (item.x > 34 && item.x < 58 && item.z > 46 && item.z < 62) game.village.remove('island', item); let x = 36; for (const kind of ['banner', 'neon17', 'pompoms', 'photowall', 'cloudsofa', 'boombox', 'balloons', 'arch', 'crystalfence', 'crystalfence', 'trophy', 'lightstick']) { const z = x < 47 ? 51 : 55; const w = kind === 'arch' || kind === 'cloudsofa' ? 3 : 2; game.village.put('island', kind, x < 47 ? x : x - 12, z, 0); x += w; } } },
  today: { query: 'hour=12', play: 'tamtam', run: (game) => { game.village.did('talk', 3); game.ui.open('journal'); } },
  photocards: { query: 'hour=12', play: 'tamtam', run: (game) => { game.village.save.cards = ['doa', 'kimja', 'ocl', 'thepalee', 'nonver']; game.ui.open('journal', 'cards'); } },
  paint: { query: 'hour=12', play: 'doa', at: [54, 62], run: (game) => { game.village.gain('bench', 2); game.act('decorate', ''); game.hold('bench'); game.act('paint', '9611473'); } },
  settings: { query: 'hour=12', play: 'tamtam', run: (game) => game.ui.open('settings') },
  behindpine: { query: 'hour=12', play: 'bongbongee', run: (game) => { const tree = game.village.placed('island').find((item) => item.kind === 'pine' && !game.village.blocked('island', item.x + 0.2, item.z + -0.8)); Object.assign(game.player, { x: tree.x + 0.2, z: tree.z + -0.8 }); game.stage.follow(game.player.x, game.player.z, 0, false); } },
  underpine: { query: 'hour=12', play: 'bongbongee', run: (game) => { const tree = game.village.placed('island').find((item) => item.kind === 'pine' && !game.village.blocked('island', item.x + 0.6, item.z + 1.4)); Object.assign(game.player, { x: tree.x + 0.6, z: tree.z + 1.4 }); game.stage.follow(game.player.x, game.player.z, 0, false); } },
  behindtree: { query: 'hour=12', play: 'bongbongee', run: (game) => { const tree = game.village.placed('island').find((item) => item.kind === 'tree' && !game.village.blocked('island', item.x + 0.2, item.z + -0.8)); Object.assign(game.player, { x: tree.x + 0.2, z: tree.z + -0.8 }); game.stage.follow(game.player.x, game.player.z, 0, false); } },
  phonebehind: { query: 'hour=12', play: 'bongbongee', size: [390, 844], run: (game) => { const tree = game.village.placed('island').find((item) => item.kind === 'pine' && !game.village.blocked('island', item.x + 0.2, item.z + -0.8)); Object.assign(game.player, { x: tree.x + 0.2, z: tree.z + -0.8 }); game.stage.follow(game.player.x, game.player.z, 0, false); } },
  phone: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [390, 844] },
  arrival: { query: 'hour=12', play: 'tamtam' },
  phonearrival: { query: 'hour=12', play: 'tamtam', size: [390, 844] },
  phonetitle: { query: 'hour=12', size: [390, 844] },
  phonetalk: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [390, 844], run: (game) => { void game.talkTo('tamtam', game.neighbours.list.find((n) => n.character.id === 'tamtam')); } },
  phonepockets: { query: 'hour=12', play: 'bboogyuli', size: [390, 844], run: (game) => game.ui.open('pockets') },
  widetitle: { query: 'hour=12', size: [844, 340] },
  wide: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [844, 340] },
  widetalk: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [844, 340], run: (game) => { void game.talkTo('tamtam', game.neighbours.list.find((n) => n.character.id === 'tamtam')); } },
  widejournal: { query: 'hour=12', play: 'bboogyuli', size: [844, 340], run: (game) => game.ui.open('journal') },
  widedecorate: { query: 'hour=12', play: 'bboogyuli', at: [54, 62], size: [844, 340], run: (game) => { game.village.gain('swing', 2); game.act('pocket', 'swing'); } },
  tiny: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [560, 320] },
  smalltitle: { query: 'hour=12', size: [640, 330] },
  small: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [640, 330], run: (game) => game.ui.toast('Bought: Bench', 'bench') },
  smalltalk: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [640, 330], run: (game) => { void game.talkTo('tamtam', game.neighbours.list.find((n) => n.character.id === 'tamtam')); } },
  smallcatch: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [667, 375], run: (game) => { setTimeout(() => { game.village.gain('clownfish'); game.got([{ item: 'clownfish', amount: 1 }], 'catch'); }, 2300); } },
  smallemote: { query: 'hour=12', play: 'bboogyuli', at: [62, 64], size: [667, 375], run: (game) => game.ui.emotes(true) },
  phonebench: { query: 'hour=12', play: 'bboogyuli', at: [54, 62], size: [390, 844], run: (game) => { game.village.gain('bench', 2); game.act('pocket', 'bench'); } },
  smallroom: { query: 'hour=12', play: 'bboogyuli', size: [640, 330], run: (game) => game.enterRoom('house').then(() => { game.village.gain('bench'); game.act('pocket', 'bench'); }) },
  smalldecorate: { query: 'hour=12', play: 'bboogyuli', at: [54, 62], size: [640, 330], run: (game) => { game.village.gain('bench', 2); game.act('pocket', 'bench'); } },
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
    if (scene.dream) { await page.evaluate((id) => void window.cove.game.offerDream(id), scene.dream); await page.waitForSelector('#talk.ready'); await page.click('#talk .answers button'); }
    if (scene.run) await page.evaluate(`{ const everyone = ${everyone.toString()}; void (${scene.run.toString()})(window.cove.game); }`);
  }
  await page.waitForTimeout(scene.wait ?? 3500);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name, JSON.stringify(await page.evaluate(() => ({ calls: window.cove.game.stage.calls, triangles: window.cove.game.stage.triangles, work: +window.cove.meter.work.toFixed(2), quality: window.cove.game.stage.quality }))));
  await context.close();
};
while (names.length) await Promise.all(names.splice(0, 4).map((name) => take(name).catch((error) => console.log(name, 'FAILED', error.message))));
await browser.close();
