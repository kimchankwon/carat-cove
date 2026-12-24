import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve(process.argv[2] ?? '../caratland-rogue');
const git = (...args) => execFileSync('git', ['-C', source, ...args], { maxBuffer: 1 << 26 });
const files = git('ls-tree', '--name-only', 'HEAD', 'public/chars/').toString().trim().split('\n');
for (const file of files) writeFileSync(new URL(`../${file}`, import.meta.url), git('show', `HEAD:${file}`));
console.log(`${files.length} characters copied from the last commit in ${source}`);
