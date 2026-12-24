import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { launch } from './browser.mjs';

const source = resolve(process.argv[2] ?? '../caratland-rogue');
const git = (...args) => execFileSync('git', ['-C', source, ...args], { maxBuffer: 1 << 26 });
const names = git('ls-tree', '--name-only', 'HEAD', 'public/chars/').toString().trim().split('\n').map((file) => file.split('/').pop().replace('.webp', ''));

const FACES = {
  bboogyuli: { rest: { 'eye-shiny-left': 'eye-happy-left' }, talk: { 'mouth-smile': 'mouth-open' } },
  bongbongee: { rest: { 'eyes-normal': 'eyes-happy' }, talk: { 'mouth-v': 'mouth-open' } },
  chandalee: { rest: { arcs: 'eyes-dot' }, talk: { 'mouth-smirk': 'mouth-open' } },
  choitcherry: { rest: { 'eye-stern-left': 'eye-happy-left', 'brows-stern': 'brows-happy' }, talk: { 'mouth-closed': 'mouth-open' } },
  doa: { rest: { 'eyes-open': 'eyes-happy' }, talk: { 'mouth-tongue': 'mouth-happy' } },
  foxdungee: { rest: { 'face-normal': 'face-happy' }, talk: { 'mouth-smile': 'mouth-happy' } },
  jjongtoram: { rest: { 'eye-open-left': 'eye-happy-left' }, talk: { 'mouth-smile': 'mouth-open' } },
  kimja: { rest: { 'eyes-open': 'eyes-happy' }, talk: { 'mouth-smile': 'mouth-open' } },
  nonver: { rest: { splice: [['face-stern', 'face-happy', 'top']] }, talk: { splice: [['face-stern', 'face-happy', 'bottom']] } },
  ocl: { rest: { splice: [['white-face-idle', 'white-face-happy', 'top'], ['char-face-idle', 'char-face-happy', 'top']] }, talk: { 'white-face-idle': 'white-face-jump', 'grey-face-idle': 'grey-face-happy', 'char-face-idle': 'char-face-jump' } },
  ppyopuli: { rest: { 'face-normal': 'face-happy' }, talk: { grow: 'mouth-pout' } },
  shuasumi: { rest: { 'face-wink': 'face-happy' }, talk: { 'mouth-smile': 'mouth-happy' } },
  tamtam: { rest: {}, talk: { 'mouth-smile': 'mouth-open' } },
  thepalee: { rest: { 'eyes-open': 'eyes-happy' }, talk: { 'mouth-smile': 'mouth-open' } },
};

const folder = mkdtempSync(`${tmpdir()}/faces-`);
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
for (const name of names) {
  const redrawn = new URL(`../art/${name}.svg`, import.meta.url);
  const art = (existsSync(redrawn) ? readFileSync(redrawn) : git('show', `HEAD:art/vector/${name}.svg`)).toString().replace(/<\?xml.*?\?>/, '');
  if (existsSync(redrawn)) {
    await page.setViewportSize({ width: 1536, height: 1024 });
    await page.setContent(`<style>*{margin:0}svg{display:block}</style>${art}`);
    await page.screenshot({ path: `${folder}/${name}-sheet.png`, omitBackground: true });
    await page.setViewportSize({ width: 512, height: 512 });
  } else writeFileSync(`${folder}/${name}.webp`, git('show', `HEAD:public/chars/${name}.webp`));
  for (const face of ['rest', 'talk']) {
    await page.setContent(`<style>*{margin:0}svg{display:block;width:512px;height:512px}</style>${art}`);
    await page.evaluate((change) => {
      const svg = document.querySelector('svg');
      svg.setAttribute('viewBox', '0 0 512 512');
      const { splice = [], grow, arcs, ...swaps } = change;
      for (const use of svg.querySelectorAll('use')) {
        const id = use.getAttribute('href')?.slice(1);
        const inFace = use.closest('defs')?.contains(use) ? use.closest('g[id]')?.id : 'cell';
        if (swaps[id] && !/happy|sad|jump|excited/.test(inFace ?? '')) use.setAttribute('href', `#${swaps[id]}`);
      }
      const middle = (element) => { const box = element.getBBox(); return box.y + box.height / 2; };
      for (const [base, other, part] of splice) {
        const face = document.getElementById(base);
        const donor = document.getElementById(other);
        const split = { 'face-stern': 197, 'white-face-idle': -80, 'char-face-idle': -72 }[base];
        const eyes = (element) => element.tagName !== 'use' && !(element.tagName === 'ellipse' && element.getAttribute('fill') === '#a2a2a2') && middle(element) < split;
        const kept = [...face.children].filter((element) => eyes(element) !== (part === 'top'));
        const moved = [...donor.children].filter((element) => element.tagName !== 'use' && element.getAttribute('fill') !== '#a2a2a2' && eyes(element) === (part === 'top')).map((element) => element.cloneNode(true));
        face.replaceChildren(...kept, ...moved);
      }
      if (arcs) {
        const eyes = document.getElementById(arcs);
        const curves = [...eyes.children].map((eye) => {
          const box = eye.getBBox();
          const x = box.x + box.width / 2;
          const y = box.y + box.height / 2 + 4;
          return `<path d="M ${x - 16} ${y} Q ${x} ${y - 17} ${x + 16} ${y}" fill="none" stroke="#1a1418" stroke-width="8.5" stroke-linecap="round"/>`;
        });
        eyes.innerHTML = curves.join('');
      }
      if (grow) document.getElementById(grow).setAttribute('transform', 'translate(254 319) scale(1.32) translate(-254 -319)');
    }, FACES[name][face]);
    await page.screenshot({ path: `${folder}/${name}-${face}.png`, omitBackground: true });
  }
}
await browser.close();
execFileSync('python3', [new URL('pack_characters.py', import.meta.url).pathname, folder, ...names], { stdio: 'inherit' });
