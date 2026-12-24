import { mkdirSync } from 'node:fs';
import { arg, launch, start } from './browser.mjs';

const out = arg('out', 'playtest-output/strips');
const only = arg('only', '').split(',').filter(Boolean);
const gap = Number(arg('gap', 0.07));
mkdirSync(out, { recursive: true });
const strips = {
  walk: { frames: 24, run: (game) => { game.input.pilot = (input) => { const { age } = window; input.x = age < 0.7 ? 1 : age < 1.1 ? -1 : 0; input.z = 0; input.run = true; }; } },
  dance: { frames: 24, run: (game) => { game.express('dance'); } },
  idle: { frames: 24, gap: 0.3, run: () => undefined },
  talk: { frames: 12, gap: 0.12, run: (game) => { void game.talkTo('tamtam', game.neighbours.list.find((n) => n.character.id === 'tamtam')); } },
};
const browser = await launch();
for (const name of Object.keys(strips).filter((one) => !only.length || only.includes(one))) {
  const { frames, run, gap: pause = gap } = strips[name];
  const { page, errors } = await start(browser, { url: arg('url', 'http://localhost:5417/'), player: arg('player', 'kimja'), width: 960, height: 540 });
  await page.evaluate(() => {
    const { game } = window.cove;
    Object.assign(game.player, { x: 62, z: 66 });
    const friend = game.neighbours.list.find((n) => n.character.id === 'tamtam');
    if (friend) { friend.halt(); Object.assign(friend, { inside: false, asleep: false, x: 64, z: 66, held: true }); }
    window.step = game.update.bind(game);
    game.update = () => undefined;
    window.age = 0;
    game.stage.follow(62, 66, 0, false);
  });
  await page.evaluate(`(${run.toString()})(window.cove.game)`);
  for (let i = 0; i < frames; i++) {
    await page.evaluate((pause) => { for (let t = 0; t < pause - 0.001; t += 0.01) { window.age += 0.01; window.step(0.01); } window.cove.game.stage.render(); }, pause);
    await page.waitForTimeout(20);
    await page.screenshot({ path: `${out}/${name}-${String(i).padStart(2, '0')}.png`, clip: name === 'talk' ? undefined : { x: 330, y: 120, width: 300, height: 260 } });
  }
  if (errors.length) console.log(name, errors[0]);
  await page.context().close();
}
await browser.close();
