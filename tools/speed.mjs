import { arg, fillVillage, launch, start } from './browser.mjs';

const url = arg('url', 'http://localhost:5417/');
const headed = arg('headed', '0') === '1';
const seconds = Number(arg('seconds', 24));
const [width, height] = arg('size', '1512x860').split('x').map(Number);
const browser = await launch({ uncapped: !headed, headed });
const { page, errors } = await start(browser, { url, width, height, scale: 2, query: `hour=${arg('hour', '21')}` });
const village = await fillVillage(page);
if (arg('concert', '0') === '1') {
  await page.evaluate(() => { const { game } = window.cove; for (let z = 30; z < 95; z++) for (let x = 14; x < 110; x++) if (!game.village.canPlace('island', 'stage', x, z, 0)) { void game.startConcert(game.village.put('island', 'stage', x, z, 0)); return; } });
  await page.locator('#talk.ready .answers button', { hasText: 'Start the show' }).click();
  await page.waitForFunction(() => window.cove.game.mode === 'concert');
}
await page.waitForTimeout(3000);
const report = await page.evaluate(async ({ seconds, complete }) => {
  const { game, meter } = window.cove;
  const stops = [[62, 63], [82, 46], [95, 46], [82, 46], [62, 63], [62, 95], [62, 63], [47, 50], [40, 30]];
  const frames = [];
  const work = [];
  let calls = 0;
  let triangles = 0;
  let stop = 0;
  const costs = [];
  const gl = game.stage.renderer.getContext();
  const pixel = new Uint8Array(4);
  const { update, stage } = game;
  const { render } = stage;
  let began = 0;
  if (complete) {
    game.update = (dt) => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); began = performance.now(); update.call(game, dt); };
    stage.render = () => { render.call(stage); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); costs.push(performance.now() - began); };
  }
  let reached = 0;
  let nextTry = 0;
  game.input.pilot = (input) => { input.run = true; };
  const begin = performance.now();
  let last = begin;
  await new Promise((resolve) => {
    const tick = (now) => {
      frames.push(now - last);
      last = now;
      work.push(meter.work);
      calls = Math.max(calls, game.stage.calls);
      triangles = Math.max(triangles, game.stage.triangles);
      if (game.mode === 'play' && !game.path.length && now > nextTry) { nextTry = now + 250; if (stop) reached++; game.walkTo(...stops[stop++ % stops.length], null); }
      if (now - begin > seconds * 1000) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  frames.shift();
  costs.sort((a, b) => a - b);
  const sorted = frames.slice().sort((a, b) => a - b);
  const worked = work.sort((a, b) => a - b);
  const at = (list, q) => +list[Math.floor((list.length - 1) * q)].toFixed(2);
  return { frames: frames.length, fps: Math.round((1000 * frames.length) / frames.reduce((a, b) => a + b, 0)), p50: at(sorted, 0.5), p95: at(sorted, 0.95), p99: at(sorted, 0.99), worst: at(sorted, 1), missedRefreshes: frames.filter((f) => f > 12.5).length, ...(complete ? { cost: { p50: at(costs, 0.5), p99: at(costs, 0.99), worst: at(costs, 1), within: +((100 * costs.filter((c) => c <= 8.33).length) / costs.length).toFixed(2) } } : {}), workP99: at(worked, 0.99), calls, triangles, quality: game.stage.quality, stopsReached: reached, buffer: [game.stage.renderer.domElement.width, game.stage.renderer.domElement.height] };
}, { seconds, complete: !headed });
await browser.close();
console.log(JSON.stringify({ village, ...report }, null, 1));
if (errors.length) console.log(errors.slice(0, 4).join('\n'));
const limit = headed ? report.missedRefreshes <= report.frames * 0.01 && report.fps >= 118 : report.cost.within >= 99;
console.log(limit && !errors.length && report.quality === 'high' ? 'PASS' : 'FAIL');
process.exitCode = limit && !errors.length && report.quality === 'high' ? 0 : 1;
