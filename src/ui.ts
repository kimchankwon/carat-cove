import type { Miniteen } from './characters.ts';
import { MINITEEN, byId } from './characters.ts';
import { drawPortrait, loadArt, type Pose } from './figures.ts';
import { COLLECTIBLE, ITEMS, RECIPES, itemsOf, type Item } from './items.ts';
import { DEPTH, WIDTH, groundOpen, sandAmount } from './island.ts';
import type { Jukebox } from './songs.ts';
import { STAR_STEPS, type Village } from './village.ts';

export const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
const by = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const GEM = '<svg class="gem" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h10l4 5-9 10L1 8z" fill="#92a8d1"/><path d="M5 3h10l-2 5H7z" fill="#dfe8ff"/><path d="M7 8h6l-3 10z" fill="#b9c9ee"/></svg>';
const STAR = '<svg class="gem" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L10 14.9l-5.2 2.8 1-5.9L1.5 7.7l5.9-.8z" fill="#ffc94d" stroke="#e09b1f" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const heart = (on: boolean) => `<svg class="heart" viewBox="0 0 20 18" aria-hidden="true"><path d="M10 17S1 11.5 1 5.7A4.6 4.6 0 0 1 10 4a4.6 4.6 0 0 1 9 1.7C19 11.5 10 17 10 17z" fill="${on ? '#f2788f' : '#eadfe6'}"/></svg>`;

const HOBBY_NAMES = { exercise: 'exercise', games: 'games', music: 'music', dance: 'dancing', reading: 'reading', cooking: 'cooking', garden: 'gardening', tea: 'tea', fishing: 'fishing and records', puzzles: 'puzzles' };

export type PanelName = 'pockets' | 'journal' | 'craft' | 'shop' | 'settings' | 'songs' | 'movein' | 'mirror' | 'gift';

export interface Hooks {
  act: (action: string, value: string) => void;
  icon: (item: Item) => string;
  song: () => Jukebox;
  village: () => Village;
  sound: (name: 'open' | 'close') => void;
  babble: (character: Miniteen, letter: string) => void;
}

export class Ui {
  panel: PanelName | null = null;
  talking = false;
  tab = 'all';
  private typing = 0;
  private full = '';
  private answer: ((index: number) => void) | null = null;
  private toastTimer = 0;
  private promptText = '';
  private returnFocus: HTMLElement | null = null;

  constructor(private hooks: Hooks) {
    document.body.addEventListener('click', (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (!target || (target as HTMLButtonElement).disabled) return;
      const { act, value = '' } = target.dataset;
      if (act === 'tab') { this.tab = value; this.draw(); }
      else if (act === 'answer') this.choose(Number(value));
      else hooks.act(act!, value);
    });
    by('talk').addEventListener('click', (event) => { if (!(event.target as HTMLElement).closest('button')) this.finishTyping(); });
    document.body.addEventListener('change', (event) => {
      const target = event.target as HTMLInputElement;
      if (target.dataset.set) hooks.act('set', `${target.dataset.set}=${target.type === 'checkbox' ? target.checked : target.value}`);
    });
    document.body.addEventListener('input', (event) => {
      const target = event.target as HTMLInputElement;
      if (target.type === 'range' && target.dataset.set) hooks.act('set', `${target.dataset.set}=${target.value}`);
    });
  }

  hud(clock: string, date: string) {
    const village = this.hooks.village();
    by('time').textContent = clock;
    by('date').textContent = date;
    by('gems').innerHTML = `${GEM}<b>${village.save.gems.toLocaleString()}</b>`;
    const stars = village.stars();
    const next = STAR_STEPS.find((step) => step > stars);
    by('stars').innerHTML = `${STAR}<b>${stars}</b>${next && village.save.residents.length < 13 ? `<span>/ ${next}</span>` : ''}`;
    by('stars').title = next ? `${next - stars} more village stars until another neighbour can move in` : 'Everyone can move in';
  }

  prompt(text: string) {
    if (text === this.promptText) return;
    this.promptText = text;
    const element = by('prompt');
    element.hidden = !text;
    element.innerHTML = `<kbd>E</kbd><span>${safe(text)}</span>`;
  }

  toast(text: string, item?: string) {
    const element = by('toast');
    element.innerHTML = `${item ? `<img src="${this.hooks.icon(ITEMS[item])}" alt="">` : ''}<span>${safe(text)}</span>`;
    element.classList.remove('show');
    void element.offsetWidth;
    element.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => element.classList.remove('show'), 2600);
  }

  async say(character: Miniteen, text: string, options: string[] = ['Bye'], pose: Pose = 'happy') {
    this.talking = true;
    this.full = text;
    this.typing = 0;
    const box = by('talk');
    box.hidden = false;
    box.style.setProperty('--who', css(character.color));
    box.querySelector('.name')!.textContent = character.name;
    box.querySelector('.words')!.textContent = '';
    box.querySelector('.answers')!.innerHTML = options.map((option, i) => `<button data-act="answer" data-value="${i}">${safe(option)}</button>`).join('');
    box.classList.remove('ready');
    drawPortrait(box.querySelector('canvas')!, await loadArt(character.id), pose);
    const result = await new Promise<number>((resolve) => {
      this.answer = resolve;
      const tick = () => {
        if (this.answer !== resolve || this.full !== text) return;
        if (this.typing < text.length) {
          const letter = text[this.typing++];
          if (this.typing % 2) this.hooks.babble(character, letter);
          box.querySelector('.words')!.textContent = text.slice(0, this.typing);
          window.setTimeout(tick, letter === '.' || letter === ',' ? 130 : 26);
        } else this.finishTyping();
      };
      tick();
    });
    return result;
  }

  private finishTyping() {
    const box = by('talk');
    if (box.classList.contains('ready')) return;
    this.typing = this.full.length;
    box.querySelector('.words')!.textContent = this.full;
    box.classList.add('ready');
    box.querySelector<HTMLButtonElement>('.answers button')?.focus({ preventScroll: true });
  }

  use() {
    if (!this.talking) return false;
    if (!by('talk').classList.contains('ready')) this.finishTyping();
    else this.choose(Math.max(0, [...by('talk').querySelectorAll('.answers button')].indexOf(document.activeElement!)));
    return true;
  }

  choose(index: number) {
    const { answer } = this;
    this.answer = null;
    answer?.(index);
  }

  hush() {
    this.talking = false;
    this.answer = null;
    by('talk').hidden = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  open(panel: PanelName, tab = 'all') {
    if (!this.panel) this.returnFocus = document.activeElement as HTMLElement;
    this.panel = panel;
    this.tab = tab;
    by('panel').hidden = false;
    this.draw();
    by('panel').querySelector<HTMLElement>('.close')?.focus({ preventScroll: true });
    this.hooks.sound('open');
  }

  close() {
    if (!this.panel) return;
    this.panel = null;
    by('panel').hidden = true;
    this.returnFocus?.blur?.();
    this.hooks.sound('close');
  }

  private slot(item: Item, act: string, badge: string, extra = '', disabled = false) {
    return `<button class="slot" data-act="${act}" data-value="${item.id}" ${disabled ? 'disabled' : ''} title="${safe(item.name)}"><img src="${this.hooks.icon(item)}" alt="" loading="lazy"><span>${safe(item.name)}</span>${badge ? `<b>${badge}</b>` : ''}${extra}</button>`;
  }

  private tabs(list: [string, string][]) {
    return `<nav class="tabs">${list.map(([id, name]) => `<button data-act="tab" data-value="${id}" aria-pressed="${this.tab === id}">${name}</button>`).join('')}</nav>`;
  }

  draw() {
    if (!this.panel) return;
    const village = this.hooks.village();
    const { save } = village;
    const held = Object.keys(save.pockets).map((id) => ITEMS[id]).filter(Boolean);
    let title = '';
    let body = '';
    if (this.panel === 'pockets') {
      title = 'Pockets';
      const groups: Record<string, string[]> = { all: [], furniture: ['furniture', 'home'], garden: ['seed', 'flower', 'crop'], finds: ['fish', 'bug', 'forage', 'material'] };
      const shown = held.filter((item) => this.tab === 'all' || groups[this.tab]?.includes(item.kind));
      body = this.tabs([['all', 'Everything'], ['furniture', 'Furniture'], ['garden', 'Garden'], ['finds', 'Finds']]) + (shown.length ? `<div class="grid">${shown.map((item) => this.slot(item, 'pocket', String(save.pockets[item.id]), ['furniture', 'home', 'flower', 'seed'].includes(item.kind) ? `<i>${item.kind === 'seed' ? 'Plant' : 'Place'}</i>` : '')).join('')}</div>` : '<p class="empty">Nothing here yet. Shake a tree or walk along the beach.</p>');
    } else if (this.panel === 'shop') {
      title = 'Island shop';
      if (this.tab === 'all') this.tab = 'buy';
      const list = this.tab === 'buy' ? [...save.today.stock.map((id) => ITEMS[id]), ...itemsOf('seed')] : held.filter((item) => item.sell > 0);
      body = this.tabs([['buy', 'Buy'], ['sell', 'Sell']]) + `<div class="grid">${list.map((item) => this.tab === 'buy' ? this.slot(item, 'buy', '', `<i class="price">${GEM}${item.buy}</i>`, save.gems < item.buy!) : this.slot(item, 'sell', String(save.pockets[item.id]), `<i class="price">${GEM}${item.sell}</i>`)).join('')}</div>${this.tab === 'sell' && list.length ? '<footer><button data-act="sellfinds">Sell all fish, bugs and shells</button></footer>' : ''}`;
    } else if (this.panel === 'craft') {
      title = 'Workbench';
      body = `<div class="recipes">${RECIPES.map((item) => `<article class="${village.canCraft(item.id) ? 'can' : ''}"><img src="${this.hooks.icon(item)}" alt=""><div><h3>${item.name}</h3><p>${Object.entries(item.recipe!).map(([id, count]) => `<span class="${village.count(id) >= count ? 'have' : ''}"><img src="${this.hooks.icon(ITEMS[id])}" alt="${ITEMS[id].name}" title="${ITEMS[id].name}">${village.count(id)}/${count}</span>`).join('')}</p></div><button data-act="craft" data-value="${item.id}" ${village.canCraft(item.id) ? '' : 'disabled'}>Make</button></article>`).join('')}</div>`;
    } else if (this.panel === 'journal') {
      title = 'Journal';
      if (this.tab === 'all') this.tab = 'friends';
      body = this.tabs([['friends', 'Neighbours'], ['found', 'Collection'], ['map', 'Map']]);
      if (this.tab === 'friends') body += `<div class="friends">${save.residents.map((id) => {
        const m = byId.get(id)!;
        const stop = village.stop(id);
        const request = save.requests[id];
        const where = stop.doing === 'sleep' ? 'Asleep' : { home: 'At home', inside: 'At home', plaza: 'Plaza', beach: 'Beach', wood: 'North wood', river: 'Riverside', garden: 'Meadow', shop: 'Shop', cafe: 'Plaza tables' }[stop.spot];
        return `<article style="--who:${css(m.color)}"><canvas width="160" height="160" data-face="${id}" data-pose="${village.mood(id) ?? 'idle'}"></canvas><div><h3>${m.name}<small>${m.member}</small></h3><div class="hearts">${Array.from({ length: 10 }, (_, i) => heart(i < village.hearts(id))).join('')}</div><p><em>${where}</em><em>Likes ${HOBBY_NAMES[m.hobby]}</em></p>${request?.accepted ? `<p class="ask">${request.kind === 'bring' ? `Wants ${request.count} ${ITEMS[request.item].name.toLowerCase()} (${Math.min(village.count(request.item), request.count)}/${request.count})` : `Deliver to ${byId.get(request.to!)!.name}`}</p>` : ''}</div></article>`;
      }).join('')}</div>`;
      else if (this.tab === 'found') body += `<p class="count">${Object.keys(save.collection).length} of ${COLLECTIBLE.length} found</p><div class="grid">${COLLECTIBLE.map((item) => save.collection[item.id] ? `<div class="slot found"><img src="${this.hooks.icon(item)}" alt=""><span>${item.name}</span><b>${save.collection[item.id]}</b></div>` : `<div class="slot unknown"><img src="${this.hooks.icon(item)}" alt=""><span>${item.kind === 'fish' ? (item.where === 'sea' ? 'In the sea' : 'In the river') : item.kind === 'bug' ? 'On the wing' : item.kind === 'crop' ? 'From seed' : 'On the ground'}</span></div>`).join('')}</div>`;
      else body += '<canvas id="map" width="720" height="560" aria-label="Map of the island"></canvas>';
    } else if (this.panel === 'movein') {
      title = 'Who is moving in?';
      body = this.faces(village.waiting().map((m) => m.id), 'movein');
    } else if (this.panel === 'mirror') {
      title = 'Play as';
      body = `<p class="count">Your island, gems and friendships stay. ${village.player.name} becomes a neighbour if they swap with someone who lives here.</p>${this.faces(MINITEEN.filter((m) => m.id !== save.player).map((m) => m.id), 'switch')}`;
    } else if (this.panel === 'gift') {
      title = 'Give a gift';
      const gifts = held.filter((item) => item.kind !== 'home' && item.kind !== 'seed');
      body = gifts.length ? `<div class="grid">${gifts.map((item) => this.slot(item, 'gift', String(save.pockets[item.id]))).join('')}</div>` : '<p class="empty">Your pockets have nothing to give right now.</p>';
    } else if (this.panel === 'songs') {
      title = 'Jukebox';
      const box = this.hooks.song();
      body = `${box.songs.length ? `<div class="songs">${box.songs.map((song, i) => `<button data-act="song" data-value="${i}" aria-pressed="${song === box.playing}"><b>${safe(song.title)}</b><span>${safe(song.artist)}</span></button>`).join('')}</div>` : '<p class="empty">No songs yet. Add audio files from this device, with .lrc files of the same name for lyrics.</p>'}<footer><label class="button">Add songs<input type="file" id="songfiles" accept="audio/*,.lrc" multiple hidden></label>${box.playing ? '<button data-act="songstop">Stop</button>' : ''}</footer>`;
    } else if (this.panel === 'settings') {
      title = 'Settings';
      const s = save.settings;
      const choice = (key: string, options: [string, string][], current: string) => `<select data-set="${key}">${options.map(([value, name]) => `<option value="${value}" ${value === current ? 'selected' : ''}>${name}</option>`).join('')}</select>`;
      body = `<div class="settings"><label>Music<input type="range" min="0" max="1" step="0.05" value="${s.music}" data-set="music"></label><label>Sounds<input type="range" min="0" max="1" step="0.05" value="${s.sound}" data-set="sound"></label><label>Seasons${choice('hemisphere', [['south', 'Southern'], ['north', 'Northern']], s.hemisphere)}</label><label>Picture quality${choice('quality', [['auto', 'Automatic'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], s.quality)}</label><label>Show frame rate<input type="checkbox" data-set="fps" ${s.fps ? 'checked' : ''}></label></div><footer><button data-act="export">Save to a file</button><label class="button">Load from a file<input type="file" id="importfile" accept=".json,application/json" hidden></label><button class="danger" data-act="reset">Start again</button></footer>`;
    }
    const scroll = by('panel').querySelector('.body')?.scrollTop ?? 0;
    const same = by('panel').dataset.view === `${this.panel}${this.tab}`;
    by('panel').dataset.view = `${this.panel}${this.tab}`;
    by('panel').innerHTML = `<section role="dialog" aria-label="${title}"><header><h2>${title}</h2>${this.panel === 'shop' ? `<span class="purse">${GEM}${save.gems.toLocaleString()}</span>` : ''}<button class="close" data-act="close" aria-label="Close">×</button></header><div class="body">${body}</div></section>`;
    if (same) by('panel').querySelector('.body')!.scrollTop = scroll;
    by('panel').querySelectorAll<HTMLCanvasElement>('canvas[data-face]').forEach(async (canvas) => drawPortrait(canvas, await loadArt(canvas.dataset.face!), canvas.dataset.pose as Pose));
    if (document.getElementById('map')) this.drawMap(by<HTMLCanvasElement>('map'));
  }

  faces(ids: string[], act: string) {
    return `<div class="faces">${ids.map((id) => { const m = byId.get(id)!; return `<button data-act="${act}" data-value="${id}" style="--who:${css(m.color)}"><canvas width="200" height="200" data-face="${id}" data-pose="idle"></canvas><b>${m.name}</b><span>${m.member}</span></button>`; }).join('')}</div>`;
  }

  private async drawMap(canvas: HTMLCanvasElement) {
    const village = this.hooks.village();
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#9fdbe8';
    context.fillRect(0, 0, 720, 560);
    for (let z = 0; z < DEPTH; z++) for (let x = 0; x < WIDTH; x++) if (groundOpen[z * WIDTH + x]) {
      const path = village.save.paths[`${x},${z}`];
      context.fillStyle = path ? ['', '#dcb68c', '#f0bfc2', '#b6c5e8'][path] : sandAmount(x, z) > 0.5 ? '#fbeac2' : '#9ed68a';
      context.fillRect(x * 5, z * 5, 5.5, 5.5);
    }
    for (const item of village.placed('island')) {
      if (item.kind === 'tree' || item.kind === 'pine' || item.kind.startsWith('tree-')) { context.fillStyle = '#6cb066'; context.beginPath(); context.arc(item.x * 5 + 2, item.z * 5, 5, 0, 7); context.fill(); }
      if (item.kind === 'bridge') { context.fillStyle = '#c99468'; context.fillRect(item.x * 5, item.z * 5, 45, 15); }
      if (['house', 'shop', 'home'].includes(item.kind)) { context.fillStyle = css(item.color ?? 0xffffff); context.strokeStyle = '#4a3a5a'; context.lineWidth = 2; context.beginPath(); context.roundRect(item.x * 5, item.z * 5, 26, 20, 5); context.fill(); context.stroke(); }
    }
    this.hooks.act('mapfaces', '');
  }
}
