import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = resolve(process.argv[2] ?? '../pet-village');
const python = process.argv[3] ?? 'python3';
const folder = mkdtempSync(`${tmpdir()}/pets-`);
execFileSync('tar', ['-x', '-C', folder], { input: execFileSync('git', ['-C', source, 'archive', 'HEAD', 'art'], { maxBuffer: 1 << 28 }) });
symlinkSync(`${source}/node_modules`, `${folder}/node_modules`);
const { openStudio } = await import(`${folder}/art/lib.mjs`);
const { page, close } = await openStudio();
for (const id of await page.evaluate(() => window.studio.critterKeys())) {
  const target = `${folder}/renders/${id.replace('puffle', 'gemling')}`;
  mkdirSync(target, { recursive: true });
  for (const pose of ['neutral1', 'walk1', 'walk2', 'jump', 'happy', 'sad', 'sleep', 'neutral2']) {
    const picture = await page.evaluate(([id, pose]) => window.studio.critter(id, pose, 128, 6), [id, pose]);
    writeFileSync(`${target}/${pose}.png`, Buffer.from(picture.split(',')[1], 'base64'));
  }
}
await close();
execFileSync(python, [fileURLToPath(new URL('pack_pets.py', import.meta.url)), `${folder}/art/source/pet`, `${folder}/renders`], { stdio: 'inherit' });
