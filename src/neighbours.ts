import type * as THREE from 'three';
import { MINITEEN, byId, type Hobby, type Miniteen, type Stop } from './characters.ts';
import { Prop } from './field.ts';
import { Figure, loadArt, type Act } from './figures.ts';
import { ACTS as POSES, actOf } from './playback.ts';
import { PLAZA } from './island.ts';
import { findPath } from './nav.ts';
import { seatsOf, type Seat } from './seats.ts';
import { doorOf, type Placed, type Village } from './village.ts';

export const HOBBY_MODEL: Record<Hobby, string> = { exercise: 'weights', games: 'arcade', music: 'guitar', dance: 'speaker', reading: 'bookshelf', cooking: 'stove', garden: 'potplant', tea: 'teaset', fishing: 'fish', puzzles: 'puzzlebox' };
const ACTS: Record<Hobby, (Act | null)[]> = { exercise: ['hop', 'hop', null], games: ['happy', null], music: ['happy', 'dance', null], dance: ['dance', 'dance', 'happy'], reading: [null], cooking: ['happy', null], garden: [null, 'happy'], tea: [null, 'happy'], fishing: [null], puzzles: [null, 'hop'] };
const TOOLS: Record<Hobby, string | null> = { exercise: 'barbell', games: 'puzzlebox', music: 'guitar', dance: null, reading: 'openbook', cooking: 'pan', garden: 'watercan', tea: 'teacup', fishing: 'rod', puzzles: 'puzzlebox' };
const SPOTS: Record<string, [number, number, number]> = { plaza: [PLAZA.x, PLAZA.z + 4, 5], beach: [62, 97, 8], wood: [58, 24, 6], river: [81, 48, 4], garden: [44, 66, 5], shop: [62, 48, 2.5], cafe: [72, 57, 2.5] };

export class Neighbour {
  figure: Figure | null = null;
  x = 0;
  z = 0;
  speed = 0;
  sideways = 0;
  inside = true;
  asleep = false;
  held = false;
  bubble: { model?: string; text?: string; until: number } | null = null;
  stop: Stop = { spot: 'inside', doing: 'sleep' };
  private path: { x: number; z: number }[] = [];
  private act: Act | null = null;
  private tool: Prop | null = null;
  private toolUp = 0;
  private near = false;
  seat: Seat | null = null;
  private bound: Seat | null = null;
  private reply: { act: Act; until: number } | null = null;
  private greeted = -Infinity;
  private think = Math.random() * 2;
  private goal = '';

  constructor(readonly character: Miniteen) {}

  door(village: Village) {
    const home = village.placed('island').find((item) => item.kind === 'home' && item.owner === this.character.id);
    return home ? doorOf(home) : { x: PLAZA.x, z: PLAZA.z + 4 };
  }

  called = false;
  hiding = false;

  hide(spot: { x: number; z: number }) {
    this.halt();
    Object.assign(this, spot, { hiding: true, held: true, inside: false, called: false });
    this.figure?.show(true);
  }

  reveal() {
    this.hiding = this.held = false;
    this.think = 2;
  }

  arrive(village: Village) {
    this.stop = village.stop(this.character.id);
    const door = this.door(village);
    this.inside = this.stop.spot === 'inside';
    this.asleep = this.stop.doing === 'sleep';
    Object.assign(this, door);
    if (!this.inside && this.stop.spot !== 'home') {
      const target = this.pickSpot(village);
      if (target) Object.assign(this, target);
    }
    this.goal = this.stop.spot + this.stop.doing;
  }

  pickSpot(village: Village) {
    const door = this.door(village);
    const [cx, cz, r] = this.stop.spot === 'home' ? [door.x, door.z + 1.5, 2.5] : SPOTS[this.stop.spot] ?? SPOTS.plaza;
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const reach = Math.sqrt(Math.random()) * r;
      const x = Math.floor(cx + Math.cos(angle) * reach) + 0.5;
      const z = Math.floor(cz + Math.sin(angle) * reach) + 0.5;
      if (!village.blocked('island', x, z)) return { x, z };
    }
    return null;
  }

  get free() {
    return !this.inside && !this.held && !this.asleep;
  }

  answer(act: Act, now: number, seconds: number, towards: number) {
    if (!this.free) return;
    this.reply = { act, until: now + seconds };
    if (!this.seat) this.path = [];
    this.sideways = towards - this.x;
  }

  uses(item: Placed) {
    return this.seat?.item === item || this.bound?.item === item;
  }

  get sitting() {
    return (this.seat ?? this.bound)?.key;
  }

  rise() {
    if (this.seat) Object.assign(this, this.seat.exit);
    this.seat = this.bound = null;
  }

  update(dt: number, now: number, village: Village, mayPlan: () => boolean, player: { x: number; z: number } | null) {
    this.speed = 0;
    this.now = now;
    this.near = Boolean(player && Math.abs(player.x - this.x) < 17 && Math.abs(player.z - this.z) < 13);
    if (this.held) {
      this.settle(dt, village.mood(this.character.id));
      return;
    }
    if (this.called && this.free) {
      if (player) this.sideways = player.x - this.x;
      this.settle(dt, null);
      return;
    }
    if (player && this.free && !this.path.length && now - this.greeted > 90 && Math.hypot(player.x - this.x, player.z - this.z) < 4) {
      this.greeted = now;
      if (village.mood(this.character.id) !== 'sad') this.answer('wave', now, 1.5, player.x);
    }
    if (this.reply && now < this.reply.until && !this.inside) {
      this.settle(dt, this.seat ? null : this.reply.act);
      return;
    }
    this.reply = null;
    this.think -= dt;
    if (this.path.length) this.walk(dt);
    else if (this.think <= 0 && mayPlan()) this.plan(now, village);
    const mood = village.mood(this.character.id);
    this.figure?.show(!this.inside);
    if (this.inside && this.tool) this.tool.group.visible = false;
    if (!this.inside) this.settle(dt, this.speed ? null : mood === 'sad' ? 'sad' : this.act);
  }

  private now = 0;

  private settle(dt: number, act: Act | null) {
    const { seat } = this;
    act = this.useTool(dt, act);
    if (seat) this.figure?.update(dt, seat.x, seat.z, 0, this.sideways, seat.away ? 'idle' : 'sit', seat.height - 0.38);
    else this.figure?.update(dt, this.x, this.z, this.speed, this.sideways, act);
  }

  heard: { x: number; z: number; act: Act | null; lift: number; speed: number } | null = null;

  tell() {
    const { shown } = this.figure ?? { shown: { x: this.x, z: this.z, act: null, lift: 0 } };
    const busy = this.toolUp > 0.5;
    const state = Number(this.inside) + Number(this.asleep) * 2 + Number(busy) * 4;
    return this.inside ? [state, 0, 0, 0, 0] : [state, Math.round(shown.x * 100), Math.round(shown.z * 100), busy || !shown.act ? -1 : POSES.indexOf(shown.act), Math.round(shown.lift * 100)];
  }

  hear([state, x, z, act, lift]: number[]) {
    this.inside = Boolean(state & 1);
    this.asleep = Boolean(state & 2);
    this.stop = state & 1 ? { spot: 'inside', doing: state & 2 ? 'sleep' : 'stroll' } : { spot: 'plaza', doing: state & 4 ? 'hobby' : 'stroll' };
    this.goal = this.stop.spot + this.stop.doing;
    if (this.inside) return;
    const first = !this.heard;
    this.heard = { x: x / 100, z: z / 100, act: actOf(POSES[act] ?? ''), lift: lift / 100, speed: 0 };
    const away = Math.hypot(this.heard.x - this.x, this.heard.z - this.z);
    this.heard.speed = away / 1.1;
    if (first || away > 7) Object.assign(this, { x: this.heard.x, z: this.heard.z });
  }

  mime(dt: number, now: number, player: { x: number; z: number } | null) {
    const { heard } = this;
    this.now = now;
    this.speed = 0;
    this.near = Boolean(player && Math.abs(player.x - this.x) < 17 && Math.abs(player.z - this.z) < 13);
    this.figure?.show(!this.inside);
    if (this.inside) { if (this.tool) this.tool.group.visible = false; return; }
    if (!heard || this.held || this.called) { this.settle(dt, null); return; }
    const dx = heard.x - this.x;
    const dz = heard.z - this.z;
    const away = Math.hypot(dx, dz);
    if (away > 0.03) {
      const step = Math.min(1, (heard.speed * dt) / away);
      this.x += dx * step;
      this.z += dz * step;
      this.speed = heard.speed;
      this.sideways = dx / away;
    }
    this.figure?.update(dt, this.x, this.z, this.speed, this.sideways, this.useTool(dt, this.speed ? null : heard.act), this.speed ? 0 : heard.lift);
  }

  private useTool(dt: number, act: Act | null): Act | null {
    const { hobby } = this.character;
    const model = TOOLS[hobby];
    const busy = Boolean(model && this.near && this.stop.doing === 'hobby' && !this.speed && !this.seat && !this.held && !this.called && !this.reply && this.free && act !== 'sad' && act !== 'dance' && this.goal === this.stop.spot + this.stop.doing);
    this.toolUp = Math.max(0, Math.min(1, this.toolUp + (busy ? dt : -dt) * 4));
    if (this.figure) this.figure.flex.roll = this.figure.flex.squat = this.figure.flex.rise = 0;
    if (!this.toolUp || !model) {
      if (this.tool) this.tool.group.visible = false;
      return act;
    }
    this.tool ??= this.makeTool(model);
    this.tool.group.visible = true;
    const { tool, x, z, now, toolUp, figure } = this;
    const side = this.sideways < 0 ? -1 : 1;
    const turn = side > 0 ? 0 : Math.PI;
    const wave = Math.sin(now * 2.4 + this.offset);
    if (hobby === 'exercise') {
      tool.set(x, 1.74 + wave * 0.2, z + 0.12, 0, 0.8 * toolUp);
      if (figure) figure.flex.squat = Math.max(0, -wave) * 0.1;
      return 'jump';
    }
    if (hobby === 'fishing') {
      tool.set(x + side * 0.42, 0.55, z + 0.12, 0, toolUp, -side * (0.62 + wave * 0.05));
      return 'idle';
    }
    if (hobby === 'garden') {
      const pour = Math.max(0, wave);
      tool.set(x + side * 0.5, 0.72 + pour * 0.1, z + 0.18, turn, toolUp, -pour * 0.6);
      if (figure) figure.flex.roll = -side * pour * 0.09;
      return 'idle';
    }
    if (hobby === 'music') {
      tool.set(x, 0.42, z + 0.34, 0, 0.62 * toolUp, -0.95 + Math.sin(now * 7) * 0.02);
      if (figure) figure.flex.roll = wave * 0.05;
      return act ?? 'idle';
    }
    if (hobby === 'cooking') {
      const flip = Math.max(0, Math.sin(now * 3.2 + this.offset));
      tool.set(x + side * 0.62, 0.72 + flip * 0.14, z + 0.2, turn, toolUp, flip * 0.3);
      return act ?? 'idle';
    }
    if (hobby === 'reading') {
      tool.set(x, 0.62 + wave * 0.015, z + 0.42, 0, toolUp);
      return 'idle';
    }
    if (hobby === 'tea') {
      const sip = Math.max(0, wave - 0.3) / 0.7;
      tool.set(x + side * (0.42 - sip * 0.24), 0.62 + sip * 0.34, z + 0.34, turn, 0.6 * toolUp, sip * 0.35);
      return sip > 0.5 ? 'rest' : 'idle';
    }
    tool.set(x, 0.6 + wave * 0.03, z + 0.42, now * 0.9 + this.offset, 0.42 * toolUp, wave * 0.3);
    return act === 'hop' ? 'idle' : act ?? 'idle';
  }

  private offset = Math.random() * 6;

  private makeTool(model: string) {
    const prop = new Prop(model);
    this.figure?.root.parent?.add(prop.group);
    return prop;
  }

  private walk(dt: number) {
    const next = this.path[0];
    const dx = next.x - this.x;
    const dz = next.z - this.z;
    const away = Math.hypot(dx, dz);
    this.speed = 2.7;
    this.sideways = dx / Math.max(away, 0.01);
    if (away < this.speed * dt + 0.02) {
      this.x = next.x;
      this.z = next.z;
      this.path.shift();
      if (!this.path.length) {
        this.think = 0.3;
        if (this.bound && Math.hypot(this.bound.exit.x - this.x, this.bound.exit.z - this.z) < 1.3) {
          this.seat = this.bound;
          this.think = 14 + Math.random() * 14;
        }
        this.bound = null;
      }
    } else {
      this.x += (dx / away) * this.speed * dt;
      this.z += (dz / away) * this.speed * dt;
    }
  }

  private plan(now: number, village: Village) {
    this.rise();
    this.stop = village.stop(this.character.id);
    this.asleep = this.stop.doing === 'sleep';
    const goal = this.stop.spot + this.stop.doing;
    const door = this.door(village);
    if (this.stop.spot === 'inside') {
      if (this.inside || Math.hypot(door.x - this.x, door.z - this.z) < 0.6) {
        this.inside = true;
        this.think = 5;
      } else this.goTo(village, door.x, door.z);
      return;
    }
    if (this.inside) {
      Object.assign(this, door);
      this.inside = false;
    }
    const moved = goal !== this.goal;
    this.goal = goal;
    if (moved || Math.random() < (this.stop.doing === 'stroll' ? 0.8 : 0.3)) {
      this.act = null;
      if (!moved && this.findSeat(village)) return;
      const spot = this.pickSpot(village);
      if (spot) this.goTo(village, spot.x, spot.z);
      this.think = 1 + Math.random() * 2;
      return;
    }
    const acts = ACTS[this.character.hobby];
    if (this.stop.doing === 'party') this.act = Math.random() < 0.75 ? 'dance' : 'happy';
    else this.act = this.stop.doing === 'hobby' ? acts[Math.floor(Math.random() * acts.length)] : Math.random() < 0.3 ? 'happy' : null;
    if (this.stop.doing === 'hobby' && Math.random() < 0.6) this.bubble = { model: HOBBY_MODEL[this.character.hobby], until: now + 2.6 };
    this.think = 4 + Math.random() * 5;
  }

  taken: (seat: Seat) => boolean = () => false;

  private findSeat(village: Village) {
    if (Math.random() > 0.55) return false;
    const near = village.placed('island').filter((item) => Math.abs(item.x - this.x) < 11 && Math.abs(item.z - this.z) < 9).flatMap(seatsOf).filter((seat) => !seat.nap && !this.taken(seat) && !village.blocked('island', seat.exit.x, seat.exit.z));
    if (!near.length) return false;
    const seat = near[Math.floor(Math.random() * near.length)];
    this.goTo(village, seat.exit.x, seat.exit.z);
    if (!this.path.length) return false;
    this.bound = seat;
    return true;
  }

  goTo(village: Village, x: number, z: number) {
    const [w, d] = village.size('island');
    const path = village.connected('island', this.x, this.z, x, z) && findPath(village.solidGrid('island'), w, d, this.x, this.z, x, z);
    if (path) this.path = path;
    else if (village.blocked('island', this.x, this.z)) Object.assign(this, this.door(village));
  }

  halt() {
    this.toolUp = 0;
    if (this.tool) this.tool.group.visible = false;
    if (this.figure) Object.assign(this.figure.flex, { roll: 0, squat: 0, rise: 0 });
    this.rise();
    this.path = [];
    this.act = null;
    this.think = 1.5;
  }

  dispose() {
    this.figure?.dispose();
    this.tool?.dispose();
  }
}

export class Neighbourhood {
  list: Neighbour[] = [];
  onMeet: (a: Neighbour, b: Neighbour) => void = () => undefined;
  onSquabble: () => void = () => undefined;
  playerSeat: string | null = null;
  puppets = false;
  occupied: (seat: Seat) => boolean = () => false;
  private meetIn = 3;
  private turn = 0;

  constructor(private parent: THREE.Object3D) {}

  async sync(village: Village) {
    const wanted = village.save.residents;
    this.list.filter((n) => !wanted.includes(n.character.id)).forEach((n) => n.dispose());
    this.list = this.list.filter((n) => wanted.includes(n.character.id));
    await Promise.all(wanted.filter((id) => !this.list.some((n) => n.character.id === id)).map(async (id) => {
      const neighbour = new Neighbour(byId.get(id)!);
      neighbour.taken = (seat) => this.playerSeat === seat.key || this.occupied(seat) || this.list.some((other) => other !== neighbour && other.sitting === seat.key);
      neighbour.arrive(village);
      this.list.push(neighbour);
      neighbour.figure = new Figure(await loadArt(id)).addTo(this.parent);
      neighbour.figure.show(!neighbour.inside);
    }));
  }

  settle(village: Village, puppets: boolean) {
    this.puppets = puppets;
    for (const n of this.list) {
      n.halt();
      Object.assign(n, { held: false, hiding: false, called: false, bubble: null, heard: null });
      n.arrive(village);
      n.figure?.show(!n.inside);
    }
  }

  tell() {
    return this.list.flatMap((n) => [MINITEEN.indexOf(n.character), ...n.tell()]);
  }

  hear(crowd: number[]) {
    for (let i = 0; i + 5 < crowd.length; i += 6) this.list.find((n) => n.character === MINITEEN[crowd[i]])?.hear(crowd.slice(i + 1, i + 6));
  }

  update(dt: number, now: number, village: Village, player: { x: number; z: number } | null) {
    if (this.puppets) { this.list.forEach((n) => n.mime(dt, now, player)); return; }
    this.turn = (this.turn + 1) % Math.max(1, this.list.length);
    this.list.forEach((neighbour, i) => neighbour.update(dt, now, village, () => i === this.turn, player));
    this.meetIn -= dt;
    if (this.meetIn > 0) return;
    this.meetIn = 5;
    const out = this.list.filter((n) => !n.inside && !n.held && !n.speed);
    for (const a of out) for (const b of out) {
      if (a.character.id >= b.character.id || Math.hypot(a.x - b.x, a.z - b.z) > 2.6 || Math.random() > 0.35) continue;
      a.sideways = b.x - a.x;
      b.sideways = a.x - b.x;
      const squabbled = village.meet(a.character.id, b.character.id);
      const model = squabbled ? 'stone' : HOBBY_MODEL[a.character.hobby];
      a.bubble = { model, until: now + 2.6 };
      b.bubble = { model: squabbled ? 'stone' : 'fruit', until: now + 3.4 };
      if (squabbled) this.onSquabble();
      this.onMeet(a, b);
      return;
    }
  }
}
