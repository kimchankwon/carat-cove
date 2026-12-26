import { MINITEEN, STARTERS, byId, routineAt, speech, type Miniteen, type SpeechKind, type Stop } from './characters.ts';
import { Clock, HOUR, homeHemisphere, type Hemisphere } from './clock.ts';
import { BUILDINGS, COLLECTIBLE, ITEMS, PUBLIC, SHOP_POOL, available, draw, itemsOf, keepsake, shapeOf } from './items.ts';
import { DEPTH, PLAZA, WIDTH, buildable, groundOpen, layIsland, sandAmount } from './island.ts';
import { clamp, hashText, pick, seeded } from './math.ts';
import { CONTESTS, PRIZES, birthdaysOn, happeningsOn, type Contest } from './calendar.ts';
import { fill, one } from './nouns.ts';
import { FIRST_STEPS, OPENS, STEP_REWARD, plansFor, type Deed, type Opening, type Plan } from './plans.ts';
import { CHECK_UP, breedOf, canPlay, checkUp, feed, newPet, played, settle, tidyName, type Pet } from './pets.ts';
import { PUBLIC_ROOMS } from './rooms.ts';
import { BIRTHDAY, HEADLINES, LETTERS } from './tales.ts';
import { NOTICED, NOTICES } from './voices.ts';

const AWAY = 3 * HOUR;
const LONG_AWAY = 54 * HOUR;

export interface Placed {
  id: number;
  kind: string;
  x: number;
  z: number;
  turn: number;
  color?: number;
  owner?: string;
  planted?: number;
  watered?: boolean;
  used?: string;
}

export interface Request {
  kind: 'bring' | 'deliver';
  item: string;
  count: number;
  to?: string;
  carried?: boolean;
  gems: number;
  reward: string;
  accepted: boolean;
}

export interface Mood {
  feel: 'happy' | 'sad';
  until: number;
}

export interface Settings {
  hemisphere: Hemisphere;
  music: number;
  sound: number;
  quality: 'auto' | 'high' | 'medium' | 'low';
  fps: boolean;
}

export interface Save {
  version: 1;
  player: string;
  lastSeen: number;
  gems: number;
  pockets: Record<string, number>;
  places: Record<string, Placed[]>;
  paths: Record<string, number>;
  residents: string[];
  friendship: Record<string, number>;
  moods: Record<string, Mood>;
  squabble: { pair: [string, string]; over: string } | null;
  requests: Record<string, Request>;
  today: { day: string; talked: string[]; gifted: string[]; asked: string[]; stock: string[]; finds: string[]; did?: Partial<Record<Deed, number>>; paid?: number[]; showtime?: boolean; squabbled?: boolean; dreamt?: string[]; gamed?: string[]; wishes?: number; won?: number; caked?: boolean; read?: boolean; away?: number; earned?: Partial<Record<Till, number>> };
  days: number;
  dreams: string[];
  letters: number;
  collection: Record<string, number>;
  requestsDone: number;
  concerts: number;
  trophy: boolean;
  steps: Deed[];
  cards: string[];
  played: string[];
  pets: Pet[];
  out: number | null;
  best: Record<string, number>;
  nextId: number;
  settings: Settings;
  received?: string[];
}

export type Till = 'cabinets' | 'hushfall';
export const TILL: Record<Till, number> = { cabinets: 240, hushfall: 300 };

export const SAVE_KEY = 'carat-cove-village-v1';
export const ROOM = { width: 12, depth: 10 };
const BURIED = ['spark', 'bottle'];
export const STAR_STEPS = [0, 0, 0, 12, 26, 44, 66, 92, 122, 156, 194, 236, 282];
const WILD_KINDS = ['tree', 'pine', 'tree-cherry', 'tree-peach', 'tree-tangerine', 'bush', 'rock', 'spark'];
const FIRST_DECOR = { kinds: 10, pieces: 18 };
const WILD = { weed: 110, flower: 120 };
export const SQUABBLES = ['who ate the last tangerine', 'whose turn it is to water the flowers', 'the correct way to fold a blanket', 'a very close race to the bridge', 'who snores louder', 'whether soup is a drink'];

export const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const FIRST_ID = 100000;
export const RECEIPTS = 400;
const SCATTERED = ['weed', 'spark', 'mushroom'];
const untouched = () => {
  const laid = new Map(layIsland(STARTERS.slice(0, 3), {}, false).placed.map((item) => [item.id, item]));
  return (item: Placed) => {
    const first = laid.get(item.id);
    return !!first && first.kind === item.kind && first.x === item.x && first.z === item.z && first.turn === item.turn;
  };
};
const isLoose = ({ kind }: Placed) => kind === 'weed' || ['forage', 'flower'].includes(ITEMS[kind]?.kind);
export const footprint = (kind: string, turn: number): [number, number] => {
  const [w, d] = shapeOf(kind).size;
  return turn % 2 ? [d, w] : [w, d];
};
export const doorOf = (placed: Placed): { x: number; z: number } => {
  const [w, d] = footprint(placed.kind, placed.turn);
  return { x: placed.x + w / 2, z: placed.z + d + 0.6 };
};

export function defaultSettings(): Settings {
  return { hemisphere: homeHemisphere(), music: 0.6, sound: 0.8, quality: 'auto', fps: false };
}

export class Village {
  solid = new Map<string, Uint8Array>();
  private regions = new Map<string, Int32Array>();
  news: string[] = [];
  private raised: string[] = [];
  onChange: (place: string) => void = () => undefined;

  save: Save;
  readonly clock: Clock;

  constructor(save: Save, clock: Clock, visited = false) {
    this.save = save;
    this.clock = clock;
    if (visited) return;
    clock.hemisphere = save.settings.hemisphere;
    this.raiseMissing();
    this.tendPets();
  }

  static create(player: string, clock: Clock, settings = defaultSettings()) {
    const residents = STARTERS.filter((id) => id !== player).slice(0, 3);
    const { placed, paths } = layIsland(residents, Object.fromEntries(MINITEEN.map((m) => [m.id, m.color])));
    const save: Save = {
      version: 1, player, lastSeen: clock.now(), gems: 120, pockets: { 'radish-seed': 4, wood: 6, stone: 2 },
      places: { island: placed, house: [
        { id: 90001, kind: 'bed', x: 1, z: 1, turn: 0 }, { id: 90002, kind: 'mirror', x: 9, z: 1, turn: 0 }, { id: 90003, kind: 'rug', x: 5, z: 4, turn: 0 }, { id: 90004, kind: 'floorlamp', x: 4, z: 1, turn: 0 },
      ] },
      paths, residents, friendship: {}, moods: {}, squabble: null, requests: {},
      today: { day: '', talked: [], gifted: [], asked: [], stock: [], finds: [] },
      collection: {}, requestsDone: 0, concerts: 0, trophy: false, steps: [], cards: [], played: [player], pets: [], out: null, best: {}, nextId: FIRST_ID, settings, days: 0, dreams: [], letters: 0,
    };
    const village = new Village(save, clock);
    residents.forEach((id) => village.furnish(id));
    village.startDay();
    return village;
  }

  get player() {
    return byId.get(this.save.player)!;
  }

  placed(place: string) {
    return PUBLIC_ROOMS[place] ?? (this.save.places[place] ??= []);
  }

  furnish(owner: string) {
    if (this.save.places[owner]) return;
    const character = byId.get(owner)!;
    const list: Placed[] = [];
    const put = (kind: string, x: number, z: number, color?: number) => list.push({ id: this.save.nextId++, kind, x, z, turn: 0, color });
    put('bed', 1, 1, character.color);
    put('rug', 5, 4, character.accent);
    put('floorlamp', 4, 1);
    const favourite = character.loves.find((love) => ITEMS[love].kind === 'furniture');
    if (favourite) put(favourite, 7, 1);
    this.save.places[owner] = list;
  }

  size(place: string): [number, number] {
    return place === 'island' ? [WIDTH, DEPTH] : [ROOM.width, ROOM.depth];
  }

  solidGrid(place: string) {
    let grid = this.solid.get(place);
    if (grid) return grid;
    const [w, d] = this.size(place);
    grid = new Uint8Array(w * d);
    if (place === 'island') for (let i = 0; i < grid.length; i++) grid[i] = groundOpen[i] ? 0 : 1;
    for (const item of this.placed(place)) {
      if (!shapeOf(item.kind).solid) continue;
      const [iw, id] = footprint(item.kind, item.turn);
      for (let z = item.z; z < item.z + id; z++) for (let x = item.x; x < item.x + iw; x++) if (x >= 0 && z >= 0 && x < w && z < d) grid[z * w + x] = 1;
    }
    this.solid.set(place, grid);
    return grid;
  }

  blocked(place: string, x: number, z: number) {
    const [w, d] = this.size(place);
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    return cx < 0 || cz < 0 || cx >= w || cz >= d || this.solidGrid(place)[cz * w + cx] === 1;
  }

  changed(place: string) {
    this.solid.delete(place);
    this.regions.delete(place);
    this.onChange(place);
  }

  region(place: string) {
    let region = this.regions.get(place);
    if (region) return region;
    const grid = this.solidGrid(place);
    const [w] = this.size(place);
    region = new Int32Array(grid.length);
    const queue = new Int32Array(grid.length);
    let label = 0;
    for (let start = 0; start < grid.length; start++) {
      if (grid[start] || region[start]) continue;
      region[start] = ++label;
      queue[0] = start;
      for (let head = 0, tail = 1; head < tail; head++) {
        const at = queue[head];
        const x = at % w;
        for (const next of [x > 0 ? at - 1 : -1, x < w - 1 ? at + 1 : -1, at - w, at + w]) {
          if (next < 0 || next >= grid.length || grid[next] || region[next]) continue;
          region[next] = label;
          queue[tail++] = next;
        }
      }
    }
    this.regions.set(place, region);
    return region;
  }

  connected(place: string, ax: number, az: number, bx: number, bz: number) {
    if (this.blocked(place, bx, bz)) return false;
    const [w] = this.size(place);
    const region = this.region(place);
    const from = region[Math.floor(az) * w + Math.floor(ax)];
    return !from || from === region[Math.floor(bz) * w + Math.floor(bx)];
  }

  itemAt(place: string, x: number, z: number, skipFlat = false) {
    const list = this.placed(place);
    let flat: Placed | null = null;
    for (const item of list) {
      const [w, d] = footprint(item.kind, item.turn);
      if (x < item.x || z < item.z || x >= item.x + w || z >= item.z + d) continue;
      if (!shapeOf(item.kind).flat) return item;
      flat = item;
    }
    return skipFlat ? null : flat;
  }

  canPlace(place: string, kind: string, x: number, z: number, turn: number): string | null {
    const [w, d] = footprint(kind, turn);
    const [pw, pd] = this.size(place);
    const shape = shapeOf(kind);
    for (let cz = z; cz < z + d; cz++) for (let cx = x; cx < x + w; cx++) {
      if (cx < 0 || cz < 0 || cx >= pw || cz >= pd) return 'That spot is past the edge.';
      if (place === 'island' && !buildable(cx, cz)) return 'That needs dry ground.';
      const other = this.itemAt(place, cx, cz, true);
      if (other && !shape.flat && !isLoose(other) && !BURIED.includes(other.kind)) return 'Something is already there.';
    }
    if (place !== 'island' && ['homekit', 'stage', 'fountain', 'swing', ...BUILDINGS].includes(kind)) return 'That belongs outdoors.';
    if (shape.solid && !this.staysReachable(place, x, z, w, d, ['homekit', ...BUILDINGS].includes(kind))) return 'That would block the way to a door.';
    return null;
  }

  sweep(place: string, landed: Placed) {
    if (shapeOf(landed.kind).flat || BURIED.includes(landed.kind)) return;
    const [w, d] = footprint(landed.kind, landed.turn);
    const list = this.placed(place).filter((item) => !BURIED.includes(item.kind) || item.x < landed.x || item.z < landed.z || item.x >= landed.x + w || item.z >= landed.z + d);
    if (list.length < this.placed(place).length) this.save.places[place] = list;
  }

  underneath(place: string, kind: string, x: number, z: number, turn: number) {
    if (shapeOf(kind).flat) return [];
    const [w, d] = footprint(kind, turn);
    return this.placed(place).filter((item) => {
      const [iw, id] = footprint(item.kind, item.turn);
      return isLoose(item) && item.x < x + w && x < item.x + iw && item.z < z + d && z < item.z + id;
    });
  }

  pocketAll(place: string, loose: Placed[]) {
    if (!loose.length) return;
    loose.forEach(({ kind }) => this.gain(kind));
    this.save.places[place] = this.placed(place).filter((item) => !loose.includes(item));
    this.changed(place);
  }

  private staysReachable(place: string, x: number, z: number, w: number, d: number, building: boolean) {
    const grid = this.solidGrid(place).slice();
    const [pw, pd] = this.size(place);
    for (let cz = z; cz < z + d; cz++) for (let cx = x; cx < x + w; cx++) grid[cz * pw + cx] = 1;
    const goals: [number, number][] = [];
    if (place === 'island') {
      for (const item of this.placed(place)) if (BUILDINGS.includes(item.kind)) {
        const door = doorOf(item);
        goals.push([Math.floor(door.x), Math.floor(door.z)]);
      }
      if (building) goals.push([Math.floor(x + w / 2), z + d]);
    } else goals.push([5, 1], [6, 3]);
    const start = place === 'island' ? this.openNear(grid, pw, pd, PLAZA.x, PLAZA.z + 3) : (pd - 1) * pw + 6;
    if (start < 0 || grid[start]) return false;
    const seen = new Uint8Array(grid.length);
    const queue = [start];
    seen[start] = 1;
    for (let i = 0; i < queue.length; i++) {
      const at = queue[i];
      const cx = at % pw;
      for (const next of [cx > 0 ? at - 1 : -1, cx < pw - 1 ? at + 1 : -1, at - pw, at + pw]) {
        if (next < 0 || next >= grid.length || seen[next] || grid[next]) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    if (place !== 'island') return queue.length > 12;
    return goals.every(([gx, gz]) => gz < pd && seen[gz * pw + gx] === 1);
  }

  private openNear(grid: Uint8Array, w: number, d: number, x: number, z: number) {
    for (let r = 0; r < 12; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const cx = x + dx;
      const cz = z + dz;
      if (cx >= 0 && cz >= 0 && cx < w && cz < d && !grid[cz * w + cx]) return cz * w + cx;
    }
    return -1;
  }

  private raiseMissing() {
    for (const kind of Object.keys(PUBLIC)) if (!this.save.places.island.some((item) => item.kind === kind)) this.raised.push(this.raise(kind) ? `${PUBLIC[kind].name[0].toUpperCase()}${PUBLIC[kind].name.slice(1)} has opened on your island. It is on your map.` : `${PUBLIC[kind].name[0].toUpperCase()}${PUBLIC[kind].name.slice(1)} wants to open here, but it needs a clear patch of grass, ${shapeOf(kind).size.join(' by ')}.`);
  }

  private raise(kind: string) {
    const { spot: [sx, sz], color } = PUBLIC[kind];
    const [w, d] = shapeOf(kind).size;
    const spots: [number, number][] = [];
    for (let z = 2; z < DEPTH - d - 4; z++) for (let x = 2; x < WIDTH - w - 2; x++) spots.push([x, z]);
    spots.sort(([ax, az], [bx, bz]) => Math.hypot(ax - sx, az - sz) - Math.hypot(bx - sx, bz - sz));
    const still = untouched();
    const isWild = (item: Placed) => SCATTERED.includes(item.kind) || ((WILD_KINDS.includes(item.kind) || isLoose(item)) && still(item));
    const held = new Map<string, Placed>();
    for (const item of this.placed('island')) {
      const [iw, id] = footprint(item.kind, item.turn);
      for (let z = item.z; z < item.z + id; z++) for (let x = item.x; x < item.x + iw; x++) if (!held.has(`${x},${z}`) || !isWild(item)) held.set(`${x},${z}`, item);
    }
    for (const overPaths of [false, true]) for (const [x, z] of spots) {
      const cleared = new Set<Placed>();
      let fits = true;
      for (let cz = z - 1; fits && cz < z + d + 2; cz++) for (let cx = x - 1; fits && cx < x + w + 1; cx++) {
        const item = held.get(`${cx},${cz}`);
        const under = cx >= x && cx < x + w && cz >= z && cz < z + d;
        fits = buildable(cx, cz) && !sandy(cx, cz) && (!item || isWild(item)) && (!under || overPaths || !this.save.paths[`${cx},${cz}`]);
        if (item && (under || cz >= z + d)) cleared.add(item);
      }
      if (!fits) continue;
      const before = this.placed('island');
      this.save.places.island = before.filter((item) => !cleared.has(item));
      this.solid.delete('island');
      if (this.staysReachable('island', x, z, w, d, true)) {
        cleared.forEach((item) => { if (isLoose(item)) this.gain(item.kind); });
        this.put('island', kind, x, z, 0, { color });
        return true;
      }
      this.save.places.island = before;
      this.solid.delete('island');
    }
    return false;
  }

  tendPets() {
    this.save.pets.forEach((pet) => settle(pet, this.clock.now()));
  }

  pet(id: number | null) {
    return this.save.pets.find((one) => one.id === id) ?? null;
  }

  adopt(breed: string, name = '') {
    const kind = breedOf.get(breed);
    if (!kind || this.save.gems < kind.price || this.save.pets.some((pet) => pet.breed === breed)) return null;
    this.save.gems -= kind.price;
    const pet = newPet(this.save.nextId++, kind, this.clock.now());
    pet.name = tidyName(name, kind.name);
    this.save.pets.push(pet);
    this.save.out ??= pet.id;
    return pet;
  }

  feedPet(id: number, item: string) {
    const pet = this.pet(id);
    if (!pet || !this.count(item)) return null;
    this.tendPets();
    const result = feed(pet, item);
    if (result === 'eaten' || result === 'loved') this.spend(item);
    return result;
  }

  checkPet(id: number) {
    const pet = this.pet(id);
    if (!pet || this.save.gems < CHECK_UP) return false;
    this.save.gems -= CHECK_UP;
    checkUp(pet);
    return true;
  }

  petPlays(id: number, cost: number, joy: number) {
    const pet = this.pet(id);
    this.tendPets();
    if (!pet || !canPlay(pet, cost)) return false;
    played(pet, cost, joy);
    return true;
  }

  earn(till: Till, gems: number) {
    const { today } = this.save;
    const had = today.earned?.[till] ?? 0;
    const paid = clamp(Math.floor(gems), 0, Math.max(0, TILL[till] - had));
    today.earned = { ...today.earned, [till]: had + paid };
    this.save.gems += paid;
    return paid;
  }

  left(till: Till) {
    return Math.max(0, TILL[till] - (this.save.today.earned?.[till] ?? 0));
  }

  record(game: string, score: number) {
    if (score <= (this.save.best[game] ?? 0)) return false;
    this.save.best[game] = score;
    return true;
  }

  put(place: string, kind: string, x: number, z: number, turn: number, extra: Partial<Placed> = {}) {
    const placed: Placed = { id: this.save.nextId++, kind, x, z, turn, ...extra };
    this.sweep(place, placed);
    this.placed(place).push(placed);
    this.changed(place);
    return placed;
  }

  remove(place: string, placed: Placed) {
    this.save.places[place] = this.placed(place).filter((item) => item !== placed);
    this.changed(place);
  }

  count(item: string) {
    return this.save.pockets[item] ?? 0;
  }

  receive(id: string) {
    const { received = [] } = this.save;
    if (received.includes(id)) return false;
    this.save.received = [...received, id].slice(-RECEIPTS);
    return true;
  }

  gain(item: string, amount = 1) {
    this.save.pockets[item] = this.count(item) + amount;
    if (COLLECTIBLE.some((known) => known.id === item)) this.save.collection[item] = (this.save.collection[item] ?? 0) + amount;
  }

  spend(item: string, amount = 1) {
    if (this.count(item) < amount) return false;
    this.save.pockets[item] -= amount;
    if (!this.save.pockets[item]) delete this.save.pockets[item];
    return true;
  }

  sell(item: string, amount: number) {
    if (!ITEMS[item].sell || !this.spend(item, amount)) return 0;
    const earned = ITEMS[item].sell * amount;
    this.save.gems += earned;
    return earned;
  }

  buy(item: string) {
    const price = ITEMS[item].buy;
    if (!price || this.save.gems < price) return false;
    this.save.gems -= price;
    this.gain(item);
    return true;
  }

  canCraft(id: string) {
    return Object.entries(ITEMS[id].recipe ?? {}).every(([item, amount]) => this.count(item) >= amount);
  }

  craft(id: string) {
    if (!ITEMS[id].recipe || !this.canCraft(id)) return false;
    Object.entries(ITEMS[id].recipe!).forEach(([item, amount]) => this.spend(item, amount));
    this.gain(id);
    return true;
  }

  friendship(a: string, b: string) {
    return this.save.friendship[pairKey(a, b)] ?? 0;
  }

  befriend(a: string, b: string, amount: number) {
    this.save.friendship[pairKey(a, b)] = clamp(this.friendship(a, b) + amount, 0, 100);
  }

  private known(id: string) {
    return Math.floor(Math.max(...this.save.played.map((name) => (name === id ? 0 : this.friendship(name, id)))) / 10);
  }

  hearts(id: string) {
    return Math.floor(this.friendship(this.save.player, id) / 10);
  }

  mood(id: string): 'happy' | 'sad' | null {
    if (this.save.squabble?.pair.includes(id)) return 'sad';
    const mood = this.save.moods[id];
    return mood && mood.until > this.clock.now() ? mood.feel : null;
  }

  cheer(id: string, hours = 3) {
    this.save.moods[id] = { feel: 'happy', until: this.clock.now() + hours * HOUR };
  }

  stars() {
    const hearts = this.save.residents.reduce((sum, id) => sum + this.known(id), 0);
    const decor = this.placed('island').filter((item) => ITEMS[item.kind]?.kind === 'furniture');
    const variety = Math.max(0, new Set(decor.map((item) => item.kind)).size - FIRST_DECOR.kinds);
    const plenty = Math.floor(clamp(decor.length - FIRST_DECOR.pieces, 0, 60) / 3);
    return this.save.requestsDone * 3 + hearts + variety + plenty + Object.keys(this.save.collection).length + this.save.dreams.length;
  }

  waiting() {
    return MINITEEN.filter((m) => m.id !== this.save.player && !this.save.residents.includes(m.id));
  }

  nextStar() {
    const stars = this.stars();
    const here = this.save.residents.length + this.count('homekit');
    return STAR_STEPS.find((step, i) => step > stars && i >= here);
  }

  kitsOwed() {
    const unlocked = STAR_STEPS.filter((step) => this.stars() >= step).length;
    return Math.min(13, unlocked) - this.save.residents.length - this.count('homekit');
  }

  did(deed: Deed, amount = 1): { gems: number; text: string }[] {
    const { today, steps } = this.save;
    const before = today.did?.[deed] ?? 0;
    today.did = { ...today.did, [deed]: before + amount };
    const done: { gems: number; text: string }[] = [];
    if (FIRST_STEPS.includes(deed) && !steps.includes(deed)) {
      steps.push(deed);
      done.push({ gems: STEP_REWARD, text: steps.length === FIRST_STEPS.length ? 'First steps finished' : 'First step done' });
    }
    const contest = this.contest();
    if (contest?.deed === deed) while ((today.won ?? 0) < contest.goals.length && today.did![deed]! >= contest.goals[today.won ?? 0]) {
      const place = today.won ?? 0;
      today.won = place + 1;
      if (place === contest.goals.length - 1) this.gain('stardrop', 3);
      done.push({ gems: PRIZES[place], text: place === contest.goals.length - 1 ? 'Top prize, with 3 star pieces' : `Prize ${place + 1} of 3` });
    }
    this.plans().forEach((plan, i) => {
      if (plan.deed !== deed || today.did![deed]! < plan.count || today.paid?.includes(i)) return;
      today.paid = [...(today.paid ?? []), i];
      done.push({ gems: plan.gems, text: `Plan done: ${plan.text.toLowerCase()}` });
    });
    done.forEach(({ gems }) => { this.save.gems += gems; });
    return done;
  }

  nextStep(): Deed | null {
    return FIRST_STEPS.find((step) => !this.save.steps.includes(step)) ?? null;
  }

  plans(): Plan[] {
    return plansFor(seeded(hashText(`${this.save.today.day}plans`)), this.clock.season() === 'winter', this.save.days);
  }

  opened(what: Opening) {
    return this.save.days >= OPENS[what];
  }

  happenings() {
    return happeningsOn(this.today(), this.clock.season(), this.opened('events'), [this.save.player, ...this.save.residents]);
  }

  today() {
    return new Date(this.clock.wall() - 5 * HOUR);
  }

  contest(): Contest | null {
    return this.happenings().map((one) => CONTESTS[one]).find(Boolean) ?? null;
  }

  birthday(id: string) {
    return birthdaysOn(this.today()).includes(id);
  }

  dig(placed: Placed): { item: string; amount: number } | number {
    this.remove('island', placed);
    if (Math.random() < 0.3) {
      const gems = 40 + Math.floor(Math.random() * 5) * 15;
      this.save.gems += gems;
      return gems;
    }
    const relics = itemsOf('relic');
    const unseen = relics.filter((item) => !this.save.collection[item.id]);
    const item = draw(unseen.length && Math.random() < 0.5 ? unseen : relics).id;
    this.gain(item);
    return { item, amount: 1 };
  }

  openBottle(placed: Placed) {
    this.remove('island', placed);
    const text = LETTERS[this.save.letters % LETTERS.length];
    this.save.letters++;
    const item = pick(['stardrop', 'conch', 'lavender', 'strawberry-seed', 'rice-seed', 'crystal', 'tangerine']);
    this.gain(item);
    return { text, item };
  }

  unwrap(): { item: string } | { gems: number } {
    if (Math.random() < 0.25) {
      const gems = 60 + Math.floor(Math.random() * 5) * 20;
      this.save.gems += gems;
      return { gems };
    }
    const item = Math.random() < 0.7 ? pick(SHOP_POOL.filter((one) => one.buy! <= 300)).id : pick(['crystal', 'stardrop', 'stardrop']);
    this.gain(item);
    return { item };
  }

  wish() {
    const { today } = this.save;
    if ((today.wishes ?? 0) >= 6) return false;
    today.wishes = (today.wishes ?? 0) + 1;
    this.gain('stardrop');
    return true;
  }

  canDream(id: string) {
    return this.opened('dream') && !this.save.today.dreamt?.includes(id);
  }

  dreamt(id: string) {
    const { today, dreams } = this.save;
    today.dreamt = [...(today.dreamt ?? []), id];
    const fresh = !dreams.includes(id);
    if (fresh) dreams.push(id);
    this.gain('stardrop');
    this.befriend(this.save.player, id, 3);
    return fresh;
  }

  canPlay(id: string) {
    return this.opened('copy') && !this.save.today.gamed?.includes(id) && this.mood(id) !== 'sad';
  }

  played(id: string, won: boolean) {
    this.save.today.gamed = [...(this.save.today.gamed ?? []), id];
    const gems = won ? 60 : 20;
    this.save.gems += gems;
    this.befriend(this.save.player, id, won ? 5 : 3);
    if (won) this.cheer(id);
    return gems;
  }

  headlines() {
    const random = seeded(hashText(`${this.save.today.day}news`));
    const { residents } = this.save;
    const pool = HEADLINES.slice();
    return [0, 1].map(() => {
      const [line] = pool.splice(Math.floor(random() * pool.length), 1);
      const a = pick(residents, random);
      const b = pick(residents.filter((id) => id !== a), random);
      const item = one(pick(COLLECTIBLE.filter(({ kind }) => kind !== 'bug'), random).id);
      const said = line.replaceAll('{a}', byId.get(a)!.name).replaceAll('{b}', byId.get(b)!.name).replaceAll('{item}', item);
      return said[0].toUpperCase() + said.slice(1);
    });
  }

  presenter() {
    return pick(this.save.residents, seeded(hashText(`${this.save.today.day}desk`)));
  }

  earnCard(id: string) {
    if (this.hearts(id) < 5 || this.save.cards.includes(id)) return false;
    this.save.cards.push(id);
    return true;
  }

  moveIn(id: string, x: number, z: number) {
    if (this.save.residents.includes(id) || id === this.save.player || this.canPlace('island', 'homekit', x, z, 0) || !this.spend('homekit')) return false;
    this.pocketAll('island', this.underneath('island', 'homekit', x, z, 0));
    this.save.residents.push(id);
    this.put('island', 'home', x, z, 0, { owner: id, color: byId.get(id)!.color });
    this.furnish(id);
    this.cheer(id, 24);
    return true;
  }

  switchPlayer(id: string) {
    const previous = this.save.player;
    if (id === previous) return;
    const home = this.placed('island').find((item) => item.kind === 'home' && item.owner === id);
    this.save.player = id;
    if (home) {
      home.owner = previous;
      home.color = byId.get(previous)!.color;
      this.save.residents = this.save.residents.map((resident) => (resident === id ? previous : resident));
      this.furnish(previous);
    }
    if (!this.save.played.includes(id)) this.save.played.push(id);
    delete this.save.requests[id];
    for (const [from, request] of Object.entries(this.save.requests)) if (request.to === id) delete this.save.requests[from];
    if (this.save.squabble?.pair.includes(id)) this.save.squabble = null;
    this.changed('island');
  }

  private gone = 0;

  startDay() {
    const day = this.clock.day();
    if (this.save.today.day === day) return false;
    const random = seeded(hashText(day));
    const pool = SHOP_POOL.slice();
    const stock: string[] = [];
    this.save.days++;
    while (stock.length < 8) stock.push(pool.splice(Math.floor(random() * pool.length), 1)[0].id);
    const island = this.placed('island');
    const beach = itemsOf('forage').filter((item) => ['shell', 'conch', 'starfish', 'crab'].includes(item.model));
    this.save.places.island = island.filter((item) => !['scallop', 'conch', 'starfish', 'crab', 'mushroom', 'spark', 'bottle'].includes(item.kind));
    this.solid.delete('island');
    this.regions.delete('island');
    const scatter = (kinds: () => string, count: number, test: (x: number, z: number) => boolean) => {
      for (let i = 0, made = 0; i < 1500 && made < count; i++) {
        const x = Math.floor(random() * WIDTH);
        const z = Math.floor(random() * DEPTH);
        if (!buildable(x, z) || this.save.paths[`${x},${z}`] || !test(x, z) || this.itemAt('island', x, z)) continue;
        this.save.places.island.push({ id: this.save.nextId++, kind: kinds(), x, z, turn: 0 });
        made++;
      }
    };
    scatter(() => pick(beach, random).id, 26, (x, z) => sandy(x, z));
    if (this.clock.season() !== 'summer') scatter(() => 'mushroom', 14, (x, z) => !sandy(x, z) && z < 40);
    scatter(() => 'spark', 3, () => true);
    if (this.opened('bottle')) scatter(() => 'bottle', 1, (x, z) => sandy(x, z));
    const flowers = itemsOf('flower').map((item) => item.id);
    const wild = (kinds: string[]) => this.placed('island').filter((item) => kinds.includes(item.kind)).length;
    scatter(() => 'weed', clamp(WILD.weed - wild(['weed']), 0, 6), (x, z) => !sandy(x, z));
    scatter(() => pick(flowers, random), clamp(WILD.flower - wild(flowers), 0, 4), (x, z) => !sandy(x, z));
    for (const [from, request] of Object.entries(this.save.requests)) if (!request.accepted) delete this.save.requests[from];
    const away = this.gone >= LONG_AWAY ? Math.round(this.gone / (24 * HOUR)) : 0;
    this.gone = 0;
    this.save.today = { day, talked: [], gifted: [], asked: [], stock, finds: [], ...(away ? { away } : {}) };
    this.changed('island');
    return true;
  }

  catchUp() {
    const gone = this.clock.now() - this.save.lastSeen;
    this.save.lastSeen = this.clock.now();
    this.gone = this.save.days ? gone : 0;
    this.news = this.raised;
    this.raised = [];
    if (gone < AWAY) {
      this.startDay();
      return;
    }
    const random = seeded(Math.floor(this.clock.now() / HOUR));
    const { residents } = this.save;
    for (let i = 0; i < Math.min(6, Math.ceil(gone / (12 * HOUR))); i++) {
      const a = pick(residents, random);
      const b = pick(residents.filter((id) => id !== a), random);
      if (!a || !b) break;
      const before = this.friendship(a, b);
      this.befriend(a, b, 6);
      if (before < 30 && this.friendship(a, b) >= 30) this.news.push(`${byId.get(a)!.name} and ${byId.get(b)!.name} became friends.`);
      else if (i === 0) this.news.push(`${byId.get(a)!.name} and ${byId.get(b)!.name} spent an afternoon together.`);
    }
    const ripe = this.placed('island').filter((item) => item.planted && this.growth(item) >= 1).length;
    if (ripe) this.news.push(ripe === 1 ? 'One of your crops is ready to pick.' : `${ripe} of your crops are ready to pick.`);
    const friend = residents.find((id) => this.hearts(id) >= 3);
    if (gone > 20 * HOUR && friend) {
      const present = pick(['tangerine', 'peach', 'crystal', 'strawberry-seed', 'tulip'], random);
      this.gain(present);
      this.news.push(`${byId.get(friend)!.name} left you a gift: ${ITEMS[present].name}.`);
    }
    if (this.startDay()) this.news.push('The shop has new stock and the beach has new shells.');
  }

  growth(placed: Placed) {
    const seed = ITEMS[placed.kind];
    if (!placed.planted || !seed?.grows) return 0;
    const hours = (this.clock.now() - placed.planted) / HOUR;
    return clamp((hours * (placed.watered ? 2 : 1)) / seed.grows.hours, 0, 1);
  }

  plant(seed: string, x: number, z: number) {
    if (!ITEMS[seed].grows || !buildable(x, z) || sandy(x, z) || this.itemAt('island', x, z) || this.save.paths[`${x},${z}`]) return null;
    if (!this.spend(seed)) return null;
    return this.put('island', seed, x, z, 0, { planted: this.clock.now() });
  }

  harvest(placed: Placed) {
    if (this.growth(placed) < 1) return null;
    const { crop, yield: amount } = ITEMS[placed.kind].grows!;
    this.gain(crop, amount);
    this.remove('island', placed);
    return { item: crop, amount };
  }

  gather(placed: Placed): { item: string; amount: number }[] | string {
    const { kind } = placed;
    const { day } = this.save.today;
    if (kind === 'weed' || ['forage', 'flower'].includes(ITEMS[kind]?.kind)) {
      this.gain(kind);
      this.remove('island', placed);
      return [{ item: kind, amount: 1 }];
    }
    if (placed.used === day) return kind === 'rock' ? 'This rock has nothing left today.' : 'Nothing more will fall today.';
    placed.used = day;
    const found: { item: string; amount: number }[] = [];
    if (kind === 'rock') {
      found.push({ item: 'stone', amount: 3 });
      if (Math.random() < 0.22) found.push({ item: 'crystal', amount: 1 });
    } else {
      if (kind.startsWith('tree-')) found.push({ item: kind.slice(5), amount: 3 });
      found.push({ item: 'wood', amount: kind.startsWith('tree-') ? 1 : 3 });
    }
    found.forEach(({ item, amount }) => this.gain(item, amount));
    this.onChange('island');
    return found;
  }

  hook(where: 'sea' | 'river') {
    const hour = this.clock.hour();
    const season = this.clock.season();
    return draw(itemsOf('fish').filter((item) => item.where === where && available(item, hour, season)));
  }

  bugNow() {
    const list = itemsOf('bug').filter((item) => available(item, this.clock.hour(), this.clock.season()));
    return list.length ? draw(list) : null;
  }

  stop(id: string): Stop {
    const stop = routineAt(byId.get(id)!, this.clock.hour());
    if (stop.doing === 'sleep') return id === this.nightOwl() ? { spot: 'plaza', doing: 'stroll' } : stop;
    const hour = this.clock.hour();
    if (this.birthday(id) && hour >= 10 && hour < 21) return { spot: 'plaza', doing: 'party' };
    if (this.happenings().includes('party') && hour >= 10 && hour < 22 && (hour >= 18 || hashText(`${id}${Math.floor(hour / 2)}`) % 2)) return { spot: 'plaza', doing: 'party' };
    return id === this.napper() && hour >= 13 && hour < 16 ? { spot: 'inside', doing: 'sleep' } : stop;
  }

  napper() {
    const { residents } = this.save;
    return this.opened('dream') && residents.length ? residents[hashText(`${this.clock.day()}nap`) % residents.length] : null;
  }

  nightOwl() {
    const { residents } = this.save;
    return residents.length ? residents[hashText(`${this.clock.day()}owl`) % residents.length] : null;
  }

  decline(id: string) {
    delete this.save.requests[id];
  }

  talk(id: string) {
    const character = byId.get(id)!;
    const first = !this.save.today.talked.includes(id);
    if (first) {
      this.save.today.talked.push(id);
      this.befriend(this.save.player, id, 3);
    }
    if (first && this.birthday(id)) return pick(BIRTHDAY[character.personality].theirs);
    if (first && this.birthday(this.save.player)) return pick(BIRTHDAY[character.personality].yours);
    if (this.mood(id) === 'sad') return this.line(character);
    if (first && this.save.today.away) return this.fresh(speech(character, 'back'));
    if (!first && Math.random() < 0.6) return this.fresh(speech(character, 'again'));
    return this.line(character);
  }

  private said: string[] = [];
  private noticed: string[] = [];

  private notice(character: Miniteen) {
    const { today } = this.save;
    const seen = NOTICED.filter((deed) => {
      if (!today.did?.[deed] || this.noticed.filter((one) => one === today.day + deed).length >= 2) return false;
      return !this.said.includes(NOTICES[character.id][deed]) && (deed !== 'gift' || today.gifted.some((id) => id !== character.id));
    });
    if (!seen.length) return null;
    const deed = pick(seen);
    this.noticed = [...this.noticed.filter((one) => one.startsWith(today.day)), today.day + deed];
    return this.fresh([NOTICES[character.id][deed]]);
  }

  private about(character: Miniteen) {
    const hour = this.clock.hour();
    const others = this.save.residents.filter((id) => id !== character.id && this.mood(id) !== 'sad' && routineAt(byId.get(id)!, hour).doing !== 'sleep' && routineAt(byId.get(id)!, (hour + 23) % 24).doing !== 'sleep');
    return others.length ? fill(this.fresh(speech(character, 'about')), { name: byId.get(pick(others))!.name }) : null;
  }

  private fresh(lines: string[]) {
    const unheard = lines.filter((line) => !this.said.includes(line));
    const line = unheard.length ? pick(unheard) : this.said.find((old) => lines.includes(old))!;
    this.said = [...this.said.filter((old) => old !== line), line].slice(-160);
    return line;
  }

  line(character: Miniteen) {
    if (this.mood(character.id) === 'sad') return this.fresh(speech(character, 'sad'));
    const roll = Math.random();
    const topical = roll < 0.3 ? this.notice(character) : roll < 0.42 ? this.about(character) : null;
    if (topical) return topical;
    const greeting: SpeechKind[] = [];
    const hour = this.clock.hour();
    if (hour >= 5 && hour < 11) greeting.push('morning');
    else if (hour >= 12 && hour < 18) greeting.push('day');
    else if (hour >= 20 || hour < 5) greeting.push('night');
    if (this.clock.weather() === 'rain') greeting.push('wet');
    if (this.hearts(character.id) >= 4) greeting.push('close');
    const heard = greeting.flatMap((kind) => speech(character, kind)).filter((line) => !this.said.includes(line));
    if (heard.length && Math.random() < 0.45) return this.fresh(heard);
    return this.fresh([...speech(character, 'chat'), ...speech(character, 'hobby'), ...speech(character, this.clock.season()), ...character.lines]);
  }

  give(id: string, item: string) {
    if (this.save.today.gifted.includes(id) || keepsake(ITEMS[item]) || !this.spend(item)) return null;
    this.save.today.gifted.push(id);
    const character = byId.get(id)!;
    const loved = character.loves.includes(item) || ITEMS[item].hobby === character.hobby;
    this.befriend(this.save.player, id, (loved ? 14 : 6) * (this.birthday(id) ? 2 : 1));
    this.cheer(id, loved ? 8 : 3);
    if (ITEMS[item].kind === 'furniture') this.homeGift(id, item);
    return { loved, line: this.fresh(speech(character, loved ? 'loved' : 'gift')) };
  }

  private homeGift(id: string, item: string) {
    this.furnish(id);
    for (let z = 0; z < ROOM.depth - 1; z++) for (let x = 0; x < ROOM.width; x++) {
      if (this.canPlace(id, item, x, z, 0)) continue;
      this.put(id, item, x, z, 0);
      return;
    }
  }

  requestFrom(id: string): Request | null {
    const open = this.save.requests[id];
    if (open) return open;
    const { today, residents } = this.save;
    if (today.asked.includes(id)) return null;
    today.asked.push(id);
    const random = seeded(hashText(today.day + id));
    const hour = this.clock.hour();
    const others = residents.filter((other) => other !== id);
    const furniture = pick(SHOP_POOL.filter((item) => item.buy! <= 220), random).id;
    if (others.length && random() < 0.35) {
      return (this.save.requests[id] = { kind: 'deliver', item: pick(['tulip', 'cosmos', 'lavender', 'sunflower'], random), count: 1, to: pick(others, random), gems: 50, reward: furniture, accepted: false });
    }
    const wanted = pick(['wood', 'stone', 'scallop', 'conch', 'cherry', 'peach', 'tangerine', 'tulip', 'cosmos', 'weed', ...itemsOf('fish').filter((fish) => (fish.rarity ?? 0) >= 5 && available(fish, hour, this.clock.season())).map((fish) => fish.id)], random);
    const count = ITEMS[wanted].kind === 'fish' ? 1 : 2 + Math.floor(random() * 3);
    return (this.save.requests[id] = { kind: 'bring', item: wanted, count, gems: 30 + ITEMS[wanted].sell * count * 2, reward: furniture, accepted: false });
  }

  finishRequest(from: string) {
    const request = this.save.requests[from];
    if (!request) return null;
    if (request.kind === 'bring' && !this.spend(request.item, request.count)) return null;
    delete this.save.requests[from];
    this.save.gems += request.gems;
    this.gain(request.reward);
    this.save.requestsDone++;
    this.befriend(this.save.player, from, 10);
    this.cheer(from, 6);
    if (request.to) {
      this.befriend(this.save.player, request.to, 5);
      this.befriend(from, request.to, 8);
      this.cheer(request.to, 6);
    }
    return request;
  }

  meet(a: string, b: string) {
    this.befriend(a, b, 1);
    if (this.save.squabble || this.save.today.squabbled || this.friendship(a, b) < 12 || Math.random() > 0.05) return false;
    this.save.squabble = { pair: [a, b], over: pick(SQUABBLES) };
    this.save.today.squabbled = true;
    return true;
  }

  patchUp() {
    const { squabble } = this.save;
    if (!squabble) return;
    const [a, b] = squabble.pair;
    this.save.squabble = null;
    this.befriend(a, b, 12);
    [a, b].forEach((id) => { this.befriend(this.save.player, id, 6); this.cheer(id, 6); });
  }

  concertReady() {
    return this.save.residents.length >= 13;
  }

  missed() {
    return this.clock.now() - this.save.lastSeen >= AWAY;
  }

  touch() {
    if (!this.missed()) this.save.lastSeen = this.clock.now();
  }
}

const sandy = (x: number, z: number) => sandAmount(x, z) > 0.5;
