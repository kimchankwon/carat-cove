import * as THREE from 'three';
import type { Miniteen } from './characters.ts';
import { Figure, type Act, type Art } from './figures.ts';
import { hashText, rgb } from './math.ts';
import { geometryOf } from './models.ts';
import { Prop } from './field.ts';
import { outlineMaterial, propMaterial } from './shading.ts';

type Motion = 'rain' | 'circle' | 'march' | 'swim' | 'tower' | 'rows';
interface Scene { model: string; color?: number; count: number; motion: Motion; act: Act | null; sky: number; copies?: number; big?: number; second?: { model: string; color?: number; count: number; motion: Motion } }

const SCENES: Record<string, Scene> = {
  choitcherry: { model: 'fruit', color: 0xe0314d, count: 24, motion: 'rows', act: null, sky: 0xf6b7c4, copies: 9 },
  jjongtoram: { model: 'fruit', color: 0xffab91, count: 46, motion: 'rain', act: 'happy', sky: 0xffc9b8, big: 3.4 },
  shuasumi: { model: 'guitar', count: 14, motion: 'circle', act: 'sit', sky: 0xa8dcf0 },
  ocl: { model: 'puzzlebox', count: 11, motion: 'tower', act: 'happy', sky: 0xc3aef0 },
  tamtam: { model: 'speaker', count: 16, motion: 'rows', act: 'dance', sky: 0xffbf8a, second: { model: 'bug', color: 0xf2a93b, count: 12, motion: 'circle' } },
  foxdungee: { model: 'bookshelf', color: 0xb9825a, count: 9, motion: 'march', act: null, sky: 0x9a8fd0 },
  ppyopuli: { model: 'bowl', count: 40, motion: 'rain', act: 'rest', sky: 0xf4d9b0 },
  doa: { model: 'flower', color: 0xffc93c, count: 34, motion: 'rows', act: 'happy', sky: 0x9fd4f2 },
  kimja: { model: 'crop', color: 0xd2a45c, count: 34, motion: 'rows', act: 'happy', sky: 0xe9cf9a },
  thepalee: { model: 'teaset', count: 7, motion: 'march', act: 'sit', sky: 0xa8dcc0, second: { model: 'bug', color: 0x7be08a, count: 5, motion: 'swim' } },
  bboogyuli: { model: 'fruit', color: 0xff9a2e, count: 16, motion: 'circle', act: 'happy', sky: 0xffd49a, second: { model: 'microphone', count: 3, motion: 'march' } },
  nonver: { model: 'fish', color: 0x86a5c8, count: 26, motion: 'swim', act: null, sky: 0x9fc3ea },
  chandalee: { model: 'discoball', count: 14, motion: 'rows', act: 'dance', sky: 0xb8a4e6, second: { model: 'crown', count: 7, motion: 'march' } },
  bongbongee: { model: 'lightstick', count: 20, motion: 'rows', act: 'hop', sky: 0xf7b9d2, second: { model: 'snail', color: 0xf7a8b4, count: 4, motion: 'march' } },
};

export const DREAM_LENGTH = 15;
export const DREAM_SPOT = { x: 6, z: 4.6 };
export const skyOf = (id: string) => SCENES[id].sky;

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const spin = new THREE.Quaternion();
const lean = new THREE.Euler();
const size = new THREE.Vector3();
const tint = new THREE.Color();
const SALTS = ['fall', 'pace', 'x', 'z', 'along', 'speed', 'height', 'depth'] as const;
type Salt = (typeof SALTS)[number];
const chance = (i: number, salt: string) => (hashText(`${salt}${i}`) % 1000) / 1000;

class Swarm {
  private body: THREE.InstancedMesh;
  private line: THREE.InstancedMesh;
  private luck: Record<Salt, number>[];

  constructor(parent: THREE.Group, model: string, color: number, private count: number, private motion: Motion, private lane: number) {
    this.body = new THREE.InstancedMesh(geometryOf(model), propMaterial, count);
    this.line = new THREE.InstancedMesh(geometryOf(model), outlineMaterial, count);
    this.line.instanceMatrix = this.body.instanceMatrix;
    this.body.frustumCulled = this.line.frustumCulled = false;
    for (let i = 0; i < count; i++) this.body.setColorAt(i, tint.setRGB(...rgb(color)));
    this.luck = Array.from({ length: count }, (_, i) => Object.fromEntries(SALTS.map((salt) => [salt, chance(i, salt)])) as Record<Salt, number>);
    parent.add(this.body, this.line);
  }

  update(time: number) {
    for (let i = 0; i < this.count; i++) {
      const luck = this.luck[i];
      let turn = 0;
      let tilt = 0;
      let scale = 1;
      if (this.motion === 'rain') {
        const fall = (luck.fall * 9 + time * (1.5 + luck.pace * 0.7)) % 9;
        place.set((luck.x - 0.5) * 12, Math.max(0, 8.2 - fall * 1.15), (luck.z - 0.62) * 7);
        turn = time + i;
        scale = fall > 8 ? Math.max(0.001, 9 - fall) : 1;
      } else if (this.motion === 'circle') {
        const angle = (i / this.count) * Math.PI * 2 + time * (this.lane ? -0.5 : 0.32);
        const reach = this.lane ? 2.7 : 4.5;
        place.set(Math.cos(angle) * reach, 0.35 + Math.sin(time * 1.3 + i) * 0.28 + this.lane * 0.7, Math.sin(angle) * reach * 0.62 - 0.4);
        tilt = Math.sin(time * 1.1 + i) * 0.2;
      } else if (this.motion === 'march') {
        const step = 15 / this.count;
        const along = (i * step + time * 0.75) % 15;
        place.set(along - 7.5, Math.abs(Math.sin(time * 3 + i)) * 0.18, this.lane ? 2.4 : -2.1);
        tilt = Math.sin(time * 3 + i) * 0.08;
        scale = Math.min(1, along, 15 - along) + 0.001;
      } else if (this.motion === 'swim') {
        const along = (luck.along * 17 + time * (0.7 + luck.speed * 0.7)) % 17;
        place.set(along - 8.5, 1.6 + luck.height * 3.2 + Math.sin(time + i) * 0.2, luck.depth * -4);
        tilt = Math.sin(time * 2 + i) * 0.12;
        scale = Math.min(1, along, 17 - along) + 0.001;
      } else if (this.motion === 'tower') {
        const shown = 3 + Math.floor(time / 1.5);
        place.set(2.3 + Math.sin(time * 0.9 + i * 0.35) * 0.05 * i, i * 0.86, -0.6);
        turn = i * 0.5 + Math.sin(time * 0.6 + i) * 0.15;
        scale = i < shown ? 1 : 0.001;
      } else {
        const columns = Math.ceil(this.count / 2 / 2) * 2;
        const back = Math.floor(i / columns);
        const x = ((i % columns) - (columns - 1) / 2) * (12 / columns);
        place.set(x + (back % 2) * 0.35, Math.abs(Math.sin(time * 2.2 + x * 0.7)) * 0.16, -2 - back * 1.25 + Math.abs(x) * 0.18);
        tilt = Math.sin(time * 1.6 + back) * 0.12 + x * 0.025;
      }
      place.x += DREAM_SPOT.x;
      place.z += DREAM_SPOT.z;
      this.body.setMatrixAt(i, matrix.compose(place, spin.setFromEuler(lean.set(0, turn, tilt)), size.setScalar(scale)));
    }
    this.body.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.body.dispose();
    this.line.dispose();
  }
}

export class Dream {
  readonly group = new THREE.Group();
  readonly dreamer: Miniteen;
  time = 0;
  private scene: Scene;
  private floor = new Prop('cloudfloor');
  private giant: Prop | null = null;
  private swarms: Swarm[];
  private figure: Figure;
  private copies: Figure[];
  private visitor: Figure;

  constructor(dreamer: Miniteen, art: Art, visitor: Art) {
    this.dreamer = dreamer;
    this.scene = SCENES[dreamer.id];
    const { model, color, count, motion, second, copies = 0, big } = this.scene;
    this.swarms = [new Swarm(this.group, model, color ?? 0xffffff, count, motion, 0)];
    if (second) this.swarms.push(new Swarm(this.group, second.model, second.color ?? 0xffffff, second.count, second.motion, 1));
    if (big) { this.giant = new Prop(model, color); this.group.add(this.giant.group); }
    this.floor.set(DREAM_SPOT.x, -0.05, DREAM_SPOT.z);
    this.group.add(this.floor.group);
    this.figure = new Figure(art).addTo(this.group);
    this.visitor = new Figure(visitor).addTo(this.group);
    this.copies = Array.from({ length: copies }, () => new Figure(art).addTo(this.group));
  }

  update(dt: number) {
    this.time += dt;
    this.swarms.forEach((swarm) => swarm.update(this.time));
    this.giant?.set(DREAM_SPOT.x - 3.3, 0.1 + Math.abs(Math.sin(this.time * 1.4)) * 0.3, DREAM_SPOT.z - 0.6, Math.sin(this.time * 0.8) * 0.2, this.scene.big);
    this.figure.update(dt, DREAM_SPOT.x, DREAM_SPOT.z + 0.7, 0, Math.sin(this.time * 0.5), this.scene.act, this.scene.act === 'sit' ? -0.3 : 0);
    this.visitor.update(dt, DREAM_SPOT.x - 1.75, DREAM_SPOT.z + 1.4, 0, 1, this.time < 2 ? 'wave' : this.time > DREAM_LENGTH - 3 ? 'happy' : null);
    this.copies.forEach((copy, i) => {
      const along = (i * 1.6 + this.time * 0.9) % 14.4;
      copy.update(dt, DREAM_SPOT.x - 7.2 + along, DREAM_SPOT.z - 1.1 + (i % 2) * 3.6, 0.9, 1, null);
    });
  }

  get line() {
    return Math.min(2, Math.floor(this.time / (DREAM_LENGTH / 3)));
  }

  dispose() {
    this.group.removeFromParent();
    this.swarms.forEach((swarm) => swarm.dispose());
    this.floor.dispose();
    this.giant?.dispose();
    this.figure.dispose();
    this.visitor.dispose();
    this.copies.forEach((copy) => copy.dispose());
  }
}
