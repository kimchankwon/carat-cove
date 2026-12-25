import { chromium } from 'playwright';

export const arg = (name, fallback) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;

export const launch = (options = {}) => chromium.launch({
  channel: 'chrome',
  headless: !options.headed,
  args: [...(options.software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']), '--mute-audio', '--autoplay-policy=no-user-gesture-required', ...(options.uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])],
});

export async function start(browser, { url, player = 'tamtam', query = 'hour=12', width = 1440, height = 810, scale = 1, touch = false }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, hasTouch: touch, isMobile: touch });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(`${url}?${query}`);
  await page.click(`[data-act=pickplayer][data-value=${player}]`);
  await page.waitForFunction(() => window.cove.game.mode === 'play', null, { timeout: 60000 });
  return { page, errors, context };
}

export const fillVillage = (page) => page.evaluate(async () => {
  const { game } = window.cove;
  const { village } = game;
  village.save.requestsDone = 200;
  village.gain('homekit', village.kitsOwed());
  for (const { id } of village.waiting()) {
    let done = false;
    for (let z = 20; z < 92 && !done; z += 2) for (let x = 14; x < 118 && !done; x += 2) if (!village.canPlace('island', 'homekit', x, z, 0)) done = village.moveIn(id, x, z);
    if (!done) throw new Error(`No room for ${id}`);
  }
  const extras = ['lightstick', 'speaker', 'sofa', 'bookshelf', 'arcade', 'crystallamp', 'discoball', 'planter', 'swing', 'piano', 'guitar', 'stove', 'microphone', 'fence', 'potplant', 'teaset'];
  let placed = 0;
  for (let z = 44; z < 72; z++) for (let x = 46; x < 80 && placed < 90; x++) {
    const kind = extras[placed % extras.length];
    if ((x + z) % 3 === 0 && !village.canPlace('island', kind, x, z, 0)) { village.put('island', kind, x, z, 0); placed++; }
  }
  village.save.gems += 9000;
  for (const breed of ['cinnamoroll', 'kirby']) village.adopt(breed);
  game.syncPets();
  await game.neighbours.sync(village);
  return { residents: village.save.residents.length, placed: village.placed('island').length };
});
