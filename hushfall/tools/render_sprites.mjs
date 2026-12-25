import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const source = new URL('../art/vector/', import.meta.url);
const wanted = process.argv.slice(2);
const names = readdirSync(source).filter((file) => file.endsWith('.svg')).map((file) => file.slice(0, -4)).filter((name) => !wanted.length || wanted.includes(name));
const folder = mkdtempSync(`${tmpdir()}/sprites-`);
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1536, height: 1024 } });
for (const name of names) {
  const art = readFileSync(new URL(`${name}.svg`, source), 'utf8').replace(/<\?xml.*?\?>/, '');
  await page.setContent(`<style>*{margin:0}svg{display:block;width:1536px;height:1024px}</style>${art}`);
  await page.screenshot({ path: `${folder}/${name}.png`, omitBackground: true });
}
await browser.close();
execFileSync('python3', [fileURLToPath(new URL('pack_sprites.py', import.meta.url)), folder], { stdio: 'inherit' });
