import copy from './copy.json';
import { cloudLettering } from './lettering';
import { eraOf } from './eras';
import { setOutlineColor } from './outline';
import { DIFFICULTIES, DIFFICULTY_IDS, recordKey } from './rules';
import { BOSS_STAGES, CARDS, cardText, ELEMENTS, HEROES, LAST_STAGE, UNIT_STYLE, type Card, type ElementId, type Hero } from './data';
import { cabinet } from './cabinet';
import { DUNGEONS, gateColor, type GateId } from './dungeons';
import type { Game } from './game';
import { GATE_GAP } from './world';
import type { MonsterId } from './monsterTypes';
import { clamp, pick } from './math';
import { drawPortrait, loadPlush, type Pose } from './plush';
import { writeSave, type Save } from './save';
import type { Audio } from './audio';
import type { Stage } from './stage';

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
const ICON = {
  gem: '<svg viewBox="0 0 24 24"><path d="M12 2 22 10 12 22 2 10z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"/></svg>',
  dash: '<svg viewBox="0 0 24 24"><path d="M4 5l7 7-7 7M12 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  crown: '<svg class="won" viewBox="0 0 24 24"><path d="M2 7l5 4 5-8 5 8 5-4-2 13H4z"/></svg>',
  pause: '<svg viewBox="0 0 24 24"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>',
};
const ELEMENT_ART: Record<ElementId | 'none', string> = {
  spark: '<path d="M34 4 12 36h15l-5 24 24-34H31z"/>',
  frost: '<path d="M32 4v56M8 18l48 28M56 18 8 46M24 10l8 8 8-8M24 54l8-8 8 8" fill="none" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>',
  bloom: '<g><ellipse cx="32" cy="15" rx="9" ry="13"/><ellipse cx="32" cy="49" rx="9" ry="13"/><ellipse cx="15" cy="32" rx="13" ry="9"/><ellipse cx="49" cy="32" rx="13" ry="9"/><circle cx="32" cy="32" r="8" fill="#fff"/></g>',
  bass: '<path d="M6 32c6-26 10-26 13 0s7 26 13 0 9-26 13 0 7 26 13 0" fill="none" stroke-width="7" stroke-linecap="round"/>',
  none: '<path d="M32 4 58 24 32 60 6 24z"/><path d="M32 4 44 24 32 60 20 24z" fill="#fff" opacity=".55" stroke="none"/>',
};
const elementIcon = (element: ElementId | null) => {
  const color = element ? hex(ELEMENTS[element].color) : '#b7a6dd';
  return `<svg class="gem" viewBox="0 0 64 64" fill="${color}" stroke="${element === 'frost' || element === 'bass' ? color : '#241c4a'}" stroke-width="${element === 'bloom' || !element || element === 'spark' ? 3 : 0}">${ELEMENT_ART[element ?? 'none']}</svg>`;
};
const RARITY = ['Common', 'Rare', 'Star'];

export class Ui {
  private root = document.getElementById('ui')!;
  private card: HTMLElement | null = null;
  private cardShown = 0;
  private curtainNode = document.getElementById('curtain')!;
  private touch = document.getElementById('touch')!;
  private hud: HTMLElement | null = null;
  private refs: Record<string, HTMLElement> = {};
  private last: Record<string, string | number> = {};
  private modal: HTMLElement | null = null;
  private tags: HTMLElement[] = [];
  private signs: HTMLElement[] = [];
  private signWidths: number[] = [];
  onPlay: (index: number) => void = () => undefined;
  onSelect: (index: number) => void = () => undefined;
  onScreen: (screen: 'title' | 'select') => void = () => undefined;
  onResume: () => void = () => undefined;
  onQuit: () => void = () => undefined;
  onRetry: () => void = () => undefined;
  selected = 0;
  screen: 'title' | 'select' | 'run' = 'title';

  constructor(private save: Save, private audio: Audio, private stage: Stage) {
    this.root.addEventListener('pointerover', (event) => { const button = (event.target as HTMLElement).closest('button'); if (button && !button.contains(event.relatedTarget as Node | null)) this.audio.ui('move'); });
    this.root.addEventListener('pointerdown', () => this.audio.unlock());
    window.addEventListener('keydown', (event) => this.key(event));
  }

  private make(html: string, parent: HTMLElement = this.root) {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    const node = template.content.firstElementChild as HTMLElement;
    parent.append(node);
    return node;
  }

  private key(event: KeyboardEvent) {
    if (this.modal) {
      const index = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(event.code);
      if (index >= 0) this.modal.querySelectorAll<HTMLButtonElement>('.card:not([disabled])')[index]?.click();
      if (event.code.startsWith('Arrow') && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement)) {
        const buttons = [...this.modal.querySelectorAll<HTMLElement>('button:not([disabled])')];
        const step = event.code === 'ArrowRight' || event.code === 'ArrowDown' ? 1 : -1;
        const at = buttons.indexOf(document.activeElement as HTMLElement);
        buttons[(at + step + buttons.length) % buttons.length]?.focus();
      }
      return;
    }
    if (this.screen === 'select') {
      if (event.code === 'ArrowRight' || event.code === 'KeyD') this.pickHero((this.selected + 1) % HEROES.length);
      if (event.code === 'ArrowLeft' || event.code === 'KeyA') this.pickHero((this.selected + HEROES.length - 1) % HEROES.length);
      if (event.code === 'ArrowDown' || event.code === 'KeyS') this.pickLevel(DIFFICULTY_IDS.indexOf(this.save.difficulty) + 1);
      if (event.code === 'ArrowUp' || event.code === 'KeyW') this.pickLevel(DIFFICULTY_IDS.indexOf(this.save.difficulty) - 1);
      if (event.code === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) this.onPlay(this.selected);
      if (event.code === 'Escape') this.title();
    } else if (this.screen === 'title' && event.code === 'Enter' && !(document.activeElement instanceof HTMLButtonElement)) this.root.querySelector<HTMLButtonElement>('.main')?.click();
  }

  private logo(node: HTMLElement) {
    const heading = node.querySelector('.logo h1');
    if (!heading || heading.childElementCount) return;
    const size = Math.min(150, window.innerWidth * (window.innerWidth < 760 ? 0.21 : 0.12), window.innerHeight * (window.innerWidth < 760 ? 0.2 : 0.18));
    for (const word of ['Carat', 'Land']) { const art = cloudLettering(word, size); art.style.margin = `${-size * 0.16}px ${-size * 0.2}px`; heading.append(art); }
  }

  loading() {
    this.root.innerHTML = '';
    const node = this.make(`<div class="layer title"><div class="logo"><b>MINITEEN in</b><h1></h1></div><div class="load"><i></i></div></div>`);
    void document.fonts.load('80px Jua', 'Carat Land').then(() => this.logo(node));
    const bar = node.querySelector<HTMLElement>('.load i')!;
    return (progress: number) => { bar.style.transform = `scaleX(${progress})`; };
  }

  title() {
    this.screen = 'title';
    this.closeModal();
    this.hud = null;
    this.touch.hidden = true;
    this.root.innerHTML = '';
    const node = this.make(`<div class="layer title">${cabinet ? '<button class="btn quiet leave" data-leave>Back to the arcade</button>' : ''}<div class="logo"><b>MINITEEN in</b><h1></h1></div><nav><p>${copy.tagline}</p><button class="btn main" data-go>Play</button><button class="btn quiet" data-set>Settings</button></nav></div>`);
    this.logo(node);
    node.querySelector('[data-go]')!.addEventListener('click', () => { this.audio.ui('pick'); this.select(); });
    node.querySelector('[data-set]')!.addEventListener('click', () => this.settings());
    node.querySelector('[data-leave]')?.addEventListener('click', () => cabinet!.leave());
    this.onScreen('title');
  }

  select() {
    this.screen = 'select';
    this.closeModal();
    this.root.innerHTML = '';
    const node = this.make(`<div class="layer select"><header><button class="btn quiet" data-back>Back</button><h2>Choose your character</h2></header><div class="levels"><div role="radiogroup" aria-label="Difficulty">${DIFFICULTY_IDS.map((id) => `<button role="radio" data-level="${id}">${DIFFICULTIES[id].name}</button>`).join('')}</div><p></p></div><div class="info"></div><div class="roster">${HEROES.map((hero, i) => `<button data-hero="${i}" style="--c:${hex(hero.color)}" aria-label="${hero.name}"><canvas width="156" height="156"></canvas></button>`).join('')}</div></div>`);
    node.querySelector('[data-back]')!.addEventListener('click', () => this.title());
    node.querySelectorAll<HTMLButtonElement>('[data-hero]').forEach((button, index) => {
      void loadPlush(HEROES[index].id).then((art) => drawPortrait(button.querySelector('canvas')!, art));
      button.addEventListener('click', () => { button.blur(); this.pickHero(index); });
    });
    node.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((button) => button.addEventListener('click', () => { button.blur(); this.pickLevel(DIFFICULTY_IDS.indexOf(button.dataset.level as Save['difficulty'])); }));
    this.onScreen('select');
    this.pickLevel(DIFFICULTY_IDS.indexOf(this.save.difficulty));
    this.pickHero(Math.max(0, HEROES.findIndex((hero) => hero.id === this.save.hero)));
  }

  private pickLevel(index: number) {
    const id = DIFFICULTY_IDS[(index + DIFFICULTY_IDS.length) % DIFFICULTY_IDS.length];
    this.save.difficulty = id;
    writeSave(this.save);
    this.audio.ui('move');
    this.root.querySelectorAll<HTMLElement>('[data-level]').forEach((button) => button.setAttribute('aria-checked', String(button.dataset.level === id)));
    this.root.querySelector('.levels p')!.textContent = DIFFICULTIES[id].line;
    this.root.querySelectorAll('[data-hero]').forEach((button, i) => {
      button.querySelector('.won')?.remove();
      if (this.save.wins[recordKey(HEROES[i].id, id)]) button.insertAdjacentHTML('beforeend', ICON.crown);
    });
    this.showBest();
  }

  private showBest() {
    const node = this.root.querySelector('.info .best');
    const best = this.save.best[recordKey(HEROES[this.selected].id, this.save.difficulty)];
    if (node) node.textContent = best ? `, best stage ${best} of ${LAST_STAGE}` : '';
  }

  private tint(hero: Hero) {
    document.documentElement.style.setProperty('--hero', hex(hero.color));
    document.documentElement.style.setProperty('--accent', hex(hero.accent));
  }

  pickHero(index: number) {
    this.selected = index;
    const hero = HEROES[index];
    this.save.hero = hero.id;
    writeSave(this.save);
    this.tint(hero);
    this.audio.ui('pick');
    this.root.querySelectorAll('[data-hero]').forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    const bar = (label: string, value: number) => `<span>${label}</span><b><i style="width:${Math.round(value * 100)}%"></i></b>`;
    const info = this.root.querySelector<HTMLElement>('.info')!;
    info.innerHTML = `<span class="unit">${hero.unit} unit</span><h3>${hero.name}</h3><div class="member">${hero.unit === 'Every' ? 'For all thirteen members' : `${hero.member}'s MINITEEN`}<span class="best"></span></div>
      <p class="style">${UNIT_STYLE[hero.unit].text}</p>
      <div class="bars">${bar('Health', hero.hp / 150)}${bar('Speed', (hero.speed - 0.8) / 0.34)}${bar('Power', (hero.power - 0.85) / 0.3)}</div>
      <div class="move"><i class="ico">${ICON.star}</i><div><strong>${hero.skill.name}</strong><span>${hero.skill.text}</span></div></div>
      <div class="move"><i class="ico">${ICON.gem}</i><div><strong>${hero.ultimate.name}</strong><span>${hero.ultimate.text}</span></div></div>
      <button class="btn main">Start run</button>`;
    info.querySelector('.btn')!.addEventListener('click', () => this.onPlay(this.selected), { once: true });
    this.showBest();
    this.onSelect(index);
  }

  beginRun(game: Game) {
    this.screen = 'run';
    this.root.innerHTML = '';
    this.closeModal();
    this.last = {};
    this.tint(game.hero);
    const touchDevice = game.input.device === 'touch' || matchMedia('(pointer: coarse)').matches;
    if (touchDevice) game.input.device = 'touch';
    document.body.classList.toggle('touch', touchDevice);
    this.touch.hidden = !touchDevice;
    const hud = (this.hud = this.make(`<div class="hud">
      <div class="vital"><div class="face"><canvas width="140" height="140"></canvas></div><div class="hp"><div class="bar"><i class="lag"></i><i class="now"></i><span class="num"></span></div>
        <div class="purse"><span>${ICON.gem}<b data-r="crystals">0</b></span><span class="res">${(Object.keys(ELEMENTS) as ElementId[]).map((id) => `<i data-el="${id}" style="--c:${hex(ELEMENTS[id].color)}"></i>`).join('')}</span></div></div></div>
      <div class="route">${Array.from({ length: LAST_STAGE }, (_, i) => `<i class="${BOSS_STAGES[i + 1] ? 'boss' : ''}"></i>`).join('')}</div>
      <div class="rec"><i></i>REC <span>00:00</span></div>
      <button class="pause-btn" aria-label="Pause">${ICON.pause}</button>
      <div class="moves"><div><div class="slot" data-r="dash"><i class="fill"></i>${ICON.dash}<span class="pips"></span></div><kbd>Space</kbd></div><div><div class="slot big" data-r="ultimate"><i class="fill"></i>${ICON.gem}</div><kbd>R</kbd></div><div><div class="slot" data-r="skill"><i class="fill"></i>${ICON.star}</div><kbd>E</kbd></div></div>
      <div class="timer" hidden><b></b><i></i></div>
      <div class="mission" hidden><b>Secret mission</b><p></p><span></span><i></i></div>
      <div class="gate-info" hidden><h3></h3><p></p><span></span></div>
      <div class="cheered" hidden>+25% damage, double charge</div>
      <div class="bossbar" hidden><h3></h3><div class="bar"><i class="lag"></i><i class="now"></i></div></div>
    </div>`));
    this.refs = {
      lag: hud.querySelector('.hp .lag')!, now: hud.querySelector('.hp .now')!, num: hud.querySelector('.hp .num')!, bar: hud.querySelector('.hp .bar')!,
      crystals: hud.querySelector('[data-r=crystals]')!, dash: hud.querySelector('[data-r=dash]')!, skill: hud.querySelector('[data-r=skill]')!, ultimate: hud.querySelector('[data-r=ultimate]')!,
      pips: hud.querySelector('.pips')!, cheered: hud.querySelector('.cheered')!, boss: hud.querySelector('.bossbar')!, bossNow: hud.querySelector('.bossbar .now')!, bossLag: hud.querySelector('.bossbar .lag')!, bossName: hud.querySelector('.bossbar h3')!, timer: hud.querySelector('.timer')!, mission: hud.querySelector('.mission')!, gate: hud.querySelector('.gate-info')!, face: hud.querySelector('.face canvas')!, clock: hud.querySelector('.rec span')!,
    };
    hud.querySelector('.pause-btn')!.addEventListener('click', () => this.pause(game));
    this.face(game, 'idle');
  }

  private face(game: Game, pose: Pose) {
    void loadPlush(game.hero.id).then((art) => { if (this.refs.face) drawPortrait(this.refs.face as HTMLCanvasElement, art, pose); });
  }

  private set(key: string, value: string | number, apply: () => void) {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply();
  }

  update(game: Game, dt: number) {
    if (!this.hud || !game.player) return;
    this.tickCard(game, dt);
    const { player } = game;
    const { refs } = this;
    const hp = Math.ceil(player.hp);
    const ratio = Math.max(0, player.hp / player.maxHp);
    this.set('hp', `${hp}/${player.maxHp}`, () => {
      refs.now.style.transform = refs.lag.style.transform = `scaleX(${ratio})`;
      refs.num.textContent = `${hp} / ${player.maxHp}`;
      refs.bar.classList.toggle('low', ratio < 0.3);
    });
    this.set('mood', ratio < 0.3 ? 'sad' : 'idle', () => this.face(game, ratio < 0.3 ? 'sad' : 'idle'));
    const seconds = Math.floor(game.runLog.seconds);
    this.set('clock', seconds, () => { refs.clock.textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`; });
    this.set('crystals', game.crystals, () => { refs.crystals.textContent = String(game.crystals); });
    this.set('res', [...game.resonances].join(), () => this.hud!.querySelectorAll<HTMLElement>('[data-el]').forEach((node) => node.classList.toggle('on', game.resonances.has(node.dataset.el as ElementId))));
    const fill = (key: 'dash' | 'skill' | 'ultimate', amount: number) => {
      const rounded = Math.round(amount * 60) / 60;
      this.set(key, rounded, () => {
        (refs[key].firstElementChild as HTMLElement).style.transform = `scaleY(${rounded})`;
        refs[key].classList.toggle('ready', rounded >= 1);
      });
    };
    fill('skill', 1 - Math.min(1, player.skillTimer / player.skillCooldown));
    fill('ultimate', player.gauge / 100);
    fill('dash', player.dashes > 0 ? 1 : 1 - player.dashTimer / 1.15);
    this.set('pips', `${player.dashes}/${player.maxDashes}`, () => { refs.pips.innerHTML = Array.from({ length: player.maxDashes }, (_, i) => `<i class="${i < player.dashes ? 'on' : ''}"></i>`).join(''); });
    this.set('cheered', game.cheered ? 1 : 0, () => { refs.cheered.hidden = !game.cheered; });
    const { boss } = game;
    this.set('boss', boss?.alive ? 1 : 0, () => { refs.boss.hidden = !boss?.alive; if (boss) refs.bossName.textContent = copy.monsters[boss.id].name; });
    if (boss?.alive) this.set('bossHp', Math.round((boss.hp / boss.maxHp) * 400), () => { refs.bossNow.style.transform = refs.bossLag.style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp)})`; });
    const { readout } = game.delve;
    this.set('timer', readout ? `${readout.text}${readout.hurry}` : '', () => {
      refs.timer.hidden = !readout;
      if (!readout) return;
      refs.timer.classList.toggle('hurry', readout.hurry);
      refs.timer.firstElementChild!.textContent = readout.text;
    });
    const { mission } = game.guests;
    this.set('mission', mission ? mission.text + mission.note : '', () => {
      refs.mission.hidden = !mission;
      if (!mission) return;
      refs.mission.children[1].textContent = mission.text;
      refs.mission.children[2].textContent = mission.note;
    });
    if (mission) this.set('missionLeft', Math.ceil(mission.left * 5), () => { (refs.mission.lastElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, mission.left / 12)})`; });
    this.showSigns(game);
    this.showGates(game);
  }

  private showSigns(game: Game) {
    const { signs } = game.delve;
    this.set('signs', signs.map((sign) => sign.text).join('|'), () => {
      this.signs.forEach((node) => node.remove());
      this.signs = signs.map(({ text, color }) => this.make(`<div class="sign" style="--c:${hex(color)}">${text}</div>`, this.hud!));
      this.signWidths = this.signs.map((node) => node.offsetWidth / 2 + 8);
    });
    signs.forEach((sign, i) => {
      const point = this.stage.toScreen(sign.x, sign.y, sign.z);
      const half = this.signWidths[i];
      const x = clamp(point.x * window.innerWidth, half, window.innerWidth - half);
      const y = clamp((1 - point.y) * window.innerHeight, 96, window.innerHeight - 40);
      this.signs[i].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }

  private describe(gate: GateId, stage: number, remix = false) {
    if (gate !== 'boss') return remix ? { ...DUNGEONS[gate], rule: DUNGEONS[gate].remix! } : DUNGEONS[gate];
    const { name, title } = copy.monsters[BOSS_STAGES[stage]];
    return { name, rule: title, prize: 'A rare card and a big heal' };
  }

  private showGates(game: Game) {
    const { portals } = game.world;
    const next = game.stageNumber + 1;
    this.set('portals', portals.map((portal) => portal.gate).join(), () => {
      this.tags.forEach((tag) => tag.remove());
      this.tags = portals.map(({ gate, remix }) => this.make(`<div class="portal-tag" style="--c:${hex(gateColor(gate))}">${this.describe(gate, next).name}${remix ? '<em>Remix</em>' : ''}</div>`, this.hud!));
    });
    const { player } = game;
    const closest = portals.length ? portals.reduce((best, portal) => (Math.hypot(portal.x - player.x, portal.z - player.z) < Math.hypot(best.x - player.x, best.z - player.z) ? portal : best)) : null;
    this.set('gate', closest && game.phase === 'portals' ? closest.gate : '', () => {
      const node = this.refs.gate;
      node.hidden = !closest || game.phase !== 'portals';
      if (!closest) return;
      const { name, rule, prize } = this.describe(closest.gate, next, closest.remix);
      node.style.setProperty('--c', hex(gateColor(closest.gate)));
      node.children[0].textContent = name;
      node.children[1].textContent = rule;
      node.children[2].textContent = closest.gate === 'market' ? prize : `Prize: ${prize[0].toLowerCase()}${prize.slice(1)}`;
      this.tags.forEach((tag, i) => tag.classList.toggle('near', portals[i] === closest));
    });
    portals.forEach((portal, i) => {
      const point = this.stage.toScreen(portal.x, 5.1, portal.z);
      const narrow = window.innerWidth <= 760;
      const fromMiddle = i - (portals.length - 1) / 2;
      const room = narrow ? 122 : 190;
      const pushed = fromMiddle * Math.max(0, room - this.stage.toScreen(portal.x + GATE_GAP, 5.1, portal.z).x * window.innerWidth + point.x * window.innerWidth);
      const half = narrow ? 62 : 92;
      const x = clamp(point.x * window.innerWidth + pushed, half, window.innerWidth - half);
      const y = Math.max((1 - point.y) * window.innerHeight, narrow ? 242 : 74);
      this.tags[i].style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    });
  }

  private shout(title: string, line = '', long = false) {
    this.hud?.querySelector('.shout')?.remove();
    if (!this.hud) return;
    const kind = title ? (long ? ' long' : '') : ' boss';
    const node = this.make(`<div class="shout${kind}">${title ? `<h2>${title}</h2>` : ''}${line ? `<p>${line}</p>` : ''}</div>`, this.hud);
    node.addEventListener('animationend', () => node.remove());
  }

  caption(text: string, big: boolean) {
    if (!this.hud) return;
    const kind = big ? 'song' : 'aside';
    this.hud.querySelectorAll(`.caption.${kind}`).forEach((node) => node.remove());
    const node = this.make(`<div class="caption ${kind}"><span>${text}</span></div>`, this.hud);
    if (!big) node.style.setProperty('--tilt', `${(Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 3)}deg`);
    this.audio.pop();
    node.addEventListener('animationend', (event) => { if (event.target === node) node.remove(); });
  }

  private episode(label: string, heading: string, stage: number, line: string) {
    this.hud?.querySelectorAll('.episode, .tutor').forEach((node) => node.remove());
    if (!this.hud) return;
    const boss = BOSS_STAGES[stage] ? ' finale' : '';
    this.card = this.make(`<div class="episode${boss}"><i class="reel"></i><div class="label"><b>${label}</b><h2>${heading}</h2></div><i class="reel"></i><p>${line}</p></div>`, this.hud);
    this.cardShown = 0;
  }

  private tickCard(game: Game, dt: number) {
    if (!this.card || !this.curtainNode.classList.contains('open')) return;
    this.cardShown += dt;
    const { input } = game;
    const acting = Math.hypot(input.moveX, input.moveZ) > 0.2 || Object.values(input.held).some(Boolean);
    if (this.cardShown < (acting ? 0.45 : 1.7)) return;
    const { card } = this;
    this.card = null;
    card.classList.add('gone');
    window.setTimeout(() => card.remove(), 200);
  }

  stageStart(game: Game) {
    this.hud?.querySelectorAll('.route i').forEach((node, i) => { node.classList.toggle('done', i + 1 < game.stageNumber); node.classList.toggle('here', i + 1 === game.stageNumber); });
    const { album, line } = eraOf(game.stageNumber);
    const { stageNumber } = game;
    const place = game.dungeon && this.describe(game.dungeon, stageNumber, game.delve.remix);
    const number = `EP.${String(stageNumber).padStart(2, '0')}`;
    this.episode(place ? `${number} · ${album}${game.delve.remix ? ' · Remix' : ''}` : number, place ? place.name : album, stageNumber, place ? place.rule : line);
    const teach = stageNumber === 1 ? [game.input.device === 'touch' ? 'Left thumb moves. Hold the big button to attack.' : 'WASD to move. Hold click to attack. Space to dash, E for your skill, R for your ultimate.'] : place && game.dungeon !== 'market' ? [place.rule] : [];
    if (stageNumber === 2) teach.push('Stand by the light stick to switch it on. You hit harder inside its ring.');
    if (!this.hud) return;
    teach.forEach((text, i) => {
      const node = this.make(`<div class="tutor" style="animation-delay:${i * 5.5 + (place ? 1.2 : 0)}s">${text}</div>`, this.hud!);
      node.addEventListener('animationend', () => node.remove());
    });
  }

  bossIntro(id: MonsterId) { this.shout('', copy.monsters[id].title); }
  cleared() { this.shout(pick(copy.clear)); }

  ultimate(game: Game) {
    if (!this.hud) return;
    const node = this.make(`<div class="cutin"><div class="band"></div><canvas width="512" height="512"></canvas><h2>${game.hero.ultimate.name}</h2></div>`, this.hud);
    void loadPlush(game.hero.id).then((art) => drawPortrait(node.querySelector('canvas')!, art, 'happy'));
    window.setTimeout(() => node.remove(), 800);
  }

  private openModal(html: string) {
    this.closeModal();
    this.touch.hidden = true;
    document.body.classList.add('covered');
    this.modal = this.make(`<div class="layer modal">${html}</div>`);
    return this.modal;
  }

  private closeModal() {
    this.modal?.remove();
    this.modal = null;
    document.body.classList.remove('covered');
    if (this.screen === 'run') this.touch.hidden = !document.body.classList.contains('touch');
  }

  private cardHtml(card: Card, game: Game, price?: number) {
    const color = card.element ? hex(ELEMENTS[card.element].color) : '#cbbdf0';
    const owned = game.cards.get(card.id) ?? 0;
    const count = card.element ? game.elementCount(card.element) : 0;
    const progress = card.element ? (count >= 3 ? `${ELEMENTS[card.element].name}` : `${ELEMENTS[card.element].name} ${Math.min(3, count + 1)}/3`) : 'No element';
    return `<button class="card r${card.rarity}" data-card="${card.id}" style="--c:${color}">${elementIcon(card.element)}<h3>${card.name}${owned ? ` +${owned}` : ''}</h3><p>${cardText(card, owned)}</p><footer><span class="rar${card.rarity}">${RARITY[card.rarity]}${price && card.element ? ` · ${progress}` : ''}</span><span ${price ? 'class="price"' : ''}>${price ? `${ICON.gem}${price}` : progress}</span></footer></button>`;
  }

  private resonanceHint(cards: Card[], game: Game) {
    const close = cards.find((card) => card.element && game.elementCount(card.element) === 2);
    return close?.element ? `Third ${ELEMENTS[close.element].name} card unlocks its resonance: ${ELEMENTS[close.element].resonance}` : pick(copy.tips);
  }

  chooseCard(cards: Card[], title: string, game: Game) {
    return new Promise<Card | null>((resolve) => {
      const node = this.openModal(`<h2>${title}</h2><div class="cards">${cards.map((card) => this.cardHtml(card, game)).join('')}</div><p class="hint">${this.resonanceHint(cards, game)}</p>`);
      node.querySelectorAll<HTMLButtonElement>('[data-card]').forEach((button) => button.addEventListener('click', () => {
        const card = CARDS.find((candidate) => candidate.id === button.dataset.card)!;
        const unlocks = card.element && game.elementCount(card.element) === 2 ? card.element : null;
        this.closeModal();
        resolve(card);
        if (unlocks) window.setTimeout(() => this.shout(`${ELEMENTS[unlocks].name} resonance`, ELEMENTS[unlocks].resonance), 200);
      }));
    });
  }

  shop(game: Game) {
    return new Promise<void>((resolve) => {
      let stock = game.drawCards(3, false);
      let healed = false;
      let reroll = 8;
      const line = pick(copy.shop);
      const price = (card: Card) => [22, 38, 60][card.rarity];
      const render = () => {
        const node = this.openModal(`<h2>Carat Zone</h2><p class="hint">${line}</p><p class="purse balance">${ICON.gem}${game.crystals} crystals</p><div class="cards">${stock.map((card) => this.cardHtml(card, game, price(card))).join('') || '<p class="hint">Sold out.</p>'}</div>
          <div class="row"><button class="btn" data-heal ${healed || game.crystals < 20 || game.player.hp >= game.player.maxHp ? 'disabled' : ''}>${healed ? 'Healed' : game.player.hp >= game.player.maxHp ? 'Health full' : 'Heal 40% for 20'}</button><button class="btn" data-roll ${game.crystals < reroll ? 'disabled' : ''}>New cards for ${reroll}</button><button class="btn main" data-leave>Leave</button></div>`);
        node.querySelectorAll<HTMLButtonElement>('[data-card]').forEach((button) => {
          const card = stock.find((candidate) => candidate.id === button.dataset.card)!;
          button.disabled = game.crystals < price(card);
          button.addEventListener('click', () => { game.crystals -= price(card); game.addCard(card); stock = stock.filter((candidate) => candidate !== card); this.audio.ui('pick'); render(); });
        });
        node.querySelector('[data-heal]')!.addEventListener('click', () => { game.crystals -= 20; healed = true; game.player.heal(game.player.maxHp * 0.4, true); this.audio.ui('heal'); render(); });
        node.querySelector('[data-roll]')!.addEventListener('click', () => { game.crystals -= reroll; reroll += 6; stock = game.drawCards(3, false); this.audio.ui('pick'); render(); });
        node.querySelector('[data-leave]')!.addEventListener('click', () => { this.closeModal(); resolve(); });
      };
      render();
    });
  }

  pause(game: Game) {
    if (this.modal || game.paused || !game.controllable) return;
    game.paused = true;
    game.input.enabled = false;
    this.audio.setMuffled(true);
    const owned = CARDS.filter((card) => game.cards.has(card.id));
    const resume = () => { this.closeModal(); game.paused = false; game.input.enabled = true; game.input.release(); this.audio.setMuffled(false); this.onResume(); };
    const controls = game.input.device === 'touch'
      ? `<div class="controls"><b>Left thumb</b><span>Move</span><b>Big button</b><span>Attack (hold)</span><b>${ICON.dash}</b><span>Dash through attacks</span><b>${ICON.star}</b><span>${game.hero.skill.name}</span><b>${ICON.gem}</b><span>${game.hero.ultimate.name}</span></div>`
      : `<div class="controls"><b>WASD</b><span>Move</span><b>Click or J</b><span>Attack (hold)</span><b>Space or Shift</b><span>Dash through attacks</span><b>E or right click</b><span>${game.hero.skill.name}</span><b>R or F</b><span>${game.hero.ultimate.name}</span></div>`;
    const node = this.openModal(`<div class="sheet"><h2>Paused</h2><p>${game.dungeon ? `${DUNGEONS[game.dungeon].name}, ` : ''}${eraOf(game.stageNumber).album}, stage ${game.stageNumber} of ${LAST_STAGE} on ${DIFFICULTIES[game.difficulty].name}</p>
      ${owned.length ? `<div class="owned">${owned.map((card) => `<span style="--c:${card.element ? hex(ELEMENTS[card.element].color) : '#cbbdf0'}">${card.name}${game.cards.get(card.id)! > 1 ? ` x${game.cards.get(card.id)}` : ''}</span>`).join('')}</div>` : ''}
      ${controls}
      <div class="row"><button class="btn quiet" data-quit>End run</button><button class="btn quiet" data-set>Settings</button><button class="btn main" data-resume>Resume</button></div></div>`);
    node.querySelector('[data-resume]')!.addEventListener('click', resume);
    node.querySelector('[data-set]')!.addEventListener('click', () => this.settings(() => { game.paused = false; this.closeModal(); this.pause(game); }));
    node.querySelector('[data-quit]')!.addEventListener('click', () => this.confirmEnd(game));
    this.resumeAction = resume;
  }

  private confirmEnd(game: Game) {
    const back = () => { game.paused = false; this.closeModal(); this.pause(game); };
    const node = this.openModal(`<div class="sheet" role="alertdialog" aria-label="End this run?"><h2>End this run?</h2><p>You're at stage ${game.stageNumber} of ${LAST_STAGE}. Your cards and crystals go when the run ends. Your best stage stays.</p>
      <div class="row"><button class="btn main" data-stay>Keep playing</button><button class="btn quiet" data-end>End run</button></div></div>`);
    node.querySelector('[data-stay]')!.addEventListener('click', back);
    node.querySelector('[data-end]')!.addEventListener('click', () => {
      this.resumeAction = null;
      game.stopRun();
      const paid = this.paid(game, false);
      if (paid) { this.ended(game, false, paid); return; }
      this.audio.setMuffled(false);
      this.closeModal();
      this.onQuit();
    });
    node.querySelector<HTMLButtonElement>('[data-stay]')!.focus({ preventScroll: true });
    this.resumeAction = back;
  }

  get menu() {
    return this.modal ?? (this.screen === 'run' ? null : this.root);
  }

  private paid(game: Game, victory: boolean) {
    return cabinet?.finish({ cleared: game.cleared, victory }) ?? '';
  }

  private resumeAction: (() => void) | null = null;

  togglePause(game: Game) {
    if (game.paused && this.modal?.querySelector('[data-resume], [data-stay]')) this.resumeAction?.();
    else if (this.screen === 'run') this.pause(game);
  }

  settings(back: () => void = () => this.closeModal()) {
    const { save, audio, stage } = this;
    const node = this.openModal(`<div class="sheet"><header><button class="btn quiet" data-back>Back</button><h2>Settings</h2></header>
      <label>Sound<input type="range" min="0" max="1" step="0.05" value="${save.sfx}" data-k="sfx"></label>
      <label>Music<input type="range" min="0" max="1" step="0.05" value="${save.music}" data-k="music"></label>
      <label>Screen shake<input type="range" min="0" max="1" step="0.1" value="${save.shake}" data-k="shake"></label>
      <label>Quality<select data-k="quality">${['auto', 'high', 'medium', 'low'].map((q) => `<option ${save.quality === q ? 'selected' : ''} value="${q}">${q[0].toUpperCase()}${q.slice(1)}</option>`).join('')}</select></label>
      <label>Monster outline<select data-k="outline">${['red', 'purple'].map((color) => `<option ${save.outline === color ? 'selected' : ''} value="${color}">${color[0].toUpperCase()}${color.slice(1)}</option>`).join('')}</select></label>
      <label>Vibration<input type="checkbox" ${save.rumble ? 'checked' : ''} data-k="rumble"></label>
      <label>Show FPS<input type="checkbox" ${save.showFps ? 'checked' : ''} data-k="showFps"></label></div>`);
    node.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-k]').forEach((input) => input.addEventListener('input', () => {
      const key = input.dataset.k!;
      if (key === 'quality') save.quality = input.value as Save['quality'];
      else if (key === 'outline') save.outline = input.value as Save['outline'];
      else if (key === 'rumble' || key === 'showFps') save[key] = (input as HTMLInputElement).checked;
      else save[key as 'sfx' | 'music' | 'shake'] = Number(input.value);
      writeSave(save);
      applySettings(save, audio, stage);
    }));
    node.querySelector('[data-back]')!.addEventListener('click', back);
  }

  ended(game: Game, victory: boolean, paid = this.paid(game, victory)) {
    writeSave(this.save);
    const { runLog } = game;
    const minutes = `${Math.floor(runLog.seconds / 60)}:${String(Math.floor(runLog.seconds % 60)).padStart(2, '0')}`;
    const node = this.openModal(`<div class="sheet"><h2>${victory ? 'Carat Land is loud again' : `Out at stage ${game.stageNumber}`}</h2><p><b>${eraOf(game.stageNumber).album}, ${DIFFICULTIES[game.difficulty].name}.</b> ${pick(victory ? copy.victory : copy.defeat)}</p>
      <div class="tally"><div><strong>${runLog.kills}</strong>Monsters cleared</div><div><strong>${runLog.dealt.toLocaleString('en')}</strong>Damage dealt</div><div><strong>${runLog.bestHit.toLocaleString('en')}</strong>Best hit</div><div><strong>${minutes}</strong>Fight time</div></div>${paid ? `<p class="paid">${paid}</p>` : ''}
      <div class="row">${cabinet ? '<button class="btn quiet" data-leave>Back to the arcade</button>' : ''}<button class="btn quiet" data-home>Change character</button><button class="btn main" data-again>Run again</button></div></div>`);
    node.querySelector('[data-again]')!.addEventListener('click', () => { this.closeModal(); this.audio.setMuffled(false); this.onRetry(); }, { once: true });
    node.querySelector('[data-home]')!.addEventListener('click', () => { this.closeModal(); this.audio.setMuffled(false); this.onQuit(); }, { once: true });
    node.querySelector('[data-leave]')?.addEventListener('click', () => cabinet!.leave());
  }

  curtain(closed: boolean) {
    this.curtainNode.classList.toggle('open', !closed);
    return new Promise<void>((resolve) => window.setTimeout(resolve, closed ? 520 : 120));
  }
}

export function applySettings(save: Save, audio: Audio, stage: Stage) {
  audio.sfxVolume = save.sfx;
  audio.musicVolume = save.music;
  audio.applyVolume();
  stage.shakeScale = save.shake;
  setOutlineColor(save.outline);
  if (save.quality === 'auto') stage.autoQuality = true;
  else stage.setQuality(save.quality);
  document.getElementById('fps')!.hidden = !save.showFps;
  document.body.classList.toggle('counting', save.showFps);
}
