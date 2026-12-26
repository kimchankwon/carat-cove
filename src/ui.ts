import type { Miniteen } from './characters.ts';
import { MINITEEN, byId } from './characters.ts';
import { drawPortrait, loadArt, type Pose } from './figures.ts';
import { BUILDINGS, COLLECTIBLE, ITEMS, RECIPES, itemsOf, keepsake, type Item } from './items.ts';
import { DEPTH, WIDTH, groundOpen, sandAmount } from './island.ts';
import { several } from './nouns.ts';
import type { Jukebox } from './songs.ts';
import type { Village } from './village.ts';
import { FIRST_STEPS, STEP_REWARD } from './plans.ts';
import { STEPS } from './words.ts';
import { CONTESTS, PRIZES, describe } from './calendar.ts';
import { ICONS, skyIcon } from './icons.ts';
import type { Weather } from './clock.ts';
import { DREAMS } from './tales.ts';
import type { Board } from './booths.ts';
import type { Pet } from './pets.ts';
import { cloudPanel, cloudSettings, visitPanel, type CloudLink, type CloudState, type VisitState } from './visitpanels.ts';
import { cabinetPanel, feeling, petCare, petShop, refreshNeeds, resultPanel, scoresPanel, type Kit, type PetView } from './petpanels.ts';

export const safe = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
const by = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const GEM = '<svg class="gem" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3h10l4 5-9 10L1 8z" fill="#92a8d1"/><path d="M5 3h10l-2 5H7z" fill="#dfe8ff"/><path d="M7 8h6l-3 10z" fill="#b9c9ee"/></svg>';
const STAR = '<svg class="gem" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L10 14.9l-5.2 2.8 1-5.9L1.5 7.7l5.9-.8z" fill="#ffc94d" stroke="#e09b1f" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const heart = (on: boolean) => `<svg class="heart" viewBox="0 0 20 18" aria-hidden="true"><path d="M10 17S1 11.5 1 5.7A4.6 4.6 0 0 1 10 4a4.6 4.6 0 0 1 9 1.7C19 11.5 10 17 10 17z" fill="${on ? '#f2788f' : '#eadfe6'}"/></svg>`;

const MAP_LABELS: Record<string, string> = { house: 'Home', shop: 'Shop', petshop: 'Pet shop', arcadehall: 'Arcade' };
const HOBBY_NAMES = { exercise: 'exercise', games: 'games', music: 'music', dance: 'dancing', reading: 'reading', cooking: 'cooking', garden: 'gardening', tea: 'tea', fishing: 'fishing and records', puzzles: 'puzzles' };

const wait = (ms: number) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });
const NEWS_OPENINGS: Record<number, string> = {
  2: 'Bottles have started washing up on the beach, and neighbours are in the mood for a game. Ask one when you stop to talk.',
  3: 'Neighbours have been dreaming loudly. Knock on the door of anyone asleep to peek at their dream.',
  4: 'Keep an eye on the sky after 7 in the evening. Wishes on shooting stars leave star pieces behind, and the workbench has new things to make with them.',
  5: 'Some neighbours want to play hide and seek now. Ask anyone who is outdoors.',
  6: 'From now on: dancing in the plaza on Fridays, a fishing derby on Saturdays and a bug hunt on Sundays (a shell hunt in winter).',
};

export type PanelName = 'pockets' | 'journal' | 'craft' | 'shop' | 'settings' | 'songs' | 'movein' | 'mirror' | 'gift' | 'poster' | 'news' | 'letter' | 'petshop' | 'pets' | 'cabinet' | 'result' | 'scores' | 'visit' | 'cloud';

export interface Hooks {
  act: (action: string, value: string) => void;
  icon: (item: Item) => string;
  song: () => Jukebox;
  village: () => Village;
  sound: (name: 'open' | 'close') => void;
  babble: (character: Miniteen, letter: string) => void;
  visit: () => VisitState;
  link: () => CloudLink | null | undefined;
  visiting: () => boolean;
}

export class Ui {
  panel: PanelName | null = null;
  talking = false;
  letter: { text: string; item: string } | null = null;
  compare: CloudState = { device: null, cloud: null };
  tab = 'all';
  readonly pets: PetView = { pet: null, choosing: null, words: '', cabinet: 'toss', level: 'easy', result: null };
  private shownBoard = '';
  private typing = 0;
  private full = '';
  private answer: ((index: number) => void) | null = null;
  emoting = false;
  private foundTimer = 0;
  private flap = 0;
  private promptText = '';
  private lastStars = -1;
  private lastGems = -1;
  private counting = 0;
  private shownSky = '';
  private shownDraw = '';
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
    window.addEventListener('pointerdown', () => { delete document.body.dataset.nav; });
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return;
      document.body.dataset.nav = 'keys';
      if (!this.panel && !this.talking) return;
      const all = this.choices();
      const i = all.indexOf(document.activeElement as HTMLElement);
      if (!all.length || (i >= 0 && all[i + (event.shiftKey ? -1 : 1)])) return;
      event.preventDefault();
      all[event.shiftKey ? all.length - 1 : 0].focus();
    });
    document.body.addEventListener('mousedown', (event) => { if ((event.target as HTMLElement).closest('.codeform button')) event.preventDefault(); });
    document.body.addEventListener('submit', (event) => { event.preventDefault(); (event.target as HTMLElement).querySelector('button')?.click(); });
    by('talk').addEventListener('click', (event) => { if (!(event.target as HTMLElement).closest('button')) this.finishTyping(); });
    document.querySelectorAll<HTMLElement>('[data-icon]').forEach((button) => button.insertAdjacentHTML('afterbegin', ICONS[button.dataset.icon!]));
    document.body.addEventListener('change', (event) => {
      const target = event.target as HTMLInputElement;
      if (target.dataset.set) hooks.act('set', `${target.dataset.set}=${target.type === 'checkbox' ? target.checked : target.value}`);
    });
    document.body.addEventListener('input', (event) => {
      const target = event.target as HTMLInputElement;
      if (target.type === 'range' && target.dataset.set) hooks.act('set', `${target.dataset.set}=${target.value}`);
    });
  }

  hud(clock: string, date: string, hour: number, weather: Weather) {
    const village = this.hooks.village();
    by('time').textContent = clock;
    by('date').textContent = date;
    const sky = skyIcon(hour, weather);
    if (sky !== this.shownSky) {
      by('sky').innerHTML = this.shownSky = sky;
      by('sky').setAttribute('aria-label', weather === 'rain' ? 'Raining' : weather === 'snow' ? 'Snowing' : 'Clear sky');
    }
    this.count(village.save.gems);
    const stars = village.stars();
    const next = village.nextStar();
    by('stars').innerHTML = `${STAR}<b>${stars}</b>${next && village.save.residents.length < 13 ? `<span>/ ${next}</span>` : ''}`;
    if (stars > this.lastStars && this.lastStars >= 0) this.pulse('stars');
    this.lastStars = stars;
    by('stars').setAttribute('aria-label', `${stars} village stars`);
    by('gems').setAttribute('aria-label', `${village.save.gems} gems`);
    by('stars').title = next ? `${next - stars} more village stars until another neighbour can move in` : 'Everyone can move in';
  }

  settle() {
    this.lastGems = -1;
    this.lastStars = -1;
  }

  private count(gems: number) {
    if (gems === this.lastGems) return;
    const from = this.lastGems < 0 ? gems : this.lastGems;
    this.lastGems = gems;
    if (!by('gems').childElementCount) by('gems').innerHTML = `${GEM}<b></b>`;
    const number = by('gems').querySelector('b')!;
    window.clearInterval(this.counting);
    if (from === gems || matchMedia('(prefers-reduced-motion: reduce)').matches) { number.textContent = gems.toLocaleString(); return; }
    if (gems > from) this.pulse('gems');
    let step = 0;
    this.counting = window.setInterval(() => {
      const t = ++step / 14;
      number.textContent = Math.round(from + (gems - from) * (1 - (1 - t) ** 2)).toLocaleString();
      if (step >= 14) window.clearInterval(this.counting);
    }, 40);
  }

  private pulse(id: string) {
    by(id).classList.remove('grew');
    void by(id).offsetWidth;
    by(id).classList.add('grew');
  }

  prompt(text: string, key = 'E', waiting = false) {
    if (text + key === this.promptText) return;
    this.promptText = text + key;
    const element = by('prompt') as HTMLButtonElement;
    element.hidden = !text;
    element.disabled = waiting;
    element.innerHTML = `<kbd>${key}</kbd><span>${safe(text)}</span>`;
  }

  toast(text: string, item?: string, special = false) {
    const stack = by('toast');
    const latest = stack.lastElementChild as HTMLElement | null;
    if (latest?.dataset.text === text) return;
    const note = document.createElement('div');
    note.dataset.text = text;
    note.className = special ? 'special' : '';
    note.innerHTML = `${item ? `<img src="${this.hooks.icon(ITEMS[item])}" alt="">` : ''}<span>${safe(text)}</span>`;
    stack.append(note);
    while (stack.children.length > 3) stack.firstElementChild!.remove();
    stack.classList.add('show');
    window.setTimeout(() => {
      note.classList.add('gone');
      window.setTimeout(() => { note.remove(); if (!stack.children.length) stack.classList.remove('show'); }, 220);
    }, 2400 + Math.min(2600, text.length * 28));
  }

  found(item: Item, line: string, amount: number) {
    const village = this.hooks.village();
    this.showFind(`<img src="${this.hooks.icon(item)}" alt=""><div><small>New in your Collection, ${Object.keys(village.save.collection).length} of ${COLLECTIBLE.length}</small><h3>${amount > 1 ? `${amount} × ` : ''}${safe(item.name)}</h3><p>${safe(line)}</p></div>`);
  }

  async card(character: Miniteen, count: number) {
    this.showFind(`<canvas width="240" height="240"></canvas><div><small>Photo card ${count}</small><h3>${character.name}</h3><p>You're good friends now. It's in your Journal.</p></div>`, css(character.color));
    const canvas = by('find').querySelector('canvas');
    const art = await loadArt(character.id);
    if (canvas) drawPortrait(canvas, art, 'happy');
  }

  async dreamCard(character: Miniteen, title: string, count: number) {
    this.showFind(`<canvas width="240" height="240"></canvas><div><small>Dream ${count} of 14</small><h3>${safe(title)}</h3><p>${character.name}'s dream is in your Journal now.</p></div>`, css(character.color));
    const canvas = by('find').querySelector('canvas');
    const art = await loadArt(character.id);
    if (canvas) drawPortrait(canvas, art, 'rest');
  }

  task(text: string) {
    const box = by('task');
    if (box.textContent === text) return;
    box.hidden = !text;
    box.textContent = text;
  }

  async blink(change: () => void, words: string) {
    const shade = by('shade');
    shade.textContent = words;
    shade.classList.add('on');
    await wait(words ? 1500 : 420);
    change();
    await wait(120);
    shade.classList.remove('on');
  }

  async demonstrate(character: Miniteen, poses: Pose[]) {
    const box = by('talk');
    this.full = '';
    this.answer = null;
    box.querySelector('.answers')!.innerHTML = '';
    box.querySelector('.words')!.textContent = 'Watch closely...';
    const portrait = box.querySelector('canvas')!;
    const art = await loadArt(character.id);
    drawPortrait(portrait, art, 'idle');
    await wait(700);
    for (const [i, pose] of poses.entries()) {
      if (!this.talking) return false;
      drawPortrait(portrait, art, pose);
      box.querySelector('.words')!.textContent = `${i + 1}`;
      this.hooks.sound('open');
      await wait(720);
      drawPortrait(portrait, art, 'idle');
      await wait(240);
    }
    return this.talking;
  }

  board(board: Board | null) {
    const box = by('booth');
    box.hidden = !board;
    if (!board) { this.shownBoard = ''; return; }
    const tug = box.querySelector<HTMLElement>('.tug')!;
    tug.hidden = board.tug === null;
    if (board.tug !== null) tug.querySelector('i')!.style.transform = `translateX(${(board.tug * 50).toFixed(1)}%)`;
    const key = JSON.stringify({ ...board, tug: 0 });
    if (key === this.shownBoard) return;
    this.shownBoard = key;
    box.querySelector('.board b')!.textContent = board.title;
    const marks = box.querySelector('.marks')!;
    marks.innerHTML = board.marks.map((mark) => `<i class="${mark}"></i>`).join('');
    marks.setAttribute('aria-label', `${board.marks.filter((mark) => mark === 'won').length} won, ${board.marks.filter((mark) => mark === 'lost').length} lost`);
    const wind = box.querySelector<HTMLElement>('.wind')!;
    wind.hidden = board.wind === null;
    if (board.wind !== null) wind.innerHTML = `Wind <span aria-hidden="true">${(board.wind < 0 ? '‹' : '›').repeat(Math.ceil(Math.abs(board.wind)))}</span> ${Math.abs(board.wind).toFixed(1)}`;
    const shout = box.querySelector<HTMLElement>('.shout')!;
    if (shout.textContent !== board.shout) {
      shout.textContent = board.shout;
      shout.classList.remove('pop');
      void shout.offsetWidth;
      if (board.shout) shout.classList.add('pop');
    }
    box.querySelector('.hint')!.textContent = board.hint;
    const push = box.querySelector<HTMLButtonElement>('.push')!;
    push.hidden = !board.action;
    push.textContent = board.action;
  }

  petButton() {
    by('petbutton').hidden = !this.hooks.village().save.pets.length;
  }

  refreshNeeds() {
    if (this.panel) refreshNeeds(by('panel'), this.hooks.village());
  }

  renamed(pet: Pet) {
    const { id, name } = pet;
    const mood = by('panel').querySelector('.feeling');
    if (mood) mood.textContent = feeling(pet);
    by('panel').querySelectorAll(`[data-pet-name="${id}"]`).forEach((element) => { element.textContent = name; });
    const input = by('panel').querySelector<HTMLInputElement>('[data-set=petname]');
    if (input) { input.value = name; input.blur(); }
  }

  get naming() {
    return (document.activeElement as HTMLElement | null)?.dataset?.set === 'petname';
  }

  private onNow(village: Village) {
    const today = village.today();
    const contest = village.contest();
    const caught = contest ? village.save.today.did?.[contest.deed] ?? 0 : 0;
    return village.happenings().map((one) => {
      const { title, line } = describe(one, today, village.save.player, village.save.residents);
      const goal = CONTESTS[one] && contest ? contest.goals[village.save.today.won ?? 0] : null;
      const score = CONTESTS[one] ? `<i class="price">${goal ? `${GEM}${PRIZES[village.save.today.won ?? 0]}` : 'All won'}</i>` : '';
      return `<article class="event"><span class="tick">${CONTESTS[one] ? (goal ? `${Math.min(caught, goal)}/${goal}` : '✓') : 'Today'}</span><b>${safe(title)}<small>${safe(line)}</small></b>${score}</article>`;
    }).join('');
  }

  private showFind(html: string, color = '') {
    const box = by('find');
    box.innerHTML = html;
    box.style.setProperty('--who', color || 'var(--sky)');
    box.classList.remove('show');
    void box.offsetWidth;
    box.classList.add('show');
    window.clearTimeout(this.foundTimer);
    this.foundTimer = window.setTimeout(() => box.classList.remove('show'), 4600);
  }

  step() {
    const village = this.hooks.village();
    const next = village.nextStep();
    const box = by('goal');
    const words = next && STEPS[next];
    box.hidden = !words;
    if (words) box.innerHTML = `<small>First steps, ${village.save.steps.length + 1} of ${FIRST_STEPS.length}</small><b>${safe(words.title)}</b><p>${safe(words.hint)}</p><i>${GEM}${STEP_REWARD}</i><span class="bar"><span style="width:${(village.save.steps.length / FIRST_STEPS.length) * 100}%"></span></span>`;
  }

  emotes(on = !this.emoting) {
    this.emoting = on;
    by('emotes').hidden = !on;
    if (on) void loadArt(this.hooks.village().save.player).then((art) => by('emotes').querySelectorAll('canvas').forEach((canvas) => drawPortrait(canvas, art, canvas.dataset.pose as Pose)));
    if (on) by('emotes').querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    else if (by('emotes').contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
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
    by('speech').textContent = `${character.name}: ${text}`;
    box.querySelector('.answers')!.innerHTML = options.map((option, i) => `<button data-act="answer" data-value="${i}">${safe(option)}</button>`).join('');
    box.classList.remove('ready');
    const art = await loadArt(character.id);
    const portrait = box.querySelector('canvas')!;
    drawPortrait(portrait, art, pose);
    this.flap = 0;
    const result = await new Promise<number>((resolve) => {
      this.answer = resolve;
      const tick = () => {
        if (this.answer !== resolve || this.full !== text) return;
        if (this.typing < text.length) {
          const letter = text[this.typing++];
          if (this.typing % 2) this.hooks.babble(character, letter);
          if (pose !== 'sad' && this.typing % 4 === 0) drawPortrait(portrait, art, ++this.flap % 2 && /[a-z]/i.test(letter) ? 'talk' : 'idle');
          box.querySelector('.words')!.textContent = text.slice(0, this.typing);
          window.setTimeout(tick, letter === '.' || letter === ',' ? 130 : 26);
        } else { this.finishTyping(); drawPortrait(portrait, art, pose); }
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

  private layer() {
    if (this.panel) return by('panel');
    if (this.talking) return by('talk');
    if (this.emoting) return by('emotes');
    if (by('title').childElementCount) return by('title');
    return by('decorbar').hidden ? null : by('decorbar');
  }

  private choices() {
    return [...(this.layer()?.querySelectorAll<HTMLElement>('button:not(:disabled), input, select') ?? [])].filter((one) => one.getClientRects().length > 0);
  }

  move(dx: number, dy: number) {
    document.body.dataset.nav = 'keys';
    const all = this.choices();
    const now = document.activeElement as HTMLElement;
    if (!all.includes(now)) {
      this.pointAt(all.find((one) => !one.classList.contains('close')) ?? all[0]);
      return;
    }
    if (dx && now instanceof HTMLInputElement && now.type === 'range') {
      if (dx > 0) now.stepUp(); else now.stepDown();
      now.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (dx && now instanceof HTMLSelectElement) {
      now.selectedIndex = (now.selectedIndex + dx + now.options.length) % now.options.length;
      now.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    const from = now.getBoundingClientRect();
    let best: HTMLElement | null = null;
    let least = Infinity;
    for (const one of all) {
      if (one === now) continue;
      const to = one.getBoundingClientRect();
      const along = ((to.left + to.right - from.left - from.right) * dx + (to.top + to.bottom - from.top - from.bottom) * dy) / 2;
      const gap = dx ? Math.max(0, to.top - from.bottom, from.top - to.bottom) : Math.max(0, to.left - from.right, from.left - to.right);
      const across = Math.abs(dx ? to.top + to.bottom - from.top - from.bottom : to.left + to.right - from.left - from.right) / 2;
      if (along < 6) continue;
      const score = along + gap * 3 + across * 0.6;
      if (score < least) { least = score; best = one; }
    }
    if (best) this.pointAt(best);
  }

  private pointAt(element: HTMLElement | undefined) {
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  press() {
    const now = document.activeElement as HTMLElement;
    if (this.choices().includes(now)) now.click();
    else this.move(0, 1);
  }

  hush() {
    this.talking = false;
    this.answer = null;
    by('talk').hidden = true;
    (document.activeElement as HTMLElement | null)?.blur();
  }

  open(panel: PanelName, tab = 'all') {
    this.emotes(false);
    if (!this.panel) this.returnFocus = document.activeElement as HTMLElement;
    this.panel = panel;
    this.tab = tab;
    this.pets.choosing = null;
    by('panel').hidden = false;
    this.draw();
    by('panel').querySelector<HTMLElement>('section')?.focus({ preventScroll: true });
    this.hooks.sound('open');
  }

  close() {
    if (!this.panel) return;
    this.panel = null;
    this.shownDraw = '';
    by('panel').dataset.view = '';
    by('panel').hidden = true;
    if (document.body.dataset.nav) this.returnFocus?.focus?.({ preventScroll: true });
    else (document.activeElement as HTMLElement | null)?.blur?.();
    this.hooks.sound('close');
  }

  private slot(item: Item, act: string, badge: string, extra = '', disabled = false) {
    return `<button class="slot" data-act="${act}" data-value="${item.id}" ${disabled ? 'disabled' : ''} title="${safe(item.name)}"><img src="${this.hooks.icon(item)}" alt="" loading="lazy"><span>${safe(item.name)}</span>${badge ? `<b>${badge}</b>` : ''}${extra}</button>`;
  }

  private tabs(list: [string, string][]) {
    return `<nav class="tabs">${list.map(([id, name]) => `<button data-act="tab" data-value="${id}" aria-pressed="${this.tab === id}">${name}</button>`).join('')}</nav>`;
  }

  private concertPlan(village: Village) {
    const { save } = village;
    const here = save.residents.length + 1;
    const stars = village.stars();
    const next = village.nextStar();
    const stage = village.placed('island').some((item) => item.kind === 'stage');
    const row = (done: boolean, tick: string, text: string) => `<article class="${done ? 'done' : ''}"><span class="tick">${done ? '✓' : tick}</span><b>${text}</b></article>`;
    return `<h3 class="head">The big concert</h3><p class="empty">Get all 14 MINITEEN on one stage. To bring in new neighbours, earn village stars from favours, friendships, new finds and a good mix of outdoor furniture.</p><div class="plans">${row(here >= 14, `${here}/14`, here >= 14 ? 'Everyone lives here' : `The next neighbour comes at ${next ?? stars} village stars. You have ${stars}.`)}${row(stage, '0/1', stage ? 'The stage is up' : 'Make a concert stage at a workbench and place it outside')}${row(save.concerts > 0, `${save.concerts}/1`, save.concerts ? `Concerts so far: ${save.concerts}` : 'Walk up to the stage and start the show')}</div>`;
  }

  private controls() {
    const rows = [['Walk', 'WASD, arrows or click', 'Left thumb or tap', 'Stick'], ['Run', 'Shift', 'Push further', 'RT'], ['Do things', 'E', 'The dark button', 'A'], ['Back', 'Esc', 'Close', 'B'], ['Move furniture', 'Arrows', 'Tap or drag', 'D-pad'], ['Turn it', 'R', 'Turn', 'LB'], ['Paint it', 'C', 'Colour dots', 'RB'], ['Pocket it', 'I', 'Pocket it', 'X'], ['Decorate', 'B', 'Decorate', 'View'], ['Emotes', 'Q', 'Emotes', 'LT'], ['Visit', 'V', 'Visit', 'Right stick click'], ['Pets', 'P', 'Pets', 'Left stick click']];
    return `<h3 class="head">Controls</h3><table class="keys"><thead><tr><th></th><th>Keyboard</th><th>Touch</th><th>Gamepad</th></tr></thead><tbody>${rows.map(([name, ...ways]) => `<tr><th>${name}</th>${ways.map((way) => `<td>${way}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }

  draw() {
    if (!this.panel) return;
    const village = this.hooks.village();
    const { save } = village;
    const held = Object.keys(save.pockets).map((id) => ITEMS[id]).filter(Boolean);
    let title = '';
    let body = '';
    if (this.panel === 'petshop' && this.tab === 'all') this.tab = 'pets';
    const kit: Kit = { tab: this.tab, gem: GEM, safe, tabs: (list) => this.tabs(list), slot: (...slot) => this.slot(...slot) };
    if (this.panel === 'pockets') {
      title = 'Pockets';
      const groups: Record<string, string[]> = { all: [], furniture: ['furniture', 'home'], garden: ['seed', 'flower', 'crop'], finds: ['fish', 'bug', 'forage', 'material'], pets: ['petfood'] };
      const shown = held.filter((item) => this.tab === 'all' || groups[this.tab]?.includes(item.kind));
      body = this.tabs([['all', 'Everything'], ['furniture', 'Furniture'], ['garden', 'Garden'], ['finds', 'Finds'], ['pets', 'Pet food']]) + (shown.length ? `<div class="grid">${shown.map((item) => this.slot(item, 'pocket', String(save.pockets[item.id]), ['furniture', 'home', 'flower', 'seed'].includes(item.kind) ? `<i>${item.kind === 'seed' ? 'Plant' : 'Place'}</i>` : item.kind === 'petfood' && save.pets.length ? '<i>Feed</i>' : '')).join('')}</div>` : '<p class="empty">Nothing here yet. Shake a tree or walk along the beach.</p>');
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
      if (this.tab === 'all') this.tab = 'today';
      body = this.tabs([['today', 'Today'], ['friends', 'Neighbours'], ['cards', 'Photo cards'], ['found', 'Collection'], ['dreams', 'Dreams'], ['map', 'Map']]);
      if (this.tab === 'today') {
        const { today } = save;
        const asked = Object.entries(save.requests).filter(([, request]) => request.accepted);
        const now = this.onNow(village);
        if (now) body += `<h3 class="head">On the island today</h3><div class="plans">${now}</div>`;
        body += `<h3 class="head">Plans for today</h3><div class="plans">${village.plans().map((plan, i) => { const done = Boolean(today.paid?.includes(i)); const at = Math.min(plan.count, today.did?.[plan.deed] ?? 0); return `<article class="${done ? 'done' : ''}"><span class="tick">${done ? '✓' : `${at}/${plan.count}`}</span><b>${plan.text}</b><i class="price">${GEM}${plan.gems}</i></article>`; }).join('')}</div><h3 class="head">Favours</h3>${asked.length ? `<div class="plans">${asked.map(([id, request]) => `<article><canvas width="96" height="96" data-face="${id}" data-pose="idle"></canvas><b>${request.kind === 'bring' ? `Bring ${byId.get(id)!.name} ${several(request.item, request.count)} (you have ${Math.min(village.count(request.item), request.count)})` : `Take the ${ITEMS[request.item].name.toLowerCase()} to ${byId.get(request.to!)!.name} for ${byId.get(id)!.name}`}</b><i class="price">${GEM}${request.gems}</i></article>`).join('')}</div>` : '<p class="empty">Nobody needs help right now. Neighbours with a question mark have something to ask.</p>'}${save.squabble ? `<h3 class="head">An argument</h3><p class="empty">${byId.get(save.squabble.pair[0])!.name} and ${byId.get(save.squabble.pair[1])!.name} had an argument over ${safe(save.squabble.over)}. Talk to either of them to help them make up.</p>` : ''}${this.concertPlan(village)}`;
      } else if (this.tab === 'cards') body += `<p class="count">${save.cards.length} of 14. Reach five hearts with a neighbour and they'll give you their photo card.</p><div class="cards">${MINITEEN.map((m) => save.cards.includes(m.id) ? `<figure style="--who:${css(m.color)}"><canvas width="240" height="240" data-face="${m.id}" data-pose="happy"></canvas><figcaption>${m.name}<span>${m.member}</span></figcaption></figure>` : '<figure class="blank"><span>?</span></figure>').join('')}</div>`;
      else if (this.tab === 'dreams') body += `<p class="count">${save.dreams.length} of 14. ${village.opened('dream') ? 'Visit a neighbour while they sleep, or during an afternoon nap, and peek at their dream.' : 'Give it a few days. Something will turn up here.'}</p><div class="cards">${MINITEEN.map((m) => save.dreams.includes(m.id) ? `<figure style="--who:${css(m.color)}"><canvas width="240" height="240" data-face="${m.id}" data-pose="rest"></canvas><figcaption>${safe(DREAMS[m.id].title)}<span>${m.name}</span></figcaption></figure>` : '<figure class="blank"><span>?</span></figure>').join('')}</div>`;
      else if (this.tab === 'friends') body += `<div class="friends">${save.residents.map((id) => {
        const m = byId.get(id)!;
        const stop = village.stop(id);
        const request = save.requests[id];
        const where = stop.doing === 'sleep' ? 'Asleep' : { home: 'At home', inside: 'At home', plaza: 'Plaza', beach: 'Beach', wood: 'North wood', river: 'Riverside', garden: 'Meadow', shop: 'Shop', cafe: 'Plaza tables' }[stop.spot];
        return `<article style="--who:${css(m.color)}"><canvas width="160" height="160" data-face="${id}" data-pose="${village.mood(id) ?? 'idle'}"></canvas><div><h3>${m.name}<small>${m.member}</small></h3><div class="hearts" role="img" aria-label="${village.hearts(id)} of 10 hearts">${Array.from({ length: 10 }, (_, i) => heart(i < village.hearts(id))).join('')}</div><p><em>${where}</em><em>Likes ${HOBBY_NAMES[m.hobby]}</em></p>${request?.accepted ? `<p class="ask">${request.kind === 'bring' ? `Wants ${several(request.item, request.count)} (${Math.min(village.count(request.item), request.count)}/${request.count})` : `Deliver to ${byId.get(request.to!)!.name}`}</p>` : ''}</div></article>`;
      }).join('')}</div>`;
      else if (this.tab === 'found') body += `<p class="count">${Object.keys(save.collection).length} of ${COLLECTIBLE.length} found</p><div class="grid">${COLLECTIBLE.map((item) => save.collection[item.id] ? `<div class="slot found"><img src="${this.hooks.icon(item)}" alt=""><span>${item.name}</span><b>${save.collection[item.id]}</b></div>` : `<div class="slot unknown"><img src="${this.hooks.icon(item)}" alt=""><span>${item.kind === 'fish' ? (item.where === 'sea' ? 'In the sea' : 'In the river') : item.kind === 'bug' ? 'In the air or grass' : item.kind === 'relic' ? 'Buried' : item.kind === 'crop' ? 'From seed' : 'On the ground'}</span></div>`).join('')}</div>`;
      else body += '<canvas id="map" width="720" height="560" aria-label="Map of the island"></canvas>';
    } else if (this.panel === 'movein') {
      title = 'Who is moving in?';
      body = this.faces(village.waiting().map((m) => m.id), 'movein');
    } else if (this.panel === 'mirror') {
      title = 'Play as';
      body = `<p class="count">Your island, gems and friendships stay. If you pick a neighbour, ${village.player.name} moves into their home.</p>${this.faces(MINITEEN.filter((m) => m.id !== save.player).map((m) => m.id), 'switch')}`;
    } else if (this.panel === 'gift') {
      title = 'Give a gift';
      const gifts = held.filter((item) => !keepsake(item) && item.kind !== 'seed');
      body = gifts.length ? `<div class="grid">${gifts.map((item) => this.slot(item, 'gift', String(save.pockets[item.id]))).join('')}</div>` : '<p class="empty">Nothing in your Pockets to give right now.</p>';
    } else if (this.panel === 'letter' && this.letter) {
      title = 'Message in a bottle';
      body = `<div class="letter"><p>${safe(this.letter.text)}</p><div><img src="${this.hooks.icon(ITEMS[this.letter.item])}" alt=""><span>Tucked in with it: ${safe(ITEMS[this.letter.item].name.toLowerCase())}</span></div></div><footer><button data-act="close">Keep it</button></footer>`;
    } else if (this.panel === 'news') {
      title = 'Cove News';
      const host = byId.get(village.presenter())!;
      const now = this.onNow(village);
      const fresh = NEWS_OPENINGS[save.days];
      body = `<div class="news" style="--who:${css(host.color)}"><figure><canvas width="240" height="240" data-face="${host.id}" data-pose="talk"></canvas><figcaption>${host.name}</figcaption></figure><div>${village.headlines().map((line) => `<p>${safe(line)}</p>`).join('')}</div></div>${fresh ? `<h3 class="head">New on the island</h3><p class="empty">${fresh}</p>` : ''}${now ? `<h3 class="head">On today</h3><div class="plans">${now}</div>` : ''}${village.news.length ? `<h3 class="head">While you were away</h3><ul class="away">${village.news.slice(0, 4).map((line) => `<li>${safe(line)}</li>`).join('')}</ul>` : ''}<footer><button class="main" data-act="close">Start the day</button></footer>`;
    } else if (this.panel === 'poster') {
      title = 'What a night';
      body = '<canvas id="poster" width="1280" height="720" aria-label="All 14 MINITEEN on stage together"></canvas><footer><button data-act="poster">Save the picture</button><button data-act="close">Back to the island</button></footer>';
    } else if (this.panel === 'petshop') ({ title, body } = petShop(village, this.pets, kit));
    else if (this.panel === 'pets') ({ title, body } = petCare(village, this.pets, kit));
    else if (this.panel === 'cabinet') ({ title, body } = cabinetPanel(village, this.pets, kit));
    else if (this.panel === 'result') ({ title, body } = resultPanel(village, this.pets, kit));
    else if (this.panel === 'scores') ({ title, body } = scoresPanel(village, kit));
    else if (this.panel === 'songs') {
      title = 'Jukebox';
      const box = this.hooks.song();
      body = `${box.songs.length ? `<div class="songs">${box.songs.map((song, i) => `<button data-act="song" data-value="${i}" aria-pressed="${song === box.playing}"><b>${safe(song.title)}</b><span>${safe(song.artist)}</span></button>`).join('')}</div>` : '<p class="empty">No songs yet. Add audio files from this device, and .lrc files with the same name for lyrics.</p>'}<footer><label class="button">Add songs<input type="file" id="songfiles" accept="audio/*,.lrc" multiple></label>${box.playing ? '<button data-act="songstop">Stop</button>' : ''}</footer>`;
    } else if (this.panel === 'visit') ({ title, body } = visitPanel(this.hooks.visit(), safe));
    else if (this.panel === 'cloud') ({ title, body } = cloudPanel(this.compare));
    else if (this.panel === 'settings') {
      title = 'Settings';
      const s = save.settings;
      const link = this.hooks.link();
      const away = this.hooks.visiting();
      const choice = (key: string, options: [string, string][], current: string) => `<select data-set="${key}">${options.map(([value, name]) => `<option value="${value}" ${value === current ? 'selected' : ''}>${name}</option>`).join('')}</select>`;
      body = `<div class="settings"><label>Music<input type="range" min="0" max="1" step="0.05" value="${s.music}" data-set="music"></label><label>Sounds<input type="range" min="0" max="1" step="0.05" value="${s.sound}" data-set="sound"></label>${away ? '' : `<label>Seasons${choice('hemisphere', [['south', 'Southern'], ['north', 'Northern']], s.hemisphere)}</label>`}<label>Picture quality${choice('quality', [['auto', 'Automatic'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], s.quality)}</label><label>Show frame rate<input type="checkbox" data-set="fps" ${s.fps ? 'checked' : ''}></label></div>${link === undefined || away ? '' : cloudSettings(link)}${this.controls()}${away ? '' : `<footer><button data-act="export">Save to a file</button><label class="button">Load from a file<input type="file" id="importfile" accept=".json,application/json"></label><button class="danger" data-act="reset">Start again</button></footer>`}`;
    }
    const scroll = by('panel').querySelector('.body')?.scrollTop ?? 0;
    const view = `${this.panel}${this.tab}${this.pets.choosing ?? ''}`;
    const same = by('panel').dataset.view === view;
    by('panel').dataset.view = view;
    const fresh = this.shownDraw !== this.panel;
    this.shownDraw = this.panel;
    const focused = by('panel').contains(document.activeElement) ? this.choices().indexOf(document.activeElement as HTMLElement) : -1;
    const { act, value } = (document.activeElement as HTMLElement | null)?.dataset ?? {};
    const typed = [...by('panel').querySelectorAll<HTMLInputElement>('.codeform input')].map(({ id, value }) => ({ id, value }));
    by('panel').innerHTML = `<section role="dialog" aria-modal="true" tabindex="-1" aria-label="${safe(title)}" class="${same ? '' : fresh ? 'rise' : 'turn'}" data-panel="${this.panel}"><header>${ICONS[{ cabinet: this.pets.cabinet, result: this.pets.cabinet, scores: 'arcade' }[this.panel as string] ?? this.panel] ?? ''}<h2>${safe(title)}</h2>${this.panel === 'shop' || this.panel === 'petshop' ? `<span class="purse">${GEM}${save.gems.toLocaleString()}</span>` : ''}<button class="close" data-act="close" aria-label="Close">×</button></header><div class="body">${body}</div></section>`;
    if (same) typed.forEach(({ id, value }) => { const input = document.getElementById(id) as HTMLInputElement | null; if (input) input.value = value; });
    if (same) by('panel').querySelector('.body')!.scrollTop = scroll;
    if (focused >= 0) {
      const all = this.choices();
      (all.find((one) => act && one.dataset.act === act && one.dataset.value === value) ?? all[Math.min(focused, all.length - 1)])?.focus({ preventScroll: true });
    }
    by('panel').querySelectorAll<HTMLCanvasElement>('canvas[data-face]').forEach(async (canvas) => drawPortrait(canvas, await loadArt(canvas.dataset.face!), canvas.dataset.pose as Pose));
    if (!same) by('panel').querySelectorAll<HTMLElement>('.grid > *, .plans > *, .recipes > *, .friends > *, .cards > *, .breeds > *').forEach((one, i) => one.style.setProperty('--i', String(Math.min(i, 14))));
    if (!same && matchMedia('(pointer:fine)').matches) document.getElementById('newpet')?.focus({ preventScroll: true });
    if (document.getElementById('poster')) void this.drawPoster(by<HTMLCanvasElement>('poster'));
    if (document.getElementById('map')) this.drawMap(by<HTMLCanvasElement>('map'));
  }

  faces(ids: string[], act: string) {
    return `<div class="faces">${ids.map((id) => { const m = byId.get(id)!; return `<button data-act="${act}" data-value="${id}" style="--who:${css(m.color)}"><canvas width="200" height="200" data-face="${id}" data-pose="idle"></canvas><b>${m.name}</b><span>${m.member}</span></button>`; }).join('')}</div>`;
  }

  private async drawPoster(canvas: HTMLCanvasElement) {
    const { save } = this.hooks.village();
    const context = canvas.getContext('2d')!;
    const arts = await Promise.all(MINITEEN.map((m) => loadArt(m.id)));
    const sky = context.createLinearGradient(0, 0, 0, 720);
    [[0, '#3b3f7d'], [0.55, '#92a8d1'], [1, '#f7cac9']].forEach(([stop, color]) => sky.addColorStop(Number(stop), String(color)));
    context.fillStyle = sky;
    context.fillRect(0, 0, 1280, 720);
    for (let i = 0; i < 7; i++) {
      context.fillStyle = i % 2 ? '#f7cac940' : '#c9d5f24d';
      context.beginPath();
      context.moveTo(110 + i * 176, 0);
      context.lineTo(-60 + i * 216, 620);
      context.lineTo(130 + i * 216, 620);
      context.fill();
    }
    context.fillStyle = '#f7cac9';
    context.beginPath();
    context.ellipse(640, 640, 780, 130, 0, 0, 7);
    context.fill();
    const mini = document.createElement('canvas');
    mini.width = mini.height = 360;
    const order = MINITEEN.map((m, i) => ({ m, art: arts[i] })).sort((a, b) => Number(a.m.id === save.player) - Number(b.m.id === save.player));
    order.forEach(({ art }, i) => {
      const back = i < 7;
      const size = back ? 220 : 262;
      drawPortrait(mini, art, i % 3 === 1 ? 'jump' : 'happy');
      const column = i % 7;
      context.drawImage(mini, 640 + (column - 3) * (back ? 158 : 166) - size / 2 + (back ? 0 : 0), back ? 212 : 370, size, size);
    });
    for (let i = 0; i < 46; i++) {
      context.fillStyle = i % 2 ? '#ffa9c6' : '#dfe8ff';
      context.beginPath();
      context.arc(14 + i * 28, 694 + Math.sin(i * 1.7) * 12, 11, 0, 7);
      context.fill();
    }
    context.textAlign = 'center';
    context.font = "92px 'Jua'";
    context.lineWidth = 18;
    context.lineJoin = 'round';
    context.strokeStyle = '#f2788f';
    context.fillStyle = '#ffffff';
    context.strokeText('Carat Cove, live', 640, 118);
    context.fillText('Carat Cove, live', 640, 118);
    context.font = "34px 'Jua'";
    context.fillText(`Concert ${save.concerts}, ${new Date(this.hooks.village().clock.now()).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}`, 640, 176);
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
      if (BUILDINGS.includes(item.kind)) { context.fillStyle = css(item.color ?? 0xffffff); context.strokeStyle = '#4a3a5a'; context.lineWidth = 2; context.beginPath(); context.roundRect(item.x * 5, item.z * 5, 26, 20, 5); context.fill(); context.stroke(); }
    }
    context.font = "15px 'Jua'";
    context.textAlign = 'center';
    context.lineWidth = 4;
    context.lineJoin = 'round';
    context.strokeStyle = '#fffaf6';
    context.fillStyle = '#4a3a5a';
    for (const item of village.placed('island')) {
      const label = MAP_LABELS[item.kind];
      if (!label) continue;
      context.strokeText(label, item.x * 5 + 13, item.z * 5 + 36);
      context.fillText(label, item.x * 5 + 13, item.z * 5 + 36);
    }
    this.hooks.act('mapfaces', '');
  }
}
