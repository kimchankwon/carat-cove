import { arg, launch, start } from './browser.mjs';

const url = arg('url', 'http://localhost:5419/');
const out = arg('out', 'playtest-output/models.png');
const size = Number(arg('size', '300'));
const names = arg('names', '').split(',').filter(Boolean);
const icons = arg('icons', '').split(',').filter(Boolean);
const browser = await launch();
const { page, errors } = await start(browser, { url, query: 'hour=12&quality=low' });
await page.setViewportSize({ width: Math.min(6, Math.max(1, names.length + icons.length)) * (size + 20) + 20, height: 900 });
await page.evaluate(async ({ names, icons, size }) => {
  const [{ Thumbnails }, { geometryOf, MODELS }, { FITTINGS }, { ICONS }] = await Promise.all(['stage', 'models', 'fittings', 'icons'].map((name) => import(`/src/${name}.ts`)));
  const { game } = window.cove;
  const thumbs = new Thumbnails(game.stage.renderer, geometryOf, size * 2);
  game.stop?.();
  const cards = names.map((entry) => {
    const [name, color] = entry.split(':');
    const missing = !MODELS[name] && !FITTINGS[name];
    const triangles = missing ? 0 : geometryOf(name).index.count / 3;
    return `<figure><img src="${thumbs.get(name, color ? parseInt(color, 16) : 0xffffff)}" width="${size}" height="${size}"><figcaption>${name}${missing ? ' (missing)' : ` · ${triangles}`}</figcaption></figure>`;
  });
  for (const name of icons) cards.push(`<figure><div style="width:${size}px;height:${size}px;display:grid;place-items:center">${(ICONS[name] ?? name).replace('<svg', `<svg style="width:${size * 0.6}px;height:${size * 0.6}px"`)}</div><figcaption>${name}</figcaption></figure>`);
  document.body.innerHTML = `<div id="sheet" style="position:static;display:flex;flex-wrap:wrap;gap:20px;padding:20px;background:#cfe9d6;color:#4a4058;font:16px sans-serif;text-align:center">${cards.join('')}</div>`;
  document.documentElement.style.cssText = document.body.style.cssText = 'overflow:visible;height:auto;position:static';
  document.querySelectorAll('figure').forEach((figure) => { figure.style.margin = '0'; });
}, { names, icons, size });
await page.waitForTimeout(400);
await page.locator('#sheet').screenshot({ path: out });
await browser.close();
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
console.log(out);
