import type * as THREE from 'three';
import { Air, airFor } from './air.ts';
import { Audio, type Effect } from './audio.ts';
import { MINITEEN, byId, speech, type Miniteen } from './characters.ts';
import { Clock, isNight } from './clock.ts';
import { Field, Prop, Thread, type Look } from './field.ts';
import { Figure, drawPortrait, keepCalm, loadArt, petArt, type Act, type Pose } from './figures.ts';
import { keepFile } from './files.ts';
import { Input, STEPS, type Button } from './input.ts';
import { linked, type Next } from './link.ts';
import { PLAZA, WIDTH, DEPTH, groundOpen, sandAmount, waterAt } from './island.ts';
import { BUILDINGS, COUNTERS, ITEMS, PUBLIC, shapeOf, type Item } from './items.ts';
import { clamp, pick, damp } from './math.ts';
import { Keeper } from './keep.ts';
import { geometryOf } from './models.ts';
import { findPath } from './nav.ts';
import { HOBBY_MODEL, Neighbourhood, type Neighbour } from './neighbours.ts';
import { fill, lower, one, several } from './nouns.ts';
import type { Online } from './online.ts';
import { PHRASES } from './phrases.ts';
import type { Pace } from './playback.ts';
import { shiftFor, type View, type applyEdit } from './share.ts';
import type { Deed } from './plans.ts';
import { BumpBooth, CABINETS, TossBooth, type Booth, type CabinetName } from './booths.ts';
import { Companions } from './companions.ts';
import { HushfallScreen, hushfallPay } from './hushfall.ts';
import { outlook } from './petpanels.ts';
import { BREEDS, breedOf, tidyName, type Pet } from './pets.ts';
import { SHOP_PETS } from './rooms.ts';
import { LEVELS, type Level } from './toss.ts';
import { DREAM_LENGTH, DREAM_SPOT, Dream, skyOf } from './dreams.ts';
import { Drifters } from './drifters.ts';
import { Actions, type Job } from './actions.ts';
import { Bits } from './bits.ts';
import { Wisps, type Source } from './wisps.ts';
import { Halos } from './halos.ts';
import { Fireworks } from './fireworks.ts';
import { DREAMS, GAMES, HIDING } from './tales.ts';
import { seatsOf, type Seat } from './seats.ts';
import { shared } from './shading.ts';
import { BOW, Crowd, SHOW_LENGTH, formation, stageLights } from './show.ts';
import { Jukebox } from './songs.ts';
import { Stage, Thumbnails, type Lamp, type Quality } from './stage.ts';
import type { Glow } from './sculpt.ts';
import { Room, Terrain } from './terrain.ts';
import { Ui, safe, type PanelName } from './ui.ts';
import { findLine } from './words.ts';
import { ROOM, Village, doorOf, footprint, type Placed } from './village.ts';

type Mode = 'title' | 'play' | 'decorate' | 'fishing' | 'concert' | 'dream' | 'cabinet';
interface Target { label: string; run: () => void; x: number; z: number }
interface Decor { item: string | null; from: Placed | null; turn: number; x: number; z: number; brush: number | null; ok: boolean; why: string; color: number | null }
interface Bug { item: Item; prop: Prop; x: number; z: number; hx: number; hz: number; phase: number; fleeing: number; still?: boolean }
interface Cast { x: number; z: number; where: 'sea' | 'river'; prop: Prop; rod: Prop; fish: Prop; thread: Thread; from: number; bite: number; until: number; nibble: number; now: number; thrown: number; landed: boolean; tilt: number; bang: Prop; turned: number; caught: { id: string; prop: Prop } | null }

const SEEK_TIME = 100;
const MOVES: [Pose, string, Act][] = [['jump', 'Arms up', 'hold'], ['happy', 'One wave', 'wave'], ['sad', 'Sulk', 'sad'], ['rest', 'Eyes shut', 'rest']];
const WALK = 4.3;
const RUN = 6.9;
const READY_WITHIN = 8000;
const at = { x: 0, y: 0 };
const publicRoom = (place: string) => Object.entries(PUBLIC).find(([, { room }]) => room === place) ?? null;
const FLOAT_LANDS = 0.92;
const REEL_IN = 0.8;
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PAINT_PRICE = 20;
const PAINTS: Record<number, string> = { 0xf7cac9: 'Rose', 0x92a8d1: 'Serenity blue', 0xffffff: 'White', 0xffd97a: 'Butter yellow', 0xa8dcb5: 'Mint', 0xc3aef0: 'Lilac', 0xf29a76: 'Peach', 0x5b5470: 'Night' };

function browserStore() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const SIT_DROP = 0.38;
const CHIMNEYS: Record<string, [number, number, number]> = { house: [1.8, 5.35, -0.5], home: [-1.4, 4.75, -0.5], fountain: [0, 0, 0], campfire: [0, 0.9, 0] };
const GUEST_ACTS = ['close', 'use', 'open', 'emote', 'emotes', 'phrase', 'visit', 'gift', 'set'];
export const EMOTES: [string, string, Act, number][] = [['wave', 'Wave', 'wave', 2], ['dance', 'Dance', 'dance', 8], ['cheer', 'Cheer', 'hop', 2.4], ['hold', 'Ta-da', 'hold', 2], ['sulk', 'Sulk', 'sad', 3], ['rest', 'Sit down', 'sit', 600]];

export class Game {
  mode: Mode = 'title';
  place = 'island';
  village!: Village;
  private home: Village | null = null;
  online: Online | null = null;
  private reaching: Promise<Online> | null = null;
  connect: (() => Promise<Online>) | null = null;
  begin: (village: Village) => Promise<void> = (village) => this.enter(village, true);
  private code = '';
  readonly keeper = new Keeper(browserStore());
  readonly clock = new Clock();
  readonly audio = new Audio();
  readonly jukebox = new Jukebox();
  readonly stage: Stage;
  readonly ui: Ui;
  readonly input: Input;
  readonly neighbours: Neighbourhood;
  readonly player = { x: PLAZA.x + 0.5, z: PLAZA.z + 6.5, speed: 0, sideways: 0, dx: 0, dz: 1, cheer: 0 };
  busy = false;
  private figure: Figure | null = null;
  private guest: { figure: Figure; id: string } | null = null;
  private terrain = new Terrain();
  private room = new Room(ROOM.width, ROOM.depth);
  private outdoors = new Field((placed) => this.look(placed));
  private inner = new Field((placed) => this.look(placed));
  private air = new Air();
  private thumbs: Thumbnails;
  private path: { x: number; z: number }[] = [];
  private then: (() => void) | null = null;
  private worn: { x: number; z: number; catches: number; until: number }[] = [];
  private warned = false;
  private target: Target | null = null;
  private lookIn = 0;
  private slowIn = 0;
  private saveIn = 15;
  private stepIn = 0;
  private bugs: Bug[] = [];
  private bugIn = 2;
  private cast: Cast | null = null;
  private decor: Decor = { item: null, from: null, turn: 0, x: 0, z: 0, brush: null, ok: false, why: '', color: null };
  private ghost: Prop | null = null;
  private lampCache: Lamp[] = [];
  private show: { began: number; stage: Placed; middle: number; crowd: Crowd; bowed: boolean; skipped: boolean } | null = null;
  private seat: Seat | null = null;
  private satAt = 0;
  private satFrom = { x: 0, z: 0 };
  private partner: Neighbour | null = null;
  private emote: { act: Act; until: number; joined: boolean } | null = null;
  private trophy: { prop: Prop; until: number } | null = null;
  private dream: Dream | null = null;
  private booth: Booth | null = null;
  private match: { cabinet: CabinetName; level: Level; pet: number } | null = null;
  private bumpers: { cast: string[]; visitors: string[] } = { cast: [], visitors: [] };
  private woken = false;
  private hushfall: HushfallScreen | null = null;
  readonly companions = new Companions();
  private seek: { hiders: Neighbour[]; starter: Miniteen; until: number; rustleAt: number } | null = null;
  readonly drifters: Drifters;
  private fireworks = new Fireworks();
  private halos = new Halos();
  private wisps = new Wisps(CALM);
  private bits = new Bits(CALM);
  readonly actions = new Actions(this.bits.group, this.bits, CALM);
  private bubbles: HTMLElement[] = [];
  private time = 0;
  private shownSeason = '';

  constructor(canvas: HTMLCanvasElement) {
    keepCalm(CALM);
    this.stage = new Stage(canvas);
    this.stage.scene.add(this.terrain.group, this.room.group, this.outdoors.group, this.inner.group, this.air.points, this.fireworks.points, this.bits.group, this.halos.mesh, this.wisps.mesh, this.companions.group);
    this.actions.onStrike = (job, index) => this.struck(job, index);
    this.drifters = new Drifters(this.outdoors.group);
    this.drifters.onStar = () => { this.audio.play('star'); this.ui.toast('A shooting star! Quick, make a wish.', 'stardrop'); };
    this.drifters.onBalloon = () => { this.audio.play('lift'); this.ui.toast('A present is drifting in from the west.', 'balloons'); };
    this.drifters.onLand = () => this.unwrap();
    this.inner.group.visible = false;
    this.thumbs = new Thumbnails(this.stage.renderer, geometryOf);
    this.neighbours = new Neighbourhood(this.outdoors.group);
    this.neighbours.onSquabble = () => {
      const { squabble } = this.village.save;
      if (squabble) this.ui.toast(`${byId.get(squabble.pair[0])!.name} and ${byId.get(squabble.pair[1])!.name} are arguing over ${squabble.over}.`);
    };
    this.neighbours.occupied = ({ x, z }) => Boolean(this.online?.visits.seated(x, z, 'island'));
    document.getElementById('phrases')!.innerHTML = Object.entries(PHRASES).map(([id, words]) => `<button data-act="phrase" data-value="${id}">${words}</button>`).join('');
    this.input = new Input(canvas, document.getElementById('knob')!);
    this.input.onButton = (button) => this.button(button);
    this.input.onTap = (x, y) => this.tap(x, y);
    this.input.onHover = (x, y, held) => { if (this.mode === 'decorate' && !this.ui.panel) this.aim(x, y, held); };
    this.ui = new Ui({
      act: (action, value) => this.act(action, value),
      icon: (item) => this.icon(item),
      song: () => this.jukebox,
      village: () => this.mine,
      visit: () => this.online?.state ?? { stage: 'start', code: this.code },
      link: () => (this.connect ? linked() : undefined),
      visiting: () => this.visiting,
      sound: (name) => this.audio.play(name),
      babble: (character, letter) => {
        this.audio.babble(character.voice, letter);
        const speaker = this.guest?.id === character.id ? this.guest.figure : this.neighbours.list.find((n) => n.character.id === character.id)?.figure;
        if (speaker) speaker.chatter = 0.2;
      },
    });
    this.jukebox.onChange = () => { this.audio.duck(Boolean(this.jukebox.playing)); if (this.ui.panel === 'songs') this.ui.draw(); };
    void this.jukebox.load();
    const layer = document.getElementById('bubbles')!;
    for (let i = 0; i < 6; i++) {
      const bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.hidden = true;
      layer.append(bubble);
      this.bubbles.push(bubble);
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    window.addEventListener('pagehide', () => this.save());
  }

  get mine() {
    return this.home ?? this.village;
  }

  get visiting() {
    return this.home !== null;
  }

  pace(): Pace {
    const { shown, yaw } = this.figure ?? { shown: { x: this.player.x, z: this.player.z, act: null, lift: 0, side: 1 }, yaw: 0 };
    const { x, z, act, lift, side } = shown;
    return { x, z, act, lift, yaw: act === 'sleep' ? yaw : side, place: this.staged || this.hushfall || this.busy || this.mode === 'title' ? 'away' : this.place };
  }

  async travel(view: View | null) {
    const { clock } = this;
    this.save();
    this.ui.close();
    this.busy = true;
    try {
      const mine = this.mine;
      const there = view && new Village(view.save, clock, true);
      if (there) await Promise.all([...there.save.residents, there.save.player].map(loadArt));
      let arrival: Promise<void> = Promise.resolve();
      await this.ui.blink(() => {
        this.home = there ? mine : null;
        clock.shift = view ? shiftFor(view) - clock.offset : 0;
        clock.hemisphere = (there ?? mine).save.settings.hemisphere;
        if (there) this.packPet(there);
        document.body.dataset.trip = String(this.visiting);
        arrival = this.enter(there ?? mine, true);
      }, view ? 'Setting sail...' : 'Sailing home...');
      await arrival;
    } finally {
      this.busy = false;
    }
  }

  private packPet(there: Village) {
    const { save } = this.mine;
    const own = save.pets.find((pet) => pet.id === save.out);
    const left = there.save.pets.filter((pet) => pet.id >= 0 && pet.id !== there.save.out).map((pet) => ({ ...pet, id: -pet.id - 1 }));
    there.save.pets = [...left, ...(own ? [own] : [])];
    there.save.out = own?.id ?? null;
  }

  afterEdit({ changed, paths, rest }: ReturnType<typeof applyEdit>) {
    const { village } = this;
    changed.forEach((place) => village.changed(place));
    if (paths) this.terrain.drawPaths(village.save.paths);
    if (rest) {
      this.packPet(village);
      this.clock.hemisphere = village.save.settings.hemisphere;
      void this.neighbours.sync(village);
      this.syncPets();
    }
    this.freePlayer();
  }

  answerVisitor({ x, z }: { x: number; z: number }, act: Act) {
    const { list } = this.neighbours;
    const seconds = act === 'dance' ? 6.5 : 1.8;
    list.filter((n) => n.free && Math.hypot(n.x - x, n.z - z) < 6).forEach((n, i) => window.setTimeout(() => n.answer(act === 'sad' ? 'wave' : act, this.time, seconds, x), 350 + i * 160));
  }

  helped(kind: 'water' | 'weed', target: number) {
    const { village } = this;
    const item = village.placed('island').find(({ id }) => id === target);
    if (!item) return null;
    if (kind === 'weed') {
      if (item.kind !== 'weed') return null;
      village.gain('weed');
      village.remove('island', item);
      return 'clover';
    }
    if (ITEMS[item.kind]?.kind !== 'seed' || item.watered) return null;
    item.watered = true;
    this.redraw('island');
    return lower(ITEMS[item.kind].grows!.crop);
  }

  private reach() {
    this.reaching ??= this.connect!().then((online) => this.online = online);
    this.reaching.catch(() => { this.reaching = null; });
    return this.reaching;
  }

  private async goOnline(run: (online: Online) => Promise<unknown>) {
    if (!this.connect) return;
    let online: Online;
    try {
      online = await this.reach();
    } catch {
      this.ui.toast('You\'re offline. Your island is safe on this device.');
      return;
    }
    await run(online);
  }

  async finishLogin(query: string) {
    return (await this.reach()).finishLogin(query);
  }

  carryOn(next: Next) {
    if (next.do === 'save' || next.do === 'load' || next.do === 'forget') void this.goOnline((online) => online.cloudAct(next.do));
    else void this.goOnline((online) => online.start(next));
  }

  private deed(deed: Deed, amount = 1) {
    if (this.visiting) return;
    const done = this.village.did(deed, amount);
    for (const { gems, text } of done) this.ui.toast(`${text}: ${gems} gems`, undefined, true);
    if (done.length) window.setTimeout(() => this.audio.play('star'), 350);
    this.ui.step();
  }

  get away() {
    return Boolean(this.hushfall);
  }

  private get staged() {
    return Boolean(this.dream || this.booth);
  }

  icon(item: Item) {
    return this.thumbs.get(item.model, item.color ?? 0xffffff);
  }

  async enter(village: Village, playing: boolean) {
    this.clearScene();
    this.village = village;
    this.ui.settle();
    this.drifters.clear(village.save.days > 0);
    village.onChange = (place) => this.redraw(place);
    const { settings } = this.mine.save;
    this.stage.setQuality(settings.quality);
    this.audio.level(settings.music, settings.sound);
    this.jukebox.volume(settings.music);
    document.getElementById('fps')!.hidden = !settings.fps;
    this.shownSeason = '';
    this.place = 'island';
    this.terrain.drawPaths(village.save.paths);
    this.showPlace();
    const house = village.placed('island').find((item) => item.kind === 'house')!;
    const door = doorOf(house);
    this.player.x = playing && !this.visiting ? door.x : PLAZA.x + 0.5;
    this.player.z = playing && !this.visiting ? door.z + 0.5 : PLAZA.z + 3;
    this.freePlayer();
    this.stage.follow(this.player.x, this.player.z, 0, false);
    await Promise.all([this.dressPlayer(), this.neighbours.sync(village)]);
    this.neighbours.settle(village, this.visiting);
    this.ui.petButton();
    if (playing) {
      this.mode = 'play';
      this.syncPets();
      document.getElementById('hud')!.hidden = false;
      this.ui.step();
      this.save();
      if (this.visiting || this.busy) return void this.figure?.show(true);
      if (village.save.days > 1 && !village.save.today.read) this.showNews();
      else village.news.slice(0, 3).forEach((news) => this.ui.toast(news));
    }
    this.figure?.show(playing);
  }

  private clearScene() {
    this.closeHushfall();
    this.endBooth();
    this.companions.clear();
    this.endSeek();
    this.dream?.dispose();
    this.dream = null;
    document.getElementById('skip')!.textContent = 'Skip to the end';
    this.actions.clear(this.outdoors);
    this.drifters.clear();
    this.endFishing();
    if (this.show) { this.show.crowd.dispose(); this.show = null; this.stage.showing = false; }
    document.getElementById('skip')!.hidden = true;
    if (this.mode === 'decorate') {
      this.stopDecorating();
    }
    this.guest?.figure.dispose();
    this.guest = null;
    this.partner = this.seat = this.emote = this.target = this.then = null;
    this.neighbours.playerSeat = null;
    this.path = [];
    this.trophy?.prop.dispose();
    this.trophy = null;
    this.bugs.forEach((bug) => bug.prop.dispose());
    this.bugs = [];
    this.worn = [];
    this.ui.hush();
  }

  asleep() {
    this.online?.visits.leave();
    if (this.home) {
      this.village = this.home;
      this.home = null;
      this.clock.shift = 0;
    }
    this.ui.close();
    this.clearScene();
    this.jukebox.stop();
    this.audio.level(0, 0);
    this.mode = 'title';
    document.getElementById('hud')!.hidden = true;
  }

  private async dressPlayer() {
    const art = await loadArt(this.mine.save.player);
    this.figure?.dispose();
    this.figure = new Figure(art).addTo(this.stage.scene);
  }

  save() {
    if (this.mode === 'title' || !this.village) return false;
    if (this.home) this.home.touch();
    else this.village.touch();
    const { from } = this.decor;
    const list = this.village.placed(this.place);
    if (from) list.push(from);
    const result = this.keeper.write(this.mine.save);
    if (from) list.pop();
    if (result === 'failed' && !this.warned) {
      this.warned = true;
      this.ui.toast('This browser isn\'t saving your island. Open Settings and save it to a file before you leave.');
    }
    return result === 'saved';
  }

  private look(placed: Placed): Look {
    const shape = shapeOf(placed.kind);
    const item = ITEMS[placed.kind];
    if (item?.kind === 'seed') {
      const growth = this.village.growth(placed);
      return { model: `sprout${growth >= 1 ? 2 : growth > 0.4 ? 1 : 0}`, scale: 1, color: item.color ?? 0xffffff };
    }
    const wild = ['tree', 'pine', 'bush', 'rock', 'weed'].includes(placed.kind) || placed.kind.startsWith('tree-');
    const picked = placed.kind.startsWith('tree-') && placed.used === this.village.save.today.day;
    return { model: picked ? 'tree' : shape.model, scale: wild ? 0.86 + ((placed.id * 37) % 30) / 100 : 1, color: placed.color ?? shape.color ?? 0xffffff };
  }

  private inTheWay(item: Placed, show: { stage: Placed; middle: number } | null = this.show) {
    if (!show || item === show.stage) return false;
    const [w, d] = footprint(item.kind, item.turn);
    const ahead = item.z + d - show.stage.z;
    return ahead > 4 && ahead < 17 && Math.abs(item.x + w / 2 - show.middle) < 10 && geometryOf(shapeOf(item.kind).model).boundingBox!.max.y > 1.2;
  }

  private redraw(place: string) {
    const list = this.village.placed(place).filter((item) => place !== 'island' || !this.inTheWay(item));
    if (place === 'island') this.outdoors.load(list);
    else if (place === this.place) this.inner.load(list);
    this.lampCache = this.village.placed(this.place).filter((item) => !this.inTheWay(item)).filter((item) => shapeOf(item.kind).light).map((item) => {
      const [w, d] = footprint(item.kind, item.turn);
      const building = BUILDINGS.includes(item.kind);
      return { x: item.x + w / 2, y: 1.6, z: item.z + (building ? d + 0.6 : d / 2), reach: building ? 6 : 7.5, color: shapeOf(item.kind).light! };
    });
    if (place === this.place) this.wisps.load(this.staged ? [] : list.flatMap((item): Source[] => {
      const top = CHIMNEYS[item.kind];
      if (!top) return [];
      const [w, d] = footprint(item.kind, item.turn);
      return [{ x: item.x + w / 2 + top[0], y: top[1], z: item.z + d / 2 + top[2], kind: item.kind === 'fountain' ? 'spray' : 'smoke' }];
    }));
    if (place === this.place) this.halos.load(this.staged ? [] : list.filter((item) => shapeOf(item.kind).light).flatMap((item) => {
      const [w, d] = footprint(item.kind, item.turn);
      const [cos, sin] = [[1, 0], [0, -1], [-1, 0], [0, 1]][item.turn % 4];
      const { model, light } = shapeOf(item.kind);
      const glows: Glow[] = geometryOf(model).userData.glows;
      const few = glows.length > 3 ? [glows.reduce((sum, one) => ({ x: sum.x + one.x / glows.length, y: sum.y + one.y / glows.length, z: sum.z + one.z / glows.length, size: Math.max(sum.size, one.size, 0.6) }), { x: 0, y: 0, z: 0, size: 0 })] : glows;
      return few.map(({ x, y, z, size }) => ({ x: item.x + w / 2 + x * cos + z * sin, y, z: item.z + d / 2 + z * cos - x * sin, size: 1.5 + size * 2.4, color: light! }));
    }));
  }

  private refreshSky() {
    const { clock, stage } = this;
    const season = clock.season();
    const weather = clock.weather();
    const hour = this.show ? 21.5 : clock.hour();
    stage.indoors = this.place !== 'island' || this.staged;
    stage.dreaming = this.booth ? this.booth.sky : this.dream ? skyOf(this.dream.dreamer.id) : null;
    this.fireworks.set(this.place === 'island' && !this.dream && !this.show && this.mode !== 'title' && (hour >= 19 || hour < 1) && this.village.happenings().includes('fireworks'), stage.renderer.getPixelRatio(), CALM);
    stage.setTime(hour, season, weather);
    this.room.daylight(hour, weather !== 'clear');
    if (this.shownSeason !== season) {
      this.shownSeason = season;
      this.terrain.setSeason(season);
    }
    this.air.set(stage.indoors ? 'none' : this.show ? 'petals' : airFor(season, weather, isNight(hour)), stage.renderer.getPixelRatio());
    this.audio.hour = hour;
    if (!this.show) this.audio.party = this.place === 'arcade' || this.place === 'island' && this.mode !== 'title' && hour >= 10 && hour < 22 && Math.hypot(this.player.x - PLAZA.x, this.player.z - PLAZA.z) < 15 && this.village.happenings().includes('party');
    const outside = this.place === 'island' && this.mode !== 'title';
    this.audio.surroundings(outside ? this.nearness('sea') : 0, outside ? this.nearness('river') : 0, weather === 'rain' ? (outside ? 1 : 0.35) : 0, outside && weather === 'clear' && !this.show);
    const date = clock.date();
    this.ui.hud(date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), `${date.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}, ${season}`, hour, weather);
  }

  private nearness(kind: 'sea' | 'river') {
    let nearest = 13;
    for (let i = 0; i < 12; i++) for (const reach of [2, 5, 8, 12]) {
      if (reach < nearest && waterAt(this.player.x + Math.cos(i * 0.524) * reach, this.player.z + Math.sin(i * 0.524) * reach) === kind) nearest = reach;
    }
    return clamp(1 - (nearest - 2) / 11, 0, 1);
  }

  update(dt: number) {
    this.time += dt;
    shared.uTime.value = this.time;
    const { player, stage, village } = this;
    this.input.update();
    shared.uPlayer.value.set(player.x, 0, player.z);
    shared.uVeil.value = ['title', 'concert', 'dream', 'cabinet'].includes(this.mode) || this.place !== 'island' ? 0 : 1;
    const free = !this.ui.panel && !this.ui.talking && !this.ui.emoting && !this.busy;
    this.input.choosing = this.mode === 'title' || !free;
    this.input.menu = this.input.choosing || this.mode === 'decorate';
    if (this.mode === 'title') {
      const drift = this.time * (CALM ? 0 : 0.05);
      stage.follow(PLAZA.x + Math.sin(drift) * 13, PLAZA.z + 5 + Math.cos(drift * 0.8) * 8, dt, false);
    } else {
      this.movePlayer(dt, free && !this.actions.busy);
      const ahead = CALM || this.place !== 'island' ? 0 : 0.17;
      this.lead.x = damp(this.lead.x, this.going.x * ahead, 2, dt);
      this.lead.z = damp(this.lead.z, this.going.z * ahead, 2, dt);
      if (this.called && (!this.then || !this.path.length)) this.call(null);
      const inside = this.place !== 'island';
      if (this.staged) stage.follow(DREAM_SPOT.x, DREAM_SPOT.z, dt, false);
      else if (this.show) stage.follow(this.show.middle, this.show.stage.z + 4.6, dt, false);
      else if (this.partner && (this.ui.talking || this.ui.panel === 'gift')) stage.follow((player.x + this.partner.x) / 2, (player.z + this.partner.z) / 2 + 1.5, dt, false, true);
      else stage.follow(inside ? 6 : player.x + this.lead.x, (inside ? clamp(player.z, 3.4, 4.6) : player.z + this.lead.z) + (this.mode === 'decorate' ? stage.depth * this.barShare / 2 : 0), dt, this.mode === 'decorate');
    }
    if (this.place === 'island') this.outdoors.refresh(stage.focus.x, stage.focus.z, stage.halfWidth, 36, 14);
    else this.inner.refresh(stage.focus.x, stage.focus.z, 30, 30, 30);
    player.cheer = Math.max(0, player.cheer - dt);
    this.actions.update(dt, player, this.figure, this.place === 'island' ? this.outdoors : this.inner);
    if (this.place === 'island') this.updateFishing(dt);
    this.bits.update(dt);
    this.posePlayer(dt);
    if (this.guest) this.guest.figure.update(dt, 6, 3.6, 0, player.x - 6, village.mood(this.guest.id));
    if (!this.staged && this.mode !== 'title' && this.mode !== 'concert') this.companions.update(dt, village, player);
    if (this.booth) this.playing(dt);
    else if (this.dream) this.dreaming(dt);
    if (!this.staged && this.place === 'island') {
      if (this.mode === 'concert') this.perform(dt);
      else this.neighbours.update(dt, this.time, village, this.mode === 'title' ? null : player);
      if (!this.visiting) this.updateBugs(dt);
      if (!this.visiting && (this.mode === 'play' || this.mode === 'fishing')) this.drifters.update(dt, this.time, player, () => free && this.mode === 'play' && !this.actions.busy && this.starry());
      if (this.seek) this.seeking();
    } else if (this.online?.visits.company) this.neighbours.update(dt, this.time, village, null);
    this.online?.update(dt);
    this.placeBubbles();
    this.lookIn -= dt;
    if (this.lookIn <= 0) {
      this.lookIn = 0.1;
      this.target = this.mode === 'play' && free && !this.actions.busy ? this.findTarget() : null;
      this.ui.prompt(this.mode === 'fishing' ? (this.cast!.turned ? '' : this.cast!.now ? 'Pull!' : 'Wait for the float to dive') : this.target?.label ?? '', this.input.device === 'pad' ? 'A' : 'E', this.mode === 'fishing' && !this.cast!.now);
      if (this.dream) this.showLyric(DREAMS[this.dream.dreamer.id].lines[this.dream.line]);
      else if (this.jukebox.playing) this.showLyric(this.jukebox.currentLine());
      else this.showLyric('');
    }
    this.slowIn -= dt;
    if (this.slowIn <= 0) {
      this.slowIn = 1;
      this.refreshSky();
      stage.setLamps(this.lampCache);
      if (this.mode === 'decorate') this.measureBar();
      if (this.mode !== 'title' && !this.visiting) this.checkProgress();
      if (!this.visiting) this.minding();
    }
    if (this.mode === 'play' && !this.visiting && this.place === 'island' && free && !this.actions.busy && !this.busy && !this.seek && village.missed()) {
      village.catchUp();
      village.news.slice(0, 3).forEach((news) => this.ui.toast(news));
      this.neighbours.list.forEach((n) => n.halt());
      this.redraw('island');
    }
    this.saveIn -= dt;
    if (this.saveIn <= 0) {
      this.saveIn = 15;
      this.save();
      if (this.visiting) return;
      if (!village.missed() && village.startDay()) this.neighbours.list.forEach((n) => n.halt());
      this.redraw('island');
    }
  }

  private posePlayer(dt: number) {
    const { player, figure, seat } = this;
    if (!figure) return;
    if (this.trophy) {
      const over = this.time > this.trophy.until || player.speed > 0.2;
      if (over) { this.trophy.prop.dispose(); this.trophy = null; }
      else this.trophy.prop.set(player.x, 2.2 + Math.sin(this.time * 4) * 0.05, player.z + 0.1, Math.sin(this.time * 2) * 0.35, 1.15);
    }
    figure.show(!this.staged);
    if (this.staged) return;
    if (this.emote && (this.time > this.emote.until || player.speed > 0.2)) this.emote = null;
    if (this.show) {
      const spot = this.dancer(6);
      figure.update(dt, spot.x, spot.z, 0, 1, this.show.bowed ? 'hold' : 'dance', 0.88);
      return;
    }
    if (seat) {
      figure.yaw = [0, -Math.PI / 2, Math.PI, Math.PI / 2][seat.item.turn % 4];
      if (seat.nap) figure.update(dt, seat.x + Math.sin(figure.yaw) * 0.04, seat.z + Math.cos(figure.yaw) * 0.04, 0, 0, 'sleep', 0.5);
      else {
        const t = CALM ? 1 : Math.min(1, (this.time - this.satAt) / 0.38);
        const height = seat.height - SIT_DROP;
        if (t < 1) figure.update(dt, this.satFrom.x + (seat.x - this.satFrom.x) * t, this.satFrom.z + (seat.z - this.satFrom.z) * t, 0, player.sideways, 'jump', height * t + Math.sin(t * Math.PI) * 0.5);
        else figure.update(dt, seat.x, seat.z, 0, player.sideways, seat.away ? 'idle' : 'sit', height);
      }
      return;
    }
    const act: Act | null = this.trophy ? 'hold' : this.actions.act ?? (this.cast ? this.fishingAct() : null) ?? this.emote?.act ?? (player.cheer > 0 ? 'happy' : null);
    figure.update(dt, player.x, player.z, player.speed, player.sideways, act, act === 'sit' ? -0.3 : 0);
    if (this.emote?.act === 'dance' && !this.visiting && !this.emote.joined && this.time > this.emote.until - 7) {
      this.emote.joined = true;
      const near = this.neighbours.list.filter((n) => n.free && Math.hypot(n.x - player.x, n.z - player.z) < 7);
      near.forEach((n, i) => {
        n.answer('dance', this.time, 6.5, player.x);
        if (i < 2) n.bubble = { text: pick(speech(n.character, 'dance')), until: this.time + 4.5 };
      });
      if (near.length) this.deed('dance');
    }
  }

  private dancer(index: number) {
    const { began, stage, middle } = this.show!;
    const spot = formation(index, this.time - began);
    return { x: middle + spot.x, z: stage.z + spot.z };
  }

  private express(name: string) {
    const found = EMOTES.find(([id]) => id === name);
    if (!found || this.mode !== 'play' || this.ui.panel || this.ui.talking || this.busy || this.actions.busy) return;
    this.stand();
    this.path = [];
    const [, , act, seconds] = found;
    this.emote = { act, until: this.time + seconds, joined: false };
    this.audio.play(act === 'sad' ? 'miss' : 'pick');
    if (act === 'sit') this.deed('sit');
    if (act === 'dance' || act === 'sit' || this.visiting) return;
    this.neighbours.list.filter((n) => n.free && Math.hypot(n.x - this.player.x, n.z - this.player.z) < 6).forEach((n, i) => window.setTimeout(() => n.answer(act === 'sad' ? 'wave' : act, this.time, 1.8, this.player.x), 350 + i * 160));
  }

  private sit(seat: Seat) {
    this.path = [];
    this.emote = null;
    this.seat = seat;
    this.target = null;
    this.neighbours.playerSeat = seat.key;
    this.satAt = this.time;
    this.satFrom = { x: this.player.x, z: this.player.z };
    Object.assign(this.player, { x: seat.x, z: seat.z, speed: 0 });
    this.figure?.bump();
    this.audio.play('lift');
    this.deed('sit');
  }

  private stand() {
    const { seat } = this;
    if (!seat) return;
    this.seat = null;
    this.target = null;
    this.neighbours.playerSeat = null;
    Object.assign(this.player, seat.exit);
    this.freePlayer();
    this.figure?.bump();
  }

  private lyric = '';
  private showLyric(line: string) {
    if (line === this.lyric) return;
    this.lyric = line;
    const words = document.getElementById('lyric')!;
    words.textContent = line;
    words.classList.toggle('told', Boolean(this.dream && line));
  }

  private checkProgress() {
    const owed = this.village.kitsOwed();
    if (owed > 0) {
      this.village.gain('homekit', owed);
      this.audio.play('star');
      this.ui.toast('Someone wants to move in! Place the home kit from your Pockets.', 'homekit');
    }
  }

  private readonly going = { x: 0, z: 0 };
  private readonly lead = { x: 0, z: 0 };

  private halt() {
    this.going.x = this.going.z = 0;
  }

  private slip(alongX: boolean, step: number) {
    const { player } = this;
    const [ax, az] = alongX ? [Math.sign(player.dx), 0] : [0, Math.sign(player.dz)];
    for (const side of [-1, 1]) for (const reach of [0.2, 0.4]) {
      const [sx, sz] = alongX ? [0, side] : [side, 0];
      if (this.collides(player.x + ax * 0.1 + sx * reach, player.z + az * 0.1 + sz * reach) || this.collides(player.x + sx * step, player.z + sz * step)) continue;
      player.x += sx * step;
      player.z += sz * step;
      return;
    }
  }

  private movePlayer(dt: number, free: boolean) {
    const { player, input } = this;
    let { x, z } = input;
    if (!free || ['concert', 'dream', 'cabinet'].includes(this.mode)) x = z = 0;
    const steering = Math.hypot(x, z) > 0.1;
    if (!free || this.seat || !['play', 'decorate'].includes(this.mode)) this.halt();
    if (this.seat && (steering || this.path.length)) this.stand();
    if (steering) {
      this.path = [];
      this.then = null;
      if (this.mode === 'fishing') this.land();
    }
    let pace = input.run ? RUN : WALK;
    if (!steering && this.path.length && free) {
      const near = Math.max(0.08, pace * dt * 1.2);
      while (this.path.length && Math.hypot(this.path[0].x - player.x, this.path[0].z - player.z) < near) this.path.shift();
      if (!this.path.length) {
        const { then } = this;
        this.then = null;
        this.halt();
        then?.();
      } else {
        const next = this.path[0];
        const away = Math.hypot(next.x - player.x, next.z - player.z);
        x = (next.x - player.x) / away;
        z = (next.z - player.z) / away;
        if (this.path.length === 1) pace = Math.min(pace, 1.6 + away * 8);
      }
    }
    const amount = Math.min(1, Math.hypot(x, z));
    const beforeX = player.x;
    const beforeZ = player.z;
    if (amount > 0.1) {
      player.dx = x / amount;
      player.dz = z / amount;
      player.sideways = player.dx;
    }
    const { going } = this;
    const goal = amount > 0.1 ? pace * amount : 0;
    if (steering || !goal) {
      const rate = goal ? 15 : 19;
      going.x = damp(going.x, goal * player.dx, rate, dt);
      going.z = damp(going.z, goal * player.dz, rate, dt);
      if (!goal && Math.hypot(going.x, going.z) < 0.3) this.halt();
    } else {
      const speed = damp(Math.hypot(going.x, going.z), goal, 15, dt);
      going.x = player.dx * speed;
      going.z = player.dz * speed;
    }
    const stride = Math.min(dt, 0.05);
    if (going.x || going.z) {
      const stuckX = this.collides(player.x + going.x * stride, player.z);
      if (!stuckX) player.x += going.x * stride;
      const stuckZ = this.collides(player.x, player.z + going.z * stride);
      if (!stuckZ) player.z += going.z * stride;
      if (steering && stuckX && Math.abs(player.dz) < 0.3) this.slip(true, WALK * 0.6 * stride);
      else if (steering && stuckZ && Math.abs(player.dx) < 0.3) this.slip(false, WALK * 0.6 * stride);
      if (stuckX) going.x = 0;
      if (stuckZ) going.z = 0;
    }
    const moved = Math.hypot(player.x - beforeX, player.z - beforeZ);
    player.speed = dt > 0 ? moved / dt : 0;
    if (moved > 0) {
      this.stepIn -= moved;
      if (this.stepIn <= 0) {
        if (input.run && this.place === 'island') this.bits.burst('dust', player.x - player.dx * 0.25, 0.08, player.z - player.dz * 0.2, 2, 0.35, 0.3);
        this.stepIn = 1.35;
        const path = this.village.save.paths[`${Math.floor(player.x)},${Math.floor(player.z)}`];
        this.audio.play(this.place !== 'island' ? 'wood' : path ? 'step' : sandAmount(player.x, player.z) > 0.5 ? 'sand' : 'step');
      }
      if (this.place !== 'island' && player.z > ROOM.depth - 0.55 && Math.abs(player.x - 6) < 1.3) void this.leaveRoom();
    } else if (dt > 0 && this.path.length && amount > 0.1) {
      this.path = [];
      this.then = null;
    }
  }

  private collides(x: number, z: number) {
    const { village, place, player } = this;
    const r = 0.28;
    if (village.blocked(place, player.x, player.z)) return false;
    return village.blocked(place, x - r, z - r) || village.blocked(place, x + r, z - r) || village.blocked(place, x - r, z + r) || village.blocked(place, x + r, z + r);
  }

  private seatFree(seat: Seat) {
    const { neighbours, place, online } = this;
    if (online?.visits.seated(seat.x, seat.z, place)) return false;
    if (place !== 'island') return true;
    return !neighbours.list.some((n) => n.sitting === seat.key || (neighbours.puppets && !n.inside && Math.hypot(n.x - seat.x, n.z - seat.z) < 0.4));
  }

  private guestTarget(): Target | null {
    const { player, village, place } = this;
    if (this.seat) return { label: this.seat.nap ? 'Get up' : 'Stand up', run: () => this.stand(), x: player.x, z: player.z };
    const px = player.x + player.dx * 0.5;
    const pz = player.z + player.dz * 0.5;
    let best: Target | null = null;
    let score = Infinity;
    const offer = (x: number, z: number, reach: number, label: string, run: () => void, bonus = 0) => {
      const away = Math.hypot(x - px, z - pz);
      if (away > reach || away - bonus >= score) return;
      score = away - bonus;
      best = { label, run, x, z };
    };
    if (place !== 'island') {
      if (this.guest) offer(6, 3.6, 2.4, `Talk to ${byId.get(this.guest.id)!.name}`, () => void this.chatWith(this.guest!.id), 1);
      offer(6, ROOM.depth - 0.5, 1.4, 'Go outside', () => void this.leaveRoom());
    } else for (const n of this.neighbours.list) if (!n.inside) offer(n.x, n.z, 2.2, `Talk to ${n.character.name}`, () => void this.chatWith(n.character.id, n), 1.4);
    for (const item of village.placed(place)) {
      if (Math.abs(item.x - px) > 10 || Math.abs(item.z - pz) > 7) continue;
      const [w, d] = footprint(item.kind, item.turn);
      const x = clamp(px, item.x + 0.2, item.x + w - 0.2);
      const z = clamp(pz, item.z + 0.2, item.z + d - 0.2);
      const known = ITEMS[item.kind];
      const door = doorOf(item);
      if (item.kind === 'house') offer(door.x, door.z - 0.3, 1.5, `Go into ${village.player.name}'s house`, () => void this.enterRoom('house'), 0.6);
      else if (item.kind === 'home') offer(door.x, door.z - 0.3, 1.5, `Visit ${byId.get(item.owner!)!.name}`, () => void this.visit(item.owner!), 0.4);
      else if (PUBLIC[item.kind]) offer(door.x, door.z - 0.3, 1.8, `Go into ${PUBLIC[item.kind].name}`, () => void this.enterRoom(PUBLIC[item.kind].room), 0.6);
      else if (item.kind === 'weed') offer(x, z, 1.1, 'Pull the clover', () => this.helpOut('weed', item));
      else if (known?.kind === 'seed') { if (!item.watered && village.growth(item) < 1) offer(x, z, 1.3, 'Water the sprout', () => this.helpOut('water', item), 0.3); }
      else if (known?.seat) for (const seat of seatsOf(item)) if (this.seatFree(seat)) offer(seat.x, seat.z, 1.7, seat.nap ? 'Lie down' : 'Sit down', () => this.sit(seat));
    }
    return best;
  }

  private helpOut(kind: 'water' | 'weed', item: Placed) {
    const at = this.middle(item);
    this.doJob(kind === 'water' ? 'water' : 'pluck', at.x, at.z, {
      placed: item,
      hit: () => {
        const { village } = this;
        const now = village.placed('island').find(({ id }) => id === item.id);
        if (!this.visiting || !now) return;
        if (kind === 'weed') village.remove('island', now);
        else { now.watered = true; this.redraw('island'); }
        void this.goOnline((online) => online.help(kind, item.id));
      },
    });
  }

  private async chatWith(id: string, neighbour?: Neighbour) {
    const { village, ui, player } = this;
    const character = byId.get(id)!;
    if (neighbour) {
      neighbour.held = true;
      neighbour.sideways = player.x - neighbour.x;
      player.sideways = neighbour.x - player.x;
      this.partner = neighbour;
    }
    this.path = [];
    this.emote = null;
    const pose: Pose = village.mood(id) === 'sad' ? 'sad' : 'happy';
    while (this.visiting && this.village === village && await ui.say(character, village.line(character), ['Chat', 'Bye for now'], pose) === 0);
    ui.hush();
    if (neighbour) neighbour.held = false;
    this.partner = null;
  }

  private findTarget(): Target | null {
    if (this.visiting) return this.guestTarget();
    const { player, village, place } = this;
    const { star } = this.drifters;
    if (place === 'island' && star && !star.wished) return { label: 'Make a wish', run: () => this.wish(), x: player.x, z: player.z };
    if (this.seat) return { label: this.seat.nap ? 'Get up' : 'Stand up', run: () => this.stand(), x: player.x, z: player.z };
    const px = player.x + player.dx * 0.5;
    const pz = player.z + player.dz * 0.5;
    let best: Target | null = null;
    let score = Infinity;
    const offer = (x: number, z: number, reach: number, label: string, run: () => void, bonus = 0) => {
      const away = Math.hypot(x - px, z - pz);
      if (away > reach || away - bonus >= score) return;
      score = away - bonus;
      best = { label, run, x, z };
    };
    if (place !== 'island') {
      if (this.guest) offer(6, 3.6, 2.4, `Talk to ${byId.get(this.guest.id)!.name}`, () => void this.talkTo(this.guest!.id), 1);
      offer(6, ROOM.depth - 0.5, 1.4, 'Go outside', () => void this.leaveRoom());
      if (place === 'petshop') this.forSale().forEach((breed, i) => offer(...SHOP_PETS[i], 1.5, `Meet the ${breedOf.get(breed)!.label}`, () => this.ui.open('petshop', 'pets'), 0.4));
    } else {
      const { balloon } = this.drifters;
      if (balloon && !balloon.popped) offer(balloon.x, balloon.z, 2.8, 'Pop the balloons', () => this.doJob('reach', balloon.x, balloon.z, { hit: () => { this.audio.play('knock'); this.bits.burst('party', balloon.x, 2.4, balloon.z, 22, 1.6, 0.6); this.drifters.pop(this.time); } }), 2);
      for (const n of this.neighbours.list) if (n.hiding) offer(n.x, n.z, 2.3, `Found you, ${n.character.name}!`, () => this.spot(n), 2);
      else if (!n.inside) offer(n.x, n.z, 2.2, `Talk to ${n.character.name}`, () => void this.talkTo(n.character.id, n), 1.4);
      for (const bug of this.bugs) if (!bug.fleeing) offer(bug.x, bug.z, 1.9, `Catch the ${bug.item.name.toLowerCase()}`, () => this.catchBug(bug), 1.2);
    }
    for (const item of village.placed(place)) {
      if (Math.abs(item.x - px) > 10 || Math.abs(item.z - pz) > 7) continue;
      const [w, d] = footprint(item.kind, item.turn);
      const x = clamp(px, item.x + 0.2, item.x + w - 0.2);
      const z = clamp(pz, item.z + 0.2, item.z + d - 0.2);
      const known = ITEMS[item.kind];
      if (item.kind === 'house') offer(doorOf(item).x, doorOf(item).z - 0.3, 1.5, 'Go home', () => void this.enterRoom('house'), 0.6);
      else if (item.kind === 'home') offer(doorOf(item).x, doorOf(item).z - 0.3, 1.5, `Visit ${byId.get(item.owner!)!.name}`, () => void this.visit(item.owner!), 0.4);
      else if (item.kind === 'shop') offer(doorOf(item).x, doorOf(item).z - 0.3, 1.8, 'Open the shop', () => this.ui.open('shop'), 0.6);
      else if (PUBLIC[item.kind]) offer(doorOf(item).x, doorOf(item).z - 0.3, 1.8, `Go into ${PUBLIC[item.kind].name}`, () => void this.enterRoom(PUBLIC[item.kind].room), 0.6);
      else if (item.kind === 'petcounter') offer(x, z, 1.7, 'Look at the pets', () => this.ui.open('petshop', 'pets'), 0.4);
      else if (item.kind === 'foodshelf') offer(x, z, 1.5, 'Buy pet food', () => this.ui.open('petshop', 'food'));
      else if (item.kind === 'vettable') offer(x, z, 1.5, 'See the vet', () => this.ui.open('petshop', 'vet'));
      else if (item.kind === 'tosscabinet') offer(x, z, 1.7, 'Play Paper Toss', () => this.openCabinet('toss'), 0.3);
      else if (item.kind === 'bumpcabinet') offer(x, z, 1.7, 'Play Bump', () => this.openCabinet('bump'), 0.3);
      else if (item.kind === 'hushfallcabinet') offer(x, z, 1.7, 'Play Hushfall', () => this.openHushfall(), 0.3);
      else if (item.kind === 'prizecounter') offer(x, z, 1.7, 'See your best scores', () => this.ui.open('scores'));
      else if (item.kind.startsWith('tree') || item.kind === 'pine') { if (item.used !== village.save.today.day) offer(x, z, 1.25, item.kind.startsWith('tree-') ? `Shake the ${item.kind.slice(5)} tree` : 'Shake the tree', () => this.gather(item)); }
      else if (item.kind === 'rock') { if (item.used !== village.save.today.day) offer(x, z, 1.3, 'Tap the rock', () => this.gather(item)); }
      else if (item.kind === 'spark') offer(x, z, 1.3, 'Dig here', () => this.dig(item), 0.5);
      else if (item.kind === 'bottle') offer(x, z, 1.2, 'Open the bottle', () => this.openBottle(item), 0.3);
      else if (item.kind === 'weed') offer(x, z, 1.1, 'Pick the clover', () => this.gather(item));
      else if (known?.kind === 'forage' || known?.kind === 'flower') offer(x, z, 1.1, `Pick up the ${known.name.toLowerCase()}`, () => this.gather(item));
      else if (known?.kind === 'seed') {
        const growth = village.growth(item);
        if (growth >= 1) offer(x, z, 1.3, 'Harvest', () => this.harvest(item), 0.3);
        else if (!item.watered) offer(x, z, 1.3, 'Water the sprout', () => this.water(item), 0.3);
      } else if (known?.use === 'craft') offer(x, z, 1.4, 'Craft something', () => this.ui.open('craft'));
      else if (known?.use === 'jukebox') offer(x, z, 1.4, 'Use the jukebox', () => this.ui.open('songs'));
      else if (known?.use === 'mirror' && (place === 'house' || place === 'island')) offer(x, z, 1.4, 'Play as someone else', () => this.ui.open('mirror'));
      else if (known?.seat) {
        for (const seat of seatsOf(item)) {
          if (!this.seatFree(seat)) continue;
          offer(seat.x, seat.z, 1.7, seat.nap ? 'Lie down' : 'Sit down', () => this.sit(seat));
        }
      } else if (known?.use === 'stage') offer(x, z, 1.6, 'Start the concert', () => void this.startConcert(item));
    }
    if (place === 'island' && !best) {
      for (const reach of [1.3, 2, 2.8]) {
        const x = player.x + player.dx * reach;
        const z = player.z + player.dz * reach;
        const where = waterAt(x, z);
        if (where && this.isWater(x, z)) return { label: 'Fish here', run: () => this.startFishing(where), x, z };
      }
    }
    const near = !best && player.speed < 0.1 ? this.companions.nearest(player.x + player.dx * 0.9, player.z + player.dz * 0.9, 0.85) : null;
    if (near) return { label: `Care for ${near.name}`, run: () => this.careFor(near), x: player.x, z: player.z };
    return best;
  }

  private isWater(x: number, z: number) {
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    return cx < 0 || cz < 0 || cx >= WIDTH || cz >= DEPTH || groundOpen[cz * WIDTH + cx] === 0;
  }

  private cheer(seconds = 0.9) {
    this.player.cheer = seconds;
    this.figure?.bump();
  }

  private got(found: { item: string; amount: number }[], sound: 'pick' | 'catch' = 'pick') {
    const fresh = found.find(({ item, amount }) => this.village.save.collection[item] === amount);
    this.audio.play(fresh ? 'catch' : sound);
    this.cheer(sound === 'catch' ? 1.6 : 0.6);
    if (fresh || sound === 'catch') {
      if (!CALM) this.input.buzz(25);
      const item = ITEMS[(fresh ?? found[0]).item];
      this.trophy?.prop.dispose();
      this.trophy = { prop: new Prop(item.model, item.color), until: this.time + (fresh ? 2.6 : 1.6) };
      this.stage.scene.add(this.trophy.prop.group);
      this.player.dz = 1;
    }
    if (fresh) {
      this.ui.found(ITEMS[fresh.item], findLine(fresh.item), fresh.amount);
      if (found.length === 1) return;
      found = found.filter((other) => other !== fresh);
    }
    this.ui.toast(found.map(({ item, amount }) => (amount > 1 ? `${amount} × ${ITEMS[item].name}` : ITEMS[item].name)).join(', '), found[0].item);
  }

  private middle(item: Placed) {
    const [w, d] = footprint(item.kind, item.turn);
    return { x: item.x + w / 2, z: item.z + d / 2 };
  }

  private doJob(job: Job, x: number, z: number, more: { placed?: Placed; hit?: () => { item: string; amount: number }[] | void; done?: () => void }) {
    if (this.actions.busy) return;
    this.path = [];
    this.then = null;
    this.target = null;
    this.emote = null;
    this.lookIn = 0;
    this.trophy?.prop.dispose();
    this.trophy = null;
    this.player.cheer = 0;
    this.actions.start({ job, x, z, ...more }, this.player);
  }

  private struck(job: Job, index: number) {
    if (!CALM && job !== 'pluck' && job !== 'net') this.input.buzz(15, 0.4);
    if (job === 'shake') this.audio.play('shake');
    else if (job === 'mine') this.audio.play('knock');
    else if (job === 'dig' || job === 'plant' || job === 'pull') this.audio.play(index ? 'place' : 'sand');
    else if (job === 'water') this.audio.play('splash');
    else if (job === 'pluck') this.audio.play('sand');
    else if (job === 'net') this.audio.play('lift');
    else if (job === 'craft') this.audio.play('wood');
  }

  private gather(item: Placed) {
    const wooden = item.kind === 'pine' || item.kind.startsWith('tree');
    const at = this.middle(item);
    let found: { item: string; amount: number }[] = [];
    this.doJob(wooden ? 'shake' : item.kind === 'rock' ? 'mine' : 'pluck', at.x, at.z, {
      placed: item,
      hit: () => {
        const result = this.village.gather(item);
        if (typeof result === 'string') { this.ui.toast(result); return; }
        found = result;
        if (wooden || item.kind === 'rock') this.deed('gather');
        else if (['shell', 'conch', 'starfish', 'crab'].includes(ITEMS[item.kind].model)) this.deed('shell');
        return found;
      },
      done: () => { if (found.length) this.got(found); },
    });
  }

  private harvest(item: Placed) {
    const at = this.middle(item);
    let found: { item: string; amount: number } | null = null;
    this.doJob('pull', at.x, at.z, {
      placed: item,
      hit: () => { found = this.village.harvest(item) || null; if (!found) return; this.deed('harvest'); return [found]; },
      done: () => { if (found) this.got([found], 'catch'); },
    });
  }

  private water(item: Placed) {
    const at = this.middle(item);
    this.doJob('water', at.x, at.z, { placed: item, hit: () => this.watered(item) });
  }

  private watered(item: Placed) {
    item.watered = true;
    const left = (ITEMS[item.kind].grows!.hours * (1 - this.village.growth(item))) / 2;
    this.ui.toast(left < 1 ? 'Watered. Ready within the hour.' : `Watered. Ready in about ${Math.round(left)} hour${Math.round(left) === 1 ? '' : 's'}.`, ITEMS[item.kind].grows!.crop);
    this.redraw('island');
    this.deed('water');
  }

  private updateBugs(dt: number) {
    const { player } = this;
    this.bugIn -= dt;
    if (this.bugIn <= 0 && this.mode !== 'title') {
      this.bugIn = 5;
      if (this.bugs.length < 4 && this.clock.weather() === 'clear') {
        const item = this.village.bugNow();
        const angle = Math.random() * Math.PI * 2;
        const x = player.x + Math.cos(angle) * 11;
        const z = player.z + Math.sin(angle) * 9;
        if (item && !this.village.blocked('island', x, z) && sandAmount(x, z) < 0.3) {
          const prop = new Prop('bug', item.color);
          this.outdoors.group.add(prop.group);
          this.bugs.push({ item, prop, x, z, hx: x, hz: z, phase: Math.random() * 9, fleeing: 0 });
        }
      }
    }
    this.bugs = this.bugs.filter((bug) => {
      const away = Math.hypot(bug.x - player.x, bug.z - player.z);
      if (player.speed > 5.4 && away < 3.6) bug.fleeing = Math.max(bug.fleeing, 0.01);
      if (bug.still) bug.phase += dt * 0.01;
      else if (bug.fleeing) {
        bug.fleeing += dt;
        bug.x += ((bug.x - player.x) / Math.max(away, 0.1)) * dt * 6;
      } else {
        bug.phase += dt;
        bug.x = bug.hx + Math.sin(bug.phase * 0.5) * 1.1;
        bug.z = bug.hz + Math.sin(bug.phase * 0.8) * 0.7;
      }
      const flap = 0.55 + Math.abs(Math.sin(this.time * 11 + bug.phase)) * 0.45;
      bug.prop.set(bug.x, 0.75 + Math.sin(bug.phase * 2.1) * 0.22 + bug.fleeing * 3, bug.z, Math.sin(bug.phase) * 0.5, [flap * 0.7, 0.62, 0.62]);
      if (bug.still || (bug.fleeing < 2 && away < 24)) return true;
      bug.prop.dispose();
      return false;
    });
  }

  private catchBug(bug: Bug) {
    if (bug.fleeing) return;
    bug.still = true;
    this.doJob('net', bug.x, bug.z, {
      hit: () => {
        this.bugs = this.bugs.filter((other) => other !== bug);
        bug.prop.dispose();
        this.village.gain(bug.item.id);
        this.deed('bug');
      },
      done: () => this.got([{ item: bug.item.id, amount: 1 }], 'catch'),
    });
  }

  private startFishing(where: 'sea' | 'river') {
    const { player } = this;
    if (this.worn.some((spot) => spot.catches >= 4 && this.time < spot.until && Math.hypot(spot.x - player.x, spot.z - player.z) < 7)) {
      this.ui.toast('The fish here have moved on. Try further along the water.');
      return;
    }
    this.path = [];
    this.then = null;
    let reach = 3.6;
    while (reach > 1.2 && !this.isWater(player.x + player.dx * reach, player.z + player.dz * reach)) reach -= 0.3;
    const prop = new Prop('bobber');
    const rod = new Prop('rod');
    const fish = new Prop('fishshade');
    const thread = new Thread();
    const bang = new Prop('bang');
    this.outdoors.group.add(prop.group, rod.group, fish.group, thread.mesh, bang.group);
    const { time } = this;
    const side = player.dx >= 0 ? 1 : -1;
    this.cast = { rod, fish, thread, bang, from: Math.random() * Math.PI * 2, x: player.x + player.dx * reach, z: player.z + player.dz * reach, where, prop, bite: time + (CALM ? 0 : FLOAT_LANDS) + 1.4 + Math.random() * 3.6, until: 0, nibble: 0, now: 0, thrown: CALM ? time - 9 : time, landed: CALM, tilt: -side * 0.35, turned: 0, caught: null };
    this.mode = 'fishing';
    this.trophy?.prop.dispose();
    this.trophy = null;
    player.cheer = 0;
    this.audio.play('lift');
  }

  private fishingAct(): Act | null {
    const { cast } = this;
    if (!cast) return null;
    const age = this.time - cast.thrown;
    if (cast.turned) return cast.caught ? 'jump' : 'sad';
    if (age > 0.12 && age < 0.42) return 'jump';
    return cast.now ? 'happy' : 'idle';
  }

  private updateFishing(dt: number) {
    const { cast, player, time } = this;
    if (!cast) return;
    const age = time - cast.thrown;
    if (!cast.landed && age >= FLOAT_LANDS) {
      cast.landed = true;
      cast.nibble = time + 1.2;
      this.audio.play('splash');
      this.bits.burst('drop', cast.x, -0.1, cast.z, 9, 0.8);
      this.bits.ripple(cast.x, cast.z);
    }
    if (cast.turned) {
      if (time - cast.turned > (cast.caught ? REEL_IN : 0.42)) { this.land(); return; }
    } else if (!cast.now && time > cast.bite) {
      cast.now = 1;
      cast.until = time + 1.05;
      this.lookIn = 0;
      this.audio.play('bite');
      if (!CALM) this.input.buzz(45, 0.9);
      this.bits.burst('drop', cast.x, -0.1, cast.z, 14, 1.1);
      this.bits.ripple(cast.x, cast.z, 1.5);
    } else if (cast.now && time > cast.until) {
      this.audio.play('miss');
      this.ui.toast('It got away.');
      this.reel();
    } else if (!cast.now && cast.landed && time > cast.nibble) {
      cast.nibble = time + 0.9 + Math.random();
      if (cast.bite - time < 2.6) this.bits.ripple(cast.x, cast.z, 0.6);
    }
    if (cast.now && !cast.turned && Math.random() < dt * 12) this.bits.burst('drop', cast.x, -0.1, cast.z, 2, 0.9);
    const side = cast.x >= player.x ? 1 : -1;
    const pulling = cast.now && !cast.turned;
    const aim = cast.turned ? 0.5 : age < 0.36 ? 0.85 : age < 0.62 ? -1.15 : pulling ? -0.95 + Math.sin(time * 26) * 0.05 : -0.62;
    cast.tilt = damp(cast.tilt, side * aim, cast.turned ? 11 : age < 0.36 ? 9 : age < 0.62 ? 22 : 8, dt);
    const { tilt } = cast;
    if (this.figure) {
      this.figure.flex.roll = tilt * 0.13;
      this.figure.flex.shift = pulling ? Math.sin(time * 26) * 0.015 : 0;
      this.figure.flex.rise = cast.turned && cast.caught ? Math.sin(Math.min(1, (time - cast.turned) / 0.4) * Math.PI) * 0.18 : 0;
    }
    const hand = { x: player.x + side * 0.42, y: 0.55, z: player.z + 0.12 };
    cast.rod.set(hand.x, hand.y, hand.z, 0, 1, tilt);
    const tip = { x: hand.x - Math.sin(tilt) * 1.65, y: hand.y + Math.cos(tilt) * 1.65, z: hand.z };
    const dip = cast.now ? -0.42 : Math.max(0, cast.nibble - time - 0.75) * -0.8;
    const spot = { x: cast.x, y: -0.24 + Math.sin(time * 3) * 0.04 + dip, z: cast.z };
    const arc = (t: number, high: number, from: typeof spot, to: typeof spot) => { spot.x = from.x + (to.x - from.x) * t; spot.y = from.y + (to.y - from.y) * t + Math.sin(t * Math.PI) * high; spot.z = from.z + (to.z - from.z) * t; };
    const dangling = { x: tip.x, y: tip.y - 0.35, z: tip.z };
    if (!cast.landed) arc(clamp((age - 0.42) / (FLOAT_LANDS - 0.42), 0, 1), 0.9, dangling, { ...spot });
    else if (cast.turned) {
      const past = time - cast.turned;
      if (cast.caught) {
        arc(clamp(past / (REEL_IN - 0.08), 0, 1), 1.5, { x: cast.x, y: -0.3, z: cast.z }, { x: player.x, y: 2.1, z: player.z + 0.1 });
        cast.caught.prop.set(spot.x, spot.y - 0.2, spot.z, side > 0 ? 0 : Math.PI, 0.95, Math.sin(past * 22) * 0.45);
        spot.y += 0.12;
      } else arc(clamp(past / 0.4, 0, 1), 0.8, { x: cast.x, y: -0.3, z: cast.z }, dangling);
    }
    cast.prop.set(spot.x, spot.y, spot.z, 0, cast.caught ? 0.001 : 1);
    const roll = (z: number) => (z - this.stage.focus.z) ** 2 * shared.uRoll.value;
    cast.thread.stretch(tip.x, tip.y, tip.z, spot.x, spot.y + 0.14, spot.z, cast.now || cast.turned || !cast.landed ? 0.02 : 0.35, roll);
    cast.bang.set(player.x, 2.25, player.z + 0.2, 0, pulling ? 1 + Math.sin(time * 16) * 0.08 : 0.001);
    const left = clamp(cast.bite - time, 0, 3) / 3;
    const reach = 0.35 + left * 2.4;
    const angle = cast.from + Math.sin(time * 1.4) * 0.35 * left;
    const fx = cast.x + Math.cos(angle) * reach;
    const fz = cast.z + Math.sin(angle) * reach * 0.6;
    const shown = this.isWater(fx, fz) && cast.landed && !cast.turned && cast.bite - time < 3 ? 1 : 0.001;
    cast.fish.set(fx, -0.14, fz, Math.PI - angle, shown);
  }

  private reel() {
    if (!this.cast) return;
    this.cast.turned = this.time;
    this.lookIn = 0;
    this.audio.play('splash');
    this.bits.ripple(this.cast.x, this.cast.z, this.cast.caught ? 1.8 : 1);
    this.bits.burst('drop', this.cast.x, -0.1, this.cast.z, this.cast.caught ? 24 : 8, this.cast.caught ? 1.6 : 0.8);
    if (CALM) this.land();
  }

  private land() {
    const caught = this.cast?.caught;
    this.endFishing();
    if (caught) this.got([{ item: caught.id, amount: 1 }], 'catch');
  }

  private pull() {
    const { cast } = this;
    if (!cast || cast.turned || !cast.landed) return;
    if (cast.now) {
      const fish = this.village.hook(cast.where);
      this.village.gain(fish.id);
      const prop = new Prop(fish.model, fish.color);
      prop.set(0, -9, 0);
      this.outdoors.group.add(prop.group);
      cast.caught = { id: fish.id, prop };
      this.deed('fish');
      this.wear();
    } else {
      this.audio.play('miss');
      this.ui.toast('Too soon. Wait until the float dives.');
    }
    this.reel();
  }

  private wear() {
    const { player, worn } = this;
    this.worn = worn.filter((spot) => this.time < spot.until);
    let spot = this.worn.find((one) => Math.hypot(one.x - player.x, one.z - player.z) < 7);
    if (!spot) this.worn.push(spot = { x: player.x, z: player.z, catches: 0, until: 0 });
    spot.catches++;
    spot.until = this.time + 150;
  }

  private endFishing() {
    if (this.cast) for (const part of [this.cast.prop, this.cast.rod, this.cast.fish, this.cast.thread, this.cast.bang, this.cast.caught?.prop]) part?.dispose();
    this.cast = null;
    if (this.mode === 'fishing') this.mode = 'play';
  }

  private async talkTo(id: string, neighbour?: Neighbour) {
    const { village, ui, player } = this;
    const character = byId.get(id)!;
    if (neighbour) {
      neighbour.held = true;
      if (!neighbour.seat) neighbour.halt();
      neighbour.sideways = player.x - neighbour.x;
      player.sideways = neighbour.x - player.x;
      this.partner = neighbour;
    }
    this.path = [];
    this.emote = null;
    const mood = (): Pose => (village.mood(id) === 'sad' ? 'sad' : 'happy');
    const parcelFrom = Object.entries(village.save.requests).find(([, request]) => request.accepted && request.to === id)?.[0];
    const fresh = !village.save.today.talked.includes(id);
    let hearts = village.hearts(id);
    let text = village.talk(id);
    if (fresh) this.deed('talk');
    if (fresh && !village.save.today.caked && (village.birthday(id) || village.birthday(village.save.player))) {
      village.save.today.caked = true;
      village.gain('cake');
      this.audio.play('star');
      ui.toast(village.birthday(id) ? `${character.name} saved you a cake` : `${character.name} made you a cake`, 'cake');
    }
    if (village.earnCard(id)) {
      text = pick(speech(character, 'close'));
      void this.ui.card(character, village.save.cards.length);
      this.audio.play('star');
    }
    if (parcelFrom) {
      const done = village.finishRequest(parcelFrom)!;
      text = fill(pick(speech(character, 'parcel')), { name: byId.get(parcelFrom)!.name, item: one(done.item) });
      this.reward(done.gems, done.reward);
      this.deed('request');
    }
    let hiding = false;
    for (;;) {
      hearts = this.noteHearts(character, hearts);
      const { squabble } = village.save;
      const request = village.save.requests[id];
      const canHelp = !request?.accepted && !village.save.today.asked.includes(id);
      const ready = request?.accepted && request.kind === 'bring' && village.count(request.item) >= request.count;
      const options: [string, string][] = [];
      if (squabble?.pair.includes(id)) options.push(['patch', 'Help them make up']);
      if (ready) options.push(['finish', `Hand over ${several(request.item, request.count)}`]);
      if (canHelp || (request && !request.accepted)) options.push(['ask', 'Need any help?']);
      options.push(['chat', 'Chat']);
      if (village.canPlay(id) && !this.seek) options.push(['play', 'Play a game']);
      if (request?.accepted && !ready) options.push(['drop', request.kind === 'deliver' ? 'I can\'t deliver that' : 'I can\'t find that']);
      if (!village.save.today.gifted.includes(id)) options.push(['gift', 'Give a gift']);
      options.push(['bye', 'Bye for now']);
      const choice = options[await ui.say(character, text, options.map(([, label]) => label), mood())]?.[0] ?? 'bye';
      if (choice === 'bye') break;
      if (choice === 'chat') text = this.gossip(character);
      if (choice === 'play') {
        const ready = neighbour && this.hidersFor(neighbour);
        if (ready && ready.length === 3 && village.opened('seek') && ['cheeky', 'dreamy', 'quiet'].includes(character.personality)) {
          hiding = (await ui.say(character, GAMES.seek[character.personality].start, ['Count to ten', 'Not now'], mood())) === 0;
          if (hiding) break;
          text = pick(speech(character, 'no'));
        } else if ((await ui.say(character, GAMES.copy[character.personality].start, ['Show me', 'Not now'], mood())) === 0) {
          const won = await this.copyMoves(character);
          if (won === null) break;
          const gems = village.played(id, won);
          this.deed('play');
          this.audio.play(won ? 'catch' : 'pick');
          ui.toast(`${gems} gems for playing`, undefined, true);
          text = GAMES.copy[character.personality][won ? 'win' : 'lose'];
        } else text = pick(speech(character, 'no'));
      }
      if (choice === 'patch') {
        const other = squabble!.pair.find((name) => name !== id)!;
        village.patchUp();
        this.audio.play('star');
        text = fill(pick(speech(character, 'patch')), { name: byId.get(other)!.name, over: squabble!.over });
      }
      if (choice === 'drop') {
        village.decline(id);
        text = pick(speech(character, 'no'));
      }
      if (choice === 'finish') {
        const done = village.finishRequest(id)!;
        this.reward(done.gems, done.reward);
        this.deed('request');
        text = pick(speech(character, 'thanks'));
      }
      if (choice === 'ask') {
        const wanted = village.requestFrom(id)!;
        const detail = wanted.kind === 'bring' ? `Could you bring me ${several(wanted.item, wanted.count)}?` : `Could you take this ${lower(wanted.item)} to ${byId.get(wanted.to!)!.name}?`;
        wanted.accepted = (await ui.say(character, `${pick(speech(character, 'ask'))} ${detail}`, ['Of course', 'Not today'], mood())) === 0;
        text = pick(speech(character, wanted.accepted ? 'yes' : 'no'));
        if (wanted.accepted) ui.toast(wanted.kind === 'deliver' ? `Parcel for ${byId.get(wanted.to!)!.name}, noted in your Journal` : 'Added to your Journal', wanted.item);
      }
      if (choice === 'gift') {
        ui.hush();
        const item = await this.chooseGift();
        const result = item ? village.give(id, item) : null;
        text = result?.line ?? pick(speech(character, 'nogift'));
        if (result) {
          this.audio.play(result.loved ? 'star' : 'pick');
          this.deed('gift');
          const to = neighbour ?? { x: 6, z: 3.6 };
          this.actions.toss(item!, { x: player.x, y: 0.95, z: player.z + 0.2 }, to, 0, 1.5);
          if (result.loved) this.bits.burst('party', to.x, 2, to.z, 14, 1.2);
        }
      }
    }
    ui.hush();
    if (neighbour) neighbour.held = false;
    this.partner = null;
    this.refreshSky();
    this.save();
    if (hiding && neighbour) await this.startSeek(neighbour);
  }

  private noteHearts(character: Miniteen, before: number) {
    const hearts = this.village.hearts(character.id);
    if (hearts > before) {
      this.ui.toast(`${character.name}: ${hearts} heart${hearts === 1 ? '' : 's'}`, undefined, true);
      this.audio.play('star');
    }
    return hearts;
  }

  private gossip(character: Miniteen) {
    const { village } = this;
    const friends = village.save.residents.filter((id) => id !== character.id).sort((a, b) => village.friendship(character.id, b) - village.friendship(character.id, a));
    const closest = friends[0];
    if (closest && village.mood(character.id) !== 'sad' && village.mood(closest) !== 'sad' && Math.random() < 0.3 && village.friendship(character.id, closest) >= 6) return fill(pick(speech(character, 'praise')), { name: byId.get(closest)!.name, item: one(pick(byId.get(closest)!.loves)) });
    return village.line(character);
  }

  private giftAnswer: ((item: string | null) => void) | null = null;
  chooseGift() {
    this.ui.open('gift');
    return new Promise<string | null>((resolve) => { this.giftAnswer = resolve; });
  }

  private reward(gems: number, item: string) {
    this.audio.play('coin');
    this.ui.toast(`${gems} gems and ${one(item)}`, item);
  }

  private async visit(owner: string) {
    const neighbour = this.neighbours.list.find((n) => n.character.id === owner);
    const { name } = byId.get(owner)!;
    this.audio.play('knock');
    if (neighbour?.asleep && !this.visiting && this.village.canDream(owner)) await this.offerDream(owner);
    else if (neighbour?.asleep) this.ui.toast(`${name} is asleep. You can hear gentle snoring.`);
    else if (neighbour && (neighbour.inside || neighbour.stop.spot === 'home')) await this.enterRoom(owner);
    else this.ui.toast(this.visiting ? `${name} is out.` : `${name} is out. Check your Journal to see where.`);
  }

  private async enterRoom(place: string) {
    if (this.busy || this.mode !== 'play') return;
    this.endSeek();
    this.busy = true;
    this.stand();
    this.audio.play('door');
    this.path = [];
    const open = publicRoom(place);
    if (!open) this.village.furnish(place === 'house' ? this.village.save.residents[0] : place);
    if (place !== 'house' && !open) this.guest = { id: place, figure: new Figure(await loadArt(place)).addTo(this.stage.scene) };
    this.place = place;
    this.player.x = 6;
    this.player.z = ROOM.depth - 1.6;
    this.player.dz = -1;
    this.room.paint(open ? open[1].color : byId.get(place === 'house' ? this.village.save.player : place)!.accent);
    this.showPlace();
    this.busy = false;
  }

  private async leaveRoom() {
    if (this.busy || this.place === 'island') return;
    this.stand();
    const kind = this.place;
    if (this.mode === 'decorate') this.stopDecorating();
    this.guest?.figure.dispose();
    this.guest = null;
    const building = this.village.placed('island').find((item) => (kind === 'house' ? item.kind === 'house' : publicRoom(kind) ? item.kind === publicRoom(kind)![0] : item.owner === kind));
    this.place = 'island';
    if (building) Object.assign(this.player, doorOf(building));
    this.player.z += 0.3;
    this.player.dz = 1;
    this.path = [];
    this.audio.play('door');
    this.showPlace();
  }

  private showPlace() {
    const inside = this.place !== 'island';
    this.room.group.visible = this.inner.group.visible = inside && !this.staged;
    this.terrain.group.visible = this.outdoors.group.visible = !inside && !this.staged;
    this.companions.show(!this.staged && !this.show);
    this.redraw(this.place);
    this.refreshSky();
    this.stage.pitch = inside ? 0.78 : 0.63;
    this.stage.distance = inside ? 20 : 25;
    this.stage.follow(inside ? 6 : this.player.x, inside ? 4.6 : this.player.z, 0, false);
    this.stage.setLamps(this.lampCache);
    if (this.mode !== 'title') this.syncPets();
  }

  async startConcert(stagePlace: Placed) {
    const { village } = this;
    if (!village.concertReady()) {
      this.ui.toast(`The concert needs all 14 of you. ${village.save.residents.length} of 13 neighbours live here.`);
      return;
    }
    if (this.online?.visits.session) { this.ui.toast('Close your island before you start the show.'); return; }
    if (this.busy) return;
    this.stand();
    const opener = byId.get(pick(village.save.residents))!;
    const ready = await this.ui.say(opener, pick(speech(opener, 'concert')), ['Start the show', 'In a minute']);
    this.ui.hush();
    if (ready !== 0) return;
    const [w] = footprint(stagePlace.kind, stagePlace.turn);
    const middle = stagePlace.x + w / 2;
    this.endSeek();
    this.path = [];
    this.then = null;
    this.mode = 'concert';
    const crowd = new Crowd(middle, stagePlace.z + 5, (x, z) => {
      const there = village.itemAt('island', Math.floor(x), Math.floor(z));
      return !village.blocked('island', x, z) || Boolean(there && this.inTheWay(there, { stage: stagePlace, middle }));
    });
    this.outdoors.group.add(crowd.group);
    this.show = { began: this.time, stage: stagePlace, middle, crowd, bowed: false, skipped: false };
    this.redraw('island');
    document.getElementById('skip')!.hidden = false;
    this.stage.showing = true;
    this.companions.show(false);
    this.neighbours.list.forEach((n) => { n.halt(); n.held = true; n.inside = false; n.figure?.show(true); });
    document.getElementById('hud')!.hidden = true;
    if (this.jukebox.songs.length && !this.jukebox.playing) void this.jukebox.play(pick(this.jukebox.songs));
    this.audio.party = !this.jukebox.playing;
    this.refreshSky();
    this.audio.play('star');
  }

  private perform(dt: number) {
    const { show } = this;
    if (!show) return;
    const past = this.time - show.began;
    const singing = this.jukebox.playing && past < 330;
    if (!show.bowed && (show.skipped || (past > SHOW_LENGTH && !singing))) {
      document.getElementById('skip')!.hidden = true;
      show.bowed = true;
      show.began = this.time - SHOW_LENGTH;
      this.audio.party = false;
      this.audio.play('catch');
    }
    this.neighbours.list.forEach((n, i) => {
      const spot = this.dancer(i < 6 ? i : i + 1);
      const ease = 1 - Math.exp(-dt * 5);
      n.x += (spot.x - n.x) * (past < 0.1 ? 1 : ease);
      n.z += (spot.z - n.z) * (past < 0.1 ? 1 : ease);
      n.figure?.update(dt, n.x, n.z, 0, 1, show.bowed ? 'hold' : 'dance', 0.88);
    });
    show.crowd.update(this.time);
    this.stage.setLamps(stageLights(show.middle, show.stage.z, CALM ? 0 : past));
    if (show.bowed && this.time - show.began > SHOW_LENGTH + BOW) this.endConcert();
  }

  private endConcert() {
    const { village, show } = this;
    show!.crowd.dispose();
    const { middle, stage } = show!;
    this.show = null;
    this.companions.show(true);
    this.syncPets();
    this.redraw('island');
    this.stage.showing = false;
    this.mode = 'play';
    document.getElementById('hud')!.hidden = false;
    village.save.concerts++;
    const paid = !village.save.today.showtime;
    village.save.today.showtime = true;
    if (paid) village.save.gems += 1000;
    const honoured = village.save.trophy;
    if (!honoured) { village.gain('trophy'); village.save.trophy = true; }
    this.neighbours.list.forEach((n) => { n.held = false; n.arrive(village); village.cheer(n.character.id, 24); });
    Object.assign(this.player, { x: middle, z: stage.z + 6, dx: 0, dz: 1 });
    this.freePlayer();
    this.refreshSky();
    if (paid) this.ui.toast('The crowd left 1,000 gems');
    if (!honoured) this.ui.toast('You won a concert trophy', 'trophy');
    this.save();
    this.ui.open('poster');
  }

  private starry() {
    const { village, clock } = this;
    return village.opened('star') && isNight(clock.hour()) && clock.weather() === 'clear' && (village.save.today.wishes ?? 0) < 6 && !this.seek;
  }

  private wish() {
    const { star } = this.drifters;
    if (!star || star.wished || this.actions.busy || !this.village.wish()) return;
    star.wished = true;
    const found = [{ item: 'stardrop', amount: 1 }];
    this.doJob('wish', this.player.x, this.player.z, { hit: () => found, done: () => this.got(found, 'catch') });
  }

  private unwrap() {
    const inside = this.village.unwrap();
    if ('item' in inside) this.got([{ item: inside.item, amount: 1 }], 'catch');
    else { this.audio.play('coin'); this.cheer(1.2); this.ui.toast(`${inside.gems} gems were inside`, undefined, true); }
    this.refreshSky();
  }

  private dig(item: Placed) {
    const at = this.middle(item);
    let found: ReturnType<Village['dig']> = 0;
    this.doJob('dig', at.x, at.z, {
      placed: item,
      hit: () => {
        found = this.village.dig(item);
        this.deed('dig');
        if (typeof found !== 'number') return [found];
        this.audio.play('coin');
        this.bits.burst('shine', at.x, 0.4, at.z, 16, 1.2);
      },
      done: () => {
        if (typeof found !== 'number') { this.got([found], 'catch'); return; }
        this.cheer();
        this.ui.toast(`A buried purse: ${found} gems`, undefined, true);
        this.refreshSky();
      },
    });
  }

  private openBottle(item: Placed) {
    const at = this.middle(item);
    this.doJob('pluck', at.x, at.z, {
      placed: item,
      hit: () => { this.audio.play('pick'); this.ui.letter = this.village.openBottle(item); this.deed('shell'); },
      done: () => this.ui.open('letter'),
    });
  }

  private showNews() {
    this.village.save.today.read = true;
    this.ui.open('news');
  }

  private async copyMoves(character: Miniteen): Promise<boolean | null> {
    for (const length of [3, 4, 5]) {
      const moves = Array.from({ length }, () => pick(MOVES));
      if (!await this.ui.demonstrate(character, moves.map(([pose]) => pose))) return null;
      for (const [i, [pose, , act]] of moves.entries()) {
        const choice = await this.ui.say(character, `Move ${i + 1} of ${length}?`, MOVES.map(([, name]) => name), 'idle');
        if (!MOVES[choice]) return false;
        this.emote = { act: MOVES[choice][2], until: this.time + 1, joined: true };
        if (MOVES[choice][0] !== pose) return false;
        this.audio.play(act === 'sad' ? 'lift' : 'pick');
      }
      this.audio.play('star');
    }
    return true;
  }

  private hidersFor(starter: Neighbour) {
    return [starter, ...this.neighbours.list.filter((n) => n !== starter && !n.inside && !n.asleep && !n.held).sort((a, b) => Math.hypot(a.x - this.player.x, a.z - this.player.z) - Math.hypot(b.x - this.player.x, b.z - this.player.z))].slice(0, 3);
  }

  private hidingPlaces() {
    const { village, player } = this;
    const spots = village.placed('island').filter((item) => item.kind === 'pine' || item.kind.startsWith('tree')).map((item) => ({ x: item.x + 0.5, z: item.z - 0.6 })).filter(({ x, z }) => {
      const away = Math.hypot(x - player.x, z - player.z);
      return away > 7 && away < 24 && !village.blocked('island', x, z) && village.connected('island', player.x, player.z, x, z);
    });
    const chosen: { x: number; z: number }[] = [];
    while (spots.length && chosen.length < 3) {
      const [spot] = spots.splice(Math.floor(Math.random() * spots.length), 1);
      if (chosen.every((other) => Math.hypot(other.x - spot.x, other.z - spot.z) > 5)) chosen.push(spot);
    }
    return chosen;
  }

  private async startSeek(starter: Neighbour) {
    const hiders = this.hidersFor(starter);
    const spots = this.hidingPlaces();
    if (this.mode !== 'play' || this.place !== 'island' || hiders.length < 3 || spots.length < 3) { this.ui.toast('There\'s nowhere good to hide around here. Try near more trees.'); return; }
    this.busy = true;
    this.emote = { act: 'rest', until: this.time + 2.4, joined: true };
    await this.ui.blink(() => hiders.forEach((n, i) => n.hide(spots[i])), 'Counting to ten...');
    this.busy = false;
    this.seek = { hiders, starter: starter.character, until: this.time + SEEK_TIME, rustleAt: this.time + 4 };
    this.audio.play('bite');
    this.ui.toast('Find all three behind the trees. Listen for giggles.');
  }

  private seeking() {
    const { seek } = this;
    if (!seek) return;
    const left = seek.hiders.filter((n) => n.hiding);
    this.ui.task(`Hide and seek: ${3 - left.length} of 3 found, ${Math.max(0, Math.ceil(seek.until - this.time))}s left`);
    if (this.time > seek.rustleAt && left.length) {
      seek.rustleAt = this.time + 5;
      const near = left.sort((a, b) => Math.hypot(a.x - this.player.x, a.z - this.player.z) - Math.hypot(b.x - this.player.x, b.z - this.player.z))[0];
      near.bubble = { text: pick(HIDING.rustle), until: this.time + 2.2 };
      this.audio.play('shake');
    }
    if (left.length && this.time < seek.until) return;
    const won = !left.length;
    const { starter, hiders } = seek;
    this.endSeek();
    const gems = this.village.played(starter.id, won);
    hiders.filter((n) => n.character !== starter).forEach((n) => this.village.befriend(this.village.save.player, n.character.id, won ? 3 : 2));
    this.deed('play');
    this.audio.play(won ? 'catch' : 'pick');
    if (won) this.cheer(1.6);
    this.ui.toast(`${gems} gems for playing`, undefined, true);
    this.ui.toast(`${starter.name}: ${GAMES.seek[starter.personality][won ? 'win' : 'lose']}`);
    this.refreshSky();
    this.save();
  }

  private spot(neighbour: Neighbour) {
    neighbour.reveal();
    neighbour.answer('hop', this.time, 1.6, this.player.x);
    neighbour.bubble = { text: pick(HIDING.found), until: this.time + 4.5 };
    this.audio.play('star');
    this.cheer();
  }

  private endSeek() {
    if (!this.seek) return;
    this.seek.hiders.filter((n) => n.hiding).forEach((n) => n.reveal());
    this.seek = null;
    this.ui.task('');
  }

  private async offerDream(owner: string) {
    const character = byId.get(owner)!;
    const choice = await this.ui.say(character, 'Zzz...', ['Peek at the dream', 'Let them sleep'], 'rest');
    this.ui.hush();
    if (choice !== 0 || this.busy || this.mode !== 'play') return;
    this.endSeek();
    this.busy = true;
    const [art, own] = await Promise.all([loadArt(owner), loadArt(this.village.save.player)]);
    await this.ui.blink(() => {
      if (this.mode !== 'play') return;
      this.mode = 'dream';
      this.dream = new Dream(character, art, own);
      this.stage.scene.add(this.dream.group);
      document.getElementById('hud')!.hidden = true;
      const skip = document.getElementById('skip')!;
      skip.textContent = 'Wake up';
      skip.hidden = false;
      this.showPlace();
      this.stage.follow(DREAM_SPOT.x, DREAM_SPOT.z, 0, false);
      this.dream.update(0.01);
    }, '');
    this.busy = false;
    this.audio.play('star');
  }

  private dreaming(dt: number) {
    const { dream } = this;
    if (!dream) return;
    dream.update(dt);
    if (dream.time > DREAM_LENGTH && !this.busy) void this.wake();
  }

  private async wake() {
    const { dream, village } = this;
    if (!dream || this.busy) return;
    this.busy = true;
    await this.ui.blink(() => {
      if (this.dream !== dream) return;
      dream.dispose();
      this.dream = null;
      this.mode = 'play';
      const skip = document.getElementById('skip')!;
      skip.hidden = true;
      skip.textContent = 'Skip to the end';
      document.getElementById('hud')!.hidden = false;
      this.showPlace();
    }, '');
    this.busy = false;
    const { id } = dream.dreamer;
    if (village.dreamt(id)) void this.ui.dreamCard(dream.dreamer, DREAMS[id].title, village.save.dreams.length);
    this.audio.play('catch');
    this.ui.toast('You brought back a star piece', 'stardrop');
    this.deed('dream');
    this.save();
  }

  private forSale() {
    const owned = new Set(this.village.save.pets.map((pet) => pet.breed));
    const list = BREEDS.filter((breed) => !owned.has(breed.id));
    const start = Number(this.village.save.today.day.replaceAll('-', '')) || 0;
    return Array.from({ length: Math.min(SHOP_PETS.length, list.length) }, (_, i) => list[(start + i * 7) % list.length].id).filter((id, i, all) => all.indexOf(id) === i);
  }

  private syncPets() {
    void this.companions.sync(this.village, this.place, this.player, this.place === 'petshop' ? this.forSale() : []);
  }

  private minding() {
    const { village, ui } = this;
    if (!village.save.pets.length) return;
    const shown = ui.panel === 'pets' ? village.save.pets.filter((pet) => pet.id === ui.pets.pet) : village.save.pets;
    const before = shown.map(outlook);
    const slept = shown.map((pet) => pet.asleep);
    village.tendPets();
    if (!ui.panel) return;
    ui.refreshNeeds();
    if (shown.some((pet, i) => pet.asleep !== slept[i])) ui.pets.words = '';
    this.woken ||= shown.some((pet, i) => outlook(pet) !== before[i]);
    if (!this.woken || ui.naming) return;
    this.woken = false;
    if (['pets', 'cabinet', 'result', 'petshop'].includes(ui.panel)) ui.draw();
  }

  private careFor(pet: Pet | null) {
    const { ui, village } = this;
    if (ui.talking || this.busy || this.actions.busy || this.visiting || this.mode !== 'play') return;
    village.tendPets();
    ui.pets.pet = pet?.id ?? ui.pets.pet ?? village.save.out;
    ui.pets.words = '';
    ui.open('pets');
  }

  private adopt(breed: string) {
    const { village, ui, audio } = this;
    const pet = village.adopt(breed, document.querySelector<HTMLInputElement>('#newpet')?.value);
    if (!pet) { audio.play('error'); return; }
    audio.play('catch');
    ui.petButton();
    ui.pets.pet = pet.id;
    ui.pets.words = `${pet.name} is home with you.`;
    ui.close();
    this.syncPets();
    this.refreshSky();
    this.cheer(1.6);
    ui.open('pets');
    this.save();
  }

  private feedPet(item: string) {
    const { village, ui, audio } = this;
    const pet = village.pet(ui.pets.pet);
    if (!pet) return;
    const result = village.feedPet(pet.id, item);
    const food = ITEMS[item].name.toLowerCase();
    ui.pets.words = result === 'loved' ? `${pet.name} loves ${food}!` : result === 'eaten' ? `${pet.name} ate the ${food}.` : result === 'full' ? `${pet.name} is full.` : '';
    if (result === 'loved' || result === 'eaten') {
      audio.play(result === 'loved' ? 'star' : 'munch');
      const spot = this.companions.react(pet.id, result === 'loved' ? 'hop' : 'talk');
      if (spot && result === 'loved') this.bits.burst('party', spot.x, 1.1, spot.z, 12, 0.9);
    } else audio.play('error');
    ui.draw();
  }

  private cuddlePet(id: number) {
    const { village, ui, audio } = this;
    const pet = village.pet(id);
    if (!pet) return;
    village.tendPets();
    const pleased = this.companions.cuddle(pet, this.clock.now());
    audio.play(pleased ? 'chirp' : 'pick');
    ui.pets.words = pleased ? `${pet.name} snuggles right up to you.` : `${pet.name} is still glowing from the last cuddle.`;
    ui.draw();
  }

  private napPet(id: number) {
    const { village, ui, audio } = this;
    const pet = village.pet(id);
    if (!pet) return;
    village.tendPets();
    pet.asleep = !pet.asleep && pet.energy < 100;
    audio.play(pet.asleep ? 'close' : 'chirp');
    ui.pets.words = '';
    ui.draw();
  }

  private walkPet(id: number) {
    const { village, ui, audio } = this;
    const pet = village.pet(id);
    if (!pet) return;
    const joins = village.save.out !== id;
    village.save.out = joins ? id : null;
    if (joins) pet.asleep = false;
    audio.play('chirp');
    ui.pets.words = joins ? `${pet.name} is coming with you.` : `${pet.name} is waiting in your house.`;
    this.companions.clear();
    this.syncPets();
    this.online?.visits.dress();
    ui.draw();
  }

  private namePet(name: string) {
    const pet = this.village.pet(this.ui.pets.pet);
    if (!pet) return;
    pet.name = tidyName(name, breedOf.get(pet.breed)!.name);
    this.ui.pets.words = '';
    this.ui.renamed(pet);
    this.save();
  }

  private newDay() {
    if (!this.village.startDay()) return;
    this.neighbours.list.forEach((n) => n.halt());
    this.redraw('island');
  }

  private inviteBumpers() {
    const { residents, player, pets } = this.village.save;
    const mix = <T>(list: T[]) => [...list].sort(() => Math.random() - 0.5);
    const cast = mix(residents.length ? residents : MINITEEN.map(({ id }) => id).filter((id) => id !== player)).slice(0, 7);
    const strays = BREEDS.map(({ id }) => id).filter((id) => !pets.some((pet) => pet.breed === id));
    const visitors = mix(strays).slice(0, 7 - cast.length);
    this.bumpers = { cast, visitors };
    cast.forEach((id) => void loadArt(id));
    visitors.forEach((id) => void petArt(id));
  }

  private openCabinet(cabinet: CabinetName) {
    const { ui, village } = this;
    this.newDay();
    village.tendPets();
    if (cabinet === 'bump') this.inviteBumpers();
    ui.pets.cabinet = cabinet;
    ui.pets.pet = village.pet(ui.pets.pet)?.id ?? village.save.out;
    ui.pets.result = null;
    ui.open('cabinet');
  }

  private async startCabinet() {
    const { ui, village } = this;
    const { cabinet, level } = ui.pets;
    const pet = village.pet(ui.pets.pet);
    if (!pet || this.busy || this.mode !== 'play' || this.place !== 'arcade') return;
    this.busy = true;
    if (cabinet === 'bump' && !this.bumpers.cast.length) this.inviteBumpers();
    const { cast, visitors } = cabinet === 'bump' ? this.bumpers : { cast: [], visitors: [] };
    ui.close();
    const slow = window.setTimeout(() => ui.toast('Getting ready...'), 600);
    const pictures = Promise.all([petArt(pet.breed), ...cast.map((id) => loadArt(id)), ...visitors.map((id) => petArt(id))]).catch(() => null);
    const loaded = await Promise.race([pictures, new Promise<null>((resolve) => { window.setTimeout(() => resolve(null), READY_WITHIN); })]);
    window.clearTimeout(slow);
    const rules = CABINETS[cabinet].rules[level];
    if (!loaded || this.mode !== 'play' || !village.petPlays(pet.id, rules.cost, 0)) {
      this.busy = false;
      if (!loaded) ui.toast('Still loading the players. Try again in a moment.');
      return;
    }
    const [art, ...faces] = loaded;
    this.match = { cabinet, level, pet: pet.id };
    await ui.blink(() => {
      if (this.mode !== 'play') return;
      const tools = { play: (effect: Effect) => this.audio.play(effect), burst: this.bits.burst.bind(this.bits), buzz: (length: number, strength?: number) => { if (!CALM) this.input.buzz(length, strength); }, calm: CALM };
      const player = { name: pet.name, art };
      this.booth = cabinet === 'toss' ? new TossBooth(level, player, tools) : new BumpBooth(level, player, { name: byId.get(cast[0])!.name, art: faces[0] }, faces.map((face, i) => ({ art: face, pet: i >= cast.length })).slice(1).sort(() => Math.random() - 0.5), tools);
      this.mode = 'cabinet';
      this.stage.scene.add(this.booth.group);
      this.stage.view = this.booth.view;
      this.input.hold((phase, x, y) => { if (!this.busy) this.booth?.drag(phase, x, y); });
      document.getElementById('hud')!.hidden = true;
      this.showPlace();
      this.stage.pitch = this.booth.view.pitch;
      this.stage.distance = 1;
      this.stage.follow(DREAM_SPOT.x, DREAM_SPOT.z, 0, false);
      this.booth.update(0.01, this.input.device);
      ui.board(this.booth.board());
    }, '');
    this.busy = false;
  }

  private playing(dt: number) {
    const { booth, input } = this;
    if (!booth) return;
    if (!this.busy) booth.steer(input.x, input.z, dt);
    booth.update(dt, input.device);
    this.ui.board(booth.board());
    if (booth.outcome && !this.busy) void this.finishBooth(booth.outcome);
  }

  private endBooth() {
    if (!this.booth) return;
    this.booth.dispose();
    this.booth = null;
    this.stage.view = null;
    this.input.hold(null);
    this.ui.board(null);
    if (this.mode === 'cabinet') this.mode = 'play';
    document.getElementById('hud')!.hidden = false;
  }

  private quitBooth() {
    const decided = this.booth?.decided;
    if (decided) void this.finishBooth(decided);
    else void this.leaveBooth();
  }

  private async leaveBooth() {
    if (!this.booth || this.busy) return;
    this.busy = true;
    await this.ui.blink(() => {
      this.endBooth();
      this.showPlace();
    }, '');
    this.busy = false;
    this.save();
  }

  private async finishBooth({ won, score }: { won: boolean; score: number }) {
    const { ui, village, match } = this;
    if (!match || !this.booth || this.busy) return;
    this.match = null;
    const { cabinet, level } = match;
    await this.leaveBooth();
    const pet = village.pet(match.pet);
    if (!pet || village !== this.village || this.mode !== 'play') return;
    this.newDay();
    Object.assign(ui.pets, match);
    const rules = CABINETS[cabinet].rules[level];
    pet.joy = Math.min(100, pet.joy + rules.joy);
    const best = village.record(`${cabinet}-${level}`, score);
    const gems = village.earn('cabinets', won ? rules.win : rules.lose);
    ui.pets.result = { won, score, gems, best };
    this.companions.react(pet.id, won ? 'hop' : 'wave', 2.4);
    if (gems) this.audio.play('coin');
    this.refreshSky();
    this.save();
    ui.open('result');
  }

  private openHushfall() {
    if (this.hushfall || this.busy || this.mode !== 'play') return;
    const { village } = this;
    this.save();
    this.audio.level(0, 0);
    this.jukebox.volume(0);
    this.hushfall = new HushfallScreen({
      hero: village.save.player,
      finish: (result) => {
        this.newDay();
        const gems = village.earn('hushfall', hushfallPay(result));
        village.record('hushfall', result.cleared);
        this.save();
        if (gems) return `${gems} gems for your island. ${village.left('hushfall')} left to win today.`;
        return result.cleared ? 'You have won all of today\'s island gems. Come back tomorrow for more.' : 'Clear a stage to win gems for your island.';
      },
      leave: () => this.closeHushfall(),
    });
  }

  private closeHushfall() {
    if (!this.hushfall) return;
    this.hushfall.dispose();
    this.hushfall = null;
    this.input.ignoreHeldButtons();
    const { music, sound } = this.village.save.settings;
    this.audio.level(music, sound);
    this.jukebox.volume(music);
    this.refreshSky();
    window.focus();
  }

  private crafted(item: string) {
    const { player } = this;
    const bench = this.village.placed(this.place).find((one) => ITEMS[one.kind]?.use === 'craft' && Math.hypot(one.x + 1 - player.x, one.z + 0.5 - player.z) < 6);
    const at = bench ? this.middle(bench) : { x: player.x + player.dx, z: player.z };
    this.ui.close();
    this.deed('craft');
    this.doJob('craft', at.x, at.z, { placed: bench, done: () => {
      const made = ITEMS[item];
      this.audio.play('craft');
      this.cheer(1.4);
      this.trophy = { prop: new Prop(made.model, made.color), until: this.time + 1.5 };
      this.stage.scene.add(this.trophy.prop.group);
      this.ui.toast(`Made: ${made.name}`, item);
      const { x, z } = player;
      window.setTimeout(() => { if (this.mode === 'play' && !this.busy && !this.actions.busy && !this.ui.panel && !this.ui.talking && player.x === x && player.z === z) this.ui.open('craft'); }, 1500);
    } });
  }

  private savePoster() {
    const canvas = document.getElementById('poster') as HTMLCanvasElement | null;
    if (!canvas) return;
    canvas.toBlob((picture) => { if (picture) keepFile(`carat-cove-concert-${this.clock.day()}.png`, picture); }, 'image/png');
  }

  private async welcome(id: string) {
    const character = byId.get(id)!;
    const neighbour = this.neighbours.list.find((n) => n.character.id === id);
    if (neighbour) { neighbour.inside = false; Object.assign(neighbour, neighbour.door(this.village)); neighbour.held = true; neighbour.figure?.show(true); }
    await this.ui.say(character, pick(speech(character, 'movein')), ['Welcome home'], 'happy');
    this.ui.hush();
    if (neighbour) neighbour.held = false;
  }

  private placeBubbles() {
    let used = 0;
    if (this.place === 'island' && this.mode !== 'title' && this.mode !== 'concert') for (const n of this.neighbours.list) {
      if (used >= this.bubbles.length || n.inside || (n.held && !n.hiding)) continue;
      if (this.visiting && !(n.bubble && n.bubble.until > this.time)) continue;
      const mood = this.village.save.squabble?.pair.includes(n.character.id);
      const { requests, today } = this.village.save;
      const mine = requests[n.character.id];
      const close = Math.hypot(n.x - this.player.x, n.z - this.player.z) < 9;
      const ready = close && (Object.values(requests).some((one) => one.accepted && one.to === n.character.id) || Boolean(mine?.accepted && mine.kind === 'bring' && this.village.count(mine.item) >= mine.count));
      const talkative = close && !n.hiding && !mine?.accepted && !today.asked.includes(n.character.id);
      const shown = n.bubble && n.bubble.until > this.time ? n.bubble : null;
      const model = shown?.model;
      if (!shown && (n.hiding || (!mood && !talkative && !ready))) continue;
      this.stage.toScreen(n.x, 2.5, n.z, at);
      if (at.x < -60 || at.x > window.innerWidth + 60 || at.y < -60 || at.y > window.innerHeight + 60) continue;
      const element = this.bubbles[used++];
      const key = shown?.text ?? model ?? (mood ? '!' : ready ? '✓' : '?');
      if (element.dataset.key !== key) {
        element.dataset.key = key;
        element.classList.toggle('ask', !shown);
        element.classList.toggle('done', !shown && key === '✓');
        element.classList.toggle('shout', Boolean(shown?.text));
        element.innerHTML = model ? `<img src="${this.thumbs.get(model, model === 'fruit' ? 0xff9a2e : 0xffffff)}" alt="">` : safe(key);
      }
      element.style.transform = `translate(${(at.x + 12).toFixed(1)}px, ${(at.y - 40).toFixed(1)}px)`;
      element.hidden = false;
    }
    if (this.mode === 'play' && !this.staged) for (const { x, y, z, text, model } of this.companions.thoughts()) {
      if (used >= this.bubbles.length) break;
      this.stage.toScreen(x, y, z, at);
      if (at.x < -60 || at.x > window.innerWidth + 60 || at.y < -60 || at.y > window.innerHeight + 60) continue;
      const element = this.bubbles[used++];
      const key = `pet-${model ?? text}`;
      if (element.dataset.key !== key) {
        element.dataset.key = key;
        element.classList.remove('ask', 'done');
        element.classList.toggle('shout', !model);
        element.innerHTML = model ? `<img src="${this.thumbs.get(model)}" alt="">` : safe(text);
      }
      element.style.transform = `translate(${(at.x + 8).toFixed(1)}px, ${(at.y - 36).toFixed(1)}px)`;
      element.hidden = false;
    }
    for (let i = used; i < this.bubbles.length; i++) if (!this.bubbles[i].hidden) this.bubbles[i].hidden = true;
  }

  private button(button: Button) {
    if (this.hushfall) { if (button === 'back' && !this.hushfall.started) this.closeHushfall(); return; }
    const step = STEPS[button];
    if (step) {
      if (this.mode === 'decorate' && !this.ui.panel && (this.decor.item || this.decor.brush !== null)) this.nudge(...step);
      else this.ui.move(...step);
      return;
    }
    if (this.mode === 'title') { if (button === 'use') this.ui.press(); return; }
    if (this.busy) return;
    if (this.actions.busy && !this.ui.panel) return;
    if (button === 'back' && this.ui.emoting) { this.ui.emotes(false); return; }
    if (button === 'use') {
      if (this.ui.panel || this.ui.emoting) { this.ui.press(); return; }
      if (this.ui.use()) return;
      if (this.booth) this.booth.press();
      else if (this.mode === 'fishing') this.pull();
      else if (this.mode === 'decorate') { if (this.decor.item || this.decor.brush !== null) this.confirmPlace(); else this.ui.press(); }
      else if (this.seat) this.stand();
      else if (this.mode === 'play') this.target?.run();
    } else if (button === 'back') {
      if (this.ui.panel) this.closePanel();
      else if (this.ui.talking) this.ui.choose(99);
      else if (this.mode === 'decorate') { if (this.decor.item || this.decor.brush !== null) this.dropHeld(); else this.stopDecorating(); }
      else if (this.mode === 'fishing') this.land();
      else if (['concert', 'dream', 'cabinet'].includes(this.mode)) this.act('skip', '');
      else if (this.mode === 'play') this.ui.open('settings');
    } else if (this.ui.talking || this.giftAnswer || this.ui.panel === 'movein' || this.mode === 'fishing' || ['concert', 'dream', 'cabinet'].includes(this.mode)) return;
    else if (this.visiting && !['emotes', 'visit'].includes(button)) return;
    else if (this.mode === 'decorate' && this.decor.item && !this.ui.panel && button === 'pockets') this.stow();
    else if (this.mode === 'decorate' && this.decor.item && !this.ui.panel && button === 'craft') this.nextPaint();
    else if (button === 'turn') this.rotate();
    else if (button === 'emotes') { if (!this.ui.panel && this.mode === 'play') this.ui.emotes(); }
    else if (button === 'decorate') this.act('decorate', '');
    else if (button === 'craft') {
      const near = this.village.placed(this.place).some((item) => item.kind === 'workbench' && Math.hypot(item.x - this.player.x, item.z - this.player.z) < 5);
      if (near) this.ui.open('craft');
      else this.ui.toast('You need a workbench. There\'s one by the shop.', 'workbench');
    } else if (this.ui.panel === button) this.closePanel();
    else if (button === 'pets') { if (this.village.save.pets.length && this.mode === 'play') this.careFor(null); }
    else if (button === 'visit') { if (this.connect && this.mode === 'play') this.ui.open('visit'); }
    else if (button === 'pockets' || button === 'journal' || button === 'songs') this.ui.open(button);
  }

  private closePanel() {
    this.online?.stopNaming();
    this.ui.close();
    if (this.giftAnswer) {
      const answer = this.giftAnswer;
      this.giftAnswer = null;
      answer(null);
    }
    this.save();
  }

  act(action: string, value: string) {
    const { village, ui, audio } = this;
    if (this.giftAnswer && ['open', 'decorate', 'emotes', 'use'].includes(action)) return;
    if (this.visiting && (!GUEST_ACTS.includes(action) || (action === 'open' && !['visit', 'settings'].includes(value)))) return;
    if (action === 'close') this.closePanel();
    else if (action === 'visit') {
      const typed = document.querySelector<HTMLInputElement>('.codeform input')?.value ?? '';
      if (value === 'join') this.code = typed;
      void this.goOnline((online) => online.visitAct(value, typed));
    } else if (action === 'cloud') void this.goOnline((online) => online.cloudAct(value));
    else if (action === 'phrase') { ui.emotes(false); this.online?.visits.say(value); }
    else if (action === 'use') this.button('use');
    else if (action === 'open') { if (!ui.talking && !this.busy && !this.actions.busy && this.mode === 'play') { if (value === 'pets') this.careFor(null); else ui.open(value as PanelName); } }
    else if (action === 'buy') {
      if (village.buy(value)) { audio.play('coin'); ui.toast(`Bought: ${ITEMS[value].name}`, value); } else audio.play('error');
      ui.draw();
      this.refreshSky();
    } else if (action === 'sell') { if (village.sell(value, 1)) { audio.play('coin'); this.deed('sell'); } ui.draw(); this.refreshSky(); }
    else if (action === 'sellfinds') {
      let earned = 0;
      for (const id of Object.keys(village.save.pockets)) if (['fish', 'bug'].includes(ITEMS[id].kind) || ['shell', 'conch', 'starfish', 'crab'].includes(ITEMS[id].model)) earned += village.sell(id, village.count(id));
      audio.play(earned ? 'coin' : 'error');
      if (earned) this.deed('sell');
      ui.toast(earned ? `Sold for ${earned} gems` : 'You have no fish, bugs or shells to sell.');
      ui.draw();
      this.refreshSky();
    } else if (action === 'craft') { if (village.craft(value)) this.crafted(value); else ui.draw(); }
    else if (action === 'pocket') this.usePocket(ITEMS[value]);
    else if (action === 'gift') {
      const answer = this.giftAnswer;
      this.giftAnswer = null;
      ui.close();
      answer?.(value);
    } else if (action === 'decorate') { if (this.mode === 'decorate') this.stopDecorating(); else this.startDecorating(); }
    else if (action === 'hold') this.hold(value);
    else if (action === 'brush') this.takeBrush(Number(value));
    else if (action === 'rotate') this.rotate();
    else if (action === 'confirm') this.confirmPlace();
    else if (action === 'stow') this.stow();
    else if (action === 'drop') this.dropHeld();
    else if (action === 'movein') this.finishMoveIn(value);
    else if (action === 'switch') void this.switchTo(value);
    else if (action === 'song') void this.jukebox.play(this.jukebox.songs[Number(value)]);
    else if (action === 'songstop') this.jukebox.stop();
    else if (action === 'emote') { ui.emotes(false); this.express(value); }
    else if (action === 'emotes') ui.emotes();
    else if (action === 'poster') this.savePoster();
    else if (action === 'skip') { if (this.booth) this.quitBooth(); else if (this.dream) void this.wake(); else if (this.show) this.show.skipped = true; }
    else if (action === 'grab') this.grabNearby();
    else if (action === 'paint') this.repaint(Number(value));
    else if (action === 'set') this.setting(value);
    else if (action === 'export') this.exportSave();
    else if (action === 'reset') void this.reset();
    else if (action === 'mapfaces') void this.mapFaces();
    else if (action === 'choose') { ui.pets.choosing = value || null; ui.draw(); }
    else if (action === 'adopt') this.adopt(value);
    else if (action === 'checkup') {
      const pet = village.pet(Number(value));
      if (village.checkPet(Number(value))) { audio.play('star'); this.companions.react(pet!.id, 'hop'); ui.toast(`${pet!.name} feels great`, undefined, true); } else audio.play('error');
      ui.draw();
      this.refreshSky();
    } else if (action === 'pet') { ui.pets.pet = Number(value); ui.pets.words = ''; ui.draw(); }
    else if (action === 'feed') this.feedPet(value);
    else if (action === 'cuddle') this.cuddlePet(Number(value));
    else if (action === 'nap') this.napPet(Number(value));
    else if (action === 'follow') this.walkPet(Number(value));
    else if (action === 'level') { if (LEVELS.includes(value as Level)) ui.pets.level = value as Level; ui.draw(); }
    else if (action === 'cabinet') this.openCabinet(value as CabinetName);
    else if (action === 'playcabinet') void this.startCabinet();
  }

  private async mapFaces() {
    const canvas = document.getElementById('map') as HTMLCanvasElement | null;
    const everyone = [...this.neighbours.list.filter((n) => !n.inside).map((n) => ({ id: n.character.id, x: n.x, z: n.z })), ...(this.place === 'island' ? [{ id: this.village.save.player, x: this.player.x, z: this.player.z }] : [])];
    for (const { id, x, z } of everyone) {
      const face = document.createElement('canvas');
      face.width = face.height = 120;
      drawPortrait(face, await loadArt(id));
      const context = canvas?.getContext('2d');
      if (!context) return;
      const mine = id === this.village.save.player;
      context.fillStyle = mine ? '#f2788f' : '#fffaf6';
      context.beginPath();
      context.arc(x * 5, z * 5 - 12, 25, 0, 7);
      context.fill();
      context.drawImage(face, x * 5 - 24, z * 5 - 37, 48, 48);
    }
  }

  private usePocket(item: Item) {
    if (item.kind === 'petfood') {
      if (this.village.save.pets.length) this.careFor(null);
      else this.ui.toast('This is for pets. The pet shop is on your map.', item.id);
    } else if (item.kind === 'seed') {
      this.ui.close();
      if (this.place !== 'island') { this.ui.toast('Seeds need open grass outside.'); return; }
      const { player } = this;
      const tries = [[player.x + player.dx, player.z + player.dz], [player.x, player.z], [player.x + 1, player.z], [player.x - 1, player.z], [player.x, player.z + 1], [player.x, player.z - 1]];
      const planted = tries.some(([x, z]) => this.village.plant(item.id, Math.floor(x), Math.floor(z)));
      if (planted) { this.deed('plant'); this.doJob('plant', player.x + player.dx * 0.7, player.z + player.dz * 0.7, {}); this.ui.toast('Planted. Water it to help it grow faster.', item.id); }
      else { this.audio.play('error'); this.ui.toast('Stand on open grass to plant.'); }
    } else if (['furniture', 'home', 'flower'].includes(item.kind)) {
      this.ui.close();
      this.startDecorating();
      if (this.mode === 'decorate') this.hold(item.id);
    }
  }

  private startDecorating() {
    if (this.mode !== 'play' || this.ui.talking || this.actions.busy) return;
    const open = publicRoom(this.place);
    if (open) { this.ui.toast(`You can't move things around in ${open[1].name}.`); return; }
    if (this.place !== 'island' && this.place !== 'house') { this.ui.toast(`This is ${byId.get(this.place)!.name}'s room. Give them furniture as a gift instead.`); return; }
    this.ui.close();
    this.ui.emotes(false);
    this.endSeek();
    this.stand();
    this.path = [];
    this.then = null;
    this.mode = 'decorate';
    this.decor = { item: null, from: null, turn: 0, x: Math.floor(this.player.x + this.player.dx * 2), z: Math.floor(this.player.z + this.player.dz * 2), brush: null, ok: false, why: '', color: null };
    this.terrain.ground.uniforms.uGrid.value = 1;
    document.getElementById('tools')!.hidden = true;
    this.drawDecor();
  }

  private stopDecorating() {
    this.dropHeld();
    this.mode = 'play';
    this.terrain.ground.uniforms.uGrid.value = 0;
    document.getElementById('tools')!.hidden = false;
    document.getElementById('decorbar')!.hidden = true;
    this.save();
  }

  private hold(item: string, from: Placed | null = null) {
    this.dropHeld();
    this.decor.item = item;
    this.decor.from = from;
    this.decor.turn = from?.turn ?? 0;
    this.decor.color = from?.color ?? null;
    if (from) { this.decor.x = from.x; this.decor.z = from.z; }
    const shape = shapeOf(item);
    this.ghost = new Prop(shape.model, from?.color ?? shape.color ?? 0xffffff);
    this.stage.scene.add(this.ghost.group);
    this.audio.play('lift');
    this.moveGhost();
    this.drawDecor();
  }

  private dropHeld() {
    const { from } = this.decor;
    if (from) {
      this.village.placed(this.place).push(from);
      this.village.changed(this.place);
    }
    this.ghost?.dispose();
    this.ghost = null;
    Object.assign(this.decor, { item: null, from: null, brush: null, color: null });
    if (this.mode === 'decorate') this.drawDecor();
  }

  private takeBrush(kind: number) {
    this.dropHeld();
    this.decor.brush = kind;
    this.ghost = new Prop('tile', [0xff8a94, 0xe2b98a, 0xf7cac9, 0xdfe8ff][kind]);
    this.stage.scene.add(this.ghost.group);
    this.moveGhost();
    this.drawDecor();
  }

  private moveGhost() {
    const { decor, ghost } = this;
    if (ghost && decor.brush !== null) ghost.set(decor.x + 0.5, 0.04, decor.z + 0.5);
    if (!decor.item || !ghost) return;
    const [w, d] = footprint(decor.item, decor.turn);
    decor.why = this.village.canPlace(this.place, decor.item, decor.x, decor.z, decor.turn) ?? '';
    decor.ok = !decor.why;
    ghost.set(decor.x + w / 2, 0.12, decor.z + d / 2, [0, -Math.PI / 2, Math.PI, Math.PI / 2][decor.turn], decor.ok ? 1 : 0.94);
    ghost.paint(decor.ok ? decor.color ?? shapeOf(decor.item).color ?? 0xffffff : 0xff5a6e);
    const note = document.querySelector('#decorbar .note');
    if (note) note.textContent = decor.why || `${this.nameOf(decor.item)}: tap a spot, then place it`;
  }

  private nameOf(kind: string) {
    return ITEMS[kind]?.name ?? ({ house: 'Your house', shop: 'The shop', petshop: 'The pet shop', arcadehall: 'The arcade', home: 'Home', rock: 'Rock', bush: 'Bush', pine: 'Pine' } as Record<string, string>)[kind] ?? 'Tree';
  }

  private nudge(dx: number, dz: number) {
    const { decor, player } = this;
    decor.x = clamp(decor.x + dx, Math.floor(player.x) - 11, Math.floor(player.x) + 11);
    decor.z = clamp(decor.z + dz, Math.floor(player.z) - 7, Math.floor(player.z) + 7);
    this.audio.play('step');
    this.moveGhost();
  }

  private take(item: Placed) {
    const { village, place } = this;
    village.remove(place, item);
    this.neighbours.list.forEach((n) => { if (n.uses(item)) n.halt(); });
    this.hold(item.kind, item);
  }

  private canTake(item: Placed) {
    return !shapeOf(item.kind).fixed && !['seed', 'forage', 'material'].includes(ITEMS[item.kind]?.kind);
  }

  private grabNearby() {
    const { player, village, place } = this;
    const px = player.x + player.dx;
    const pz = player.z + player.dz;
    let nearest: Placed | null = null;
    let away = 3;
    for (const item of village.placed(place)) {
      if (!this.canTake(item)) continue;
      const [w, d] = footprint(item.kind, item.turn);
      const reach = Math.hypot(clamp(px, item.x, item.x + w) - px, clamp(pz, item.z, item.z + d) - pz) + (shapeOf(item.kind).flat ? 0.5 : 0);
      if (reach < away) { away = reach; nearest = item; }
    }
    if (nearest) this.take(nearest);
    else this.ui.toast('Nothing close enough to move. Walk up to it first.');
  }

  private repaint(color: number) {
    const { decor } = this;
    if (!decor.item) return;
    decor.color = color;
    this.audio.play('pick');
    this.moveGhost();
    this.drawDecor();
  }

  private paintChoices() {
    const { item } = this.decor;
    const usual = item && ['furniture', undefined].includes(ITEMS[item]?.kind) && !item.startsWith('tree') ? shapeOf(item).color ?? this.decor.from?.color : undefined;
    return usual === undefined ? [] : [...new Set([usual, ...Object.keys(PAINTS).map(Number)])];
  }

  private nextPaint() {
    const choices = this.paintChoices();
    if (!choices.length) { this.ui.toast('This one can\'t be painted.'); return; }
    this.repaint(choices[(choices.indexOf(this.decor.color ?? choices[0]) + 1) % choices.length]);
  }

  private paintPrice() {
    const { decor } = this;
    if (!decor.item) return 0;
    const usual = shapeOf(decor.item).color ?? null;
    return (decor.color ?? usual) === (decor.from?.color ?? usual) ? 0 : PAINT_PRICE;
  }

  private aim(clientX: number, clientY: number, held = false) {
    const { decor } = this;
    if (!decor.item && decor.brush === null) return;
    const ground = this.stage.groundAt(clientX, clientY);
    const [w, d] = decor.item ? footprint(decor.item, decor.turn) : [1, 1];
    const x = Math.floor(ground.x - (w - 1) / 2);
    const z = Math.floor(ground.z - (d - 1) / 2);
    if (x === decor.x && z === decor.z) {
      if (held && decor.brush !== null) this.paintPath();
      return;
    }
    decor.x = x;
    decor.z = z;
    this.moveGhost();
    if (held && decor.brush !== null) this.paintPath();
  }

  private rotate() {
    const { decor } = this;
    if (this.mode !== 'decorate' || !decor.item) return;
    if ([...BUILDINGS, 'homekit', 'stage'].includes(decor.item)) { this.ui.toast('Buildings always face the front.'); return; }
    decor.turn = (decor.turn + 1) % 4;
    this.audio.play('lift');
    this.moveGhost();
  }

  private confirmPlace() {
    const { decor, village, place } = this;
    if (this.mode !== 'decorate') return;
    if (decor.brush !== null) { this.paintPath(); return; }
    if (!decor.item) return;
    this.moveGhost();
    if (!decor.ok) { this.audio.play('error'); this.ui.toast(decor.why); return; }
    if (decor.item === 'homekit') { this.ui.open('movein'); return; }
    const { item, from, x, z, turn } = decor;
    const loose = village.underneath(place, item, x, z, turn);
    const price = this.paintPrice();
    if (price > village.save.gems) { this.audio.play('error'); this.ui.toast(`You need ${price} gems to paint this.`); return; }
    const color = decor.color ?? shapeOf(item).color;
    if (from || village.count(item)) village.save.gems -= price;
    if (from) {
      this.pocketLoose(loose);
      village.sweep(place, { ...from, x, z, turn });
      Object.assign(from, { x, z, turn, ...(color === undefined ? {} : { color }) });
      this.dropHeld();
      this.settleIn(from);
    } else if (village.spend(item)) {
      this.pocketLoose(loose);
      this.settleIn(village.put(place, item, x, z, turn, color === undefined ? {} : { color }));
      if (place === 'island') this.deed('decorate');
      if (!village.count(item)) this.dropHeld();
    }
    this.audio.play('place');
    this.freePlayer();
    this.drawDecor();
    if (place === 'island') this.neighbours.list.forEach((n) => { if (!n.inside && village.blocked('island', n.x, n.z)) Object.assign(n, n.door(village)); });
    this.moveGhost();
  }

  private settleIn(placed: Placed) {
    const at = this.middle(placed);
    const [w] = footprint(placed.kind, placed.turn);
    this.actions.pop(placed, this.place === 'island' ? this.outdoors : this.inner);
    this.bits.burst('dust', at.x, 0.1, at.z + 0.3, 6 + w * 2, 0.8, w);
  }

  private pocketLoose(loose: Placed[]) {
    this.village.pocketAll(this.place, loose);
    this.tellPocketed(loose);
  }

  private tellPocketed(loose: Placed[]) {
    const counts = new Map<string, number>();
    for (const { kind } of loose) counts.set(kind, (counts.get(kind) ?? 0) + 1);
    if (counts.size) this.ui.toast(`Into your Pockets: ${[...counts].map(([kind, count]) => several(kind, count)).join(', ')}`, loose[0].kind);
  }

  private freePlayer() {
    const { player, village, place } = this;
    if (!village.blocked(place, player.x, player.z)) return;
    for (let r = 1; r < 9; r++) for (const [dx, dz] of [[0, r], [r, 0], [-r, 0], [0, -r], [r, r], [-r, r]]) if (!village.blocked(place, player.x + dx, player.z + dz)) {
      player.x = Math.floor(player.x + dx) + 0.5;
      player.z = Math.floor(player.z + dz) + 0.5;
      return;
    }
  }

  private paintPath() {
    const { decor, village } = this;
    if (this.place !== 'island') return;
    const key = `${decor.x},${decor.z}`;
    if (this.isWater(decor.x, decor.z) || (village.save.paths[key] ?? 0) === decor.brush) return;
    if (decor.brush) village.save.paths[key] = decor.brush;
    else delete village.save.paths[key];
    this.audio.play('step');
    this.terrain.drawPaths(village.save.paths, { x: decor.x, z: decor.z });
  }

  private stow() {
    const { decor, village } = this;
    if (!decor.item || !decor.from) { this.dropHeld(); return; }
    if (!ITEMS[decor.item] || !['furniture', 'flower'].includes(ITEMS[decor.item].kind)) { this.ui.toast('That\'s too big for your Pockets.'); return; }
    village.save.pockets[decor.item] = village.count(decor.item) + 1;
    decor.from = null;
    this.audio.play('pick');
    this.dropHeld();
  }

  private finishMoveIn(id: string) {
    const { x, z } = this.decor;
    const loose = this.village.underneath('island', 'homekit', x, z, 0);
    this.ui.close();
    if (!this.village.moveIn(id, x, z)) { this.audio.play('error'); this.ui.toast('That spot\'s taken now. Pick another one.'); return; }
    this.tellPocketed(loose);
    this.dropHeld();
    this.freePlayer();
    void this.neighbours.sync(this.village).then(() => {
      this.audio.play('star');
      this.stopDecorating();
      this.deed('home');
      void this.welcome(id);
    });
  }

  private barShare = 0;
  private called: Neighbour | null = null;

  private drawDecor() {
    const bar = document.getElementById('decorbar')!;
    const { decor, village } = this;
    bar.hidden = this.mode !== 'decorate';
    const outside = this.place === 'island';
    const list = Object.keys(village.save.pockets).map((id) => ITEMS[id]).filter((item) => item && (item.kind === 'furniture' || (outside && ['home', 'flower'].includes(item.kind))));
    const brushes = outside ? [[1, 'Dirt path'], [2, 'Brick path'], [3, 'Cloud path'], [0, 'Erase path']].map(([id, name]) => `<button data-act="brush" data-value="${id}" aria-pressed="${decor.brush === id}">${name}</button>`).join('') : '';
    const choices = this.paintChoices();
    const shade = decor.color ?? choices[0];
    const paints = choices.length ? `<div class="paints" role="group" aria-label="Paint, ${PAINT_PRICE} gems">${choices.map((hex) => `<button data-act="paint" data-value="${hex}" aria-pressed="${hex === shade}" aria-label="${PAINTS[hex] ?? 'Original colour'}" title="${PAINTS[hex] ?? 'Original colour'}, ${PAINT_PRICE} gems" style="--paint:#${hex.toString(16).padStart(6, '0')}"></button>`).join('')}</div>` : '';
    const controls = decor.item ? `${paints}<button data-act="rotate">Turn</button>${decor.from ? '<button data-act="stow">Pocket it</button>' : ''}<button data-act="drop">Cancel</button><button class="main" data-act="confirm">Place${this.paintPrice() ? `, ${PAINT_PRICE} gems` : ''}</button>` : `<button data-act="grab">Move what's nearby</button>${brushes}<button class="main" data-act="decorate">Done</button>`;
    const note = decor.item ? decor.why || `${this.nameOf(decor.item)}: tap a spot, then place it` : decor.brush !== null ? 'Tap or drag on the ground to paint' : 'Tap anything to move it';
    bar.innerHTML = `<div class="row"><p class="note">${safe(note)}</p>${controls}</div><div class="items">${list.map((item) => `<button data-act="hold" data-value="${item.id}" title="${item.name}" aria-pressed="${decor.item === item.id && !decor.from}"><img src="${this.icon(item)}" alt="${item.name}"><b>${village.save.pockets[item.id]}</b></button>`).join('')}</div>`;
    this.measureBar();
  }

  private measureBar() {
    this.barShare = 1 - document.getElementById('decorbar')!.getBoundingClientRect().top / window.innerHeight;
  }

  private tap(clientX: number, clientY: number) {
    if (this.mode === 'title' || this.ui.panel || this.ui.talking || this.busy || this.actions.busy) return;
    if (this.mode === 'fishing') { this.pull(); return; }
    if (this.ui.emoting) this.ui.emotes(false);
    const ground = this.stage.groundAt(clientX, clientY);
    const { village, place } = this;
    if (this.mode === 'decorate') {
      const { decor } = this;
      if (decor.brush !== null) {
        decor.x = Math.floor(ground.x);
        decor.z = Math.floor(ground.z);
        this.paintPath();
      } else if (decor.item) {
        this.aim(clientX, clientY);
        if (!this.input.touch) this.confirmPlace();
      } else {
        const item = village.itemAt(place, Math.floor(ground.x), Math.floor(ground.z));
        if (item && this.canTake(item)) this.take(item);
      }
      return;
    }
    if (this.mode !== 'play') return;
    if (this.drifters.star && !this.drifters.star.wished && place === 'island') { this.wish(); return; }
    if (place === 'island') for (const n of this.neighbours.list) {
      if (n.inside || n.hiding) continue;
      this.stage.toScreen(n.x, 1.1, n.z, at);
      if (Math.hypot(at.x - clientX, (at.y - clientY) * 0.8) > window.innerHeight * 0.055) continue;
      const greet = () => { if (!n.inside && Math.hypot(n.x - this.player.x, n.z - this.player.z) < 4.5) void (this.visiting ? this.chatWith(n.character.id, n) : this.talkTo(n.character.id, n)); };
      this.walkTo(n.x + (this.player.x < n.x ? -1.5 : 1.5), n.z + 0.2, greet);
      if (this.then === greet) this.call(n);
      return;
    }
    for (const { pet, x, z } of this.companions.owned()) {
      this.stage.toScreen(x, 0.55, z, at);
      if (Math.hypot(at.x - clientX, at.y - clientY) > window.innerHeight * 0.05) continue;
      if (Math.hypot(x - this.player.x, z - this.player.z) < 4) this.careFor(pet);
      else this.walkTo(x, z, () => this.careFor(pet));
      return;
    }
    for (const one of village.placed(place)) {
      const tall = COUNTERS[one.kind];
      if (!tall) continue;
      const [w, d] = footprint(one.kind, one.turn);
      const front = one.z + d;
      this.stage.toScreen(one.x, tall, one.z + d / 2, at);
      const [left, top] = [at.x, at.y];
      this.stage.toScreen(one.x + w, 0, front, at);
      if (clientX < left || clientX > at.x || clientY < top || clientY > at.y) continue;
      const behind = front >= village.size(place)[1];
      this.walkTo(one.x + w / 2, behind ? one.z - 0.5 : front + 0.5, () => { this.player.dx = 0; this.player.dz = behind ? 1 : -1; this.findTarget()?.run(); });
      return;
    }
    const item = village.itemAt(place, Math.floor(ground.x), Math.floor(ground.z), true);
    const building = item && BUILDINGS.includes(item.kind);
    const goal = building ? doorOf(item) : ground;
    this.walkTo(goal.x, goal.z, item || (place === 'island' && this.isWater(ground.x, ground.z)) ? () => {
      const dx = (building ? item.x + footprint(item.kind, 0)[0] / 2 : ground.x) - this.player.x;
      const dz = (building ? item.z : ground.z) - this.player.z;
      const length = Math.hypot(dx, dz) || 1;
      this.player.dx = dx / length;
      this.player.dz = dz / length;
      this.findTarget()?.run();
    } : null);
  }

  private call(neighbour: Neighbour | null) {
    if (this.called) this.called.called = false;
    this.called = neighbour;
    if (neighbour) neighbour.called = true;
  }

  private walkTo(x: number, z: number, then: (() => void) | null) {
    const { village, place, player } = this;
    const [w, d] = village.size(place);
    const grid = village.solidGrid(place);
    let goal: { x: number; z: number } | null = null;
    let nearest = Infinity;
    const open = (cx: number, cz: number) => village.connected(place, player.x, player.z, cx, cz);
    if (open(x, z)) goal = { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 };
    else for (let dz = -4; dz <= 4; dz++) for (let dx = -4; dx <= 4; dx++) {
      const cx = Math.floor(x) + dx + 0.5;
      const cz = Math.floor(z) + dz + 0.5;
      const away = Math.hypot(cx - x, cz - z) + Math.hypot(cx - player.x, cz - player.z) * 0.06;
      if (away < nearest && open(cx, cz)) { nearest = away; goal = { x: cx, z: cz }; }
    }
    if (!goal) return;
    const path = findPath(grid, w, d, player.x, player.z, goal.x, goal.z);
    if (!path) return;
    this.call(null);
    this.path = path;
    this.then = then;
  }

  private async switchTo(id: string) {
    const { village } = this;
    this.endSeek();
    this.ui.close();
    this.busy = true;
    const resident = village.save.residents.includes(id);
    village.switchPlayer(id);
    await Promise.all([this.dressPlayer(), this.neighbours.sync(village)]);
    this.room.paint(byId.get(id)!.accent);
    this.cheer(1.5);
    this.audio.play('star');
    this.ui.toast(resident ? `You're ${byId.get(id)!.name} now.` : `You're ${byId.get(id)!.name} now. Your last character can move in with a home kit.`);
    this.busy = false;
    this.online?.visits.dress();
    this.save();
  }

  private setting(pair: string) {
    const cut = pair.indexOf('=');
    const key = pair.slice(0, cut);
    const value = pair.slice(cut + 1);
    if (key === 'petname') { this.namePet(value); return; }
    const { settings } = this.mine.save;
    if (key === 'music' || key === 'sound') { settings[key] = Number(value); this.audio.level(settings.music, settings.sound); this.jukebox.volume(settings.music); }
    if (key === 'quality') { settings.quality = value as Quality | 'auto'; this.stage.setQuality(settings.quality); }
    if (key === 'hemisphere' && !this.visiting) { settings.hemisphere = this.clock.hemisphere = value === 'north' ? 'north' : 'south'; this.refreshSky(); }
    if (key === 'fps') { settings.fps = value === 'true'; document.getElementById('fps')!.hidden = !settings.fps; }
  }

  private exportSave() {
    this.save();
    keepFile(`carat-cove-${this.clock.day()}.json`, new Blob([JSON.stringify(this.village.save)], { type: 'application/json' }));
  }

  private async reset() {
    this.ui.close();
    const sure = await this.ui.say(this.village.player, 'Start again with a new island? This one will be gone for good. Save it to a file first if you might want it back.', ['Keep my island', 'Start again'], 'sad');
    this.ui.hush();
    if (sure !== 1) return;
    await this.online?.visits.end();
    this.mode = 'title';
    this.keeper.forget();
    location.reload();
  }

  private drawUnseen() {
    const { scene, camera, renderer } = this.stage;
    const thread = new Thread();
    scene.add(thread.mesh);
    const unseen = [this.room.group, this.air.points, this.fireworks.points, this.halos.mesh, this.wisps.mesh, ...this.bits.group.children];
    const before = unseen.map(({ visible }) => visible);
    const culled: THREE.Object3D[] = [];
    unseen.forEach((part) => { part.visible = true; });
    scene.traverse((part) => { if (part.frustumCulled) { part.frustumCulled = false; culled.push(part); } });
    renderer.render(scene, camera);
    culled.forEach((part) => { part.frustumCulled = true; });
    unseen.forEach((part, i) => { part.visible = before[i]; });
    thread.dispose();
  }

  prewarm() {
    this.drawUnseen();
    const queue = Object.values(ITEMS);
    const models = [...Object.values(HOBBY_MODEL), 'sprout0', 'sprout1', 'sprout2', 'bobber'];
    const next = () => {
      const item = queue.pop();
      if (item) this.icon(item);
      else if (models.length) this.thumbs.get(models.pop()!);
      else return;
      later(next);
    };
    const later = window.requestIdleCallback ? (run: () => void) => window.requestIdleCallback(run, { timeout: 400 }) : (run: () => void) => window.setTimeout(run, 30);
    next();
  }
}

