import type * as THREE from 'three';
import type { Bits } from './bits.ts';
import type { Act, Figure } from './figures.ts';
import { Prop, type Field } from './field.ts';
import { ITEMS } from './items.ts';
import { footprint, type Placed } from './village.ts';

export type Job = 'shake' | 'mine' | 'dig' | 'pluck' | 'water' | 'pull' | 'net' | 'reach' | 'wish' | 'craft' | 'plant';
interface Found { item: string; amount: number }
export interface Order {
  job: Job;
  x: number;
  z: number;
  placed?: Placed;
  hit?: () => Found[] | void;
  done?: () => void;
}
const JOBS: Record<Job, { length: number; hit: number; strikes: number[]; tool?: string }> = {
  shake: { length: 1.7, hit: 0.8, strikes: [0.18, 0.42, 0.66] },
  mine: { length: 1.45, hit: 0.9, strikes: [0.42, 0.9], tool: 'pickaxe' },
  dig: { length: 1.6, hit: 1.02, strikes: [0.36, 0.92], tool: 'shovel' },
  pluck: { length: 0.62, hit: 0.24, strikes: [0.24] },
  water: { length: 1.35, hit: 0.95, strikes: [0.3], tool: 'watercan' },
  pull: { length: 1.25, hit: 0.72, strikes: [0.22, 0.48, 0.72] },
  net: { length: 0.7, hit: 0.34, strikes: [0.34], tool: 'bugnet' },
  reach: { length: 0.55, hit: 0.26, strikes: [0.26] },
  wish: { length: 1.7, hit: 0.75, strikes: [0.75] },
  craft: { length: 1.35, hit: 1.1, strikes: [0.3, 0.62, 0.94], tool: 'hammer' },
  plant: { length: 0.75, hit: 0.4, strikes: [0.4] },
};

interface Toss { prop: Prop; x: number; y: number; z: number; age: number; from: number; land: number; spin: number; to: { x: number; z: number }; height: number; size: number }
const FALL = 0.42;
const FLY = 0.38;
const ease = (t: number) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const between = (t: number, from: number, to: number) => ease((t - from) / (to - from));

export class Actions {
  onStrike: (job: Job, index: number) => void = () => undefined;
  private now: (Order & { age: number; side: number; tool: Prop | null; struck: number; hitDone: boolean }) | null = null;
  private tosses: Toss[] = [];
  private pops: { placed: Placed; age: number; field: Field }[] = [];

  constructor(private parent: THREE.Object3D, private bits: Bits, private calm: boolean) {}

  get busy() {
    return this.now !== null;
  }

  get act(): Act | null {
    const { now } = this;
    if (!now) return null;
    const { job, age } = now;
    if (job === 'shake') return age < 1 ? 'jump' : 'happy';
    if (job === 'wish') return age < 0.75 ? 'rest' : 'hold';
    if (job === 'pull') return age < 0.72 ? 'idle' : 'hold';
    if (job === 'reach') return 'jump';
    if (job === 'mine') return (age > 0.1 && age < 0.36) || (age > 0.56 && age < 0.84) ? 'jump' : 'idle';
    if (job === 'craft') return Math.sin(age * 19.6 - 1.2) > 0.2 ? 'happy' : 'idle';
    if (job === 'net') return age < 0.26 ? 'jump' : 'happy';
    return 'idle';
  }

  start(order: Order, player: { x: number; sideways: number }) {
    if (this.now) return;
    if (this.calm) { order.hit?.(); order.done?.(); return; }
    const gap = order.x - player.x;
    const side = Math.abs(gap) > 0.12 ? Math.sign(gap) : Math.sign(player.sideways) || 1;
    const { tool } = JOBS[order.job];
    const prop = tool ? new Prop(tool) : null;
    if (prop) { prop.set(0, -9, 0); this.parent.add(prop.group); }
    this.now = { ...order, age: 0, side, tool: prop, struck: 0, hitDone: false };
    player.sideways = side;
  }

  toss(item: string, from: { x: number; y: number; z: number }, to: { x: number; z: number }, wait = 0, height = 1.35, falls = from.y > 1) {
    if (this.calm) return;
    const { model, color } = ITEMS[item];
    const prop = new Prop(model, color);
    prop.set(0, -9, 0);
    this.parent.add(prop.group);
    this.tosses.push({ prop, ...from, age: -wait, from: from.y, land: falls ? FALL + 0.22 : 0, spin: Math.random() * 6, to, height, size: 0.8 });
  }

  pop(placed: Placed, field: Field) {
    if (this.calm) return;
    this.pops = this.pops.filter((one) => one.placed !== placed);
    this.pops.push({ placed, age: 0, field });
  }

  update(dt: number, player: { x: number; z: number }, figure: Figure | null, field: Field) {
    if (this.pops.length) this.pops = this.pops.filter((one) => {
      one.age += dt;
      const over = one.age > 0.55;
      const wobble = over ? 0 : Math.sin(one.age * 20) * Math.exp(-one.age * 7) * 0.24;
      one.field.nudge(one.placed, 0, 1 - wobble);
      return !over;
    });
    this.work(dt, player, figure, field);
    if (this.tosses.length) this.tosses = this.tosses.filter((toss) => this.fly(toss, dt));
  }

  private work(dt: number, player: { x: number; z: number }, figure: Figure | null, field: Field) {
    const { now } = this;
    if (figure) Object.assign(figure.flex, { roll: 0, squat: 0, shift: 0, rise: 0 });
    if (!now) return;
    now.age += dt;
    const { job, age, side, tool, placed } = now;
    const { length, hit, strikes } = JOBS[job];
    while (now.struck < strikes.length && age >= strikes[now.struck]) this.strike(now, now.struck++);
    if (!now.hitDone && age >= hit) {
      now.hitDone = true;
      const found = now.hit?.();
      if (found) this.scatter(now, found, player);
    }
    const flex = figure?.flex;
    const since = now.struck ? age - strikes[now.struck - 1] : 9;
    const jolt = Math.exp(-since * 8) * (now.struck ? 1 : 0);
    if (job === 'shake') {
      const strength = between(age, 0, 0.14) * (1 - between(age, 0.85, 1.35));
      const swing = Math.sin(age * 13) * strength;
      if (placed) field.nudge(placed, -side * swing * 0.075, 1 + Math.abs(swing) * 0.015);
      if (flex) { flex.roll = -side * (0.13 * strength + swing * 0.11); flex.shift = side * (0.16 * strength + swing * 0.06); flex.squat = Math.abs(swing) * 0.06; }
    } else if (job === 'mine') {
      const wind = age < 0.5 ? between(age, 0.05, 0.28) - between(age, 0.3, 0.42) : between(age, 0.52, 0.76) - between(age, 0.78, 0.9);
      tool?.set(player.x + side * 0.38, 0.62 + wind * 0.3, player.z + 0.14, side > 0 ? 0 : Math.PI, this.shown(age, length), -1.35 + wind * 1.95);
      if (placed) field.nudge(placed, 0, 1 - jolt * 0.16);
      if (flex) { flex.roll = side * (wind * 0.14 - jolt * 0.16); flex.squat = jolt * 0.12; }
    } else if (job === 'dig') {
      const down = age < 0.55 ? between(age, 0.2, 0.36) - between(age, 0.42, 0.55) : between(age, 0.76, 0.92) - between(age, 1.0, 1.16);
      const lever = age < 0.55 ? between(age, 0.42, 0.55) * 0 : between(age, 1.0, 1.16);
      tool?.set(player.x + (now.x - player.x) * 0.62 + side * 0.12, 0.42 - down * 0.4 + lever * 0.2, Math.max(player.z, now.z) + 0.16, side > 0 ? 0 : Math.PI, this.shown(age, length), 0.28 + lever * 0.55);
      if (placed && !now.hitDone) field.nudge(placed, 0, 1 - jolt * 0.35);
      if (flex) { flex.roll = -side * (0.06 + down * 0.1) + side * lever * 0.12; flex.squat = down * 0.13; }
    } else if (job === 'water') {
      const pour = between(age, 0.12, 0.34) - between(age, 1.0, 1.2);
      tool?.set(player.x + side * 0.5, 0.72 + pour * 0.16, player.z + 0.18, side > 0 ? 0 : Math.PI, this.shown(age, length), -pour * 0.62);
      if (pour > 0.7 && Math.random() < dt * 34) this.bits.burst('drop', player.x + side * 1.02, 0.62, player.z + 0.2, 1, 0.25);
      if (placed) field.nudge(placed, Math.sin(age * 12) * 0.07 * pour, 1 + pour * 0.05);
      if (flex) flex.roll = -side * pour * 0.1;
    } else if (job === 'pull') {
      const tug = age < 0.72 ? Math.sin(Math.min(1, since / 0.24) * Math.PI) * (now.struck ? 1 : 0) : 0;
      if (placed && !now.hitDone) field.nudge(placed, side * tug * 0.12, 1 + tug * 0.16);
      if (flex) { flex.squat = age < 0.72 ? 0.12 - tug * 0.05 : 0; flex.roll = side * tug * 0.14; flex.rise = age > 0.72 ? Math.sin(Math.min(1, (age - 0.72) / 0.32) * Math.PI) * 0.3 : 0; }
    } else if (job === 'pluck' || job === 'plant') {
      const bend = between(age, 0, hit) - between(age, hit, hit + 0.26);
      if (placed && !now.hitDone) field.nudge(placed, side * bend * 0.2, 1);
      if (flex) { flex.squat = bend * 0.24; flex.roll = -side * bend * 0.2; }
    } else if (job === 'net') {
      const wind = between(age, 0, 0.16) - between(age, 0.17, 0.34);
      tool?.set(player.x + side * 0.4, 0.6 + wind * 0.25, player.z + 0.2, side > 0 ? 0 : Math.PI, this.shown(age, length), -1.25 + wind * 1.75);
      if (flex) { flex.roll = side * wind * 0.18 - side * jolt * 0.12; flex.shift = side * (1 - wind) * 0.12; flex.squat = jolt * 0.08; }
    } else if (job === 'reach') {
      if (flex) flex.rise = Math.sin(Math.min(1, age / 0.5) * Math.PI) * 0.5;
    } else if (job === 'craft') {
      const beat = (age % 0.32) / 0.32;
      const lift = age < 1 ? Math.sin(beat * Math.PI) : 1 - between(age, 1, 1.2);
      tool?.set(player.x + side * 0.36, 0.62 + lift * 0.12, player.z + 0.16, side > 0 ? 0 : Math.PI, this.shown(age, length), -1.3 + lift * 1.1);
      if (placed) field.nudge(placed, 0, 1 - jolt * 0.07);
      if (flex) flex.squat = jolt * 0.07;
    }
    if (age < length) return;
    this.finish(field);
    now.done?.();
  }

  private shown(age: number, length: number) {
    return Math.max(0.001, Math.min(1, age * 9, (length - age) * 9));
  }

  private strike(now: Order & { side: number }, index: number) {
    const { job, x, z, placed } = now;
    if (job === 'shake' && placed) {
      const middle = placed.x + footprint(placed.kind, placed.turn)[0] / 2;
      this.bits.burst('leaf', middle, 2.3, placed.z + 0.8, 7, 0.9, 1.8);
    } else if (job === 'mine') this.bits.burst('chip', x, 0.7, z + 0.3, 9, 1.2);
    else if (job === 'dig' || job === 'plant') this.bits.burst('dirt', x, 0.12, z + 0.1, 9, 0.8);
    else if (job === 'pull') this.bits.burst('dirt', x, 0.1, z + 0.1, index === 2 ? 12 : 4, 0.8);
    else if (job === 'pluck') this.bits.burst('leaf', x, 0.3, z + 0.1, 3, 0.7);
    else if (job === 'net') this.bits.burst('shine', x, 0.9, z, 6, 0.9);
    else if (job === 'wish') this.bits.burst('shine', x, 2.4, z, 12, 1.1);
    else if (job === 'craft') this.bits.burst('shine', x, 1, z + 0.2, 6, 0.9);
    this.onStrike(job, index);
  }

  private scatter(now: Order, found: Found[], player: { x: number; z: number }) {
    const { job, x, z, placed } = now;
    const items = found.flatMap(({ item, amount }) => Array.from({ length: Math.min(3, amount) }, () => item)).slice(0, 5);
    const middle = placed ? placed.x + footprint(placed.kind, placed.turn)[0] / 2 : x;
    items.forEach((item, i) => {
      if (job === 'shake') this.toss(item, { x: middle + (i - (items.length - 1) / 2) * 0.62, y: 2.1 + (i % 2) * 0.35, z: z + 0.7 + (i % 2) * 0.25 }, player, i * 0.07);
      else if (job === 'wish') this.toss(item, { x: x + 1.4, y: 4.6, z: z - 0.4 }, player, 0, 1, false);
      else this.toss(item, { x: x + (i - (items.length - 1) / 2) * 0.3, y: 0.3, z: z + 0.2 }, player, i * 0.06, 1.7);
    });
  }

  private fly(toss: Toss, dt: number) {
    toss.age += dt;
    const { prop, age, land, to } = toss;
    if (age < 0) return true;
    let { x, y, z } = toss;
    let scale = toss.size * Math.min(1, age * 12 + 0.3);
    if (age < land) {
      const fall = Math.min(1, age / FALL);
      y = age < FALL ? toss.from - (toss.from - 0.18) * fall * fall : 0.18 + Math.sin(((age - FALL) / 0.22) * Math.PI) * 0.26;
    } else {
      const t = Math.min(1, (age - land) / FLY);
      const start = land ? 0.18 : toss.from;
      x += (to.x - x) * t;
      z += (to.z + 0.15 - z) * t;
      y = start + (1.05 - start) * t + Math.sin(t * Math.PI) * (toss.height - 0.6);
      scale *= 1 - t * t * 0.55;
      if (t >= 1) { prop.dispose(); return false; }
    }
    prop.set(x, y, z, 0, scale, Math.sin(age * 7 + toss.spin) * 0.35);
    return true;
  }

  private finish(field: Field) {
    const { now } = this;
    if (!now) return;
    now.tool?.dispose();
    if (now.placed) field.nudge(now.placed, 0, 1);
    this.now = null;
  }

  clear(field: Field) {
    this.finish(field);
    this.tosses.forEach(({ prop }) => prop.dispose());
    this.tosses = [];
    this.pops.forEach(({ placed, field: where }) => where.nudge(placed, 0, 1));
    this.pops = [];
    this.bits.clear();
  }
}
