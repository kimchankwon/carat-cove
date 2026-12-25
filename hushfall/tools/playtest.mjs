import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const arg = (name, fallback) => {
  const found = process.argv.find((value) => value.startsWith(`--${name}=`));
  return found ? found.slice(name.length + 3) : fallback;
};
const url = arg('url', 'http://localhost:5173/hushfall/index.html');
const heroes = arg('heroes', 'choitcherry').split(',');
const seconds = Number(arg('seconds', 60));
const startStage = Number(arg('stage', 1));
const dungeon = arg('dungeon', '');
const god = arg('god', '0') === '1';
const level = arg('level', 'easy');
const shots = Number(arg('shots', 4));
const [width, height] = arg('size', '1440x810').split('x').map(Number);
const touch = arg('touch', '0') === '1';
const out = arg('out', 'playtest-output');
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({
  channel: 'chrome',
  headless: arg('headed', '0') !== '1',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--mute-audio', ...(arg('uncapped', '1') === '1' ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])],
});

for (const hero of heroes) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : Number(arg('dpr', 1)) });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.stack ?? error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(url);
  await page.waitForSelector('[data-go]', { timeout: 30000 });
  if (arg('menus', '0') === '1') {
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/title.png` });
    await page.click('[data-go]');
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${out}/select.png` });
  }
  const result = await page.evaluate(async ({ hero, startStage, god, level, dungeon }) => {
    const { game, begin, stage } = window.hushfall;
    game.save.difficulty = level;
    const { HEROES, CARDS } = await import('/hushfall/src/data.ts').catch(() => ({ HEROES: null, CARDS: null }));
    const index = HEROES ? HEROES.findIndex((candidate) => candidate.id === hero) : 0;
    if (index < 0) throw new Error(`Unknown hero ${hero}`);
    void begin(index);
    await new Promise((resolve) => {
      const check = () => (game.phase === 'fight' ? resolve() : setTimeout(check, 50));
      check();
    });
    if (startStage > 1) {
      for (let i = 1; i < startStage; i++) {
        const options = game.drawCards(3, i % 6 === 0);
        if (options[0] && CARDS) game.addCard(options[0]);
      }
      game.player.hp = game.player.maxHp;
      game.enterStage(startStage, null);
    }
    if (dungeon) game.enterStage(startStage, dungeon);
    window.botLog = { stages: [], frames: [], renders: [], start: performance.now() };
    const { botLog } = window;
    let last = performance.now();
    let stageSeen = game.stageNumber;
    let placeSeen = game.dungeon;
    let strafe = 1;
    const tick = () => {
      const now = performance.now();
      botLog.frames.push(now - last);
      if (now - last > 9 && botLog.renders.length < 40) botLog.renders.push(`${((now - botLog.start) / 1000).toFixed(1)}s ${(now - last).toFixed(0)}ms stage${game.stageNumber} ${game.phase}`);
      last = now;
      if (game.stageNumber !== stageSeen) {
        botLog.stages.push({ dungeon: placeSeen, stage: stageSeen, at: Math.round((now - botLog.start) / 1000), hp: Math.round(game.player.hp) });
        stageSeen = game.stageNumber;
        placeSeen = game.dungeon;
      }
      if (game.phase === 'choice') (document.querySelector('.modal .card:not([disabled])') ?? document.querySelector('.modal [data-leave]'))?.click();
      if (god && game.player) game.player.hp = game.player.maxHp;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    game.input.device = 'keys';
    game.input.pilot = (input) => {
      const { player } = game;
      if (!player) return;
      input.device = 'keys';
      input.moveX = input.moveZ = 0;
      input.held.attack = false;
      const portal = game.world.portals[Math.floor(game.stageNumber % Math.max(1, game.world.portals.length))];
      if (game.phase === 'portals' && portal) {
        const d = Math.hypot(portal.x - player.x, portal.z - player.z) || 1;
        input.moveX = (portal.x - player.x) / d;
        input.moveZ = (portal.z - player.z) / d;
        return;
      }
      const foe = game.nearestFoe(player.x, player.z, 40);
      if (!foe) return;
      const dx = foe.x - player.x;
      const dz = foe.z - player.z;
      const d = Math.hypot(dx, dz) || 1;
      const want = player.hero.style === 'voice' ? 6 : 1.8 + foe.radius;
      const pull = d > want ? 1 : d < want - 1 ? -0.8 : 0;
      if (Math.random() < 0.01) strafe *= -1;
      input.moveX = (dx / d) * pull - (dz / d) * strafe * 0.5;
      input.moveZ = (dz / d) * pull + (dx / d) * strafe * 0.5;
      input.held.attack = d < (player.hero.style === 'voice' ? 11 : 3.4 + foe.radius);
      if (Math.random() < 0.04 && d < 7) input.press('skill');
      if (player.gauge >= 100) input.press('ultimate');
      const threatened = game.foes.some((other) => other.alive && (other.phase === 'windup' || other.phase === 'strike') && Math.hypot(other.x - player.x, other.z - player.z) < 4.5);
      if (threatened && Math.random() < 0.05) { input.moveX = -dz / d; input.moveZ = dx / d; input.press('dash'); }
    };
    return { index, renderer: stage.renderer.getContext().getParameter(stage.renderer.getContext().RENDERER) };
  }, { hero, startStage, god, level, dungeon });
  if (!shots) await page.waitForTimeout(seconds * 1000);
  for (let i = 0; i < shots; i++) {
    await page.waitForTimeout((seconds * 1000) / shots);
    await page.screenshot({ path: `${out}/${hero}-s${startStage}-${i}.png` });
  }
  const report = await page.evaluate(() => {
    const { game, meter, stage } = window.hushfall;
    const frames = [...window.botLog.frames].sort((a, b) => a - b);
    const at = (q) => +(frames[Math.floor(frames.length * q)] ?? 0).toFixed(2);
    return {
      phase: game.phase, stage: game.stageNumber, hp: Math.round(game.player.hp), kills: game.runLog.kills, dealt: game.runLog.dealt, taken: game.runLog.taken, fightSeconds: Math.round(game.runLog.seconds), stages: window.botLog.stages.map((s) => `${s.stage}:${s.dungeon ?? 'open'}:${s.at}s/${s.hp}hp`).join(' '), slow: window.botLog.renders,
      fps: Math.round((frames.length * 1000) / frames.reduce((a, b) => a + b, 0)), p50: at(0.5), p95: at(0.95), p99: at(0.99), worst: at(0.9999), over8ms: +((100 * frames.filter((f) => f > 8.34).length) / frames.length).toFixed(1), cpu: +meter.cpu.toFixed(2), calls: stage.renderer.info.render.calls, triangles: stage.renderer.info.render.triangles, quality: stage.quality,
      cards: Object.fromEntries(game.cards),
    };
  });
  console.log(hero, result.renderer, JSON.stringify(report));
  if (errors.length) console.log('ERRORS', [...new Set(errors)].slice(0, 6).join('\n'));
  await context.close();
}
await browser.close();
