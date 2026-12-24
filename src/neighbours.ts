import type * as THREE from 'three';
import { byId, type Hobby, type Miniteen, type Stop } from './characters.ts';
import { Figure, loadArt, type Act } from './figures.ts';
import { PLAZA } from './island.ts';
import { findPath } from './nav.ts';
import { seatsOf, type Seat } from './seats.ts';
import { doorOf, type Placed, type Village } from './village.ts';

export const HOBBY_MODEL: Record<Hobby, string> = { exercise: 'weights', games: 'arcade', music: 'guitar', dance: 'speaker', reading: 'bookshelf', cooking: 'stove', garden: 'potplant', tea: 'teaset', fishing: 'fish', puzzles: 'puzzlebox' };
const ACTS: Record<Hobby, (Act | null)[]> = { exercise: ['hop', 'hop', null], games: ['happy', null], music: ['happy', 'dance', null], dance: ['dance', 'dance', 'happy'], reading: [null], cooking: ['happy', null], garden: [null, 'happy'], tea: [null, 'happy'], fishing: [null], puzzles: [null, 'hop'] };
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
    if (!this.inside) this.settle(dt, this.speed ? null : mood === 'sad' ? 'sad' : this.act);
  }

  private settle(dt: number, act: Act | null) {
    const { seat } = this;
    if (seat) this.figure?.update(dt, seat.x, seat.z, 0, this.sideways, seat.away ? null : 'sit', seat.height - 0.38);
    else this.figure?.update(dt, this.x, this.z, this.speed, this.sideways, act);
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
    this.act = this.stop.doing === 'hobby' ? acts[Math.floor(Math.random() * acts.length)] : Math.random() < 0.3 ? 'happy' : null;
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
    this.rise();
    this.path = [];
    this.act = null;
    this.think = 1.5;
  }

  dispose() {
    this.figure?.dispose();
  }
}

export class Neighbourhood {
  list: Neighbour[] = [];
  onMeet: (a: Neighbour, b: Neighbour) => void = () => undefined;
  onSquabble: () => void = () => undefined;
  playerSeat: string | null = null;
  private meetIn = 3;
  private turn = 0;

  constructor(private parent: THREE.Object3D) {}

  async sync(village: Village) {
    const wanted = village.save.residents;
    this.list.filter((n) => !wanted.includes(n.character.id)).forEach((n) => n.dispose());
    this.list = this.list.filter((n) => wanted.includes(n.character.id));
    await Promise.all(wanted.filter((id) => !this.list.some((n) => n.character.id === id)).map(async (id) => {
      const neighbour = new Neighbour(byId.get(id)!);
      neighbour.taken = (seat) => this.playerSeat === seat.key || this.list.some((other) => other !== neighbour && other.sitting === seat.key);
      neighbour.arrive(village);
      this.list.push(neighbour);
      neighbour.figure = new Figure(await loadArt(id)).addTo(this.parent);
      neighbour.figure.show(!neighbour.inside);
    }));
  }

  update(dt: number, now: number, village: Village, player: { x: number; z: number } | null) {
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
