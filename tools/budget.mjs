import { readdirSync, statSync } from 'node:fs';
import { preview } from 'vite';
import { fillVillage, launch, start } from './browser.mjs';

const LIMITS = { calls: 190, triangles: 620000, megabytes: 4 };
const root = new URL('../dist/', import.meta.url);
const bytes = readdirSync(root, { recursive: true }).filter((file) => !String(file).startsWith('songs')).reduce((sum, file) => sum + statSync(new URL(String(file), root)).size, 0);
const server = await preview({ preview: { port: 5419 } });
const browser = await launch({ software: true });
let worst = { calls: 0, triangles: 0 };
let errors = [];
try {
  const session = await start(browser, { url: 'http://localhost:5419/', width: 960, height: 540 });
  errors = session.errors;
  await fillVillage(session.page);
  worst = await session.page.evaluate(async () => {
    const { game } = window.cove;
    game.stage.automatic = false;
    const most = { calls: 0, triangles: 0 };
    for (const [x, z] of [[62, 60], [61, 48], [82, 46], [58, 28], [62, 95], [45, 60], [112, 50]]) {
      Object.assign(game.player, { x, z });
      game.stage.follow(x, z, 0, false);
      game.update(0.016);
      game.stage.render();
      most.calls = Math.max(most.calls, game.stage.calls);
      most.triangles = Math.max(most.triangles, game.stage.triangles);
    }
    return most;
  });
} finally {
  await browser.close();
  await server.close();
}
const megabytes = +(bytes / 1e6).toFixed(2);
console.log({ ...worst, megabytes, limits: LIMITS, errors });
process.exit(worst.calls <= LIMITS.calls && worst.triangles <= LIMITS.triangles && megabytes <= LIMITS.megabytes && !errors.length ? 0 : 1);
