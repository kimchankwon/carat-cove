import type * as THREE from 'three';
import { byId, type Hobby, type Miniteen, type Stop } from './characters.ts';
import { Figure, loadArt, type Pose } from './figures.ts';
import { PLAZA } from './island.ts';
import { findPath } from './nav.ts';
import { doorOf, type Village } from './village.ts';

export const HOBBY_MODEL: Record<Hobby, string> = { exercise: 'weights', games: 'arcade', music: 'guitar', dance: 'speaker', reading: 'bookshelf', cooking: 'stove', garden: 'potplant', tea: 'teaset', fishing: 'fish', puzzles: 'puzzlebox' };
const ACTS: Record<Hobby, (Pose | 'dance' | 'hop' | null)[]> = { exercise: ['hop', 'hop', null], games: ['happy', null], music: ['happy', 'dance', null], dance: ['dance', 'dance', 'happy'], reading: [null], cooking: ['happy', null], garden: [null, 'happy'], tea: [null, 'happy'], fishing: [null], puzzles: [null, 'hop'] };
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
  bubble: { model: string; until: number } | null = null;
  stop: Stop = { spot: 'inside', doing: 'sleep' };
  private path: { x: number; z: number }[] = [];
  private act: Pose | 'dance' | 'hop' | null = null;
  private think = Math.random() * 2;
  private goal = '';

  constructor(readonly character: Miniteen) {}

  door(village: Village) {
    const home = village.placed('island').find((item) => item.kind === 'home' && item.owner === this.character.id);
    return home ? doorOf(home) : { x: PLAZA.x, z: PLAZA.z + 4 };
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

  update(dt: number, now: number, village: Village, mayPlan: () => boolean) {
    this.speed = 0;
    if (this.held) {
      this.figure?.update(dt, this.x, this.z, 0, this.sideways, village.mood(this.character.id));
      return;
    }
    this.think -= dt;
    if (this.path.length) this.walk(dt);
    else if (this.think <= 0 && mayPlan()) this.plan(now, village);
    const mood = village.mood(this.character.id);
    this.figure?.show(!this.inside);
    if (!this.inside) this.figure?.update(dt, this.x, this.z, this.speed, this.sideways, this.speed ? null : mood === 'sad' ? 'sad' : this.act);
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
      if (!this.path.length) this.think = 0.3;
    } else {
      this.x += (dx / away) * this.speed * dt;
      this.z += (dz / away) * this.speed * dt;
    }
  }

  private plan(now: number, village: Village) {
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
      const spot = this.pickSpot(village);
      this.act = null;
      if (spot) this.goTo(village, spot.x, spot.z);
      this.think = 1 + Math.random() * 2;
      return;
    }
    const acts = ACTS[this.character.hobby];
    this.act = this.stop.doing === 'hobby' ? acts[Math.floor(Math.random() * acts.length)] : Math.random() < 0.3 ? 'happy' : null;
    if (this.stop.doing === 'hobby' && Math.random() < 0.6) this.bubble = { model: HOBBY_MODEL[this.character.hobby], until: now + 2.6 };
    this.think = 4 + Math.random() * 5;
  }

  goTo(village: Village, x: number, z: number) {
    const [w, d] = village.size('island');
    const path = findPath(village.solidGrid('island'), w, d, this.x, this.z, x, z);
    if (path) this.path = path;
    else if (village.blocked('island', this.x, this.z)) Object.assign(this, this.door(village));
  }

  halt() {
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
  private meetIn = 3;
  private turn = 0;

  constructor(private parent: THREE.Object3D) {}

  async sync(village: Village) {
    const wanted = village.save.residents;
    this.list.filter((n) => !wanted.includes(n.character.id)).forEach((n) => n.dispose());
    this.list = this.list.filter((n) => wanted.includes(n.character.id));
    await Promise.all(wanted.filter((id) => !this.list.some((n) => n.character.id === id)).map(async (id) => {
      const neighbour = new Neighbour(byId.get(id)!);
      neighbour.arrive(village);
      this.list.push(neighbour);
      neighbour.figure = new Figure(await loadArt(id)).addTo(this.parent);
      neighbour.figure.show(!neighbour.inside);
    }));
  }

  update(dt: number, now: number, village: Village) {
    this.turn = (this.turn + 1) % Math.max(1, this.list.length);
    this.list.forEach((neighbour, i) => neighbour.update(dt, now, village, () => i === this.turn));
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
