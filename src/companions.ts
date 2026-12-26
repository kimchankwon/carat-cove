import * as THREE from 'three';
import { Figure, PET_SIZE, petArt, type Act } from './figures.ts';
import { pick } from './math.ts';
import { findPath } from './nav.ts';
import { cuddle, moodOf, type Pet, type PetMood } from './pets.ts';
import { SHOP_PETS } from './rooms.ts';
import type { Village } from './village.ts';

interface Walker { x: number; z: number; speed: number; dz: number }
interface Buddy {
  pet: Pet | null;
  figure: Figure;
  x: number;
  z: number;
  sideways: number;
  path: { x: number; z: number }[];
  wait: number;
  act: { act: Act; until: number } | null;
  bubble: number;
  play: Act | null;
}

export interface Thought { x: number; y: number; z: number; text: string; model: string | null }

const GAP = 1.25;
const CRUMB = 0.3;
const THOUGHTS: Partial<Record<PetMood, { text: string; model: string | null }>> = { asleep: { text: 'Zzz', model: null }, hungry: { text: '', model: 'petbiscuit' }, sleepy: { text: 'Yawn', model: null }, sulky: { text: '...', model: null } };

const PLAY: Record<string, Act> = { petball: 'hop', petbowl: 'talk', pettree: 'dance' };

export class Companions {
  readonly group = new THREE.Group();
  private buddies = new Map<string, Buddy>();
  private trail: { x: number; z: number }[] = [];
  private place = '';
  private wanted = 0;
  private time = 0;

  async sync(village: Village, place: string, player: Walker, forSale: string[] = []) {
    const run = ++this.wanted;
    const here = new Map<string, { breed: string; pet: Pet | null; at: [number, number] | null }>();
    for (const pet of village.save.pets) if (pet.id === village.save.out || place === 'house') here.set(`${pet.id}`, { breed: pet.breed, pet, at: null });
    if (place === 'petshop') forSale.slice(0, SHOP_PETS.length).forEach((breed, i) => here.set(`sale-${breed}`, { breed, pet: null, at: SHOP_PETS[i] }));
    const moved = this.place !== place;
    this.place = place;
    if (moved) this.trail = [];
    for (const [key, buddy] of this.buddies) if (!here.has(key) || (moved && (!buddy.pet || buddy.pet.id !== village.save.out))) { buddy.figure.dispose(); this.buddies.delete(key); }
    for (const [key, buddy] of this.buddies) buddy.pet = here.get(key)!.pet;
    const out = this.buddies.get(`${village.save.out}`);
    if (out && moved) this.beside(out, village, player);
    await Promise.all([...here].filter(([key]) => !this.buddies.has(key)).map(async ([key, { breed, pet, at }]) => {
      const art = await petArt(breed);
      if (run !== this.wanted || this.buddies.has(key)) return;
      const buddy: Buddy = { pet, figure: new Figure(art, PET_SIZE, true).addTo(this.group), x: player.x, z: player.z, sideways: 1, path: [], wait: Math.random() * 3, act: null, bubble: 0, play: null };
      if (at) [buddy.x, buddy.z] = at;
      else if (pet!.id === village.save.out) this.beside(buddy, village, player);
      else this.anywhere(buddy, village);
      this.buddies.set(key, buddy);
      buddy.figure.update(0, buddy.x, buddy.z, 0, 1, null);
    }));
  }

  private beside(buddy: Buddy, village: Village, player: Walker) {
    this.trail = [];
    buddy.path = [];
    for (const [dx, dz] of [[-GAP, 0.1], [GAP, 0.1], [0, -GAP], [0, GAP], [0, 0]]) {
      if (village.blocked(this.place, player.x + dx, player.z + dz)) continue;
      Object.assign(buddy, { x: player.x + dx, z: player.z + dz });
      return;
    }
  }

  private open(village: Village) {
    const [w, d] = village.size(this.place);
    for (let tries = 0; tries < 30; tries++) {
      const x = 1 + Math.floor(Math.random() * (w - 2)) + 0.5;
      const z = 1 + Math.floor(Math.random() * (d - 2)) + 0.5;
      if (village.connected(this.place, 6, 9.4, x, z)) return { x, z };
    }
    return { x: 6, z: 8 };
  }

  private anywhere(buddy: Buddy, village: Village) {
    Object.assign(buddy, this.open(village));
  }

  private bed(buddy: Buddy, village: Village) {
    const taken = [...this.buddies.values()].filter((other) => other !== buddy && other.pet?.asleep);
    return village.placed(this.place).find((item) => item.kind === 'petcushion' && !taken.some((other) => Math.hypot(other.x - item.x - 0.5, other.z - item.z - 0.5) < 0.6));
  }

  private toy(village: Village) {
    const spots = village.placed(this.place).filter((item) => PLAY[item.kind]).flatMap((item) => [-0.75, 0.75].map((side) => ({ act: PLAY[item.kind], x: item.x + 0.5 + side, z: item.z + 0.6 })));
    const free = spots.filter(({ x, z }) => village.connected(this.place, 6, 9.4, x, z));
    return free.length ? pick(free) : null;
  }

  update(dt: number, village: Village, player: Walker) {
    this.time += dt;
    for (const buddy of this.buddies.values()) {
      if (!buddy.pet) this.rest(buddy, dt, player);
      else if (buddy.pet.id === village.save.out) this.follow(buddy, dt, village, player);
      else this.wander(buddy, dt, village);
    }
  }

  private rest(buddy: Buddy, dt: number, player: Walker) {
    if (buddy.act && buddy.act.until < this.time) buddy.act = null;
    buddy.wait -= dt;
    if (buddy.wait < 0) {
      buddy.wait = 4 + Math.random() * 6;
      if (Math.hypot(buddy.x - player.x, buddy.z - player.z) < 4) this.perform(buddy, pick(['wave', 'hop', 'happy']), 1.6);
    }
    buddy.sideways = player.x - buddy.x;
    buddy.figure.update(dt, buddy.x, buddy.z, 0, buddy.sideways, buddy.act?.act ?? null, 0.2);
  }

  private follow(buddy: Buddy, dt: number, village: Village, player: Walker) {
    const pet = buddy.pet!;
    const away = Math.hypot(buddy.x - player.x, buddy.z - player.z);
    if (pet.asleep) {
      if (away < 6) { this.settle(buddy, dt, 0); return; }
      pet.asleep = false;
      buddy.figure.bump();
    }
    const last = this.trail.at(-1);
    if (!last || Math.hypot(last.x - player.x, last.z - player.z) > CRUMB) this.trail.push({ x: player.x, z: player.z });
    if (away > 9 || this.trail.length > 80) { this.beside(buddy, village, player); this.settle(buddy, dt, 0); return; }
    let behind = 0;
    let from = { x: player.x, z: player.z };
    let keep = 0;
    for (let i = this.trail.length - 1; i >= 0; i--) {
      behind += Math.hypot(this.trail[i].x - from.x, this.trail[i].z - from.z);
      from = this.trail[i];
      if (behind >= GAP) { keep = i + 1; break; }
    }
    const goals = this.trail.slice(0, keep);
    if (!goals.length || away < 0.7) { this.trail.splice(0, Math.max(0, keep - 1)); this.idle(buddy, dt); return; }
    const least = player.speed > 0.2 ? player.speed * 0.6 : 1.5;
    const speed = Math.min(8, Math.max(least, player.speed + (away - GAP - CRUMB) * 5));
    this.step(buddy, goals, speed, dt);
    this.trail.splice(0, keep - goals.length);
  }

  private step(buddy: Buddy, path: { x: number; z: number }[], speed: number, dt: number) {
    let left = speed * dt;
    const fromX = buddy.x;
    const fromZ = buddy.z;
    while (path.length && left > 0) {
      const away = Math.hypot(path[0].x - buddy.x, path[0].z - buddy.z);
      if (away <= left) { Object.assign(buddy, path.shift()); left -= away; continue; }
      buddy.x += ((path[0].x - buddy.x) / away) * left;
      buddy.z += ((path[0].z - buddy.z) / away) * left;
      left = 0;
    }
    const dx = buddy.x - fromX;
    if (Math.abs(dx) > Math.max(0.001, Math.abs(buddy.z - fromZ) * 0.2)) buddy.sideways = Math.sign(dx);
    buddy.act = null;
    buddy.figure.update(dt, buddy.x, buddy.z, dt > 0 ? Math.hypot(dx, buddy.z - fromZ) / dt : 0, buddy.sideways, null);
  }

  private idle(buddy: Buddy, dt: number) {
    const mood = moodOf(buddy.pet!);
    if (buddy.act && buddy.act.until < this.time) buddy.act = null;
    buddy.wait -= dt;
    if (!buddy.act && buddy.wait < 0) {
      buddy.wait = 5 + Math.random() * 7;
      if (mood === 'delighted') this.perform(buddy, pick(['hop', 'dance', 'wave']), 2.4);
      else if (mood === 'content') this.perform(buddy, pick(['wave', 'talk']), 1.4);
      else { this.perform(buddy, 'sad', 3); buddy.bubble = this.time + 3; }
    }
    this.settle(buddy, dt, 0);
  }

  private wander(buddy: Buddy, dt: number, village: Village) {
    const pet = buddy.pet!;
    const go = (x: number, z: number) => {
      const [w, d] = village.size(this.place);
      buddy.path = findPath(village.solidGrid(this.place), w, d, buddy.x, buddy.z, x, z) ?? [];
    };
    if (village.blocked(this.place, buddy.x, buddy.z)) { buddy.path = []; this.anywhere(buddy, village); }
    if (pet.asleep) {
      const bed = this.bed(buddy, village);
      const goal = bed ? { x: bed.x + 0.5, z: bed.z + 0.5 } : buddy;
      if (Math.hypot(goal.x - buddy.x, goal.z - buddy.z) < 0.15) { this.settle(buddy, dt, bed ? 0.2 : 0); return; }
      if (!buddy.path.length) go(goal.x, goal.z);
      if (!buddy.path.length) { this.settle(buddy, dt, 0); return; }
      this.step(buddy, buddy.path, 1.6, dt);
      return;
    }
    if (buddy.path.length) {
      if (buddy.path.some(({ x, z }) => village.blocked(this.place, x, z))) { buddy.path = []; buddy.play = null; }
      else { this.step(buddy, buddy.path, 1.5, dt); return; }
    }
    if (buddy.play) { this.perform(buddy, buddy.play, 2.6); buddy.play = null; }
    buddy.wait -= dt;
    if (buddy.wait < 0 && !buddy.act) {
      buddy.wait = 3 + Math.random() * 6;
      const toy = Math.random() < 0.5 ? this.toy(village) : null;
      if (toy) { go(toy.x, toy.z); buddy.play = buddy.path.length || Math.hypot(toy.x - buddy.x, toy.z - buddy.z) < 0.6 ? toy.act : null; }
      else if (Math.random() < 0.6) { const goal = this.open(village); go(goal.x, goal.z); }
      else { buddy.wait = 0; this.idle(buddy, dt); return; }
    }
    if (buddy.act && buddy.act.until < this.time) buddy.act = null;
    this.settle(buddy, dt, 0);
  }

  private settle(buddy: Buddy, dt: number, lift: number) {
    buddy.figure.update(dt, buddy.x, buddy.z, 0, buddy.sideways, buddy.pet?.asleep ? 'rest' : buddy.act?.act ?? null, lift);
  }

  private perform(buddy: Buddy, act: Act, seconds: number) {
    buddy.act = { act, until: this.time + seconds };
  }

  react(id: number, act: Act, seconds = 1.6) {
    const buddy = this.buddies.get(`${id}`);
    if (!buddy) return null;
    this.perform(buddy, act, seconds);
    buddy.figure.bump();
    return { x: buddy.x, z: buddy.z };
  }

  cuddle(pet: Pet, now: number) {
    const pleased = cuddle(pet, now);
    this.react(pet.id, pet.asleep ? 'rest' : 'happy');
    return pleased;
  }

  nearest(x: number, z: number, reach: number) {
    let best: Pet | null = null;
    let least = reach;
    for (const { pet, x: bx, z: bz } of this.buddies.values()) {
      const away = Math.hypot(bx - x, bz - z);
      if (pet && away < least) { least = away; best = pet; }
    }
    return best;
  }

  owned() {
    return [...this.buddies.values()].flatMap(({ pet, x, z }) => (pet ? [{ pet, x, z }] : []));
  }

  thoughts(): Thought[] {
    return [...this.buddies.values()].flatMap(({ pet, x, z, bubble }) => {
      if (!pet) return [];
      const thought = THOUGHTS[moodOf(pet)];
      return thought && (pet.asleep || bubble > this.time) ? [{ x, y: 1.35, z, ...thought }] : [];
    });
  }

  show(visible: boolean) {
    this.group.visible = visible;
  }

  clear() {
    this.wanted++;
    this.buddies.forEach(({ figure }) => figure.dispose());
    this.buddies.clear();
    this.trail = [];
    this.place = '';
  }
}
