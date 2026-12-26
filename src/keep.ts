import { byId } from './characters.ts';
import { ITEMS, isShape } from './items.ts';
import { DEPTH, WIDTH } from './island.ts';
import { FLOOR, breedOf, tidyName, type Pet } from './pets.ts';
import { FIRST_STEPS } from './plans.ts';
import { RECEIPTS, SAVE_KEY, SQUABBLES, TILL, defaultSettings, type Placed, type Save, type Till } from './village.ts';

export const BACKUP_KEY = `${SAVE_KEY}-backup`;
export const HOLDER_KEY = `${SAVE_KEY}-tab`;

type Loose = Record<string, unknown>;
const isRecord = (value: unknown): value is Loose => typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const record = (value: unknown): Loose => (isRecord(value) ? value : {});
const texts = (value: unknown): string[] => (Array.isArray(value) ? value.filter((one): one is string => typeof one === 'string') : []);
const amount = (value: unknown, fallback = 0) => (isNumber(value) && value >= 0 ? value : fallback);
const only = <T>(value: unknown, keep: (key: string, entry: unknown) => boolean) => Object.fromEntries(Object.entries(record(value)).filter(([key, entry]) => keep(key, entry))) as Record<string, T>;
const known = (id: unknown): id is string => typeof id === 'string' && Object.hasOwn(ITEMS, id);
const somebody = (id: unknown): id is string => typeof id === 'string' && byId.has(id);

export function pieces(value: unknown): Placed[] {
  if (!Array.isArray(value)) return [];
  return value.filter((one): one is Placed => {
    if (!isRecord(one) || typeof one.kind !== 'string' || ![one.id, one.x, one.z].every(isNumber)) return false;
    if (one.kind === 'home' && !somebody(one.owner)) return false;
    const x = one.x as number;
    const z = one.z as number;
    return isShape(one.kind) && x >= 0 && z >= 0 && x < WIDTH && z < DEPTH;
  }).map((one) => ({
    id: one.id, kind: one.kind, x: one.x, z: one.z, turn: [0, 1, 2, 3].includes(one.turn) ? one.turn : 0,
    ...(isNumber(one.color) ? { color: one.color } : {}),
    ...(somebody(one.owner) ? { owner: one.owner } : {}),
    ...(isNumber(one.planted) ? { planted: one.planted } : {}),
    ...(typeof one.watered === 'boolean' ? { watered: one.watered } : {}),
    ...(typeof one.used === 'string' ? { used: one.used } : {}),
  }));
}

function pets(value: unknown, now: number): Pet[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<unknown>();
  const need = (one: unknown) => Math.min(100, Math.max(FLOOR, amount(one, 60)));
  return value.filter((one): one is Loose => {
    if (!isRecord(one) || !isNumber(one.id) || typeof one.breed !== 'string' || !breedOf.has(one.breed) || seen.has(one.id) || seen.has(one.breed)) return false;
    seen.add(one.id).add(one.breed);
    return true;
  }).map((one) => ({
    id: one.id as number, breed: one.breed as string, name: tidyName(typeof one.name === 'string' ? one.name : '', breedOf.get(one.breed as string)!.name),
    food: need(one.food), energy: need(one.energy), joy: need(one.joy), seen: amount(one.seen, now), asleep: one.asleep === true, cuddled: amount(one.cuddled),
  }));
}

export function readSave(text: string): Save {
  const raw: unknown = JSON.parse(text);
  const problem = new Error('This file is not a Carat Cove village.');
  if (!isRecord(raw) || raw.version !== 1 || !somebody(raw.player) || !isRecord(raw.places)) throw problem;
  const island = pieces(raw.places.island);
  if (['house', 'shop'].some((kind) => !island.some((one) => one.kind === kind))) throw problem;
  const player = raw.player;
  const residents = [...new Set(texts(raw.residents))].filter((id) => somebody(id) && id !== player && island.some((one) => one.kind === 'home' && one.owner === id));
  const places: Record<string, Placed[]> = { house: [] };
  for (const [place, list] of Object.entries(raw.places)) if (place === 'house' || byId.has(place)) places[place] = pieces(list);
  places.island = island.filter((one) => one.kind !== 'home' || residents.includes(one.owner!));
  const today = record(raw.today);
  const settings = record(raw.settings);
  const owned = pets(raw.pets, amount(raw.lastSeen, Date.now()));
  const base = defaultSettings();
  const squabble = record(raw.squabble);
  const pair = texts(squabble.pair).filter((id) => residents.includes(id));
  const count = (key: string, entry: unknown) => known(key) && isNumber(entry) && entry > 0;
  return {
    version: 1,
    player,
    lastSeen: amount(raw.lastSeen, Date.now()),
    gems: Math.floor(amount(raw.gems)),
    pockets: only(raw.pockets, count),
    places,
    paths: only(raw.paths, (_, kind) => kind === 1 || kind === 2 || kind === 3),
    residents,
    friendship: only(raw.friendship, (_, value) => isNumber(value) && value >= 0 && value <= 100),
    moods: only(raw.moods, (id, mood) => somebody(id) && isRecord(mood) && isNumber(mood.until) && (mood.feel === 'happy' || mood.feel === 'sad')),
    squabble: pair.length === 2 && typeof squabble.over === 'string' && SQUABBLES.includes(squabble.over) ? { pair: [pair[0], pair[1]], over: squabble.over } : null,
    requests: only(raw.requests, (id, one) => residents.includes(id) && isRecord(one) && known(one.item) && known(one.reward) && isNumber(one.count) && isNumber(one.gems) && (one.kind === 'bring' || (one.kind === 'deliver' && residents.includes(String(one.to))))),
    today: {
      day: typeof today.day === 'string' ? today.day : '',
      talked: texts(today.talked), gifted: texts(today.gifted), asked: texts(today.asked), stock: texts(today.stock).filter(known), finds: texts(today.finds),
      ...(isRecord(today.did) ? { did: only<number>(today.did, (_, value) => isNumber(value)) } : {}),
      ...(Array.isArray(today.paid) && isNumber(raw.days) ? { paid: today.paid.filter(isNumber) } : {}),
      ...(today.showtime ? { showtime: true } : {}),
      ...(today.squabbled ? { squabbled: true } : {}),
      ...(today.caked ? { caked: true } : {}),
      ...(today.read ? { read: true } : {}),
      ...(amount(today.away) ? { away: amount(today.away) } : {}),
      ...(Array.isArray(today.dreamt) ? { dreamt: texts(today.dreamt).filter(somebody) } : {}),
      ...(Array.isArray(today.gamed) ? { gamed: texts(today.gamed).filter(somebody) } : {}),
      ...(isNumber(today.wishes) ? { wishes: today.wishes } : {}),
      ...(isRecord(today.earned) ? { earned: Object.fromEntries(Object.entries(only<number>(today.earned, (till, value) => Object.hasOwn(TILL, till) && isNumber(value) && value >= 0)).map(([till, value]) => [till, Math.min(value, TILL[till as Till])])) } : {}),
      ...(isNumber(today.won) ? { won: Math.min(3, amount(today.won)) } : {}),
    },
    days: Math.floor(amount(raw.days, Math.max(1, residents.length - 2))),
    dreams: [...new Set(texts(raw.dreams))].filter(somebody),
    letters: Math.floor(amount(raw.letters)),
    collection: only(raw.collection, count),
    requestsDone: amount(raw.requestsDone),
    concerts: amount(raw.concerts),
    trophy: raw.trophy === true || amount(raw.concerts) > 0,
    steps: Array.isArray(raw.steps) ? FIRST_STEPS.filter((step) => texts(raw.steps).includes(step)) : residents.length > 3 || amount(raw.requestsDone) > 0 ? [...FIRST_STEPS] : [],
    cards: [...new Set(texts(raw.cards))].filter(somebody),
    played: [...new Set([...texts(raw.played), player])].filter(somebody),
    pets: owned,
    out: owned.some((pet) => pet.id === raw.out) ? raw.out as number : null,
    best: only(raw.best, (_, value) => isNumber(value) && value > 0),
    nextId: Math.max(amount(raw.nextId, 100000), ...owned.map((pet) => pet.id + 1), ...Object.values(places).flat().map((one) => one.id + 1)),
    settings: {
      hemisphere: settings.hemisphere === 'north' || settings.hemisphere === 'south' ? settings.hemisphere : base.hemisphere,
      music: Math.min(1, amount(settings.music, base.music)),
      sound: Math.min(1, amount(settings.sound, base.sound)),
      quality: ['auto', 'high', 'medium', 'low'].includes(String(settings.quality)) ? settings.quality as Save['settings']['quality'] : base.quality,
      fps: settings.fps === true,
    },
    ...(Array.isArray(raw.received) ? { received: texts(raw.received).slice(-RECEIPTS) } : {}),
  };
}

export type Found = { save: Save; rescued: boolean } | { broken: string } | null;

export class Keeper {
  readonly tab = Math.random().toString(36).slice(2);
  onTaken: () => void = () => undefined;
  private claimed = false;
  private store: Storage | null;

  constructor(store: Storage | null) {
    this.store = store;
  }

  load(): Found {
    const main = this.read(SAVE_KEY);
    const backup = this.read(BACKUP_KEY);
    if (!main) return null;
    for (const [text, rescued] of [[main, false], [backup, true]] as const) {
      if (!text) continue;
      try {
        const save = readSave(text);
        if (!rescued) this.backUp(text);
        return { save, rescued };
      } catch {
        continue;
      }
    }
    return { broken: main };
  }

  private backUp(text: string) {
    try { this.store?.setItem(BACKUP_KEY, text); } catch { return; }
  }

  claim() {
    this.claimed = true;
    try { this.store?.setItem(HOLDER_KEY, this.tab); } catch { return; }
  }

  heard(key: string | null) {
    if (key !== HOLDER_KEY || !this.claimed || this.mine) return;
    this.claimed = false;
    this.onTaken();
  }

  get mine() {
    const holder = this.read(HOLDER_KEY);
    return holder === null || holder === this.tab;
  }

  write(save: Save): 'saved' | 'taken' | 'failed' {
    if (!this.claimed) return 'taken';
    if (!this.mine) { this.heard(HOLDER_KEY); return 'taken'; }
    try {
      if (!this.store) return 'failed';
      this.store.setItem(SAVE_KEY, JSON.stringify(save));
      return 'saved';
    } catch {
      return 'failed';
    }
  }

  forget() {
    this.claimed = false;
    for (const key of [SAVE_KEY, BACKUP_KEY]) try { this.store?.removeItem(key); } catch { continue; }
  }

  private read(key: string) {
    try {
      return this.store?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }
}
